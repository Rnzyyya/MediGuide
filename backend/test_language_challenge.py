import copy
import json
import unittest
from unittest.mock import Mock

from evaluate_language_challenge import DEFAULT_CASES, audit_development_overlap, evaluate_challenge, validate_challenge
from chat_text import general_emergency, laterality, detail_conflicts, denied_onset, has_separate_details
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

    def test_multiturn_challenge_both_engines_and_frozen_expectations(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_multiturn_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "0ac5b4af3759477f7666398fdc580ff973b0a6160aee5ccd99cad37e1231c1f4")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 6)
                self.assertEqual(result["passed_turns"], 16)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        payload["version"] = 1
        with self.assertRaises(ValueError):
            validate_challenge(payload)

    def test_detail_challenge_both_engines_and_frozen_expectations(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_detail_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "e6b06c44bdb61609e8db01325c287d0ec9c0fee2ba4355a05f0ce2cf3b5e2ced")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 4)
                self.assertEqual(result["passed_turns"], 8)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        for version in (1, 2, 4, True):
            payload["version"] = version
            with self.assertRaises(ValueError):
                validate_challenge(payload)

    def test_onset_denial_scope_and_affirmed_details(self):
        for text in ("not today", "hindi kahapon", "not one month ago", "hindi apat na araw"):
            self.assertTrue(denied_onset(text))
        for text in ("I cannot remember when it started", "Hindi ko alam kung kailan nagsimula", "not painful today"):
            self.assertFalse(denied_onset(text))
        state = process_message("My left elbow hurts 4/10 for one month", None)["state"]
        corrected = process_message("Correction: four days, not one month", state)["state"]
        self.assertEqual(corrected["duration"], "days")
        self.assertEqual(corrected["severity"], "moderate")

    def test_body_focus_language_budget_and_no_assumed_symptom(self):
        text = "My left knee hurts 2/10 for four days; right shoulder pain 6/10 for a month"
        self.assertTrue(has_separate_details(text))
        self.assertFalse(has_separate_details("same 4/10 and 4 / 10 for four days"))
        initial = process_message(text, None)["state"]
        self.assertTrue(initial["focus_required"])
        switched = process_message("Reply in Filipino please", initial)["state"]
        self.assertTrue(switched["focus_required"])
        self.assertNotIn("focus_clarifications", switched)
        self.assertEqual(switched["original_message"], initial["original_message"])
        selected = process_message("Knee", switched)["state"]
        self.assertEqual(selected["stage"], "ASK_SYMPTOMS")
        for field in ("severity", "duration", "focus_required"):
            self.assertNotIn(field, selected)
        self.assertEqual(selected["affected_body_parts"], ["knee"])
        unclear = process_message("not sure", initial)["state"]
        self.assertEqual(unclear["focus_clarifications"], 1)
        malformed_counter = process_message("not sure", {**initial, "focus_clarifications": True})["state"]
        self.assertEqual(malformed_counter["focus_clarifications"], 1)
        self.assertTrue(malformed_counter["focus_required"])
        exhausted = process_message("not sure", unclear)["state"]
        self.assertNotIn("focus_required", exhausted)
        self.assertNotIn("original_message", exhausted)

    def test_focus_emergency_precedence_and_safety_screen_reset(self):
        text = "My left knee hurts 2/10 for four days; right shoulder pain 6/10 for a month"
        state = process_message(text, None)["state"]
        self.assertTrue(process_message("I cannot breathe", state)["is_emergency"])
        self.assertTrue(process_message(text + ". I cannot breathe", None)["is_emergency"])
        selected = process_message("My wrist is numb 4/10 for four days", {**state, "safety_screened": "nerve"})
        self.assertEqual(selected["state"]["stage"], "ASK_SAFETY")

    def test_anaphoric_hurts_requires_anatomical_context_and_is_not_inferred_from_denial(self):
        self.assertFalse(mediguide_nlp.has_orthopedic_signal(mediguide_nlp._normalize_for_model("it hurts")))
        self.assertEqual(process_message("My knee: it hurts 4/10 for four days", None)["state"]["stage"], "GUIDANCE")
        self.assertEqual(process_message("My knee: it is not hurting", None)["state"]["stage"], "ASK_SYMPTOMS")

    def test_conflicts_not_sequential_updates_and_non_anatomical_side(self):
        for text in ("2/10, not 6/10", "Previously 8/10, now 4/10", "4/10 or 4/10", "4 / 10 or 4/10"):
            self.assertFalse(detail_conflicts(text)["severity"])
        self.assertTrue(detail_conflicts("4/10 or 4/10 or 8/10")["severity"])
        self.assertTrue(detail_conflicts("mild or severe")["severity"])
        self.assertTrue(detail_conflicts("today or a month ago")["duration"])
        self.assertIsNone(laterality("which score is right"))
        self.assertEqual(laterality("right now my left knee hurts"), "left")

    def test_repeated_conflicts_are_bounded_and_correctable(self):
        for conflict, field, answer in (("4/10 or 8/10", "severity", "2/10, not 8/10"),
                                        ("today or a month ago", "duration", "four days")):
            result = process_message("My left knee hurts 4/10 for four days", None)
            result = process_message(conflict, result["state"])
            self.assertEqual(result["state"]["stage"], "ASK_SEVERITY" if field == "severity" else "ASK_DURATION")
            original = result["state"]["original_message"]
            result = process_message(conflict, result["state"])
            self.assertEqual(result["state"]["original_message"], original)
            result = process_message(conflict, result["state"])
            self.assertEqual(result["state"]["stage"], "GUIDANCE")
            self.assertTrue(result["state"][f"{field}_uncertain"])
            self.assertNotIn(field, result["state"])
            result = process_message(answer, result["state"])
            self.assertEqual(result["state"]["stage"], "GUIDANCE")
            self.assertNotIn(f"{field}_uncertain", result["state"])
            self.assertEqual(result["state"]["side"], "left")

    def test_emergency_precedes_conflicting_details(self):
        state = process_message("My knee hurts 4/10 for four days", None)["state"]
        result = process_message("4/10 or 8/10. Chest pain with trouble breathing", state)
        self.assertTrue(result["is_emergency"])

    def test_initial_conflicting_score_preserves_complaint_and_onset(self):
        result = process_message("My left knee hurts 4/10 or 8/10 for four days", None)
        self.assertEqual(result["state"]["stage"], "ASK_SEVERITY")
        self.assertNotIn("severity", result["state"])
        self.assertEqual(result["state"]["duration"], "days")
        result = process_message("4/10", result["state"])
        self.assertEqual(result["state"]["stage"], "GUIDANCE")
        self.assertEqual(result["state"]["affected_body_parts"], ["knee"])
        self.assertEqual(result["state"]["side"], "left")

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
