"""Presentation/action checks only; existing medical guidance and routing stay unchanged."""
from copy import deepcopy
import re
import unittest
from unittest.mock import patch

import app as app_module
from chat_followup import with_guidance_question, followup_reply


LABELS = {
    "english": {"mild": "Mild", "moderate": "Moderate", "severe": "Severe", "acute": "Today or recent", "days": "A few days", "chronic": "A week or longer, or recurring"},
    "filipino": {"mild": "Banayad", "moderate": "Katamtaman", "severe": "Malubha", "acute": "Ngayon o kamakailan", "days": "Ilang araw", "chronic": "Isang linggo o higit pa, o paulit-ulit"},
}
QUESTIONS = {
    "english": {"self_care": "What can I do?", "avoid": "What should I avoid?", "seek_care": "When should I see a doctor?"},
    "filipino": {"self_care": "Ano ang pwede kong gawin?", "avoid": "Ano ang dapat kong iwasan?", "seek_care": "Kailan ako dapat magpatingin?"},
}
ONSETS = {
    "english": {"acute": "just now", "days": "three days ago", "chronic": "two weeks ago"},
    "filipino": {"acute": "ngayon lang", "days": "tatlong araw na", "chronic": "dalawang linggo na"},
}


class ChatGuidanceContextTests(unittest.TestCase):
    def setUp(self):
        for target in ("app.get_connection", "requests.sessions.Session.request"):
            mock = patch(target, side_effect=AssertionError("No database or external HTTP in this test"))
            mock.start()
            self.addCleanup(mock.stop)

    def assessed(self, language, score, duration):
        text = (f"My right knee hurts {score}/10. It started {ONSETS[language][duration]}."
                if language == "english" else f"Masakit ang kanang tuhod ko {score}/10 {ONSETS[language][duration]}.")
        result = app_module.process_message(text, {"preferred_language": language})
        if result["state"]["stage"] == "ASK_SAFETY":
            result = app_module.process_message("No" if language == "english" else "Wala", result["state"])
        self.assertEqual(result["state"]["stage"], "GUIDANCE")
        self.assertEqual(result["state"]["duration"], duration)
        return result

    def test_duration_buckets_have_distinct_confirmed_context_in_followups(self):
        for language in QUESTIONS:
            responses = [app_module.process_message(QUESTIONS[language]["self_care"], self.assessed(language, 5, duration)["state"])["reply"]
                         for duration in ("acute", "days", "chronic")]
            self.assertEqual(len(set(responses)), 3)

    def test_safety_screen_and_emergency_still_precede_ordinary_followups(self):
        for language in QUESTIONS:
            pending = app_module.process_message("My knee hurts 8/10 and started today", {"preferred_language": language})
            self.assertEqual(pending["state"]["stage"], "ASK_SAFETY")
            result = app_module.process_message(QUESTIONS[language]["self_care"], pending["state"])
            self.assertEqual(result["state"]["stage"], "ASK_SAFETY")
            self.assertNotIn("chat-followup-context", result["reply"])
            warning = app_module.process_message("I cannot breathe", pending["state"])
            self.assertTrue(warning["is_emergency"])
            self.assertNotIn("chat-followup-context", warning["reply"])

    def test_question_helper_does_not_change_inputs_or_offer_actions_for_uncertain_state(self):
        state = self.assessed("english", 5, "days")["state"]
        base = ["Book appointment", "Describe new symptoms", "Clinic info"]
        for changes in ({"stage": "ASK_SEVERITY"}, {"stage": "ASK_DURATION"}, {"stage": "ASK_SAFETY"},
                        {"severity": None}, {"duration": None}, {"severity": "invalid"}, {"duration": "invalid"},
                        {"severity_uncertain": True}, {"duration_uncertain": True}, {"safety_screen": "joint_infection"},
                        {"safety_outcome": "urgent"}, {"safety_outcome": "uncertain"},
                        {"focus_required": True}, {"reference_required": True},
                        {"affected_body_parts": []}, {"affected_body_parts": ["knee", "wrist"]}):
            self.assertEqual(with_guidance_question(base, {**state, **changes}, "english"), base)
        self.assertEqual(with_guidance_question(base, None, "english"), base)
        self.assertEqual(with_guidance_question([], state, "english"), [])
        saved = deepcopy(state)
        once = with_guidance_question(base, state, "english")
        self.assertEqual(with_guidance_question(once, state, "english"), once)
        self.assertEqual(with_guidance_question(base, state, "english", ["self_care", "seek_care"]), base)
        self.assertEqual(base, ["Book appointment", "Describe new symptoms", "Clinic info"])
        self.assertEqual(state, saved)

    def test_unknown_duration_does_not_get_a_confident_context_or_self_care_plan(self):
        for language in QUESTIONS:
            start = app_module.process_message("My knee hurts 5/10", {"preferred_language": language})
            unsure = app_module.process_message("I don't know" if language == "english" else "Hindi ko alam", start["state"])
            result = app_module.process_message(QUESTIONS[language]["self_care"], unsure["state"])
            self.assertNotIn("duration", result["state"])
            self.assertTrue(result["state"]["duration_uncertain"])
            self.assertNotRegex(result["reply"], "chat-followup-context|<li>")
            self.assertNotIn(QUESTIONS[language]["self_care"], result["chips"])

    def test_mixed_topics_keep_one_priority_and_escape_source_labels(self):
        response = followup_reply(["self_care", "avoid", "seek_care"], "english", "<knee>",
                                  ["<activity>", "Other advice", "Last safety advice"], "Existing priority")
        self.assertEqual(re.search(r"<li>(.*?)</li>", response)[1], "Existing priority")
        self.assertEqual(response.count("<li>Existing priority</li>"), 1)
        self.assertIn("&lt;knee&gt;", response)
        self.assertIn("&lt;activity&gt;", response)
        self.assertNotRegex(response, "<knee>|<activity>")

    def test_actual_flask_chat_route_preserves_context_and_requires_no_records(self):
        client = app_module.app.test_client()
        with patch.object(app_module, "enforce_rate_limit", return_value=None):
            initial = client.post("/api/chat", json={"message": "My right knee hurts 5/10 for two weeks", "state": {"preferred_language": "english"}})
            self.assertEqual(initial.status_code, 200)
            state = initial.get_json()["state"]
            response = client.post("/api/chat", json={"message": QUESTIONS["english"]["self_care"], "state": state})
            self.assertEqual(response.status_code, 200)
            data = response.get_json()
            self.assertIn('class="chat-followup-context"', data["reply"])
            self.assertEqual(data["state"]["duration"], "chronic")
            self.assertEqual(data["state"]["severity"], "moderate")
            self.assertIn(QUESTIONS["english"]["seek_care"], data["chips"])


