# scripts/tests/test_web_deploy_targets.py
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from web_deploy_targets import affected_workers

class WorkerDeploymentTests(unittest.TestCase):
    def test_dashboard_only(self):
        self.assertEqual(affected_workers(["laterbox-web/laterbox-dashboard/src/app/page.tsx"]), {"dashboard"})
    def test_marketing_only(self):
        self.assertEqual(affected_workers(["laterbox-web/src/app/page.tsx"]), {"web"})
    def test_shared_release_config(self):
        for path in ("version.json", ".github/workflows/release.yml", "scripts/web_deploy_targets.py"):
            self.assertEqual(affected_workers([path]), {"web", "dashboard"})
    def test_unrelated_platforms(self):
        self.assertEqual(affected_workers(["supabase/functions/capture/index.ts", "laterbox-ios/laterbox-ios/App.swift", "laterbox-extension/src/content/index.ts"]), set())
    def test_both_workers(self):
        self.assertEqual(affected_workers(["laterbox-web/package.json", "laterbox-web/laterbox-dashboard/package.json"]), {"web", "dashboard"})

if __name__ == "__main__":
    unittest.main()
