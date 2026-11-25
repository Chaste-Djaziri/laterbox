import contextlib
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

import run_tests


class SimulatorValidationTests(unittest.TestCase):
    def test_selects_latest_available_ios_27_with_compatible_iphone(self):
        def runtime(version, available=True, platform='iOS'):
            return {'identifier': f'com.apple.CoreSimulator.SimRuntime.{platform}-{version.replace(".", "-")}',
                    'version': version, 'isAvailable': available,
                    'supportedDeviceTypes': [{'productFamily': 'iPhone', 'identifier': 'iphone-type'}]}
        identifier, device = run_tests.simulator_profile([
            runtime('27.0'), runtime('27.2'), runtime('27.3', False), runtime('27.9', platform='visionOS')])
        self.assertTrue(identifier.endswith('iOS-27-2'))
        self.assertEqual(device, 'iphone-type')

    def test_missing_runtime_explains_how_to_install_it(self):
        with self.assertRaisesRegex(RuntimeError, 'Install it in Xcode'):
            run_tests.simulator_profile([])

    def test_timeout_terminates_process_and_preserves_log(self):
        process = Mock(pid=123, returncode=None)
        process.poll.return_value = None
        with tempfile.TemporaryDirectory() as directory, patch.object(run_tests, 'root', Path(directory)), \
                patch.object(run_tests.subprocess, 'Popen', return_value=process), \
                patch.object(run_tests.time, 'monotonic', side_effect=[0, 2]), \
                patch.object(run_tests.os, 'killpg') as kill, contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(TimeoutError, 'SimulatorReady exceeded 1 seconds'):
                run_tests.run('SimulatorReady', ['bootstatus'], 1)
            self.assertTrue((Path(directory) / 'SimulatorReady.log').exists())
            kill.assert_called_once_with(123, run_tests.signal.SIGTERM)
            process.wait.assert_called_once_with(timeout=10)


    def test_cleanup_timeout_does_not_mask_build_failure(self):
        from subprocess import TimeoutExpired
        with patch.object(run_tests.subprocess, 'run', side_effect=[
            TimeoutExpired(['xcrun', 'simctl', 'shutdown'], 20),
            TimeoutExpired(['xcrun', 'simctl', 'delete'], 20),
        ]) as command, contextlib.redirect_stdout(io.StringIO()):
            run_tests.cleanup_simulator('ci-device')
        self.assertEqual(command.call_count, 2)

    def test_xcode_failure_summary_survives_large_test_logs(self):
        log = (
            "Test Case '-[laterbox_iosUITests.laterbox_iosUITests "
            "testGuestSubscriptionReviewWalkthrough]' started.\n"
            "/repo/laterbox_iosUITests.swift:223: error: "
            "-[laterbox_iosUITests.laterbox_iosUITests "
            "testGuestSubscriptionReviewWalkthrough] : XCTAssertTrue failed "
            "- Done control missing\n"
            + "simulator output\n" * 3000
            + "Failing tests:\n"
            + "    laterbox_iosUITests.testGuestSubscriptionReviewWalkthrough()\n"
        )
        failures = run_tests.extract_xcode_test_failures(log)
        self.assertTrue(any("swift:223" in line for line in failures))
        self.assertTrue(any("testGuestSubscriptionReviewWalkthrough()" in line for line in failures))
        self.assertGreater(len(log), 16000)

    def test_swift_testing_assertions_are_reported(self):
        output = (
            "✘ Test checkRemoteChangesComputesPendingPullCount() recorded an issue at "
            "laterbox_iosTests.swift:1465:9: Expectation failed: available == 2\n"
            "✘ Test checkRemoteChangesComputesPendingPullCount() failed after 0.1 seconds\n"
        )
        self.assertEqual(len(run_tests.extract_xcode_test_failures(output)), 2)

    def test_build_compiler_errors_survive_large_logs(self):
        compiler = "/repo/MainTabTests.swift:23:9: error: cannot find 'Example' in scope"
        linker = "ld: symbol(s) not found for architecture arm64"
        output = (compiler + "\n" + "build output\n" * 3000
                  + linker + "\n"
                  + "xcodebuild: error: Failed to build workspace\n")
        failures = run_tests.extract_xcode_test_failures(output)
        self.assertIn(compiler, failures)
        self.assertIn(linker, failures)
        self.assertIn("xcodebuild: error: Failed to build workspace", failures)

    def test_build_timeout_has_room_for_slow_xcode_runners(self):
        self.assertGreaterEqual(run_tests.BUILD_TIMEOUT, 1200)


if __name__ == '__main__':
    unittest.main()
