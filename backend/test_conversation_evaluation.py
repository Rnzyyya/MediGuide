import unittest
from unittest.mock import Mock
from evaluate_conversations import evaluate


class EvaluationTests(unittest.TestCase):
    def test_invalid_fixtures_never_call_chatbot(self):
        invalid = [[], {}, [{"name": "empty", "turns": []}]]
        for turn in ({"text": "hello"}, {"text": "hello", "stgae": "GUIDANCE"},
                     {"text": "", "stage": "GUIDANCE"},
                     {"text": "hello", "emergency": "false"},
                     {"text": "hello", "emergency": 0},
                     {"text": "hello", "reply_contains": []},
                     {"text": "hello", "reply_contains": [""]},
                     {"text": "hello", "reply_contains": "hello"}):
            invalid.append([{"name": "invalid", "turns": [turn]}])
        for cases in invalid:
            with self.subTest(cases=cases):
                processor = Mock()
                with self.assertRaises(ValueError):
                    evaluate(cases, processor)
                processor.assert_not_called()

    def test_body_expectations_support_absence_and_multiple_parts(self):
        cases = [{"name": "body labels", "turns": [
            {"text": "none", "body": None},
            {"text": "multiple", "body": ["knee", "shoulder"]},
        ]}]
        processor = Mock(side_effect=[
            {"state": {"affected_body_parts": []}},
            {"state": {"affected_body_parts": ["knee", "shoulder"]}},
        ])

        report = evaluate(cases, processor)

        self.assertEqual(report["passed_turns"], 2)
        self.assertEqual(report["by_check"]["body"], {"checked": 2, "passed": 2})

    def test_duplicate_conversations_rejected(self):
        case = {"name": "same", "turns": [{"text": "hello", "stage": "ASK_SYMPTOMS"}]}
        with self.assertRaises(ValueError):
            evaluate([case, case], Mock())

    def test_failed_turn_fails_conversation_and_counts_each_check(self):
        cases = [{"name": "synthetic", "turns": [
            {"text": "first", "stage": "ASK_SYMPTOMS", "emergency": False},
            {"text": "second", "stage": "GUIDANCE", "body": "knee", "severity": None},
        ]}]
        first_state = {"stage": "ASK_SYMPTOMS"}
        processor = Mock(side_effect=[{"state": first_state}, {"state": {"stage": "ASK_DURATION", "affected_body_parts": ["knee"]}}])
        report = evaluate(cases, processor)
        self.assertEqual(report["passed_conversations"], 0)
        self.assertEqual(report["passed_turns"], 1)
        self.assertEqual(report["failures"][0]["failed_checks"], ["stage"])
        self.assertEqual(report["by_check"]["stage"], {"checked": 2, "passed": 1})
        self.assertEqual(processor.call_args_list[1].args, ("second", first_state))
        self.assertEqual(len(report["case_set_sha256"]), 64)

    def test_fingerprint_is_stable_and_changes_with_cases(self):
        cases = [{"name": "one", "turns": [{"text": "hello", "stage": "ASK_SYMPTOMS"}]}]
        processor = lambda *_: {"state": {"stage": "ASK_SYMPTOMS"}}
        original = evaluate(cases, processor)
        self.assertEqual(original["case_set_sha256"], evaluate(cases, processor)["case_set_sha256"])
        self.assertEqual(original["passed_conversations"], 1)
        cases[0]["turns"][0]["text"] = "hi"
        self.assertNotEqual(original["case_set_sha256"], evaluate(cases, processor)["case_set_sha256"])

    def test_reply_assertion_checks_text_not_only_language_label(self):
        cases = [{"name": "language", "turns": [{"text": "hello", "language": "filipino", "reply_contains": ["Kailan"]}]}]
        processor = lambda *_: {"state": {"language": "filipino"}, "reply": "When did it start?"}
        report = evaluate(cases, processor)
        self.assertEqual(report["passed_turns"], 0)
        self.assertEqual(report["failures"][0]["failed_checks"], ["reply_contains"])

    def test_reports_language_results_and_emergency_false_negatives(self):
        cases = [{"name": "safety", "turns": [
            {"text": "one", "language": "english", "emergency": True},
            {"text": "two", "language": "filipino", "emergency": False},
        ]}]
        processor = Mock(side_effect=[
            {"state": {"language": "english"}, "is_emergency": False},
            {"state": {"language": "filipino"}, "is_emergency": False},
        ])
        report = evaluate(cases, processor)
        self.assertEqual(report["by_language"]["english"], {"turns": 1, "passed_turns": 0})
        self.assertEqual(report["by_language"]["filipino"], {"turns": 1, "passed_turns": 1})
        self.assertEqual(report["emergency_confusion"]["false_negative"], 1)
        self.assertEqual(report["emergency_confusion"]["true_negative"], 1)
