"""Researcher-authored location regression checks, not clinical accuracy."""
from copy import deepcopy
import unittest

from app import process_message
from nlp_engine import mediguide_nlp as nlp


class ChatBodyLocationTests(unittest.TestCase):
    def test_precise_locations_and_details(self):
        cases = [
            ("My left thigh hurts 3/10 for three days.", "thigh", "left"),
            ("Masakit kaliwang hita ko 3/10 tatlong araw na.", "thigh", "left"),
            ("My kanang hita hurts 3/10 for three days.", "thigh", "right"),
            ("My right leg hurts 3/10 for three days.", "leg", "right"),
            ("Masakit kanang binti ko 3/10 tatlong araw na.", "leg", "right"),
            ("My kaliwang binti hurts 3/10 for three days.", "leg", "left"),
            ("Both thighs hurt 3/10 for three days.", "thigh", "both"),
            ("Masakit dalawang hita ko 3/10 tatlong araw na.", "thigh", "both"),
            ("Both legs hurt 3/10 for three days.", "leg", "both"),
            ("Masakit dalawang binti ko 3/10 tatlong araw na.", "leg", "both"),
        ]
        for text, body, side in cases:
            with self.subTest(text=text):
                state = process_message(text, {})["state"]
                self.assertEqual(state.get("affected_body_parts"), [body])
                self.assertEqual(state.get("side"), side)
                self.assertEqual(state.get("severity"), "mild")
                self.assertEqual(state.get("duration"), "days")
                self.assertEqual(state["stage"], "GUIDANCE")

    def test_multiple_locations(self):
        self.assertEqual(sorted(nlp.extract_body_parts(nlp._normalize_for_model("My thigh and leg hurt"))), ["leg", "thigh"])

    def test_negation_and_word_boundaries(self):
        self.assertEqual(nlp.extract_body_parts(nlp._normalize_for_model("No thigh pain. My leg hurts.")), ["leg"])
        self.assertEqual(nlp.extract_body_parts(nlp._normalize_for_model("Highlight this paragraph.")), [])

    def test_side_only_correction(self):
        start = process_message("My left thigh hurts 3/10 for three days.", {})["state"]
        saved = deepcopy(start)
        state = process_message("Actually right thigh", start)["state"]
        self.assertEqual(state["affected_body_parts"], ["thigh"])
        self.assertEqual(state["side"], "right")
        self.assertEqual(state["severity"], "mild")
        self.assertEqual(state["duration"], "days")
        self.assertEqual(start, saved)

    def test_new_concern_does_not_inherit_details(self):
        for first, next_text, body in [
            ("My thigh hurts 3/10 for three days.", "My leg hurts", "leg"),
            ("Masakit binti ko 3/10 tatlong araw na.", "Masakit hita ko", "thigh"),
        ]:
            with self.subTest(body=body):
                state = process_message(next_text, process_message(first, {})["state"])["state"]
                self.assertEqual(state["affected_body_parts"], [body])
                self.assertEqual(state["stage"], "ASK_SEVERITY")
                self.assertNotIn("severity", state)
                self.assertNotIn("duration", state)

    def test_filipino_followup(self):
        state = process_message("Masakit kanang hita ko 3/10 tatlong araw na.", {})["state"]
        result = process_message("Ano ang pwede kong gawin?", state)
        self.assertIn("Tungkol sa mga sintomas na inilarawan mo sa hita:", result["reply"])
        self.assertEqual(result["state"]["affected_body_parts"], ["thigh"])

    def test_explicit_location_correction(self):
        for first, correction, body in [
            ("My thigh hurts 3/10 for three days.", "Actually my leg hurts", "leg"),
            ("Masakit binti ko 3/10 tatlong araw na.", "Masakit hita ko pala", "thigh"),
        ]:
            with self.subTest(body=body):
                state = process_message(correction, process_message(first, {})["state"])["state"]
                self.assertEqual(state["affected_body_parts"], [body])
                self.assertEqual(state["severity"], "mild")
                self.assertEqual(state["duration"], "days")
                self.assertEqual(state["stage"], "GUIDANCE")

    def test_raw_warning_priority(self):
        result = process_message("My inner thigh has numbness and bladder control trouble.", {})
        self.assertIn("emergency", result["reply"].lower())
        self.assertNotIn("chat-assessment-summary", result["reply"])

    def test_location_precision_preserves_existing_guidance(self):
        for language in ("english", "filipino"):
            for category in ("joint", "muscle", "nerve", "injury", "bone"):
                self.assertEqual(nlp.guidance_for(category, language, ["thigh"]), nlp.guidance_for(category, language, ["leg"]))
        for text in ("My thigh hurts 3/10 for three days.", "Masakit hita ko 3/10 tatlong araw na."):
            self.assertEqual(process_message(text, {})["state"]["care_category"], "joint")


if __name__ == "__main__":
    unittest.main()
