# laterbox-ios/ci/test_archive_and_upload.py
import unittest
from unittest.mock import patch
from pathlib import Path

from archive_and_upload import closed_train_floor, release
from app_store import release_numbers

CLOSED = "Invalid Pre-Release Train. The train version '1.1.5' is closed for new build submissions (90186)"
APPROVED = "The value for key CFBundleShortVersionString [1.1.5] must contain a higher version than that of the previously approved version [1.1.7]. (90062)"
ENV = {"IOS_VERSION": "1.1.5", "IOS_BUILD": "200"}
META = {"version": "1.1.6", "buildNumber": 184}


class ClosedTrainTests(unittest.TestCase):
    def test_explicit_closed_train_and_approved_floor(self):
        self.assertEqual(closed_train_floor(CLOSED, "1.1.5"), "1.1.5")
        self.assertEqual(closed_train_floor(APPROVED, "1.1.5"), "1.1.7")
        self.assertEqual(closed_train_floor(CLOSED, "1.1.8"), "1.1.8")
        self.assertIsNone(closed_train_floor("Network timeout", "1.1.5"))
        self.assertIsNone(closed_train_floor("Invalid bundle (90062)", "1.1.5"))

    def test_rejected_floor_survives_stale_api_history(self):
        self.assertEqual(
            release_numbers(META, [], [], rejected_version="1.1.7", rejected_build="200"),
            ("1.1.8", "201"),
        )
        self.assertEqual(
            release_numbers(META, [{"attributes": {"version": "240"}}],
                            [{"attributes": {"versionString": "1.2.0"}}],
                            rejected_version="1.1.7", rejected_build="200"),
            ("1.2.1", "241"),
        )

    @patch("archive_and_upload.read_release_numbers")
    @patch("archive_and_upload.upload")
    @patch("archive_and_upload.archive_and_export")
    def test_success_without_rebuild(self, archive, upload, read):
        archive.return_value = Path("LaterBox.ipa")
        upload.return_value = (0, "OK")
        self.assertEqual(release(ENV, META), ("1.1.5", "200"))
        self.assertEqual(archive.call_count, 1)
        read.assert_not_called()

    @patch("archive_and_upload.read_release_numbers", return_value=("1.1.8", "201"))
    @patch("archive_and_upload.upload", side_effect=[(31, CLOSED + "\n" + APPROVED), (0, "OK")])
    @patch("archive_and_upload.archive_and_export")
    def test_closed_train_rearchives_once(self, archive, upload, read):
        archived_versions = []
        def record(env):
            archived_versions.append((env["IOS_VERSION"], env["IOS_BUILD"]))
            return Path("LaterBox.ipa")
        archive.side_effect = record
        self.assertEqual(release(ENV, META), ("1.1.8", "201"))
        self.assertEqual(archived_versions, [("1.1.5", "200"), ("1.1.8", "201")])
        read.assert_called_once_with(META, rejected_version="1.1.7", rejected_build="200")
        self.assertEqual(upload.call_count, 2)

    @patch("archive_and_upload.read_release_numbers")
    @patch("archive_and_upload.upload", return_value=(31, "Unauthorized"))
    @patch("archive_and_upload.archive_and_export")
    def test_other_failures_do_not_retry(self, archive, upload, read):
        with self.assertRaises(RuntimeError):
            release(ENV, META)
        self.assertEqual(archive.call_count, 1)
        read.assert_not_called()

    @patch("archive_and_upload.read_release_numbers", return_value=("1.1.6", "201"))
    @patch("archive_and_upload.upload", return_value=(31, CLOSED))
    @patch("archive_and_upload.archive_and_export")
    def test_second_failure_stops(self, archive, upload, read):
        with self.assertRaises(RuntimeError):
            release(ENV, META)
        self.assertEqual(archive.call_count, 2)
        self.assertEqual(read.call_count, 1)

    @patch("archive_and_upload.read_release_numbers", return_value=("1.1.5", "200"))
    @patch("archive_and_upload.upload", return_value=(31, CLOSED))
    @patch("archive_and_upload.archive_and_export")
    def test_refuses_nonadvancing_retry(self, archive, upload, read):
        with self.assertRaisesRegex(RuntimeError, "did not advance"):
            release(ENV, META)
        self.assertEqual(archive.call_count, 1)


if __name__ == "__main__":
    unittest.main()
