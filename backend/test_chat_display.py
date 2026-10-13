"""Presentation-only bilingual regression checks; not clinical accuracy."""
from copy import deepcopy
import unittest

from app import build_guidance_response, completed_followup, process_message
from chat_display_copy import localized_concern_label, localized_symptom_label, FILIPINO_BODY_PART_LABELS


class ChatDisplayTests(unittest.TestCase):
    def state(self, language="filipino", **changes):
        return {
            "language": language, "care_category": "joint", "stage": "GUIDANCE",
            "severity": "moderate", "duration": "days", "side": "right",
            "affected_body_parts": ["knee"], "symptoms": ["knee pain"],
            "display_label": "Knee or joint concern", "original_message": "My right knee hurts 5/10 for five days.",
            **changes,
        }

    def test_filipino_guidance_localizes_known_labels_without_mutating_state(self):
        state = self.state()
        saved = deepcopy(state)
        reply = build_guidance_response(state)
        self.assertIn("<dt>Concern sa orthopedia</dt><dd>Concern sa tuhod o kasukasuan</dd>", reply)
        self.assertIn("<dt>Mga sintomas</dt><dd>sakit sa tuhod</dd>", reply)
        self.assertEqual(state, saved)

    def test_filipino_injury_label_is_not_rendered_as_a_diagnosis(self):
        reply = build_guidance_response(self.state(care_category="injury", display_label="Ankle or foot injury concern", affected_body_parts=["ankle"], symptoms=["swelling"], original_message="ankle injury"))
        self.assertIn("Concern sa injury sa bukong-bukong o paa", reply)
        self.assertIn("<dd>pamamaga</dd>", reply)

    def test_unknown_labels_and_source_text_are_not_guessed_and_are_escaped(self):
        reply = build_guidance_response(self.state(display_label="<unknown concern>", symptoms=["<unknown symptom>"]))
        self.assertIn("&lt;unknown concern&gt;", reply)
        self.assertIn("&lt;unknown symptom&gt;", reply)

    def test_english_assessment_labels_remain_unchanged(self):
        reply = build_guidance_response(self.state(language="english"))
        self.assertIn("<dt>Orthopedic concern</dt><dd>Knee or joint concern</dd>", reply)
        self.assertIn("<dt>Your symptoms</dt><dd>knee pain</dd>", reply)

    def test_filipino_thigh_followup_is_localized_and_retains_details(self):
        state = self.state(care_category="muscle", affected_body_parts=["thigh"], severity="mild")
        saved = deepcopy(state)
        result = completed_followup("self_care", "filipino", state)
        self.assertIn("Tungkol sa mga sintomas na inilarawan mo sa hita:", result["reply"])
        self.assertEqual(result["state"]["affected_body_parts"], ["thigh"])
        self.assertEqual(result["state"]["severity"], "mild")
        self.assertEqual(result["state"]["duration"], "days")
        self.assertEqual(state, saved)

    def test_filipino_connecting_side_form_does_not_change_canonical_side(self):
        result = process_message("Masakit kanang tuhod ko 5/10 limang araw na.", {})
        self.assertIn("kanang tuhod", result["reply"])
        self.assertEqual(result["state"]["side"], "right")

    def test_language_switch_retains_warning_routing(self):
        start = process_message("My knee is swollen 5/10 for five days.", {})
        urgent = process_message("Yes", start["state"])
        result = process_message("Ano ang pwede kong gawin?", {**urgent["state"], "preferred_language": "filipino"})
        self.assertEqual(result["state"]["safety_outcome"], "urgent")
        self.assertIn("kailangang masuri nang personal ngayong araw", result["reply"])
        self.assertNotIn("chat-assessment-summary", result["reply"])

    def test_known_body_concerns_and_injury_variants_have_bounded_translations(self):
        for base in ["Lower-back", "Knee or joint", "Ankle or foot", "Foot or toe", "Shoulder or arm", "Elbow or arm", "Wrist or hand", "Hand or finger", "Hip or leg", "Neck or upper-back", "Back"]:
            self.assertTrue(localized_concern_label(base + " concern", "filipino").startswith("Concern sa "))
            self.assertTrue(localized_concern_label(base + " injury concern", "filipino").startswith("Concern sa injury sa "))
        self.assertEqual(localized_concern_label("Imaginary concern", "filipino"), "Imaginary concern")
        self.assertEqual(localized_concern_label("Knee or joint concern", "english"), "Knee or joint concern")

    def test_compound_symptoms_are_bounded_and_keep_english_wording(self):
        self.assertEqual(localized_symptom_label("lower back stiffness", "filipino"), "paninigas sa ibabang likod")
        self.assertEqual(localized_symptom_label("elbow pain", "filipino"), "sakit sa siko")
        self.assertEqual(localized_symptom_label("knee pain", "english"), "knee pain")
        for text in ["not knee pain", "unknown body pain", "knee infection", "<img>"]:
            self.assertEqual(localized_symptom_label(text, "filipino"), text)

    def test_thigh_leg_distinction_is_display_only(self):
        self.assertEqual(FILIPINO_BODY_PART_LABELS["thigh"], "hita")
        self.assertEqual(FILIPINO_BODY_PART_LABELS["leg"], "binti")

    def test_followup_uncertainty_does_not_invent_details(self):
        state = self.state(severity_uncertain=True)
        del state["severity"]
        result = completed_followup("avoid", "filipino", state)
        self.assertIn("May hindi pa tiyak na detalye", result["reply"])
        self.assertNotIn("severity", result["state"])
        self.assertEqual(result["state"]["duration"], "days")


if __name__ == "__main__":
    unittest.main()
