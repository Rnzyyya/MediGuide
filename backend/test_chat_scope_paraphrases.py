"""Finite multi-concern paraphrases, not independent clinical validation."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest

from app import process_message
from app import app, rate_limiter
from chat_scope import scoped_concern as scope

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_scope_paraphrase_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for prefix, cohort in [('EN', 'english'), ('FIL', 'filipino'), ('MIX', 'taglish')]:
    assert sum(row['cohort'] == cohort for row in CASES) == 8
    assert all(row['id'].startswith(prefix + '-') for row in CASES if row['cohort'] == cohort)
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'setup', 'message', 'expect'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id']) and row['language'] in ['english', 'filipino']
    assert isinstance(row['setup'], list) and len(row['setup']) <= 1
    assert all(isinstance(message, str) and message.strip() and len(message) <= 2000 for message in [*row['setup'], row['message']])
    e = row['expect']
    assert set(e) == {'stage', 'parts', 'side', 'severity', 'duration', 'language', 'focus_required', 'urgent', 'emergency', 'assessment'}
    assert e['language'] == row['language'] and e['stage'] in ['ASK_SYMPTOMS', 'ASK_SEVERITY', 'GUIDANCE']
    assert e['severity'] in [None, 'moderate'] and e['duration'] in [None, 'days'] and e['side'] in [None, 'left']
    assert isinstance(e['parts'], list) and e['parts'] and all(part in ['knee', 'elbow', 'wrist'] for part in e['parts'])
    assert all(type(e[field]) is bool for field in ['urgent', 'emergency', 'focus_required', 'assessment'])


def failures(result, expected):
    state = result['state']
    actual = {**state, 'parts': sorted(state.get('affected_body_parts', [])),
              'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
              'focus_required': state.get('focus_required') is True,
              'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', result['reply']))}
    return [field for field, value in expected.items() if actual.get(field) != (sorted(value) if field == 'parts' else value)]


class ScopeParaphraseTests(unittest.TestCase):
    def test_decimals_and_terminal_punctuation(self):
        self.assertIsNone(scope('My knee hurts 4.5/10 for three days.'))
        for separator in [', ', '. ', '! ', '\n', ' while ', ' whereas ', ' habang ', ' samantalang ']:
            self.assertEqual(scope(f'My right knee hurts 4.5/10 today{separator}My left knee hurts 4.5/10 today.'), ['knee'])

    def test_shared_and_single_details(self):
        for message in ['My knee hurts, 4/10, for three days', 'My knee and elbow hurt 4/10 for three days.']:
            self.assertIsNone(scope(message))
            state = process_message(message, {})['state']
            self.assertEqual(state['stage'], 'GUIDANCE')
            self.assertNotIn('focus_required', state)
            self.assertEqual(state['severity'], 'moderate')
            self.assertEqual(state['duration'], 'days')

    def test_non_report_and_denial(self):
        for message in ['What if my knee hurts, my elbow is stiff?', 'My knee hurts. My elbow is stiff?',
                        'My knee hurts, my elbow is not stiff', 'Masakit tuhod ko, hindi naninigas siko ko',
                        ' ' * 2001 + 'My knee hurts, my elbow is stiff']:
            self.assertIsNone(scope(message), message)

    def test_selected_correction(self):
        state = process_message('My right knee hurts 7/10 for two weeks, my elbow is stiff 2/10 today', {})['state']
        self.assertTrue(state['focus_required'])
        state = process_message('Actually my left wrist hurts', state)['state']
        self.assertEqual(state['stage'], 'ASK_SEVERITY')
        self.assertEqual(state['side'], 'left')
        for field in ['severity', 'duration', 'focus_required']:
            self.assertNotIn(field, state)
        state = process_message('2', state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        state = process_message('today', state)['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertEqual(state['severity'], 'mild')
        self.assertEqual(state['duration'], 'acute')
        self.assertEqual(state['affected_body_parts'], ['wrist'])
        self.assertNotRegex(state['original_message'], r'knee|elbow|7/10|two weeks|right')

    def test_bounded_repeat_and_language(self):
        message = 'My right knee hurts 4/10 today and my left knee hurts 7/10 for two weeks'
        state = process_message(message, {})['state']
        state = process_message(message, state)['state']
        self.assertEqual(state['focus_clarifications'], 1)
        switched = process_message('Filipino please', state)['state']
        self.assertTrue(switched['focus_required'])
        self.assertEqual(switched['focus_clarifications'], 1)
        result = process_message(message, switched)
        self.assertNotIn('focus_required', result['state'])
        self.assertNotIn('original_message', result['state'])
        self.assertIn('Hindi ko maaasahang', result['reply'])
        self.assertNotIn('chat-assessment-summary', result['reply'])

    def test_safety_first(self):
        self.assertTrue(process_message('My knee hurts, my calf is swollen', {}).get('is_urgent'))
        self.assertTrue(process_message('My knee hurts. I cannot breathe', {}).get('is_emergency'))
        pending = process_message('My knee is swollen 4/10 for three days', {})['state']
        state = process_message('My knee hurts, my elbow is stiff', pending)['state']
        self.assertEqual(state['stage'], 'ASK_SAFETY')
        self.assertEqual(state['safety_screen'], 'joint_infection')
        self.assertNotIn('focus_required', state)

    def test_typo_focus_payload(self):
        state = process_message('My kenee huurts 7/10 for two weeks, my elbwo is stiff 2/10 today', {})['state']
        self.assertTrue(state['focus_required'])
        self.assertEqual(sorted(state['affected_body_parts']), ['elbow', 'knee'])
        self.assertRegex(state['original_message'], r'^(?:knee elbow|elbow knee)$')
        for field in ['side', 'severity', 'duration', 'care_category', 'symptoms']:
            self.assertNotIn(field, state)

    def test_clause_bounds(self):
        self.assertEqual(len(scope('My knee hurts, my elbow is stiff, my wrist aches, my ankle hurts')), 4)
        self.assertIsNone(scope('My knee hurts, my elbow is stiff, my wrist aches, my ankle hurts, my shoulder aches'))

    def test_endpoint_cases(self):
        rate_limiter.clear()
        self.addCleanup(rate_limiter.clear)
        client = app.test_client()
        for row in CASES:
            with self.subTest(case=row['id']):
                rate_limiter.clear()
                state = {'preferred_language': row['language']}
                for message in [*row['setup'], row['message']]:
                    response = client.post('/api/chat', json={'message': message, 'state': state})
                    self.assertEqual(response.status_code, 200)
                    result = response.get_json()
                    state = result['state']
                self.assertEqual(failures(result, row['expect']), [])


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        for message in row['setup']:
            state = process_message(message, state)['state']
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        self.assertTrue(isinstance(result['reply'], str) and result['reply'].strip())
        self.assertEqual(result['state']['schema_version'], 1)
        self.assertEqual(failures(result, row['expect']), [])
    return check


for case in CASES:
    setattr(ScopeParaphraseTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
