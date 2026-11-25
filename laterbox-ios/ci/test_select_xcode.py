import contextlib
import io
from pathlib import Path
import subprocess
import unittest

import select_xcode as selector


class XcodeSelectionTests(unittest.TestCase):
    def toolchain(self, path, xcode, device, simulator):
        return selector.Toolchain(path, selector.version_tuple(xcode),
                                   selector.version_tuple(device), selector.version_tuple(simulator))

    def test_selects_newest_compatible_sdk(self):
        old, new = Path("/Xcode_27.0"), Path("/Xcode_27.2")
        options = {old: self.toolchain(old, "27.0", "27.0", "27.0"),
                   new: self.toolchain(new, "27.2", "27.2", "27.2")}
        verified = []
        with contextlib.redirect_stdout(io.StringIO()):
            result = selector.select(options, inspect=options.__getitem__,
                                     verify=lambda value: verified.append(value.developer))
        self.assertEqual(result.developer, new)
        self.assertEqual(verified, [new])

    def test_simulator_runtime_does_not_replace_sdk(self):
        path = Path("/Xcode_27.0")
        value = self.toolchain(path, "27.0", "27.0", "27.2")
        with contextlib.redirect_stdout(io.StringIO()), self.assertRaisesRegex(RuntimeError, "27.1"):
            selector.select([path], inspect=lambda _: value, verify=lambda _: self.fail("Old SDK passed"))

    def test_falls_back_only_to_another_api_compatible_xcode(self):
        first, second = Path("/Xcode_27.2"), Path("/Xcode_27.1")
        options = {first: self.toolchain(first, "27.2", "27.2", "27.2"),
                   second: self.toolchain(second, "27.1", "27.1", "27.1")}
        def verify(value):
            if value.developer == first:
                raise subprocess.CalledProcessError(1, "swiftc", stderr="API unavailable")
        with contextlib.redirect_stdout(io.StringIO()):
            result = selector.select(options, inspect=options.__getitem__, verify=verify)
        self.assertEqual(result.developer, second)

    def test_versions_compare_numerically(self):
        self.assertGreater(selector.version_tuple("27.10"), selector.version_tuple("27.2"))
        self.assertEqual(selector.version_tuple("27.1"), selector.version_tuple("27.1.0"))


if __name__ == "__main__":
    unittest.main()
