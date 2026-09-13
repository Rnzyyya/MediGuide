import unittest

from clinician_holdout_agreement import (
    compare_reviews,
    validate_independent_review,
)


def review_case(name="case-01", message="My knee hurts", **changes):
    labels = {
        "text": message,
        "stage": "ASK_SEVERITY",
        "body": "knee",
        "side": None,
        "severity": None,
        "duration": None,
        "category": "joint",
        "emergency": False,
        "language": "english",
        "severity_uncertain": False,
        "duration_uncertain": False,
    }
    labels.update(changes)
    return {"name": name, "turns": [labels]}


class ClinicianAgreementTests(unittest.TestCase):
    def test_requires_every_scored_label(self):
        case = review_case()
        del case["turns"][0]["emergency"]

        with self.assertRaisesRegex(ValueError, "missing explicit labels: emergency"):
            validate_independent_review([case], "reviewer A")

    def test_rejects_changed_or_reordered_prompts(self):
        left = [review_case()]
        right = [review_case(message="Changed prompt")]

        with self.assertRaisesRegex(ValueError, "prompt mismatch"):
            compare_reviews(left, right)

    def test_reports_disagreement_without_choosing_a_label(self):
        left = [review_case(), review_case("case-02", "My back hurts", body="back", category="spine")]
        right = [review_case(severity="mild"), review_case("case-02", "My back hurts", body="back", category="spine")]

        report, disagreements = compare_reviews(left, right)

        self.assertEqual(report["turns"], 2)
        self.assertEqual(report["by_field"]["severity"]["agreements"], 1)
        self.assertEqual(report["disagreement_count"], 1)
        self.assertEqual(disagreements[0]["field"], "severity")
        self.assertEqual(disagreements[0]["reviewer_a"], "<none>")
        self.assertEqual(disagreements[0]["reviewer_b"], "mild")


if __name__ == "__main__":
    unittest.main()
