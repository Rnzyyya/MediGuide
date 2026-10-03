import csv
import json
from pathlib import Path
import tempfile
import unittest

from guidance_review import COLUMNS as GUIDANCE_COLUMNS
from prepare_specialist_review import (
    COORDINATOR_GUIDE_NAME,
    DEFAULT_GUIDANCE_PACKET,
    DEFAULT_HOLDOUT_PACKET,
    GUIDANCE_FILE_NAME,
    HOLDOUT_FILE_NAME,
    MANIFEST_NAME,
    PHASE_ONE_DIRECTORY,
    PHASE_TWO_DIRECTORY,
    REVIEWER_DIRECTORIES,
    prepare_specialist_review_bundle,
)


class PrepareSpecialistReviewTests(unittest.TestCase):
    def test_creates_ordered_two_phase_bundle(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "specialist-round-one"
            manifest = prepare_specialist_review_bundle(output)

            self.assertEqual(manifest["status"], "ready_for_ordered_specialist_review")
            self.assertEqual(manifest["phase_1"]["conversations"], 40)
            self.assertEqual(manifest["phase_1"]["turns"], 55)
            self.assertFalse(manifest["phase_1"]["chatbot_outputs_included"])
            self.assertEqual(manifest["phase_2"]["rows"], 58)
            self.assertEqual(manifest["phase_2"]["packet_version"], "2026-10-03-v2")
            self.assertTrue(manifest["phase_2"]["chatbot_outputs_included"])

            for reviewer in REVIEWER_DIRECTORIES:
                reviewer_dir = output / PHASE_ONE_DIRECTORY / reviewer
                self.assertEqual(
                    (reviewer_dir / HOLDOUT_FILE_NAME).read_bytes(),
                    DEFAULT_HOLDOUT_PACKET.read_bytes(),
                )
                self.assertFalse((reviewer_dir / GUIDANCE_FILE_NAME).exists())

            self.assertEqual(
                (output / PHASE_TWO_DIRECTORY / GUIDANCE_FILE_NAME).read_bytes(),
                DEFAULT_GUIDANCE_PACKET.read_bytes(),
            )
            self.assertTrue((output / COORDINATOR_GUIDE_NAME).is_file())
            saved = json.loads((output / MANIFEST_NAME).read_text(encoding="utf-8"))
            self.assertEqual(saved["phase_1"]["case_set_sha256"], manifest["phase_1"]["case_set_sha256"])

    def test_refuses_to_overwrite_existing_bundle(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "specialist-round-one"
            prepare_specialist_review_bundle(output)

            with self.assertRaisesRegex(ValueError, "Refusing to overwrite"):
                prepare_specialist_review_bundle(output)

    def test_rejects_guidance_packet_with_existing_decision(self):
        with tempfile.TemporaryDirectory() as directory:
            changed_packet = Path(directory) / "reviewed-guidance.csv"
            with DEFAULT_GUIDANCE_PACKET.open(newline="", encoding="utf-8-sig") as source:
                rows = list(csv.DictReader(source))
            rows[0].update({
                "decision": "specialist-approved",
                "reviewer_name": "Test Reviewer",
                "reviewer_credentials": "Licensed physician",
                "reviewed_at": "2026-09-20",
                "reviewer_notes": "Synthetic test decision.",
            })
            with changed_packet.open("w", newline="", encoding="utf-8-sig") as target:
                writer = csv.DictWriter(target, fieldnames=GUIDANCE_COLUMNS)
                writer.writeheader()
                writer.writerows(rows)

            with self.assertRaisesRegex(ValueError, "already contains review decisions"):
                prepare_specialist_review_bundle(
                    Path(directory) / "output",
                    guidance_packet=changed_packet,
                )


if __name__ == "__main__":
    unittest.main()
