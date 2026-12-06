# laterbox-ios/ci/archive_and_upload.py
"""Archive and upload a signed iOS build, retrying only a confirmed closed train."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

from app_store import read_release_numbers, version, write_release_env

HERE = Path(__file__).resolve().parent
METADATA = HERE.parent / "version.json"


def closed_train_floor(output, attempted_version):
    """Return a version floor only for an explicit Apple train/version rejection."""
    closed_train = "90186" in output and "Invalid Pre-Release Train" in output
    approved_version = "90062" in output and "previously approved version" in output
    if not (closed_train or approved_version):
        return None
    floors = [version(attempted_version)]
    for match in re.finditer(r"previously approved version\s*\[([0-9]+(?:\.[0-9]+){0,2})\]", output, re.I):
        floors.append(version(match.group(1)))
    for match in re.finditer(r"train version\s*'([0-9]+(?:\.[0-9]+){0,2})'", output, re.I):
        floors.append(version(match.group(1)))
    return ".".join(map(str, max(floors)))


def archive_and_export(env):
    root = Path(env["RUNNER_TEMP"])
    archive = root / "LaterBox.xcarchive"
    export = root / "IPA"
    # Never accidentally upload a package from the previous attempt.
    for path in (archive, export):
        if path.exists():
            shutil.rmtree(path)
    print(f"Archiving iOS {env['IOS_VERSION']} ({env['IOS_BUILD']})", flush=True)
    subprocess.run([
        "xcodebuild", "-project", "laterbox-ios/laterbox-ios.xcodeproj",
        "-scheme", "laterbox-ios", "-configuration", "Release",
        "-destination", "generic/platform=iOS", "-archivePath", str(archive),
        "CODE_SIGN_STYLE=Manual", "CODE_SIGN_IDENTITY=Apple Distribution",
        "DEVELOPMENT_TEAM=LS42X27YFY",
        f"MARKETING_VERSION={env['IOS_VERSION']}",
        f"CURRENT_PROJECT_VERSION={env['IOS_BUILD']}", "archive",
    ], check=True, env=env)
    subprocess.run([sys.executable, str(HERE / "verify_archive.py"), str(archive)], check=True, env=env)
    subprocess.run([
        "xcodebuild", "-exportArchive", "-archivePath", str(archive),
        "-exportOptionsPlist", str(root / "ExportOptions.plist"),
        "-exportPath", str(export),
    ], check=True, env=env)
    packages = sorted(export.glob("*.ipa"))
    if len(packages) != 1:
        raise RuntimeError(f"Expected exactly one exported IPA, found {len(packages)}")
    return packages[0]


def upload(ipa, env, attempt):
    result = subprocess.run([
        "xcrun", "altool", "--upload-app", "--type", "ios", "--file", str(ipa),
        "--apiKey", env["APP_STORE_CONNECT_KEY_ID"],
        "--apiIssuer", env["APP_STORE_CONNECT_ISSUER_ID"],
    ], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
       errors="replace", timeout=600, env=env)
    output = result.stdout or ""
    (Path(env["RUNNER_TEMP"]) / f"IOSUploadAttempt{attempt}.log").write_text(output)
    print(output, flush=True)
    return result.returncode, output


def release(env, metadata):
    env = dict(env)
    for attempt in (1, 2):
        ipa = archive_and_export(env)
        code, output = upload(ipa, env, attempt)
        if code == 0:
            return env["IOS_VERSION"], env["IOS_BUILD"]
        floor = closed_train_floor(output, env["IOS_VERSION"])
        if attempt != 1 or floor is None:
            raise RuntimeError(f"Apple upload failed (exit {code}); see upload log for attempt {attempt}")
        marketing, build = read_release_numbers(
            metadata, rejected_version=floor, rejected_build=env["IOS_BUILD"],
        )
        if version(marketing) <= version(floor) or int(build) <= int(env["IOS_BUILD"]):
            raise RuntimeError("Retry did not advance both release numbers")
        print(f"::warning::Apple closed the release train; rebuilding once as {marketing} ({build})", flush=True)
        env.update(IOS_VERSION=marketing, IOS_BUILD=build)
    raise RuntimeError("Upload attempts exhausted")


if __name__ == "__main__":
    write_release_env(*release(os.environ, json.loads(METADATA.read_text())))
