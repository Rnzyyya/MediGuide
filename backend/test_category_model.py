import unittest

from evaluate_category_model import (
    FROZEN_BASELINE,
    build_category_training_examples,
    evaluate_category_model,
)


class CategoryModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = evaluate_category_model()

    def test_training_set_has_all_six_categories_without_disease_name_shortcuts(self):
        examples, audit = build_category_training_examples()
        self.assertEqual(
            set(audit["category_counts"]),
            {"bone", "injury", "joint", "muscle", "nerve", "spine"},
        )
        self.assertEqual(audit["training_examples"], len(examples))
        self.assertGreater(audit["disease_name_examples_excluded"], 0)
        self.assertGreater(audit["ambiguous_texts_excluded"], 0)

    def test_holdout_is_unchanged_and_not_used_as_training_text(self):
        self.assertEqual(self.report["holdout_sha256"], FROZEN_BASELINE["holdout_sha256"])
        self.assertEqual(self.report["source_rows"], 80)
        self.assertEqual(
            self.report["source_rows"],
            self.report["evaluated_rows"] + self.report["excluded_exact_training_overlaps"],
        )

    def test_report_compares_accuracy_and_macro_f1_to_frozen_baseline(self):
        self.assertEqual(self.report["metrics"]["accuracy"], 0.5)
        self.assertEqual(self.report["metrics"]["macro_f1"], 0.3569)
        comparison = self.report["change_from_frozen_baseline"]
        self.assertEqual(comparison["accuracy_points"], 0.0)
        self.assertEqual(comparison["macro_f1_points"], 0.0199)
        self.assertFalse(comparison["beats_both_frozen_metrics"])

    def test_language_results_cover_the_three_supported_groups(self):
        self.assertEqual(set(self.report["by_language"]), {"en", "fil", "taglish"})
        self.assertEqual(sum(group["cases"] for group in self.report["by_language"].values()), self.report["evaluated_rows"])

    def test_experiment_cannot_authorize_production_or_final_claims(self):
        self.assertFalse(self.report["recommended_for_production"])
        self.assertFalse(self.report["eligible_for_final_claims"])
        self.assertIn("production model is not changed", self.report["interpretation"])


if __name__ == "__main__":
    unittest.main()
