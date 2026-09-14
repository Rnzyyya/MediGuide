import csv
import io
import unittest

from guidance_review import (
    COLUMNS,
    canonical_review_items,
    inspect_review_packet,
    parse_review_rows,
    review_summary,
)


def reader(rows):
    stream = io.StringIO()
    writer = csv.DictWriter(stream, fieldnames=COLUMNS)
    writer.writeheader()
    writer.writerows(rows)
    stream.seek(0)
    return csv.DictReader(stream)


class GuidanceReviewTests(unittest.TestCase):
    def test_committed_packet_covers_runtime_content_and_starts_pending(self):
        rows, report = inspect_review_packet()

        self.assertEqual(len(rows), 42)
        self.assertEqual(report["review_type_counts"], {
            "escalation-message": 12,
            "guidance": 22,
            "safety-question": 8,
        })
        self.assertEqual(report["language_counts"], {"english": 21, "filipino": 21})
        self.assertEqual(report["decision_counts"], {"pending-specialist-review": 42})
        self.assertFalse(report["all_rows_reviewed"])
        self.assertFalse(report["ready_for_clinical_use"])
        self.assertEqual(len(report["source_csv_sha256"]), 64)
        self.assertEqual(len(report["content_set_sha256"]), 64)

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
