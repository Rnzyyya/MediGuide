import unittest

from evaluation_reporting import render_markdown_report, score_summary


class EvaluationReportingTests(unittest.TestCase):
    def test_wilson_interval_does_not_claim_certainty_for_perfect_score(self):
        summary = score_summary(100, 100)

        self.assertEqual(summary["percent"], 100.0)
        self.assertGreater(summary["ci95_percent"][0], 95)
        self.assertLess(summary["ci95_percent"][0], 100)
        self.assertEqual(summary["ci95_percent"][1], 100.0)

    def test_empty_score_is_not_estimable(self):
        self.assertEqual(score_summary(0, 0)["ci95_percent"], [None, None])

    def test_markdown_report_states_scope_and_reproducibility(self):
        perfect = score_summary(2, 2)
        report = {
            "case_set_sha256": "a" * 64,
            "processing_latency_median_ms": 1.25,
            "interpretation": "Held-out behavior test.",
            "statistics": {
                "overall": {"conversations": perfect, "turns": perfect},
                "by_language": {"english": perfect},
                "by_category": {"joint": perfect},
                "by_check": {"stage": perfect},
                "emergency_classification": {
                    "confusion_matrix": {
                        "true_positive": 1,
                        "true_negative": 1,
                        "false_positive": 0,
                        "false_negative": 0,
                    },
                    "accuracy": perfect,
                    "sensitivity_recall": score_summary(1, 1),
                    "specificity": score_summary(1, 1),
                    "precision": score_summary(1, 1),
                    "negative_predictive_value": score_summary(1, 1),
                    "f1_percent": 100.0,
                },
            },
        }

        markdown = render_markdown_report(report)

        self.assertIn("does not measure diagnostic accuracy", markdown)
        self.assertIn("95% CI", markdown)
        self.assertIn("Sensitivity/recall", markdown)
        self.assertIn("`" + "a" * 64 + "`", markdown)


if __name__ == "__main__":
    unittest.main()
