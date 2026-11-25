"""Select an installed Xcode that can compile the native Duo toolbar APIs."""
import os
from pathlib import Path
import re
import subprocess
from dataclasses import dataclass

MIN_SDK = (27, 1)
TOOLBAR_PROBE = r"""
import SwiftUI
@available(iOS 27.1, *)
struct ToolbarSDKProbe: View {
    @Environment(\.toolbarVerticalEdge) private var edge
    var body: some View {
        Text(edge == nil ? "Horizontal" : "Vertical")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) { Text("Probe") }
                    .axisBehavior(.verticalPreferred)
                    .visibilityPriority(.high)
            }
    }
}
"""


def version_tuple(value):
    if not re.fullmatch(r"\d+(?:\.\d+)*", value.strip()):
        raise ValueError(f"Invalid version: {value!r}")
    parts = tuple(int(part) for part in value.strip().split("."))
    return parts + (0,) * max(0, 3 - len(parts))


def command(developer, *args, source=None):
    env = dict(os.environ, DEVELOPER_DIR=str(developer))
    result = subprocess.run(args, env=env, input=source, text=True,
                            capture_output=True, check=True, timeout=60)
    return result.stdout.strip()


@dataclass(frozen=True)
class Toolchain:
    developer: Path
    xcode: tuple
    device_sdk: tuple
    simulator_sdk: tuple

    @property
    def rank(self):
        return (min(self.device_sdk, self.simulator_sdk), self.xcode, str(self.developer))


def probe(developer):
    output = command(developer, "xcodebuild", "-version")
    match = re.search(r"^Xcode (\d+(?:\.\d+)*)", output, re.MULTILINE)
    if not match:
        raise ValueError("Could not determine Xcode version")
    xcode = version_tuple(match.group(1))
    device = version_tuple(command(developer, "xcrun", "--sdk", "iphoneos", "--show-sdk-version"))
    simulator = version_tuple(command(developer, "xcrun", "--sdk", "iphonesimulator", "--show-sdk-version"))
    return Toolchain(developer, xcode, device, simulator)


def supports_toolbar(toolchain):
    sdk_path = command(toolchain.developer, "xcrun", "--sdk", "iphonesimulator", "--show-sdk-path")
    command(toolchain.developer, "xcrun", "--sdk", "iphonesimulator", "swiftc",
            "-typecheck", "-target", "arm64-apple-ios27.1-simulator",
            "-sdk", sdk_path, "-", source=TOOLBAR_PROBE)


def select(candidates, inspect=probe, verify=supports_toolbar):
    compatible = []
    for developer in sorted(set(candidates)):
        try:
            toolchain = inspect(developer)
            print(f"Found {developer}: Xcode {toolchain.xcode}, "
                  f"device SDK {toolchain.device_sdk}, simulator SDK {toolchain.simulator_sdk}", flush=True)
            if (toolchain.device_sdk >= MIN_SDK and toolchain.simulator_sdk >= MIN_SDK):
                compatible.append(toolchain)
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            print(f"Skipping {developer}: {error}", flush=True)

    for toolchain in sorted(compatible, key=lambda value: value.rank, reverse=True):
        try:
            verify(toolchain)
            return toolchain
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            diagnostic = getattr(error, "stderr", None) or str(error)
            print(f"Toolbar API probe failed for {toolchain.developer}: {diagnostic}", flush=True)
    raise RuntimeError("No installed Xcode has iOS device and simulator SDKs 27.1+ "
                       "with the required SwiftUI Duo toolbar APIs. Install a compatible Xcode "
                       "(for example Xcode 27.2) on the xcode-27 runner. "
                       "An iOS 27.2 simulator runtime alone is not sufficient.")


def main():
    candidates = set(Path("/Applications").glob("Xcode*.app/Contents/Developer"))
    if os.environ.get("DEVELOPER_DIR"):
        candidates.add(Path(os.environ["DEVELOPER_DIR"]))
    try:
        selected = subprocess.check_output(["xcode-select", "-p"], text=True, timeout=15).strip()
        if selected:
            candidates.add(Path(selected))
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        chosen = select(candidates)
    except RuntimeError as error:
        print(f"::error::{error}", flush=True)
        raise SystemExit(1) from error
    print(f"Selected {chosen.developer}", flush=True)
    if os.environ.get("GITHUB_ENV"):
        with open(os.environ["GITHUB_ENV"], "a", encoding="utf-8") as output:
            output.write(f"DEVELOPER_DIR={chosen.developer}\n")


if __name__ == "__main__":
    main()
