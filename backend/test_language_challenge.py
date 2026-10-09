import copy
import json
import unittest
from unittest.mock import Mock

from evaluate_language_challenge import DEFAULT_CASES, audit_development_overlap, evaluate_challenge, validate_challenge
from chat_text import general_emergency, laterality
from nlp_engine import mediguide_nlp
from app import process_message


class LanguageChallengeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = json.loads(DEFAULT_CASES.read_text(encoding="utf-8"))

    def test_challenge_passes_backend_and_fallback_without_changing_its_labels(self):
        before = copy.deepcopy(self.payload)
        report = evaluate_challenge(self.payload)
        self.assertEqual(report["challenge_sha256"], "90aafd687a94b6afa9bcdbba2c7e5106a4e12ec905f74cf9499b9299dea208e7")
        for cohorts in report["engines"].values():
            self.assertEqual(set(cohorts), {"english", "filipino", "taglish"})
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 10)
                self.assertEqual(result["passed_turns"], 12)
                self.assertEqual(result["failures"], [])
        self.assertEqual(self.payload, before)

    def test_challenge_has_no_normalized_exact_development_overlap(self):
        self.assertEqual(audit_development_overlap(self.payload)["normalized_exact_matches"], [])

    def test_invalid_metadata_and_expectations_fail_before_any_inference(self):
        invalid = []
        for update in ({"authorship": "clinician-reviewed"}, {"version": True}, {"unexpected": True}):
            payload = copy.deepcopy(self.payload)
            payload.update(update)
            invalid.append(payload)
        for mutation in (
            lambda p: p["cohorts"].pop(),
            lambda p: p["cohorts"][0]["cases"].pop(),
            lambda p: p["cohorts"][0]["cases"][0].update(scenario="typo"),
            lambda p: p["cohorts"][1].update(input_language="english"),
            lambda p: p["cohorts"][1]["cases"][0].update(name=p["cohorts"][0]["cases"][0]["name"]),
            lambda p: p["cohorts"][0]["cases"][0]["turns"][0].pop("language"),
            lambda p: p["cohorts"][0]["cases"][0]["turns"][0].update(emergency="false"),
            lambda p: p["cohorts"][0]["cases"][0]["turns"][0].update(stgae="GUIDANCE"),
        ):
            payload = copy.deepcopy(self.payload)
            mutation(payload)
            invalid.append(payload)
        for payload in invalid:
            processor, runner = Mock(), Mock()
            with self.assertRaises(ValueError):
                evaluate_challenge(payload, backend_processor=processor, fallback_runner=runner)
            processor.assert_not_called()
            runner.assert_not_called()

    def test_incomplete_fallback_results_fail_closed(self):
        with self.assertRaises(ValueError):
            evaluate_challenge(self.payload, engines=("fallback",), fallback_runner=lambda _: [])

    def test_fallback_latency_is_not_the_python_replay_latency(self):
        rows = [[{"state": {}, "processing_latency_ms": 7.5} for _ in case["turns"]]
                for cohort in self.payload["cohorts"] for case in cohort["cases"]]
        report = evaluate_challenge(self.payload, engines=("fallback",), fallback_runner=lambda _: rows)
        for result in report["engines"]["fallback"].values():
            self.assertEqual(result["processing_latency_median_ms"], 7.5)
            self.assertGreater(len(result["failures"]), 0)

    def test_duration_counts_are_not_bilateral_body_parts(self):
        for unit in ("araw", "linggo", "buwan", "taon", "oras", "minuto", "beses"):
            self.assertEqual(laterality(f"Kanang tuhod ko dalawang {unit} na masakit"), "right")
            self.assertIsNone(laterality(f"Masakit tuhod ko dalawang {unit} na"))
        self.assertEqual(laterality("Masakit dalawang tuhod ko"), "both")

    def test_new_pain_forms_are_negation_aware_and_vague_parts_need_clarification(self):
        for text in ("My knee is not hurting", "Hindi sakit ang tuhod ko", "My shoulder feels odd", "Kakaiba ang tuhod ko"):
            self.assertEqual(process_message(text, None)["state"]["stage"], "ASK_SYMPTOMS", text)

    def test_new_warnings_are_ordered_negation_aware_and_bounded(self):
        for chest in ("may sakit sa dibdib", "pananakit sa dibdib", "masakit chest ko"):
            self.assertTrue(general_emergency(f"{chest} at nahihirapan akong huminga"))
            self.assertTrue(general_emergency(f"nahihirapan akong huminga at {chest}"))
        self.assertFalse(general_emergency("Walang sakit sa dibdib at hindi ako hirap huminga"))
        self.assertFalse(general_emergency(f"May sakit sa dibdib {'x' * 100} nahihirapan akong huminga"))
        self.assertEqual(mediguide_nlp.check_emergency("May butong nakalabas sa binti"), "EMERGENCY")
        self.assertNotEqual(mediguide_nlp.check_emergency("Walang butong nakalabas sa binti"), "EMERGENCY")
        self.assertNotEqual(mediguide_nlp.check_emergency("No bone is sticking out of my leg"), "EMERGENCY")
        self.assertEqual(mediguide_nlp.check_emergency("Walang butong nakalabas. May chest pain at trouble breathing"), "EMERGENCY")


if __name__ == "__main__":
    unittest.main()
