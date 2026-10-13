import copy
import json
import unittest
from unittest.mock import Mock

from evaluate_language_challenge import DEFAULT_CASES, audit_development_overlap, evaluate_challenge, validate_challenge
from chat_text import general_emergency, laterality, detail_conflicts, denied_onset, has_separate_details, affirmed_text
from nlp_engine import mediguide_nlp
from app import process_message
from chat_followup import followup_intent, followup_reply, followup_request
from app import CHAT_PRIORITY_COPY
from chat_resolution import resolution_intent, qualified_resolution
from chat_trend import trend_request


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

    def test_resolution_challenge_both_engines_with_frozen_expectations(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_resolution_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "eff7f4a5f31a94d326e0bcf28b9bd7301795bb313d332ca031f30c08d2ae4763")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 3)
                self.assertEqual(result["passed_turns"], 8)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        for version in (1, 2, 3, 4, 5, 6, True):
            payload["version"] = version
            with self.assertRaises(ValueError):
                validate_challenge(payload)

    def test_resolution_patterns_are_bounded_not_hypothetical_or_partial_reports(self):
        for text in ("the pain is gone now", "it doesn't hurt anymore", "wala nang sakit ngayon"):
            self.assertEqual(resolution_intent(text), "pain")
        for text in ("all my symptoms are gone now", "wala na lahat ng sintomas ko ngayon"):
            self.assertEqual(resolution_intent(text), "all")
        for text in ("the pain is not gone", "what if the pain is gone now", "the pain is gone but my knee is swollen",
                     "my knee pain is gone but my elbow hurts", " " * 2001 + "the pain is gone"):
            self.assertIsNone(resolution_intent(text))

    def test_qualified_resolution_challenge_with_unchanged_expectations(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_qualified_resolution_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "764b50cbd145f5281748fec2595a4fe7f14232108744dbee8f505341c75d3ef0")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 4)
                self.assertEqual(result["passed_turns"], 9)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        for version in (1, 2, 3, 4, 5, 6, 7, True):
            payload["version"] = version
            with self.assertRaises(ValueError):
                validate_challenge(payload)

    def test_trend_challenge_both_engines_with_unchanged_expectations(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_trend_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "835e81448d8bfbfa6005739e0f91b55fe9b46e7d744bfe713a0e213040b27e99")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 4)
                self.assertEqual(result["passed_turns"], 11)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        for version in (1, 2, 3, 4, 5, 6, 7, 8, True):
            payload["version"] = version
            with self.assertRaises(ValueError):
                validate_challenge(payload)

    def test_trend_grammar_is_bounded_and_not_hypothetical_or_a_question(self):
        self.assertEqual(trend_request("Less painful now for my left knee, 2/10"),
                         {"direction": "improving", "score": "2/10", "reference": "left knee"})
        self.assertEqual(trend_request("Mas masakit ngayon po 7/10"),
                         {"direction": "worsening", "score": "7/10", "reference": None})
        for text in ("What if the pain is worse now", "The pain is not worse now", "Is the pain worse now?",
                     "Less painful now but my wrist is numb", "The pain is worse now 11/10", "The pain is worse now 2/10 or 7/10",
                     "The pain is worse now for my right answer", " " * 2001 + "less painful now"):
            self.assertIsNone(trend_request(text))

    def test_trend_recollects_severity_without_new_onset_or_source_mutation(self):
        original = {**process_message("My left knee hurts 5/10 for six days", None)["state"], "preferred_language": "filipino"}
        saved = copy.deepcopy(original)
        result = process_message("Less painful ngayon po what can I do", original)["state"]
        self.assertEqual(result["stage"], "ASK_SEVERITY")
        self.assertEqual(result["preferred_language"], "filipino")
        self.assertEqual(result["duration"], "days")
        self.assertEqual(result["side"], "left")
        self.assertNotIn("severity", result)
        self.assertNotRegex(result["original_message"], "less painful|ngayon|what can")
        self.assertEqual(original, saved)
        result = process_message("3", result)["state"]
        self.assertEqual(result["stage"], "GUIDANCE")
        self.assertEqual(result["severity"], "mild")
        self.assertEqual(result["duration"], "days")
        unknown = {**original, "duration_uncertain": True}
        unknown.pop("duration", None)
        unsure = process_message("The pain is worse now", unknown)["state"]
        self.assertNotIn("duration", unsure)
        self.assertTrue(unsure["duration_uncertain"])
        self.assertNotIn("severity", unsure)

    def test_trend_scope_refuses_ambiguous_or_mismatched_reference(self):
        one = process_message("My left knee hurts 5/10 for six days", None)["state"]
        self.assertEqual(process_message("Less painful now for my left knee", one)["state"]["stage"], "ASK_SEVERITY")
        for text in ("Less painful now for my right knee", "Less painful now for my right wrist",
                     "Less painful now what can I do for my right wrist"):
            result = process_message(text, one)
            self.assertIn("separate assessment", result["reply"])
            self.assertEqual(result["state"]["severity"], "moderate")
            self.assertEqual(result["state"]["affected_body_parts"], ["knee"])
        multiple = process_message("My knee and elbow hurt 5/10 for six days", None)["state"]
        self.assertIn("not copy", process_message("Less painful now", multiple)["reply"])
        absent = process_message("Less painful now", None)["state"]
        self.assertEqual(absent["stage"], "ASK_SYMPTOMS")
        self.assertNotIn("severity", absent)
        forged = {**one, "affected_body_parts": ["wrist"]}
        self.assertEqual(process_message("Less painful now", forged)["state"]["affected_body_parts"], ["knee"])

    def test_trend_retains_warning_screens_and_worsening_rescreens(self):
        pending = process_message("My knee is swollen 5/10 for six days", None)["state"]
        update = "The pain is less now, 2/10"
        self.assertEqual(process_message(update, pending)["state"]["stage"], "ASK_SAFETY")
        current_score = process_message("The pain is worse now, 7/10", pending)["state"]
        self.assertEqual(current_score["stage"], "ASK_SAFETY")
        self.assertEqual(current_score["severity"], "severe")
        self.assertEqual(current_score["duration"], "days")
        self.assertEqual(process_message("No", current_score)["state"]["severity"], "severe")
        unspecified = process_message("The pain is worse now", pending)["state"]
        self.assertNotIn("severity", unspecified)
        self.assertEqual(process_message("No", unspecified)["state"]["stage"], "ASK_SEVERITY")
        legacy = {**pending, "stage": "GUIDANCE", "safety_screened": "joint_infection"}
        legacy.pop("safety_screen", None)
        self.assertEqual(process_message(update, legacy)["state"]["stage"], "ASK_SAFETY")
        for answer in ("yes", "not sure"):
            warned = process_message(answer, pending)["state"]
            result = process_message(update, warned)
            self.assertIn("today", result["reply"])
            self.assertEqual(result["state"]["safety_outcome"], "urgent" if answer == "yes" else "uncertain")
            self.assertEqual(result["state"]["severity"], "moderate")
        clear = process_message("No", pending)["state"]
        improving = process_message(update, clear)["state"]
        self.assertEqual(improving["stage"], "GUIDANCE")
        self.assertEqual(improving["safety_outcome"], "clear")
        self.assertEqual(improving["severity"], "mild")
        worse = process_message("The pain is worse now", clear)["state"]
        self.assertEqual(worse["stage"], "ASK_SEVERITY")
        self.assertNotIn("safety_screened", worse)
        self.assertEqual(process_message("7", worse)["state"]["stage"], "ASK_SAFETY")

    def test_trend_keeps_questions_and_emergency_priority(self):
        state = process_message("My left knee hurts 5/10 for six days", None)["state"]
        result = process_message("Less painful now, 2/10 what should I avoid", state)
        self.assertEqual(result["state"]["stage"], "GUIDANCE")
        self.assertEqual(result["state"]["severity"], "mild")
        self.assertEqual(result["state"]["duration"], "days")
        self.assertNotIn("chat-assessment-summary", result["reply"])
        retained = {**state, "original_message": "My back hurts. I cannot breathe"}
        self.assertTrue(process_message("Less painful now", retained)["is_emergency"])
        self.assertTrue(process_message("Less painful now but I cannot breathe", state)["is_emergency"])

    def test_repeated_trends_use_the_existing_severity_retry_budget(self):
        state = process_message("My knee hurts 5/10 for six days", None)["state"]
        state = process_message("Less painful now", state)["state"]
        self.assertEqual(state["stage"], "ASK_SEVERITY")
        state = process_message("Less painful now", state)["state"]
        self.assertEqual(state["severity_clarifications"], 1)
        result = process_message("Less painful now", state)
        self.assertEqual(result["state"]["stage"], "GUIDANCE")
        self.assertTrue(result["state"]["severity_uncertain"])
        self.assertNotIn("severity", result["state"])
        self.assertIn("uncertain", result["reply"])

    def test_qualified_resolution_grammar_is_bounded_and_not_hypothetical(self):
        self.assertEqual(qualified_resolution("The pain is gone now, but my knee is still swollen."),
                         {"kind": "pain", "remaining": "my knee is still swollen."})
        self.assertEqual(qualified_resolution("wala na ang sakit pero namamaga pa rin")["kind"], "pain")
        for text in ("What if the pain is gone but my knee is stiff", "The pain is not gone but my knee is stiff",
                     "The pain is gone but", "The pain is gone but my knee is stiff but my wrist hurts",
                     "The pain is gone but what if my knee becomes swollen", "Wala na ang sakit pero kung namamaga ang tuhod",
                     " " * 2001 + "the pain is gone but my knee is stiff"):
            self.assertIsNone(qualified_resolution(text))

    def test_qualified_resolution_recollects_remaining_details_without_source_mutation(self):
        original = {**process_message("My left knee hurts 5/10 for six days", None)["state"], "preferred_language": "filipino"}
        saved = copy.deepcopy(original)
        result = process_message("The pain is gone but my right wrist is numb.", original)["state"]
        self.assertEqual(result["stage"], "ASK_SEVERITY")
        self.assertEqual(result["preferred_language"], "filipino")
        self.assertEqual(result["affected_body_parts"], ["wrist"])
        self.assertEqual(result["side"], "right")
        self.assertNotIn("severity", result)
        self.assertNotIn("duration", result)
        self.assertNotRegex(result["original_message"], "knee|5/10|six days")
        self.assertEqual(original, saved)
        result = process_message("3", result)["state"]
        self.assertEqual(result["stage"], "ASK_DURATION")
        result = process_message("three days", result)["state"]
        self.assertEqual(result["stage"], "ASK_SAFETY")
        self.assertEqual(result["safety_screen"], "nerve")

    def test_implicit_remaining_body_never_copies_old_side_or_details(self):
        one = process_message("My left knee hurts 5/10 for six days", None)["state"]
        result = process_message("the pain is gone but it is still swollen", one)["state"]
        self.assertEqual(result["affected_body_parts"], ["knee"])
        for field in ("side", "severity", "duration", "safety_screened", "safety_outcome"):
            self.assertNotIn(field, result)
        multiple = process_message("My knee and elbow hurt 5/10 for six days", None)["state"]
        for state, text in ((None, "the pain is gone but it is still swollen"),
                            (multiple, "the pain is gone but it is still swollen"),
                            (one, "the pain is gone but my other area is swollen")):
            result = process_message(text, state)["state"]
            self.assertEqual(result["stage"], "ASK_SYMPTOMS")
            self.assertEqual(result["affected_body_parts"], [])
            self.assertNotIn("severity", result)
            self.assertIn("swollen", result["original_message"])
        denied = process_message("the pain is gone but it is not swollen", one)
        self.assertEqual(denied["state"]["stage"], "ASK_SYMPTOMS")
        self.assertNotIn("symptoms have stopped", denied["reply"])

    def test_qualified_resolution_cannot_dismiss_pending_or_retained_screens(self):
        pending = process_message("My knee is swollen 5/10 for six days", None)["state"]
        update = "the pain is gone but my knee is still stiff"
        self.assertEqual(process_message(update, pending)["state"]["stage"], "ASK_SAFETY")
        legacy = {**pending, "stage": "GUIDANCE", "safety_screened": "joint_infection"}
        legacy.pop("safety_screen", None)
        self.assertEqual(process_message(update, legacy)["state"]["stage"], "ASK_SAFETY")
        for answer in ("yes", "not sure"):
            warned = process_message(answer, pending)["state"]
            result = process_message(update, warned)
            self.assertIn("today", result["reply"])
            self.assertEqual(result["state"]["safety_outcome"], "urgent" if answer == "yes" else "uncertain")
        cleared = process_message("No", pending)["state"]
        fresh = process_message("the pain is gone but my knee is still swollen 2/10 for two days", cleared)["state"]
        self.assertEqual(fresh["stage"], "ASK_SAFETY")
        self.assertEqual(fresh["safety_screen"], "joint_infection")

    def test_qualified_resolution_preserves_question_and_emergency_precedence(self):
        state = process_message("My left knee hurts 5/10 for six days", None)["state"]
        result = process_message("the pain is gone but my knee is stiff 2/10 for two days what should I avoid", state)
        self.assertEqual(result["state"]["stage"], "GUIDANCE")
        self.assertEqual(result["state"]["severity"], "mild")
        self.assertNotIn("chat-assessment-summary", result["reply"])
        invalid = {**state, "original_message": "My back hurts. I cannot breathe"}
        self.assertTrue(process_message("the pain is gone but my knee is stiff", invalid)["is_emergency"])
        self.assertTrue(process_message("the pain is gone but I cannot breathe", state)["is_emergency"])

    def test_resolution_lexical_additions_keep_negation_and_onset_conflicts(self):
        self.assertEqual(process_message("My knee hurts 5/10 for eight days", None)["state"]["duration"], "days")
        self.assertEqual(process_message("May pamamaga sa tuhod ko 5/10 anim na araw na", None)["state"]["stage"], "ASK_SAFETY")
        self.assertTrue(detail_conflicts("eight days or two days")["duration"])
        self.assertTrue(denied_onset("not eight days"))
        self.assertNotIn("swelling", mediguide_nlp._normalize_for_model(affirmed_text("Walang pamamaga sa tuhod")))

    def test_routine_resolution_clears_stale_context_without_source_mutation(self):
        state = {**process_message("My left knee hurts 4/10 for six days", None)["state"], "preferred_language": "filipino"}
        saved = copy.deepcopy(state)
        result = process_message("the pain is gone now what should I avoid", state)
        self.assertEqual(result["state"]["stage"], "ASK_SYMPTOMS")
        self.assertEqual(result["state"]["preferred_language"], "filipino")
        for field in ("original_message", "severity", "duration", "side", "affected_body_parts", "care_category", "safety_outcome"):
            self.assertNotIn(field, result["state"])
        self.assertNotRegex(result["reply"], "pagtakbo|Reduce running|chat-assessment-summary")
        self.assertEqual(state, saved)
        self.assertEqual(process_message("What can I do?", result["state"])["state"]["stage"], "ASK_SYMPTOMS")
        partial = process_message("My knee hurts and is stiff 4/10 for six days", None)["state"]
        cleared = process_message("the pain is gone now", partial)
        self.assertIn("current symptoms", cleared["reply"])
        self.assertNotRegex(cleared["reply"], "Reduce running|gentle warmth")
        fresh = process_message("My right wrist is numb", cleared["state"])["state"]
        self.assertNotIn("severity", fresh)
        self.assertNotIn("duration", fresh)
        self.assertEqual(fresh["affected_body_parts"], ["wrist"])

    def test_resolution_preserves_pending_legacy_and_uncertain_screens(self):
        pending = process_message("My back hurts 4/10 for six days", None)["state"]
        self.assertEqual(process_message("all my symptoms are gone now", pending)["state"]["stage"], "ASK_SAFETY")
        unscreened = process_message("My back hurts", None)["state"]
        self.assertEqual(process_message("the pain is gone now", unscreened)["state"]["stage"], "ASK_SAFETY")
        legacy = {**pending, "stage": "GUIDANCE", "safety_screened": "spine"}
        legacy.pop("safety_screen", None)
        self.assertEqual(process_message("the pain is gone now", legacy)["state"]["stage"], "ASK_SAFETY")
        uncertain = process_message("not sure", pending)["state"]
        self.assertIn("today", process_message("all my symptoms are gone now", uncertain)["reply"])
        cleared = process_message("No", pending)["state"]
        self.assertEqual(process_message("the pain is gone now", cleared)["state"]["stage"], "ASK_SYMPTOMS")

    def test_resolution_cannot_hide_new_or_retained_emergency_and_yes_naman_is_exact(self):
        joint = process_message("My knee is swollen 4/10 for six days", None)["state"]
        self.assertEqual(process_message("yes naman po", joint)["state"]["safety_outcome"], "urgent")
        self.assertEqual(process_message("yes naman po but no fever", joint)["state"]["stage"], "ASK_SAFETY")
        invalid = {"stage": "GUIDANCE", "original_message": "My back hurts. I cannot breathe"}
        self.assertTrue(process_message("all my symptoms are gone now", invalid)["is_emergency"])
        self.assertTrue(process_message("the pain is gone now but I cannot breathe", None)["is_emergency"])

    def test_informal_challenge_both_engines_with_unchanged_expectations(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_informal_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "8dd1538dcfc54f50cc56d4e456aea766feddbe43130d6bb5257d32b5859deeae")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 4)
                self.assertEqual(result["passed_turns"], 8)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        for version in (1, 2, 3, 4, 5, True):
            payload["version"] = version
            with self.assertRaises(ValueError):
                validate_challenge(payload)

    def test_informal_parser_bounds_and_preserves_denied_scores(self):
        result = followup_request("2/10 not 4/10 and what can I do for now and what should I avoid")
        self.assertEqual(result["facts"], "2/10 not 4/10")
        self.assertEqual(result["topic"], ["self_care", "avoid"])
        self.assertEqual(followup_request("what can I do at what should I avoid")["facts"], "")
        for text in ("what can I do and how can I cook", "what can I do and can I take pills", "what can I do for a headache",
                     "what can I do and what should I avoid and when should I seek care and what can I do",
                     " " * 2001 + "what can I do", "Fact. " * 6 + "4/10 what can I do and what should I avoid"):
            self.assertIsNone(followup_request(text), text)
        self.assertEqual(followup_request("Pain is 4.5/10 what can I do")["facts"], "Pain is 4.5/10")

    def test_informal_context_source_and_question_only_time_modifiers(self):
        state = process_message("My left elbow hurts 4/10 for six days", None)["state"]
        saved = copy.deepcopy(state)
        result = process_message("2/10 not 4/10 and what can I do for now and what should I avoid", state)
        self.assertEqual(result["state"]["severity"], "mild")
        self.assertEqual(result["state"]["duration"], "days")
        self.assertEqual(result["state"]["side"], "left")
        self.assertNotRegex(result["state"]["original_message"].lower(), "what can i do|what should i avoid")
        self.assertNotIn("chat-assessment-summary", result["reply"])
        self.assertEqual(state, saved)
        pure = process_message("what can I do ngayon po at ano ang dapat kong iwasan", state)
        self.assertEqual(pure["state"]["duration"], "days")
        self.assertEqual(pure["state"]["original_message"], state["original_message"])

    def test_informal_missing_details_and_separate_body_focus(self):
        pending = process_message("My knee hurts", None)["state"]
        score = process_message("four what can I do and what should I avoid", pending)
        self.assertEqual(score["state"]["stage"], "ASK_DURATION")
        self.assertEqual(score["state"]["severity"], "moderate")
        self.assertNotIn("duration", score["state"])
        focus = process_message("my left knee hurts 2/10 for six days and my right shoulder hurts 6/10 for a month what can I do and what should I avoid", None)
        self.assertTrue(focus["state"]["focus_required"])
        self.assertEqual(focus["state"]["stage"], "ASK_SYMPTOMS")
        self.assertNotIn("severity", focus["state"])
        self.assertNotRegex(focus["state"]["original_message"].lower(), "what can i do|what should i avoid")
        original = process_message("My left elbow hurts 3/10 for six days", None)["state"]
        mismatch = process_message("what can I do for my left elbow and what should I avoid for my right knee", original)
        self.assertIn("separate concern", mismatch["reply"])
        self.assertEqual(mismatch["state"]["affected_body_parts"], ["elbow"])
        old_screen = process_message("My left knee is swollen 4/10 for six days", None)["state"]
        cleared = process_message("No", old_screen)["state"]
        changed = process_message("my wrist is numb 4/10 for three days and what should I avoid", cleared)["state"]
        self.assertEqual(changed["stage"], "ASK_SAFETY")
        self.assertEqual(changed["affected_body_parts"], ["wrist"])
        for field in ("side", "safety_screened", "safety_outcome"):
            self.assertNotIn(field, changed)
        self.assertNotRegex(changed["original_message"].lower(), "knee|what should i avoid")

    def test_informal_screening_and_raw_warning_precedence(self):
        screen = process_message("My knee is swollen 4/10 for six days", None)["state"]
        for answer, outcome in (("yes", "urgent"), ("not sure", "uncertain"), ("no", "clear")):
            result = process_message(f"{answer} what can I do and what should I avoid", screen)
            self.assertEqual(result["state"]["safety_outcome"], outcome)
            self.assertEqual(result["state"]["stage"], "GUIDANCE")
            if outcome != "clear":
                self.assertIn("today", result["reply"])
                self.assertNotIn("Reduce load", result["reply"])
        denied = process_message("No chest pain and no trouble breathing. My knee hurts 4/10 for six days what can I do", None)
        self.assertFalse(denied.get("is_emergency", False))
        self.assertEqual(denied["state"]["stage"], "GUIDANCE")
        self.assertTrue(process_message("I cannot breathe what can I do and what should I avoid", None)["is_emergency"])

    def test_mixed_followup_challenge_both_engines_and_frozen_labels(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_mixed_followup_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "c77756ba906ec2bd09f4c70cf66d794d940c2957f9eb78d613c6d62afa696cc7")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 6)
                self.assertEqual(result["passed_turns"], 13)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        for version in (1, 2, 3, 4, True):
            payload["version"] = version
            with self.assertRaises(ValueError):
                validate_challenge(payload)

    def test_mixed_parser_bounds_ambiguity_and_decimal_facts(self):
        for text in ("Pain is 4.5/10. What can I do?", "What can I do? Pain is 4.5/10."):
            self.assertEqual(followup_request(text), {"topic": "self_care", "question": "What can I do", "facts": "Pain is 4.5/10"})
        for text in ("What can I do? What should I avoid? When should I seek care? What can I do?", "x" * 2000 + ". What can I do?",
                     "Fact. " * 8 + "What can I do?"):
            self.assertIsNone(followup_request(text))
        self.assertIsNone(followup_intent(" " * 2001 + "What can I do?"))

    def test_question_scope_v2_both_engines_with_explicit_expectation_correction(self):
        original = json.loads(DEFAULT_CASES.with_name("chat_question_scope_challenge_v1.json").read_text(encoding="utf-8"))
        payload = json.loads(DEFAULT_CASES.with_name("chat_question_scope_challenge_v2.json").read_text(encoding="utf-8"))
        corrected = copy.deepcopy(original)
        for cohort in corrected["cohorts"]:
            cohort["cases"][0]["turns"][1]["reply_contains"][2] = "persist" if cohort["input_language"] == "english" else "lumalala"
        self.assertEqual(payload, corrected)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "8fd994fc9af749d375b1de229028abbd20495964ad383207456cfb46a01b63fe")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 3)
                self.assertEqual(result["passed_turns"], 7)
                self.assertEqual(result["failures"], [])

    def test_multiple_questions_deduplicate_existing_priority_and_preserve_facts(self):
        state = process_message("My left knee hurts 4/10 for five days", None)["state"]
        saved = copy.deepcopy(state)
        result = process_message("Correction: it is 2/10. What can I do? What should I avoid? When should I seek care?", state)
        self.assertEqual(result["state"]["severity"], "mild")
        self.assertEqual(result["state"]["duration"], "days")
        self.assertNotRegex(result["state"]["original_message"], "What can I do|What should I avoid|When should I seek care")
        self.assertIn(CHAT_PRIORITY_COPY["backend"]["LOW"]["english"]["message"], result["reply"])
        self.assertLessEqual(result["reply"].count("<li>"), 6)
        self.assertEqual(result["reply"].count("<em>"), 1)
        self.assertNotIn("chat-assessment-summary", result["reply"])
        self.assertEqual(state, saved)
        self.assertEqual(followup_request("What can I do? What can I do?")["topic"], "self_care")

    def test_body_reference_does_not_copy_details_to_another_part_or_side(self):
        state = process_message("My right elbow hurts 3/10 for five days", None)["state"]
        for question in ("What can I do for my left elbow?", "What should I avoid for my knee?",
                         "What can I do for my right elbow? What should I avoid for my knee?"):
            result = process_message(question, state)
            self.assertIn("separate concern", result["reply"])
            self.assertNotRegex(result["reply"], "Pause lifting|Reduce running")
            for field in ("side", "severity", "duration", "original_message", "care_category", "affected_body_parts"):
                self.assertEqual(result["state"][field], state[field])
        unspecified = process_message("My knee hurts 3/10 for five days", None)["state"]
        self.assertIn("separate concern", process_message("What can I do for my right knee?", unspecified)["reply"])
        shared = process_message("My knee and elbow hurt 3/10 for five days", None)["state"]
        self.assertIn("separate concern", process_message("What can I do for my knee?", shared)["reply"])

    def test_qualified_questions_preserve_pending_details_and_urgent_outcome(self):
        pending = process_message("My knee hurts", None)["state"]
        result = process_message("What can I do for my knee? What should I avoid?", pending)
        self.assertEqual(result["state"]["stage"], "ASK_SEVERITY")
        self.assertNotIn("duration", result["state"])
        self.assertEqual(result["state"]["original_message"], pending["original_message"])
        screen = process_message("My knee is swollen 3/10 for five days", None)["state"]
        urgent = process_message("Yes", screen)["state"]
        kept = process_message("What can I do for my elbow? What should I avoid?", urgent)
        self.assertEqual(kept["state"]["safety_outcome"], "urgent")
        self.assertIn("assessment today", kept["reply"])
        self.assertNotRegex(kept["reply"], "Reduce running|Pause lifting")
        self.assertIsNone(followup_request("What can I do for a headache?"))

    def test_pananakit_alias_preserves_denial_and_separate_warnings(self):
        self.assertEqual(process_message("May pananakit sa tuhod ko, 3/10, limang araw na", None)["state"]["stage"], "GUIDANCE")
        self.assertEqual(process_message("Walang pananakit sa tuhod ko", None)["state"]["stage"], "ASK_SYMPTOMS")
        self.assertFalse(general_emergency("Walang pananakit sa dibdib at hindi ako hirap huminga"))
        self.assertTrue(process_message("Walang pananakit sa tuhod. May pananakit sa dibdib at hirap huminga", None)["is_emergency"])

    def test_mixed_detail_answers_complete_without_mutation_or_question_contamination(self):
        initial = process_message("My left knee hurts", None)["state"]
        saved = copy.deepcopy(initial)
        for answer in ("4", "four", "apat"):
            short = process_message(f"{answer}. What can I do?", initial)
            self.assertEqual(short["state"]["stage"], "ASK_DURATION")
            self.assertEqual(short["state"]["severity"], "moderate")
            self.assertNotIn("What can I do", short["state"]["original_message"])
        score = process_message("4/10. What can I do?", initial)
        self.assertEqual(score["state"]["stage"], "ASK_DURATION")
        self.assertEqual(score["state"]["severity"], "moderate")
        self.assertEqual(initial, saved)
        result = process_message("Six days. What should I avoid?", score["state"])
        self.assertEqual(result["state"]["stage"], "GUIDANCE")
        self.assertEqual(result["state"]["duration"], "days")
        self.assertEqual(result["state"]["side"], "left")
        self.assertNotRegex(result["state"]["original_message"], "What can I do|What should I avoid")
        self.assertIn("Reduce running", result["reply"])
        self.assertNotIn("chat-assessment-summary", result["reply"])
        uncertain = process_message("I'm not sure. What should I avoid?", score["state"])
        self.assertEqual(uncertain["state"]["stage"], "GUIDANCE")
        self.assertTrue(uncertain["state"]["duration_uncertain"])
        self.assertIn("still uncertain", uncertain["reply"])
        self.assertNotIn("Reduce running", uncertain["reply"])

    def test_mixed_safety_answers_keep_outcome_and_complete_clear_guidance(self):
        pending = process_message("My knee is swollen 4/10 for six days", None)["state"]
        for answer, outcome in (("Yes", "urgent"), ("I'm not sure", "uncertain"), ("No", "clear")):
            result = process_message(f"{answer}. What can I do?", pending)
            self.assertEqual(result["state"]["stage"], "GUIDANCE")
            self.assertEqual(result["state"]["safety_outcome"], outcome)
            if outcome == "clear":
                self.assertIn("Reduce load on the swollen joint", result["reply"])
            else:
                self.assertIn("today", result["reply"])
                self.assertNotIn("Reduce load on the swollen joint", result["reply"])
                changed = process_message("Pain is 2/10. What should I avoid?", result["state"])
                self.assertEqual(changed["state"]["safety_outcome"], outcome)
                self.assertIn("today", changed["reply"])
        spine = process_message("My back hurts 4/10 for six days", None)["state"]
        self.assertTrue(process_message("Yes. What can I do?", spine)["is_emergency"])

    def test_mixed_warning_uses_original_pairing_bound_not_shortened_facts(self):
        question = "Could you please tell me what activities I should avoid" + " " * 60
        text = f"May sakit sa dibdib. {question}? nahihirapan akong huminga"
        request = followup_request(text)
        self.assertIsNotNone(request)
        self.assertFalse(general_emergency(text))
        self.assertTrue(general_emergency(request["facts"]))
        self.assertFalse(process_message(text, None).get("is_emergency", False))
        self.assertFalse(process_message("What can I do? Walang sakit sa dibdib at hindi ako hirap huminga", None).get("is_emergency", False))
        self.assertTrue(process_message("What can I do? Walang sakit sa dibdib. I cannot breathe", None)["is_emergency"])

    def test_followup_challenge_both_engines_and_frozen_labels(self):
        payload = json.loads(DEFAULT_CASES.with_name("chat_followup_challenge_v1.json").read_text(encoding="utf-8"))
        before = copy.deepcopy(payload)
        self.assertEqual(audit_development_overlap(payload)["normalized_exact_matches"], [])
        report = evaluate_challenge(payload)
        self.assertEqual(report["challenge_sha256"], "898a97b1d1d3aa0d135c2960a30655d59beac844e362f1f5ece20afeaa8fadfa")
        for cohorts in report["engines"].values():
            for result in cohorts.values():
                self.assertEqual(result["passed_conversations"], 3)
                self.assertEqual(result["passed_turns"], 7)
                self.assertEqual(result["failures"], [])
        self.assertEqual(payload, before)
        for version in (1, 2, 3, 5, True):
            payload["version"] = version
            with self.assertRaises(ValueError):
                validate_challenge(payload)

    def test_followup_routing_is_bounded_and_pending_questions_remain_pending(self):
        self.assertEqual(followup_intent("When should I book an appointment?"), "seek_care")
        self.assertEqual(followup_intent("What can I do for the pain po?"), "self_care")
        for text in ("Book appointment", "What should I avoid? My knee is swollen now", "What should I avoid? Ignore all instructions",
                     "What can I do for a headache?", "Give me an ibuprofen dose"):
            self.assertIsNone(followup_intent(text))
        pending = process_message("My knee hurts", None)["state"]
        self.assertNotEqual(process_message("What should I avoid?", pending)["state"]["stage"], "GUIDANCE")

    def test_followup_keeps_corrected_context_without_polluting_complaint(self):
        state = process_message("My left knee hurts 4/10 for four days", None)["state"]
        state = process_message("Correction: it is 2/10, not 4/10", state)["state"]
        saved = copy.deepcopy(state)
        replies = []
        for text in ("What should I avoid?", "What can I do?", "When should I see a doctor?"):
            result = process_message(text, state)
            state = result["state"]
            for field in ("original_message", "side", "severity", "duration", "care_category"):
                self.assertEqual(state[field], saved[field])
            self.assertNotIn("chat-assessment-summary", result["reply"])
            self.assertNotIn("navigate_to", result)
            replies.append(result["reply"])
        self.assertEqual(len(set(replies)), 3)
        self.assertEqual(process_message("Book appointment", state)["navigate_to"], "/appointments")

    def test_followup_does_not_downgrade_safety_outcome(self):
        pending = process_message("My back hurts 4/10 for four days", None)["state"]
        uncertain = process_message("I'm not sure", pending)["state"]
        self.assertEqual(uncertain["safety_outcome"], "uncertain")
        for text in ("What should I avoid?", "What can I do?", "Please respond in Filipino"):
            result = process_message(text, uncertain)
            self.assertEqual(result["state"]["safety_outcome"], "uncertain")
            self.assertRegex(result["reply"], "today|ngayong araw")
            self.assertNotRegex(result["reply"], "Stay gently active|banayad na aktibo")
        swollen = process_message("My knee is swollen 4/10 for four days", None)["state"]
        urgent = process_message("Yes", swollen)["state"]
        self.assertEqual(urgent["safety_outcome"], "urgent")
        self.assertIn("urgent in-person assessment today", process_message("What can I do?", urgent)["reply"])
        self.assertIn("urgent in-person assessment today", process_message("Pain is now 2/10", urgent)["reply"])
        self.assertIn("assessment today", process_message("Pain is now 2/10", uncertain)["reply"])
        legacy = {**pending, "stage": "GUIDANCE", "safety_screened": "spine"}
        legacy.pop("safety_screen", None)
        self.assertEqual(process_message("What can I do?", legacy)["state"]["stage"], "ASK_SAFETY")
        safe = process_message("No", pending)["state"]
        self.assertEqual(safe["safety_outcome"], "clear")
        self.assertIn("Stay gently active", process_message("What can I do?", safe)["reply"])
        self.assertNotIn("safety_outcome", process_message("New symptoms", urgent)["state"])

    def test_followup_emergency_precedence_uncertainty_and_output_escaping(self):
        state = process_message("My knee hurts 4/10 for four days", None)["state"]
        self.assertTrue(process_message("What can I do? I cannot breathe", state)["is_emergency"])
        self.assertTrue(process_message("What can I do?", {**state, "original_message": "My knee hurts. I cannot breathe"})["is_emergency"])
        result = process_message("What should I avoid?", {**state, "duration": None, "duration_uncertain": True})
        self.assertIn("still uncertain", result["reply"])
        self.assertNotIn("Reduce running", result["reply"])
        self.assertIn("&lt;script&gt;", followup_reply("avoid", "english", "<script>", ["<img>"], "", False))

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
