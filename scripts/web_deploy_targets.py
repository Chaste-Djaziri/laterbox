# scripts/web_deploy_targets.py
"""Select only the Workers affected by a main-branch push."""
import os
import subprocess
from pathlib import Path

SHARED = {"version.json", ".github/workflows/release.yml", "scripts/web_deploy_targets.py"}

def affected_workers(paths):
    result = set()
    for path in paths:
        if path in SHARED:
            result.update(("web", "dashboard"))
        elif path.startswith("laterbox-web/laterbox-dashboard/"):
            result.add("dashboard")
        elif path.startswith("laterbox-web/"):
            result.add("web")
    return result

def main():
    before = os.environ.get("BEFORE_SHA", "")
    event = os.environ.get("EVENT_NAME", "")
    # Dispatch/reusable release and unknown push base rebuild both safely.
    if event != "push" or not before or before == "0" * 40:
        workers = {"web", "dashboard"}
    else:
        try:
            raw = subprocess.check_output(["git", "diff", "--name-only", "-z", before, "HEAD"])
            workers = affected_workers([os.fsdecode(p) for p in raw.split(b"\0") if p])
        except subprocess.CalledProcessError:
            workers = {"web", "dashboard"}
    with Path(os.environ["GITHUB_OUTPUT"]).open("a") as out:
        for name in ("web", "dashboard"):
            out.write(f"{name}={'true' if name in workers else 'false'}\n")
    print("Affected Cloudflare Workers:", ", ".join(sorted(workers)) or "none")

if __name__ == "__main__":
    main()
