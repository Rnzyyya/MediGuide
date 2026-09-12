import csv
import io
import unittest

from clinician_holdout import COLUMNS, parse_review_rows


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


if __name__ == "__main__":
    unittest.main()
