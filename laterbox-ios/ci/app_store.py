"""Query release identity and verify TestFlight processing without logging credentials."""
import argparse
import json
import os
import re
from pathlib import Path
import time
import urllib.request
import urllib.error

BASE = "https://api.appstoreconnect.apple.com"
BUNDLE = "pro.micorp.laterbox"
APP_ID = "6804139119"

def asc_key_content():
    if "ASC_KEY_PATH" in os.environ and Path(os.environ["ASC_KEY_PATH"]).exists():
        return Path(os.environ["ASC_KEY_PATH"]).read_text()
    key_id = os.environ.get("APP_STORE_CONNECT_KEY_ID", "")
    default_path = Path.home() / f".appstoreconnect/private_keys/AuthKey_{key_id}.p8"
    if default_path.exists():
        return default_path.read_text()
    if "APP_STORE_CONNECT_API_KEY_BASE64" in os.environ:
        import base64
        return base64.b64decode(os.environ["APP_STORE_CONNECT_API_KEY_BASE64"]).decode("utf-8")
    raise KeyError("ASC_KEY_PATH")

def request(path, method="GET", data=None):
    import jwt  # Only API requests need PyJWT; version utilities do not.
    now = int(time.time())
    token = jwt.encode({"iss": os.environ["APP_STORE_CONNECT_ISSUER_ID"], "iat": now,
                        "exp": now + 600, "aud": "appstoreconnect-v1"},
                       asc_key_content(), algorithm="ES256",
                       headers={"kid": os.environ["APP_STORE_CONNECT_KEY_ID"]})
    url = path if path.startswith(BASE + "/") else BASE + path
    if not url.startswith(BASE + "/"): raise ValueError("Unexpected pagination URL")
    headers = {"Authorization": "Bearer " + token}
    body = None
    if data is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(data).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=60) as response: return json.load(response)

def records(path):
    result = []
    while path:
        page = request(path)
        result.extend(page["data"])
        path = page.get("links", {}).get("next")
    return result

def version(value):
    """Parse a marketing version, optionally annotated with an ASC build number.

    App Store Connect can return "1.1 (2)": this means marketing version
    1.1, build 2. The parenthesized number is not a semantic-version part.
    """
    match = re.fullmatch(r"([0-9]+(?:\.[0-9]+){0,2})(?:\s*\(\s*[0-9]+\s*\))?", value.strip())
    if not match:
        raise ValueError(f"Invalid version: {value!r}")
    parts = tuple(int(part) for part in match.group(1).split("."))
    return parts + (0,) * (3 - len(parts))

def release_numbers(metadata, builds, store_versions, *, rejected_version=None, rejected_build=None):
    selected = version(metadata["version"])
    approved = [version(sv["attributes"]["versionString"]) for sv in store_versions if sv.get("attributes", {}).get("versionString")]
    # Apple may close a train between metadata lookup and upload, or the
    # version listing may lag the upload service. Never retry that train.
    if rejected_version is not None:
        approved.append(version(rejected_version))
    if approved:
        highest_approved = max(approved)
        if selected <= highest_approved:
            selected = (highest_approved[0], highest_approved[1], highest_approved[2] + 1)
    # Marketing versions change only when explicitly edited in laterbox-ios/version.json (or required by App Store history).
    # TestFlight uploads advance CFBundleVersion independently.
    baseline = max([int(metadata["buildNumber"])] + [version(b["attributes"]["version"])[0] for b in builds])
    if rejected_build is not None:
        baseline = max(baseline, int(rejected_build))
    if baseline >= 9999: raise ValueError("Build number requires a new numbering scheme")
    return ".".join(map(str, selected)), str(baseline + 1)

def existing_app():
    try:
        app = request(f"/v1/apps/{APP_ID}")["data"]
    except urllib.error.HTTPError as error:
        raise RuntimeError(
            f"App Store Connect HTTP {error.code} for existing LaterBox app {APP_ID}. "
            "Check that the GitHub API key and issuer belong to the account shown in App Store Connect "
            "and have access to this app. No upload was attempted."
        ) from None
    if app["id"] != APP_ID or app["attributes"]["bundleId"] != BUNDLE:
        raise RuntimeError("Existing App Store Connect app identity does not match pro.micorp.laterbox")
    return app["id"]

def read_release_numbers(metadata, *, rejected_version=None, rejected_build=None):
    """Refresh authoritative release history; API failures must stop the release."""
    app = existing_app()
    builds = records(f"/v1/builds?filter[app]={app}&limit=200")
    store_versions = records(f"/v1/apps/{app}/appStoreVersions?filter[platform]=IOS&limit=200")
    return release_numbers(metadata, builds, store_versions,
                           rejected_version=rejected_version, rejected_build=rejected_build)


def write_release_env(marketing, build):
    with open(os.environ["GITHUB_ENV"], "a") as out:
        out.write(f"IOS_VERSION={marketing}\nIOS_BUILD={build}\n")
    print(f"Existing app {BUNDLE}: version {marketing}, build {build}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["prepare", "verify"])
    parser.add_argument("--metadata", default=str(Path(__file__).resolve().parents[1] / "version.json"))
    args = parser.parse_args()
    if args.mode == "prepare":
        write_release_env(*read_release_numbers(json.loads(Path(args.metadata).read_text())))
    else:
        app = existing_app()
        path = f"/v1/builds?filter[app]={app}&limit=200"
        deadline = time.monotonic() + 1200
        while time.monotonic() < deadline:
            matches = [b for b in records(path) if b["attributes"]["version"] == os.environ["IOS_BUILD"]]
            if matches:
                state = matches[0]["attributes"]["processingState"]
                if state == "VALID":
                    print("Native build processed successfully in the existing TestFlight app")
                    return
                if state in ("FAILED", "INVALID"): raise RuntimeError("Apple rejected build processing: " + state)
            time.sleep(30)
        raise TimeoutError("Build uploaded, but Apple processing was not confirmed within 20 minutes")

if __name__ == "__main__": main()
