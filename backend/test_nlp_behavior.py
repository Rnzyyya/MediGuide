import unittest

from app import detect_duration, detect_severity, process_message
from nlp_evaluation import (
    DURATION_CASES,
    EMERGENCY_CASES,
    OUT_OF_SCOPE_CASES,
    ROUTING_CASES,
    SEVERITY_CASES,
    URGENT_CASES,
)
from nlp_engine import mediguide_nlp


class NlpBehaviorTests(unittest.TestCase):
    def test_benchmark_has_100_to_150_unique_cases(self):
        texts = (
            [text for text, _ in ROUTING_CASES]
            + OUT_OF_SCOPE_CASES
            + EMERGENCY_CASES
            + URGENT_CASES
            + [text for text, _ in SEVERITY_CASES]
            + [text for text, _ in DURATION_CASES]
        )
        self.assertGreaterEqual(len(texts), 100)
        self.assertLessEqual(len(texts), 150)
        self.assertEqual(len({text.casefold().strip() for text in texts}), len(texts))

    def test_natural_tagalog_knee_pain_is_understood(self):
        result = process_message("masakit tuhod ko", None)

        self.assertEqual(result["state"]["stage"], "ASK_SEVERITY")
        self.assertIn("knee", result["state"]["affected_body_parts"])
        self.assertIn("Apektadong bahagi:</strong> tuhod", result["reply"])

    def test_routes_bilingual_orthopedic_concerns(self):
        for text, expected in ROUTING_CASES:
            with self.subTest(text=text):
                result = mediguide_nlp.classify(text)
                self.assertIsNotNone(result)
                self.assertEqual(result["care_category"], expected)
                self.assertNotEqual(
                    result["display_label"].lower(),
                    result["intent"].lower(),
                )

    def test_rejects_out_of_scope_or_vague_inputs(self):
        for text in OUT_OF_SCOPE_CASES:
            with self.subTest(text=text):
                self.assertIsNone(mediguide_nlp.classify(text))

    def test_detects_bilingual_emergency_phrases(self):
        for text in EMERGENCY_CASES:
            with self.subTest(text=text):
                self.assertEqual(
                    mediguide_nlp.check_emergency(text),
                    "EMERGENCY",
                )

    def test_severity_benchmark(self):
        for text, expected in SEVERITY_CASES:
            with self.subTest(text=text):
                self.assertEqual(detect_severity(text), expected)

    def test_detects_same_day_urgent_warning_phrases(self):
        for text in URGENT_CASES:
            with self.subTest(text=text):
                self.assertEqual(
                    mediguide_nlp.check_emergency(text),
                    "URGENT",
                )

    def test_duration_benchmark(self):
        for text, expected in DURATION_CASES:
            with self.subTest(text=text):
                self.assertEqual(detect_duration(text), expected)

    def test_spoken_english_day_count(self):
        self.assertEqual(detect_duration("My knee hurts for three days"), "days")

    def test_unknown_severity_is_not_defaulted_to_mild(self):
        state = {
            "stage": "ASK_SEVERITY",
            "language": "english",
            "intent": "sprain or strain",
            "symptoms": ["ankle pain"],
            "care_category": "injury",
            "display_label": "Ankle or foot injury concern",
        }
        result = process_message("just pain", state)
        self.assertEqual(result["state"]["stage"], "ASK_SEVERITY")

    def test_emergency_check_runs_during_follow_up(self):
        state = {
            "stage": "ASK_SEVERITY",
            "language": "filipino",
            "intent": "sprain or strain",
            "symptoms": ["ankle pain"],
        }
        result = process_message(
            "Hindi ako makalakad pagkatapos madulas",
            state,
        )
        self.assertEqual(result["state"]["stage"], "ASK_SYMPTOMS")
        self.assertIn("emergency", result["reply"].lower())

    def test_tagalog_weakness_does_not_trigger_hi_greeting(self):
        result = process_message(
            "Namamanhid ang kamay ko at mahina ang hawak",
            None,
        )
        self.assertEqual(result["state"]["stage"], "ASK_SEVERITY")
        self.assertNotIn("intent", result["state"])
        self.assertNotIn("confidence", result["state"])


if __name__ == "__main__":
    unittest.main()
