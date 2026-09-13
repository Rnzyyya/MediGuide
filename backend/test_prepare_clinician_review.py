import csv
import json
from pathlib import Path
import tempfile
import unittest

from clinician_holdout import COLUMNS
from prepare_clinician_review import (
    DEFAULT_GUIDE,
    DEFAULT_PACKET,
    MANIFEST_NAME,
    REVIEWER_FILES,
    prepare_review_package,
)


class PrepareClinicianReviewTests(unittest.TestCase):
    def test_creates_two_identical_blinded_copies_and_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "round-one"

            manifest = prepare_review_package(DEFAULT_PACKET, output)

            self.assertEqual(manifest["conversations"], 40)
            self.assertEqual(manifest["turns"], 55)
            self.assertEqual(manifest["labeled_turns"], 0)
            self.assertFalse(manifest["chatbot_outputs_included"])
            source_bytes = DEFAULT_PACKET.read_bytes()
            for name in REVIEWER_FILES:
                self.assertEqual((output / name).read_bytes(), source_bytes)
            self.assertEqual((output / "CLINICIAN_REVIEWER_GUIDE.md").read_bytes(), DEFAULT_GUIDE.read_bytes())
            saved_manifest = json.loads((output / MANIFEST_NAME).read_text(encoding="utf-8"))
            self.assertEqual(saved_manifest["source_packet_sha256"], manifest["source_packet_sha256"])

    def test_refuses_to_overwrite_review_work(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "round-one"
            prepare_review_package(DEFAULT_PACKET, output)

            with self.assertRaisesRegex(ValueError, "Refusing to overwrite"):
                prepare_review_package(DEFAULT_PACKET, output)

    def test_rejects_source_packet_with_any_label(self):
        with tempfile.TemporaryDirectory() as directory:
            packet = Path(directory) / "labeled.csv"
            row = {column: "" for column in COLUMNS}
            row.update({
                "case_name": "test-case",
                "turn": "1",
                "patient_message": "My knee hurts",
                "stage": "ASK_SEVERITY",
            })
            with packet.open("w", newline="", encoding="utf-8") as target:
                writer = csv.DictWriter(target, fieldnames=COLUMNS)
                writer.writeheader()
                writer.writerow(row)

            with self.assertRaisesRegex(ValueError, "not blinded"):
                prepare_review_package(packet, Path(directory) / "output", validate_size=False)


if __name__ == "__main__":
    unittest.main()
