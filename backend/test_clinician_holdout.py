import csv
import io
import unittest
from pathlib import Path

from clinician_holdout import (
    COLUMNS,
    inspect_review_rows,
    parse_review_rows,
    source_csv_sha256,
    validate_review_size,
)


def reader(rows):
    header = ",".join(COLUMNS)
    return csv.DictReader(io.StringIO(header + "\n" + rows))


class ClinicianHoldoutTests(unittest.TestCase):
    def test_converts_multiturn_case_and_typed_expectations(self):
        cases = parse_review_rows(reader(
            "knee-01,1,Masakit tuhod ko,ASK_SEVERITY,knee,,,,,false,filipino,false,false,Gaano,synthetic\n"
            "knee-01,2,3/10,ASK_DURATION,knee,,mild,,,,filipino,,,Kailan,synthetic"
        ))
        self.assertEqual(len(cases), 1)
        self.assertEqual(cases[0]["turns"][0]["emergency"], False)
        self.assertEqual(cases[0]["turns"][0]["reply_contains"], ["Gaano"])

    def test_parses_absent_and_multiple_body_labels(self):
        cases = parse_review_rows(reader(
            "none,1,General question,ASK_SYMPTOMS,<none>,<none>,<none>,<none>,<none>,false,english,false,false,,reviewed\n"
            "multi,1,Both areas hurt,ASK_SEVERITY,knee|shoulder,both,<none>,days,joint,false,english,false,false,,reviewed"
        ))

        self.assertIsNone(cases[0]["turns"][0]["body"])
        self.assertEqual(cases[1]["turns"][0]["body"], ["knee", "shoulder"])

    def test_rejects_noncanonical_body_label(self):
        with self.assertRaisesRegex(ValueError, "unsupported canonical body part: kneecap"):
            parse_review_rows(reader(
                "case,1,Knee pain,ASK_SEVERITY,kneecap,<none>,<none>,<none>,joint,false,english,false,false,,reviewed"
            ))

    def test_rejects_missing_labels_and_nonsequential_turns(self):
        with self.assertRaises(ValueError):
            parse_review_rows(reader("case,1,knee pain,,,,,,,,,,,,notes"))
        with self.assertRaises(ValueError):
            parse_review_rows(reader("case,2,knee pain,ASK_SEVERITY,,,,,,,,,,,notes"))

    def test_rejects_invalid_boolean(self):
        with self.assertRaises(ValueError):
            parse_review_rows(reader("case,1,knee pain,ASK_SEVERITY,,,,,,maybe,english,,,,notes"))

    def test_rejects_unquoted_message_with_comma(self):
        with self.assertRaisesRegex(ValueError, "extra columns"):
            parse_review_rows(reader("case,1,knee pain, today,ASK_SEVERITY,,,,,,false,english,,,,notes"))

    def test_inspects_unlabeled_packet_without_relaxing_completed_review(self):
        cases, summary = inspect_review_rows(reader(
            "case-01,1,Masakit tuhod ko,,,,,,,,,,,,notes\n"
            "case-01,2,Sa kaliwa,,,,,,,,,,,,notes\n"
            "case-02,1,My shoulder hurts,ASK_SEVERITY,shoulder,,,,,false,english,,,,notes"
        ))
        self.assertEqual(len(cases), 2)
        self.assertEqual(summary, {
            "conversations": 2,
            "turns": 3,
            "labeled_turns": 1,
            "unlabeled_turns": 2,
        })
        with self.assertRaisesRegex(ValueError, "at least one expected result"):
            parse_review_rows(reader("case-01,1,Masakit tuhod ko,,,,,,,,,,,,notes"))

    def test_requires_thesis_sized_review_by_default(self):
        with self.assertRaisesRegex(ValueError, "30-50"):
            validate_review_size([{"name": "one", "turns": []}])
        validate_review_size([{"name": str(number), "turns": []} for number in range(30)])

    def test_source_fingerprint_matches_packet_bytes(self):
        packet = Path(__file__).parent / "data" / "clinician_holdout_template.csv"
        fingerprint = source_csv_sha256(packet)
        self.assertEqual(len(fingerprint), 64)
        self.assertEqual(fingerprint, source_csv_sha256(packet))

    def test_committed_packet_has_40_unlabeled_cases(self):
        packet = Path(__file__).parent / "data" / "clinician_holdout_review_packet.csv"
        with packet.open(newline="", encoding="utf-8-sig") as source:
            cases, summary = inspect_review_rows(csv.DictReader(source))
        validate_review_size(cases)
        self.assertEqual(summary["conversations"], 40)
        self.assertEqual(summary["turns"], 55)
        self.assertEqual(summary["labeled_turns"], 0)


if __name__ == "__main__":
    unittest.main()
