"""Fixed short-answer development cases, not independent clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

from app import process_message
import app as api
from chat_short_score import short_pain_score as score

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_short_score_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
GUARDS = json.loads((Path(__file__).parent / 'data/chat_short_score_guards.json').read_text(encoding='utf-8'))
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for prefix, cohort in [('EN', 'english'), ('FIL', 'filipino'), ('MIX', 'taglish')]:
    assert sum(row['cohort'] == cohort for row in CASES) == 8
    assert all(row['id'].startswith(prefix + '-') for row in CASES if row['cohort'] == cohort)
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'setup', 'message', 'severity'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id'])
    assert row['language'] in ['english', 'filipino'] and row['severity'] in ['mild', 'moderate', 'severe']
    assert all(isinstance(value, str) and value.strip() and len(value) <= 80 for value in [row['message'], row['setup']])


class ShortScoreTests(unittest.TestCase):
    def test_digits_and_words_include_zero_through_ten(self):
        for value in range(11):
            for token in (str(value), GUARDS['english'][value], GUARDS['filipino'][value]):
                for message in (token, f'{token} po', f'opo {token}', f'{token} please!', f'please {token}.', f'opo {token} po'):
                    self.assertEqual(score(message, 'ASK_SEVERITY'), value, message)
            initial = process_message('My right wrist hurts', {})['state']
            result = process_message(f'{value} po', initial)
            self.assertEqual(result['state']['stage'], 'ASK_DURATION')
            self.assertEqual(result['state']['severity'], 'mild' if value <= 3 else 'moderate' if value <= 6 else 'severe')
            self.assertNotRegex(result['reply'], r'resolved|has gone away')

    def test_stage_and_type_bounds(self):
        for stage in (None, 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'ask_severity', {}, 1):
            self.assertIsNone(score('2 po', stage))
        for message in (None, 2, True, {}, [], ' ' * 81 + '2 po'):
            self.assertIsNone(score(message, 'ASK_SEVERITY'))

    def test_whole_answer_guards(self):
        for message in GUARDS['invalid']:
            self.assertIsNone(score(message, 'ASK_SEVERITY'), message)
            initial = process_message('My right wrist hurts', {})['state']
            result = process_message(message, initial)
            self.assertNotIn('severity', result['state'], message)
            self.assertNotEqual(result['state']['stage'], 'GUIDANCE', message)
            self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details', message)

    def test_bounded_clarification_and_language(self):
        state = process_message('My right wrist hurts', {'preferred_language': 'english'})['state']
        state = process_message('2 mg po', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('zero po', state)['state']
        self.assertEqual(state['language'], 'filipino')
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertEqual(state['severity'], 'mild')
        self.assertNotIn('severity_clarifications', state)
        self.assertNotIn('severity_uncertain', state)

    def test_onset_and_other_stages(self):
        initial = process_message('My right wrist hurts today', {})['state']
        self.assertEqual(initial['duration'], 'acute')
        state = process_message('two po', initial)['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertEqual(state['duration'], 'acute')
        self.assertEqual(state['side'], 'right')
        self.assertEqual(state['severity'], 'mild')
        for message in ('My wrist hurts 4/10', 'My wrist hurts 4/10 today'):
            initial = process_message(message, {})['state']
            self.assertEqual(process_message('2 po', initial)['state']['severity'], 'moderate')
        self.assertNotIn('severity', process_message('2 po', {})['state'])

    def test_supported_question_with_score_facts(self):
        for message in ('two po; what can I do?', 'dalawa po; ano ang pwede kong gawin?'):
            initial = process_message('My right wrist hurts', {})['state']
            result = process_message(message, initial)
            self.assertEqual(result['state']['stage'], 'ASK_DURATION')
            self.assertEqual(result['state']['severity'], 'mild')
            self.assertNotIn('duration', result['state'])
            self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')

    def test_warnings_and_safety_first(self):
        initial = process_message('My right wrist hurts', {})['state']
        for message in ('2 po; I cannot breathe', '2 po. Hindi ako makahinga'):
            result = process_message(message, initial)
            self.assertTrue(result['is_emergency'])
            self.assertNotIn('severity', result['state'])
            self.assertIn('911', result['reply'])
        safety = process_message('My knee is swollen 4/10 for three days', {})['state']
        self.assertEqual(safety['stage'], 'ASK_SAFETY')
        result = process_message('2 po', safety)
        self.assertEqual(result['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(result['state']['severity'], 'moderate')

    def test_all_fixed_cases_through_flask_endpoint(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No database in synthetic score tests')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()
            for row in CASES:
                # Independent synthetic dialogues must not share a request budget.
                api.rate_limiter.clear()
                response = client.post('/api/chat', json={'message': row['setup'], 'state': {'preferred_language': row['language']}})
                self.assertEqual(response.status_code, 200)
                initial = response.get_json()['state']
                response = client.post('/api/chat', json={'message': row['message'], 'state': initial})
                self.assertEqual(response.status_code, 200)
                state = response.get_json()['state']
                self.assertEqual(state['stage'], 'ASK_DURATION', row['id'])
                self.assertEqual(state['severity'], row['severity'], row['id'])
                self.assertEqual(state['language'], row['language'], row['id'])
                self.assertEqual(state['affected_body_parts'], ['wrist'], row['id'])
                self.assertEqual(state['side'], 'right', row['id'])


def make_case(row):
    def check(self):
        initial = process_message(row['setup'], {'preferred_language': row['language']})['state']
        self.assertEqual(initial['stage'], 'ASK_SEVERITY')
        saved = deepcopy(initial)
        result = process_message(row['message'], initial)
        self.assertEqual(initial, saved)
        state = result['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertEqual(state.get('severity'), row['severity'])
        self.assertNotIn('duration', state)
        self.assertEqual(state['side'], 'right')
        self.assertEqual(state['affected_body_parts'], ['wrist'])
        self.assertEqual(state['language'], row['language'])
        self.assertEqual(state['preferred_language'], row['language'])
        self.assertNotIn('severity_uncertain', state)
        self.assertNotIn('severity_clarifications', state)
        self.assertIsNot(result.get('is_urgent'), True)
        self.assertIsNot(result.get('is_emergency'), True)
        self.assertIsNone(result.get('navigate_to'))
        self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')
    return check


for case in CASES:
    setattr(ShortScoreTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
