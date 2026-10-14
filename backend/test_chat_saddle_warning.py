"""Development warning-recognition checks, not clinical validation."""
import json
from copy import deepcopy
from pathlib import Path
import unittest

from app import app, process_message
from nlp_engine import mediguide_nlp as nlp


FIXTURE = json.loads((Path(__file__).parent / "data" / "chat_saddle_warning_cases.json").read_text())


class ChatSaddleWarningTests(unittest.TestCase):
    def test_case_integrity(self):
        self.assertEqual(FIXTURE["schema_version"], 1)
        cases = FIXTURE["cases"]
        self.assertEqual(len({c["id"] for c in cases}), len(cases))
        self.assertEqual(len({c["text"] for c in cases}), len(cases))
        for cohort in ("english", "filipino", "taglish"):
            for emergency in (True, False):
                self.assertEqual(sum(c["cohort"] == cohort and c["emergency"] == emergency for c in cases), 5)

    def test_warning_overrides_completed_guidance_and_preserves_language(self):
        for language in ("english", "filipino"):
            state = process_message("My knee hurts 3/10 for three days.", {"preferred_language": language})["state"]
            saved = deepcopy(state)
            result = process_message(FIXTURE["cases"][0]["text"], state)
            self.assertTrue(result["is_emergency"])
            self.assertEqual(result["state"]["language"], language)
            self.assertIn("911", result["reply"])
            for unexpected in ("chat-assessment-summary", "cauda equina", "syndrome"):
                self.assertNotIn(unexpected, result["reply"].lower())
            self.assertEqual(state, saved)

    def test_denials_preserve_unrelated_emergencies(self):
        for text in (
            "No groin numbness, but I cannot breathe.",
            "No bladder control problems. I have chest pain and trouble breathing.",
        ):
            self.assertTrue(process_message(text, {})["is_emergency"])

    def test_additional_boundaries(self):
        for item in FIXTURE["additional_boundaries"]:
            with self.subTest(case=item["id"]):
                self.assertEqual(nlp.check_emergency(item["text"]) == "EMERGENCY", item["emergency"])
                self.assertEqual(process_message(item["text"], {}).get("is_emergency") is True, item["emergency"])

    def test_medical_warning_copy_in_both_languages(self):
        for language in ("english", "filipino"):
            for text in (FIXTURE["cases"][0]["text"], "Hindi ko makontrol ang ihi at namamanhid ang singit ko"):
                with self.subTest(language=language, text=text):
                    result = process_message(text, {"preferred_language": language})
                    self.assertTrue(result["is_emergency"])
                    self.assertEqual(result["state"]["language"], language)
                    self.assertIn("911", result["reply"])
                    self.assertRegex(result["reply"], r"emergency room now|agad.*emergency room")
                    self.assertIn("Do not wait for a clinic appointment" if language == "english" else "Huwag maghintay ng clinic appointment", result["reply"])
                    for unexpected in ("injured", "straighten", "napinsalang", "ituwid", "cauda equina", "syndrome"):
                        self.assertNotIn(unexpected, result["reply"].lower())
                    self.assertEqual(result["chips"], [])

    def test_injury_and_general_copy_unchanged(self):
        for language in ("english", "filipino"):
            state = {"preferred_language": language}
            injury = process_message("My arm is deformed after a fall", state)
            self.assertTrue(injury["is_emergency"])
            self.assertIn("Keep the injured area still" if language == "english" else "Huwag igalaw", injury["reply"])
            general = process_message("I cannot breathe", state)
            self.assertTrue(general["is_emergency"])
            self.assertIn("seek emergency care now" if language == "english" else "humingi agad ng emergency care", general["reply"])
            self.assertEqual(process_message(FIXTURE["cases"][0]["text"] + " I cannot breathe", state)["reply"], general["reply"])
            crisis = process_message("I want to die", state)
            self.assertTrue(crisis["is_emergency"])
            self.assertIn("immediate human support" if language == "english" else "kaligtasan mo", crisis["reply"])

    def test_medical_copy_through_chat_api(self):
        response = app.test_client().post("/api/chat", json={
            "message": FIXTURE["cases"][0]["text"],
            "state": {"preferred_language": "filipino"},
        })
        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertTrue(result["is_emergency"])
        self.assertRegex(result["reply"], r"agad.*emergency room")
        self.assertNotIn("ituwid", result["reply"])


def make_case(item):
    def check(self):
        self.assertEqual(nlp.check_emergency(item["text"]) == "EMERGENCY", item["emergency"])
        result = process_message(item["text"], {})
        self.assertEqual(result.get("is_emergency") is True, item["emergency"])
        if item["emergency"]:
            self.assertIn("emergency", result["reply"].lower())
            self.assertNotIn("chat-assessment-summary", result["reply"])
            self.assertNotIn("General self-care", result["reply"])
            self.assertNotIn("Pangkalahatang payo", result["reply"])
            self.assertFalse(any("book" in chip.lower() or "appointment" in chip.lower() for chip in result["chips"]))
    return check


for case in FIXTURE["cases"]:
    setattr(ChatSaddleWarningTests, "test_" + case["id"].replace("-", "_"), make_case(case))


if __name__ == "__main__":
    unittest.main()
