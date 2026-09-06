import json
from pathlib import Path
import unittest

from app import process_message

CASES = json.loads((Path(__file__).parent / "data/chat_conversation_cases.json").read_text())


class ConversationTests(unittest.TestCase):
    def test_emergency_api_contract(self):
        from app import app
        response = app.test_client().post('/api/chat', json={"message": "Hi, I cannot breathe"})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["is_emergency"])

    def test_negation_does_not_hide_inability(self):
        result = process_message("No injury, but I cannot breathe", None)
        self.assertTrue(result["is_emergency"])

    def test_no_warning_is_not_an_emergency(self):
        result = process_message("No sudden weakness, just mild knee pain for 3 days", None)
        self.assertFalse(result.get("is_emergency", False))

    def test_symptom_before_body_part(self):
        first = process_message("pain", None)
        second = process_message("left knee, 3/10 today", first["state"])
        self.assertEqual(second["state"]["stage"], "GUIDANCE")

    def test_complete_conversations(self):
        for case in CASES:
            state = None
            for turn in case["turns"]:
                with self.subTest(case=case["name"], text=turn["text"]):
                    result = process_message(turn["text"], state)
                    state = result["state"]
                    self.assertEqual(state["stage"], turn["stage"])
                    for field in ("side", "severity", "duration", "language", "severity_uncertain", "duration_uncertain"):
                        if field in turn:
                            self.assertEqual(state.get(field), turn[field])
                    if "body" in turn:
                        self.assertIn(turn["body"], state["affected_body_parts"])
                    if "category" in turn:
                        self.assertEqual(state["care_category"], turn["category"])
                    if "emergency" in turn:
                        self.assertEqual(bool(result.get("is_emergency")), turn["emergency"])
                    self.assertNotIn("confidence", state)
                    self.assertNotIn("intent", state)

    def test_legacy_fallback_handoff(self):
        response = process_message("3 days", {"stage": "ASK_DURATION", "originalMessage": "My left knee hurts", "severity": "moderate"})
        self.assertEqual(response["state"]["stage"], "GUIDANCE")
        self.assertIn("knee", response["state"]["affected_body_parts"])

    def test_html_input_is_not_returned_unescaped(self):
        response = process_message('<img src=x onerror=alert(1)> knee pain 3/10 today', None)
        self.assertNotIn('<img', response["reply"])


if __name__ == "__main__":
    unittest.main()
