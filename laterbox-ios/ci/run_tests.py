"""Run native CI validation in bounded stages; retain logs even if Xcode hangs."""
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import time

BUILD_TIMEOUT = int(os.environ.get('LATERBOX_NATIVE_BUILD_TIMEOUT', '1200'))
CLEANUP_TIMEOUT = 20

root = Path(os.environ.get('RUNNER_TEMP', '/tmp/laterbox-native-ci'))
root.mkdir(parents=True, exist_ok=True)

def extract_xcode_test_failures(output):
    """Return actionable compiler and XCTest diagnostics, even far from EOF."""
    failures = []
    in_failure_list = False
    for raw_line in output.splitlines():
        line = raw_line.strip()
        if line == 'Failing tests:':
            in_failure_list = True
            continue
        if in_failure_list and not line:
            in_failure_list = False
        if (': error:' in line
                or line.startswith(('error:', 'fatal error:', 'xcodebuild: error:'))
                or ': fatal error:' in line
                or line.startswith(('Undefined symbols for architecture', 'ld: ', 'clang: error:'))
                or (line.startswith("Test Case ") and "' failed" in line)
                or ('recorded an issue at' in line and 'Expectation failed' in line)
                or (line.startswith('✘ Test ') and 'failed' in line)
                or (in_failure_list and '.' in line and not line.startswith('**'))):
            if line not in failures:
                failures.append(line)
    return failures[:20]


def run(name, command, timeout):
    print(f'::group::{name}', flush=True)
    log = root / (name + '.log')
    with log.open('w') as output:
        process = subprocess.Popen(command, stdout=output, stderr=subprocess.STDOUT, start_new_session=True)
        deadline = time.monotonic() + timeout
        try:
            while process.poll() is None:
                if time.monotonic() >= deadline:
                    raise TimeoutError(f'{name} exceeded {timeout} seconds; see {log.name}')
                time.sleep(5)
            if process.returncode:
                for failure in extract_xcode_test_failures(log.read_text(errors='replace')):
                    print('::error::' + failure[:700], flush=True)
                raise RuntimeError(f'{name} exited with status {process.returncode}; see {log.name}')
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)
                try: process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait()
            print(log.read_text(errors='replace')[-16000:], flush=True)
            print('::endgroup::', flush=True)

def cleanup_simulator(simulator):
    # Cleanup must never replace the original build/test error with another timeout.
    for operation in ('shutdown', 'delete'):
        try:
            result = subprocess.run(['xcrun', 'simctl', operation, simulator],
                                    timeout=CLEANUP_TIMEOUT, check=False,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
            if result.returncode:
                print(f'::warning::Simulator {operation} returned {result.returncode}; cleanup will continue.', flush=True)
        except (subprocess.TimeoutExpired, OSError) as error:
            print(f'::warning::Simulator {operation} failed during cleanup: {type(error).__name__}', flush=True)


def simulator_profile(runtimes):
    available = [runtime for runtime in runtimes if runtime.get('isAvailable')
                 and runtime.get('version', '').split('.')[0] == '27'
                 and '.iOS-' in runtime.get('identifier', '')]
    if not available:
        raise RuntimeError('No available iOS 27 simulator runtime. Install it in Xcode Settings > Components.')
    runtime = max(available, key=lambda value: tuple(int(part) for part in value['version'].split('.')))
    iphones = [device for device in runtime.get('supportedDeviceTypes', []) if device.get('productFamily') == 'iPhone']
    if not iphones:
        raise RuntimeError('The iOS 27 runtime has no supported iPhone device type.')
    return runtime['identifier'], iphones[0]['identifier']


def main():
    runtimes = json.loads(subprocess.check_output(['xcrun', 'simctl', 'list', 'runtimes', '-j'], timeout=30))
    runtime, device_type = simulator_profile(runtimes['runtimes'])
    # Never reuse or shut down a developer's simulator on this self-hosted runner.
    simulator = subprocess.check_output(['xcrun', 'simctl', 'create', 'LaterBox CI ' + str(os.getpid()), device_type, runtime], timeout=60).decode().strip()
    print(f'Created CI simulator {simulator} ({runtime})', flush=True)
    base = ['xcodebuild', '-project', 'laterbox-ios/laterbox-ios.xcodeproj', '-scheme', 'laterbox-ios',
            '-destination', 'platform=iOS Simulator,id=' + simulator, '-derivedDataPath', str(root / 'DerivedData'), '-jobs', '4',
            # Keychain-backed purchase identity requires the app identifier entitlement.
            # Simulator ad-hoc signing supplies it without a distribution certificate.
            'CODE_SIGNING_ALLOWED=YES', 'CODE_SIGN_IDENTITY=-',
            'CODE_SIGN_STYLE=Manual', 'DEVELOPMENT_TEAM=LS42X27YFY']
    try:
        run('SimulatorBoot', ['xcrun', 'simctl', 'boot', simulator], 90)
        # A fresh device performs first-boot data migration. Keep it bounded, but
        # allow more than the previous three minutes on a busy runner.
        run('SimulatorReady', ['xcrun', 'simctl', 'bootstatus', simulator, '-b'], 600)
        run('NativeBuild', base + ['build-for-testing'], BUILD_TIMEOUT)
        for target, name in [('laterbox-iosTests', 'NativeSwiftTests'), ('laterbox-iosUITests', 'NativeUITests')]:
            result_bundle = root / (name + '.xcresult')
            if result_bundle.exists():
                shutil.rmtree(result_bundle)
            run(name, base + ['test-without-building', '-only-testing:' + target, '-parallel-testing-enabled', 'NO',
                             '-collect-test-diagnostics', 'never', '-test-timeouts-enabled', 'YES',
                             '-maximum-test-execution-time-allowance', '180', '-resultBundlePath', str(result_bundle)], 600)
    except Exception as error:
        print(f'::error::{error}', flush=True)
        try:
            with (root / 'SimulatorDiagnostics.log').open('w') as output:
                subprocess.run(['xcrun', 'simctl', 'list', 'devices', '-j'],
                               stdout=output, stderr=subprocess.STDOUT, timeout=20, check=False)
        except (subprocess.TimeoutExpired, OSError):
            print('::warning::Simulator diagnostics unavailable; retaining original failure.', flush=True)
        raise
    finally:
        cleanup_simulator(simulator)


if __name__ == '__main__':
    main()
