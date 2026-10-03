import csv
import io
import unittest
from pathlib import Path
import tempfile

from app import CHAT_PRIORITY_COPY

from guidance_review import (
    COLUMNS,
    canonical_review_items,
    inspect_review_packet,
    parse_review_rows,
    review_summary,
    write_template,
)


def reader(rows):
    stream = io.StringIO()
    writer = csv.DictWriter(stream, fieldnames=COLUMNS)
    writer.writeheader()
    writer.writerows(rows)
    stream.seek(0)
    return csv.DictReader(stream)


class GuidanceReviewTests(unittest.TestCase):
    def test_new_templates_use_lf_and_refuse_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "review.csv"
            write_template(path)
            self.assertNotIn(b"\r\n", path.read_bytes())
            self.assertEqual(len(inspect_review_packet(path)[0]), 58)
            with self.assertRaisesRegex(ValueError, "Refusing to overwrite"):
                write_template(path)

    def test_committed_packet_covers_runtime_content_and_starts_pending(self):
        rows, report = inspect_review_packet()

        self.assertEqual(len(rows), 58)
        self.assertEqual(report["review_type_counts"], {
            "escalation-message": 12,
            "guidance": 22,
            "safety-question": 8,
            "priority-message": 16,
        })
        self.assertEqual(report["language_counts"], {"english": 29, "filipino": 29})
        self.assertEqual(report["decision_counts"], {"pending-specialist-review": 58})
        self.assertEqual(report["packet_version"], "2026-10-03-v2")
        self.assertFalse(report["all_rows_reviewed"])
        self.assertFalse(report["ready_for_clinical_use"])
        self.assertEqual(len(report["source_csv_sha256"]), 64)
        self.assertEqual(len(report["content_set_sha256"]), 64)

    def test_priority_review_covers_both_runtime_catalogs(self):
        rows = {row["item_id"]: row for row in canonical_review_items()}
        for engine, levels in CHAT_PRIORITY_COPY.items():
            for level, translations in levels.items():
                for language, copy in translations.items():
                    suffix = "EN" if language == "english" else "FIL"
                    row = rows[f"PRIORITY-{engine.upper()}-{level.upper()}-{suffix}"]
                    self.assertEqual(row["current_content"], f"{copy['priority']}: {copy['message']}")
                    self.assertEqual(row["review_type"], "priority-message")

    def test_old_packet_cannot_approve_new_runtime_content(self):
        frozen = Path(__file__).parent / "data/chatbot_guidance_review_packet.csv"
        with self.assertRaises(ValueError):
            inspect_review_packet(frozen)
        rows = canonical_review_items()
        rows[0]["packet_version"] = "2026-09-14-v1"
        with self.assertRaisesRegex(ValueError, "packet_version"):
            parse_review_rows(reader(rows))

    def test_rejects_runtime_content_or_hash_drift(self):
        rows = canonical_review_items()
        rows[0]["current_content"] += " Changed outside the runtime."
        with self.assertRaisesRegex(ValueError, "current_content does not match"):
            parse_review_rows(reader(rows))

        rows = canonical_review_items()
        rows[0]["content_sha256"] = "0" * 64
        with self.assertRaisesRegex(ValueError, "content_sha256 does not match"):
            parse_review_rows(reader(rows))

    def test_review_metadata_is_fail_closed(self):
        rows = canonical_review_items()
        rows[0]["decision"] = "specialist-approved"
        with self.assertRaisesRegex(ValueError, "reviewer name, credentials, date, and notes"):
            parse_review_rows(reader(rows))

        rows = canonical_review_items()
        rows[0].update({
            "decision": "revision-requested",
            "reviewer_name": "Clinical Reviewer",
            "reviewer_credentials": "Licensed orthopedic physician",
            "reviewed_at": "2026-09-14",
            "reviewer_notes": "Cold-compress duration needs revision.",
        })
        with self.assertRaisesRegex(ValueError, "need proposed_revision"):
            parse_review_rows(reader(rows))

    def test_only_all_approved_rows_are_ready_for_clinical_use(self):
        rows = canonical_review_items()
        for row in rows:
            row.update({
                "decision": "specialist-approved",
                "reviewer_name": "Clinical Reviewer",
                "reviewer_credentials": "Licensed orthopedic physician",
                "reviewed_at": "2026-09-14",
                "reviewer_notes": "Reviewed for scope, safety, and escalation wording.",
            })
        parsed = parse_review_rows(reader(rows))
        report = review_summary(parsed)

        self.assertTrue(report["all_rows_reviewed"])
        self.assertTrue(report["ready_for_clinical_use"])


if __name__ == "__main__":
    unittest.main()
