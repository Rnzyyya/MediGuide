"""Synthetic batch reporting must preserve failures and reject incomplete success."""
import json
from pathlib import Path
import tempfile
import unittest
from contextlib import contextmanager

from verify_chat_integration import cohort_record, output_text, parsed_result, save_batch


def result(cohort='english'):
    return {'cohort': cohort, 'clinicalValidation': False, 'caseSetSha256': 'a' * 64,
            'failures': [], 'conversations': 3, 'passedConversations': 3, 'turns': 36,
            'passedTurns': 36, 'requests': 25, 'backendResponses': 17, 'injectedFailures': 8}


@contextmanager
def temporary_root():
    parent = (Path(__file__).resolve().parent.parent / 'output' / 'chat-transport-tests').resolve()
    parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=parent) as folder:
        target = Path(folder).resolve()
        if not target.is_relative_to(parent):
            raise AssertionError('Temporary report cleanup must stay inside the test output directory')
        yield target


class ChatTransportReportingTests(unittest.TestCase):
    def test_cohort_match_and_valid_result_after_unstructured_logs(self):
        output = 'Synthetic process log\n' + json.dumps(result()) + '\n'
        self.assertEqual(parsed_result(output, 'english'), result())
        self.assertIsNone(parsed_result(output, 'filipino'))
        self.assertTrue(cohort_record('english', 0, output, '')['passed'])

    def test_missing_malformed_boolean_and_unidentified_results_cannot_pass(self):
        for text in ('', '{}', 'invalid json', json.dumps({**result(), 'clinicalValidation': True}),
                     json.dumps({**result(), 'turns': True}), json.dumps({**result(), 'caseSetSha256': 'unknown'})):
            self.assertFalse(cohort_record('english', 0, text, '')['passed'])
        for patch in ({'turns': 0, 'passedTurns': 0}, {'passedTurns': 35}, {'passedConversations': 2}):
            self.assertFalse(cohort_record('english', 0, json.dumps({**result(), **patch}), '')['passed'])

    def test_six_conversations_require_the_explicit_partial_report_suite_count(self):
        expanded = json.dumps({**result(), 'conversations': 6, 'passedConversations': 6})
        self.assertFalse(cohort_record('english', 0, expanded, '')['passed'])
        self.assertTrue(cohort_record('english', 0, expanded, '', expected_conversations=6)['passed'])
        self.assertFalse(cohort_record('english', 0, json.dumps(result()), '', expected_conversations=6)['passed'])

    def test_eight_conversations_require_the_explicit_internal_duration_suite_count(self):
        expanded = json.dumps({**result(), 'conversations': 8, 'passedConversations': 8})
        self.assertFalse(cohort_record('english', 0, expanded, '')['passed'])
        self.assertFalse(cohort_record('english', 0, expanded, '', expected_conversations=6)['passed'])
        self.assertTrue(cohort_record('english', 0, expanded, '', expected_conversations=8)['passed'])

    def test_failed_checks_cannot_be_overridden_by_zero_exit_or_later_passing_cohort(self):
        failed = {**result(), 'passedTurns': 35, 'failures': [{'case': 'EN-A', 'turn': 1, 'checks': ['transport_source']}]}
        records = [cohort_record('english', 0, json.dumps(failed), 'Synthetic earlier error'),
                   cohort_record('taglish', 0, json.dumps(result('taglish')), '')]
        with temporary_root() as folder:
            summary = save_batch(Path(folder), 'initial-durations', records, 0)
            self.assertFalse(summary['passed'])
            self.assertFalse(summary['cohorts'][0]['passed'])
            self.assertTrue(summary['cohorts'][1]['passed'])
            self.assertEqual(summary['cohorts'][0]['failures'][0]['case'], 'EN-A')
            payload = json.loads(Path(summary['report']).read_text(encoding='utf-8'))
            self.assertEqual(payload['cohorts'][0]['stderr'], 'Synthetic earlier error')
            self.assertEqual(payload['cohorts'][0]['stdout'], records[0]['stdout'])

    def test_each_report_has_a_new_name_and_never_replaces_previous_evidence(self):
        records = [cohort_record('english', 0, json.dumps(result()), '')]
        with temporary_root() as folder:
            first = save_batch(Path(folder), 'initial-durations', records, 0)
            snapshot = Path(first['report']).read_bytes()
            second = save_batch(Path(folder), 'initial-durations', records, 3800)
            self.assertNotEqual(first['report'], second['report'])
            self.assertEqual(Path(first['report']).read_bytes(), snapshot)
            self.assertEqual(json.loads(Path(second['report']).read_text())['injected_first_healthy_delay_ms'], 3800)

    def test_timeout_and_nonzero_exit_remain_failures_even_with_a_partial_passing_result(self):
        text = json.dumps(result())
        self.assertFalse(cohort_record('english', 1, text, '')['passed'])
        self.assertFalse(cohort_record('english', None, text, '', timed_out=True)['passed'])
        self.assertEqual(output_text(b'partial\xff'), 'partial\ufffd')
        self.assertEqual(output_text(None), '')

    def test_structured_child_error_survives_in_the_final_batch_summary(self):
        error = {'kind': 'chat-integration-error', 'diagnostic': {
            'position': {'case': 'EN-A', 'turn': 1}, 'checks': ['severity']}}
        record = cohort_record('english', 1, '', json.dumps(error))
        self.assertEqual(record['error'], error)
        with temporary_root() as folder:
            summary = save_batch(folder, 'initial-durations', [record], 0)
            self.assertFalse(summary['passed'])
            self.assertTrue(summary['cohorts'][0]['missingResult'])
            self.assertEqual(summary['cohorts'][0]['error']['diagnostic']['checks'], ['severity'])


if __name__ == '__main__':
    unittest.main()
