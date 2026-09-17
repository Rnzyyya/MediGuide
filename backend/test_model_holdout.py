import unittest

from evaluate_model_holdout import (
    calibration_error,
    classification_metrics,
    evaluate_holdout,
)


class ModelHoldoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = evaluate_holdout()

    def test_metrics_include_macro_scores(self):
        metrics = classification_metrics(["a", "a", "b"], ["a", "b", "b"])
        self.assertEqual(metrics["accuracy"], 0.6667)
        self.assertEqual(metrics["labels_scored"], 2)
        self.assertIn("macro_f1", metrics)

    def test_calibration_error_detects_overconfidence(self):
        calibrated = calibration_error([0.8, 0.8], [True, True])
        overconfident = calibration_error([0.8, 0.8], [False, False])
        self.assertLess(calibrated, overconfident)
        with self.assertRaises(ValueError):
            calibration_error([], [])

    def test_holdout_is_not_read_during_training(self):
        self.assertEqual(self.report["source_rows"], 80)
        self.assertEqual(self.report["direct_supplemental_training_examples"], 0)
        self.assertGreater(self.report["evaluated_rows"], 0)
        self.assertEqual(
            self.report["source_rows"],
            self.report["evaluated_rows"] + self.report["excluded_exact_generated_text_overlaps"],
        )

    def test_report_has_disease_category_language_and_calibration_results(self):
        self.assertIn("macro_f1", self.report["disease_classification"])
        self.assertIn("expected_calibration_error", self.report["disease_classification"])
        self.assertIn("macro_f1", self.report["broad_category_classification"])
        self.assertEqual(set(self.report["by_language"]), {"en", "fil", "taglish"})

    def test_pending_specialist_review_blocks_final_claims(self):
        self.assertEqual(self.report["review_status"], {"pending-specialist-review": 80})
        self.assertFalse(self.report["eligible_for_final_claims"])
        self.assertIn("not independent clinical or diagnostic accuracy", self.report["interpretation"])

    def test_committed_dataset_and_reported_baseline_are_reproducible(self):
        self.assertEqual(
            self.report["holdout_sha256"],
            "b12ae704284f6d92ffb3700e074275ec74483a053acdd88bb3f2049a6722fcb6",
        )
        self.assertEqual(self.report["excluded_exact_generated_text_overlaps"], 0)
        self.assertEqual(self.report["disease_classification"]["accuracy"], 0.1625)
        self.assertEqual(self.report["disease_classification"]["macro_f1"], 0.0976)
        self.assertEqual(self.report["broad_category_classification"]["accuracy"], 0.5)
        self.assertEqual(self.report["broad_category_classification"]["macro_f1"], 0.337)


if __name__ == "__main__":
    unittest.main()
