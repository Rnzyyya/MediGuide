"""Fixed full-dialogue score statements, not independent clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

from app import process_message
import app as api
from chat_score_statement import score_statement as statement

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_score_statement_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
GUARDS = json.loads((Path(__file__).parent / 'data/chat_score_statement_guards.json').read_text(encoding='utf-8'))
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for prefix, cohort in [('EN', 'english'), ('FIL', 'filipino'), ('MIX', 'taglish')]:
    assert sum(row['cohort'] == cohort for row in CASES) == 8
    assert all(row['id'].startswith(prefix + '-') for row in CASES if row['cohort'] == cohort)
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'setup', 'message', 'kind'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id']) and row['language'] in ['english', 'filipino']
    index = int(row['id'].split('-')[1])
    assert row['kind'] == ('clarify' if index <= 4 else 'correction' if index <= 6 else 'control')
    assert all(isinstance(value, str) and value.strip() and len(value) <= 160 for value in [row['message'], row['setup']])


class ScoreStatementTests(unittest.TestCase):
    def test_finite_grammar_and_uncertain_replacements(self):
        for message in GUARDS['unclear']:
            self.assertEqual(statement(message, 'ASK_SEVERITY'), {'kind': 'unclear', 'score': None}, message)
        for row in GUARDS['corrections']:
            self.assertEqual(statement(row['message'], 'ASK_SEVERITY'), {'kind': 'correction', 'score': row['score']}, row['message'])

    def test_whole_statement_bounds(self):
        for stage in (None, {}, 1, 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'ask_severity'):
            self.assertIsNone(statement('not around 5/10', stage))
        for message in (None, {}, [], True, 5, ' ' * 161 + 'not around 5/10', *GUARDS['outside_grammar']):
            self.assertIsNone(statement(message, 'ASK_SEVERITY'))

    def test_unclear_corrections_preserve_the_complaint(self):
        for message in GUARDS['unclear']:
            initial = process_message('My right wrist hurts today', {})['state']
            result = process_message(message, initial)
            self.assertEqual(result['state']['stage'], 'ASK_SEVERITY', message)
            self.assertNotIn('severity', result['state'], message)
            self.assertEqual(result['state']['original_message'], initial['original_message'], message)
            self.assertEqual(result['state']['severity_clarifications'], 1, message)
            self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')

    def test_bounded_clarification_and_language(self):
        state = process_message('My right wrist hurts today', {'preferred_language': 'english'})['state']
        original = state['original_message']
        state = process_message('not around 5/10', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        result = process_message('sa tingin ko 5/10 po', state)
        state = result['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertNotIn('severity', state)
        self.assertTrue(state['severity_uncertain'])
        self.assertNotIn('severity_clarifications', state)
        self.assertEqual(state['original_message'], original)
        self.assertEqual(state['side'], 'right')
        self.assertEqual(state['duration'], 'acute')
        self.assertEqual(state['language'], 'filipino')
        self.assertIn('May hindi tiyak na detalye', result['reply'])
        self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')

    def test_zero_and_missing_onset(self):
        state = process_message('My right wrist hurts', {})['state']
        state = process_message('not 4-6/10', state)['state']
        corrected = process_message('not 7/10, it is zero', state)
        state = corrected['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertEqual(state['severity'], 'mild')
        self.assertNotIn('duration', state)
        self.assertNotIn('severity_clarifications', state)
        self.assertNotRegex(state['original_message'], r'7/10|4-6|not')
        completed = process_message('today', state)
        self.assertEqual(completed['state']['stage'], 'GUIDANCE')
        self.assertEqual(completed['state']['duration'], 'acute')
        self.assertEqual(completed['state']['severity'], 'mild')
        self.assertNotRegex(completed['reply'], r'has gone away|has resolved')

    def test_supported_followup_facts(self):
        for message, severity, stage in (
                ('not about 7/10, I mean 3/10; what can I do?', 'mild', 'GUIDANCE'),
                ('hindi mga 7/10, 3/10 pala; ano ang pwede kong gawin?', 'mild', 'GUIDANCE'),
                ('I think 5/10; what can I do?', None, 'ASK_SEVERITY')):
            initial = process_message('My right wrist hurts today', {})['state']
            result = process_message(message, initial)
            self.assertEqual(result['state']['stage'], stage, message)
            self.assertEqual(result['state'].get('severity'), severity, message)
            self.assertNotRegex(result['state']['original_message'], r'7/10|think|about|mga|what can|ano ang')

    def test_safety_warning_and_focus_priority(self):
        initial = process_message('My right wrist hurts today', {})['state']
        for message in ('not around 5/10; I cannot breathe', 'hindi mga 5/10 po. Hindi ako makahinga'):
            result = process_message(message, initial)
            self.assertTrue(result['is_emergency'])
            self.assertNotIn('severity', result['state'])
            self.assertIn('911', result['reply'])
        safety = process_message('My knee is swollen 4/10 for three days', {})['state']
        result = process_message('not around 5/10', safety)
        self.assertEqual(result['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(result['state']['severity'], 'moderate')
        focus = process_message('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days', {})['state']
        pending = process_message('not about 7/10, I mean 3/10', focus)
        self.assertTrue(pending['state']['focus_required'])
        self.assertNotIn('severity', pending['state'])

    def test_high_affirmed_correction_and_immutability(self):
        initial = process_message('My right wrist hurts today', {})['state']
        saved = deepcopy(initial)
        result = process_message('9/10, not around three', initial)
        self.assertEqual(initial, saved)
        self.assertEqual(result['state']['severity'], 'severe')
        self.assertEqual(result['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(result['state']['side'], 'right')
        self.assertEqual(result['state']['duration'], 'acute')
        self.assertNotRegex(result['state']['original_message'], r'not|around|three')

    def test_fixed_dialogues_through_flask_endpoint(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB in synthetic score-statement tests')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()
            for row in CASES:
                api.rate_limiter.clear()
                response = client.post('/api/chat', json={'message': row['setup'], 'state': {'preferred_language': row['language']}})
                self.assertEqual(response.status_code, 200)
                initial = response.get_json()['state']
                response = client.post('/api/chat', json={'message': row['message'], 'state': initial})
                self.assertEqual(response.status_code, 200)
                state = response.get_json()['state']
                clarify = row['kind'] == 'clarify'
                self.assertEqual(state['stage'], 'ASK_SEVERITY' if clarify else 'GUIDANCE', row['id'])
                self.assertEqual(state.get('severity'), None if clarify else 'mild', row['id'])
                self.assertEqual(state['language'], row['language'], row['id'])
                self.assertEqual(state['affected_body_parts'], ['wrist'], row['id'])
                self.assertEqual(state['side'], 'right', row['id'])
                if clarify:
                    self.assertEqual(state['original_message'], initial['original_message'], row['id'])
                    response = client.post('/api/chat', json={'message': '2 po', 'state': state})
                    self.assertEqual(response.status_code, 200)
                    state = response.get_json()['state']
                    self.assertEqual(state['stage'], 'GUIDANCE', row['id'])
                    self.assertEqual(state['severity'], 'mild', row['id'])
                    self.assertEqual(state['duration'], 'acute', row['id'])
                elif row['kind'] == 'correction':
                    self.assertNotRegex(state['original_message'], r'7/10|not|hindi|about|mga|around')


def make_case(row):
    def check(self):
        initial = process_message(row['setup'], {'preferred_language': row['language']})['state']
        self.assertEqual(initial['stage'], 'ASK_SEVERITY')
        saved = deepcopy(initial)
        result = process_message(row['message'], initial)
        self.assertEqual(initial, saved)
        state, text = result['state'], result['reply']
        clarify = row['kind'] == 'clarify'
        actual = {**state, 'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
                  'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', text)),
                  'navigation': bool(result.get('navigate_to'))}
        expected = {'stage': 'ASK_SEVERITY' if clarify else 'GUIDANCE', 'affected_body_parts': ['wrist'],
                    'side': 'right', 'severity': None if clarify else 'mild', 'duration': 'acute',
                    'language': row['language'], 'preferred_language': row['language'],
                    'urgent': False, 'emergency': False, 'assessment': not clarify, 'navigation': False,
                    'severity_clarifications': 1 if clarify else None, 'severity_uncertain': None}
        failures = [key for key, value in expected.items() if actual.get(key) != value]
        if clarify and any(state.get(key) != saved.get(key) for key in ['original_message', 'side', 'duration', 'affected_body_parts', 'preferred_language']):
            failures.append('preserves')
        if row['kind'] == 'correction' and re.search(r'7/10|not|hindi|about|mga|around', state['original_message']):
            failures.append('denied_context')
        self.assertEqual(failures, [])
        if clarify:
            recovered = process_message('2 po', state)['state']
            self.assertEqual(recovered['stage'], 'GUIDANCE')
            self.assertEqual(recovered['severity'], 'mild')
            self.assertEqual(recovered['duration'], 'acute')
            self.assertEqual(recovered['side'], 'right')
            self.assertEqual(recovered['language'], row['language'])
            self.assertNotIn('severity_uncertain', recovered)
            self.assertNotIn('severity_clarifications', recovered)
            self.assertNotRegex(recovered['original_message'], r'5/10|4-6|think|tingin|about|around')
    return check


for case in CASES:
    setattr(ScoreStatementTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
