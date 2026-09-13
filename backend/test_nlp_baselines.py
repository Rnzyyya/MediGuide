import unittest

from evaluate_nlp_baselines import (
    BASELINE_NAMES,
    benchmark_fingerprint,
    evaluate_baselines,
    model_category_from_intent,
)


class NlpBaselineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = evaluate_baselines()

    def test_maps_internal_model_labels_to_nondiagnostic_categories(self):
        examples = {
            "fracture of the hand": "injury",
            "carpal tunnel syndrome": "nerve",
            "chronic back pain": "spine",
            "osteoporosis": "bone",
            "muscle spasm": "muscle",
            "rheumatoid arthritis": "joint",
        }
        for intent, expected in examples.items():
            with self.subTest(intent=intent):
                self.assertEqual(model_category_from_intent(intent), expected)

    def test_reports_all_three_named_baselines_and_fixed_case_set(self):
        self.assertEqual(tuple(self.report["results"]), BASELINE_NAMES)
        self.assertEqual(self.report["benchmark_cases"], 103)
        self.assertEqual(len(self.report["benchmark_sha256"]), 64)
        self.assertEqual(self.report["benchmark_sha256"], benchmark_fingerprint())

    def test_rule_and_deployed_paths_cover_current_regressions(self):
        for name in ("rule_only", "deployed_hybrid"):
            with self.subTest(name=name):
                result = self.report["results"][name]
                self.assertEqual(result["combined_exact_match"]["correct"], 103)
                self.assertEqual(result["combined_exact_match"]["rate"], 1.0)

    def test_model_only_limitations_are_visible(self):
        model = self.report["results"]["model_only"]
        self.assertEqual(model["routing_accuracy"]["correct"], 37)
        self.assertEqual(model["routing_accuracy"]["rate"], 0.771)
        self.assertEqual(model["out_of_scope_rejection"]["correct"], 0)
        self.assertEqual(model["emergency_recall"]["correct"], 0)
        self.assertEqual(model["urgent_warning_recall"]["correct"], 0)
        self.assertIn("no rejection or warning rules", self.report["definitions"]["model_only"])

    def test_report_does_not_claim_diagnostic_accuracy(self):
        self.assertIn("not clinical or diagnostic accuracy", self.report["interpretation"])


if __name__ == "__main__":
    unittest.main()