def matrix_check(language, score, severity, duration):
    def check(self):
        initial = self.assessed(language, score, duration)
        self.assertEqual(initial["state"]["severity"], severity)
        recommended = "seek_care" if severity == "severe" or duration == "chronic" else "self_care"
        self.assertIn(QUESTIONS[language][recommended], initial["chips"])
        saved = deepcopy(initial["state"])
        urgency = app_module.mediguide_nlp.determine_urgency("joint", saved["original_message"], severity)
        priority = app_module.CHAT_PRIORITY_COPY["backend"][urgency][language]["message"]
        for topic, question in QUESTIONS[language].items():
            result = app_module.process_message(question, initial["state"])
            self.assertIn('<p class="chat-followup-context">', result["reply"])
            self.assertIn(LABELS[language][severity], result["reply"])
            self.assertIn(LABELS[language][duration], result["reply"])
            self.assertEqual(re.search(r"<li>(.*?)</li>", result["reply"])[1], priority)
            for field in ("severity", "duration", "affected_body_parts", "side", "original_message"):
                self.assertEqual(result["state"][field], saved[field])
            self.assertEqual(result["state"]["stage"], "GUIDANCE")
            self.assertNotIn("navigate_to", result)
            if topic == recommended:
                self.assertNotIn(question, result["chips"])
        self.assertEqual(initial["state"], saved)
    return check


for _language in QUESTIONS:
    for _score, _severity in ((2, "mild"), (5, "moderate"), (8, "severe")):
        for _duration in ("acute", "days", "chronic"):
            setattr(ChatGuidanceContextTests, f"test_{_language}_{_severity}_{_duration}", matrix_check(_language, _score, _severity, _duration))


if __name__ == "__main__":
    unittest.main()
