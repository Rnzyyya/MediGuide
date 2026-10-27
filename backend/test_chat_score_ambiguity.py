"""Fixed pending-score cases; not independent clinical or translation accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

from app import process_message
import app as api
from chat_score_ambiguity import score_ambiguity as ambiguity

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_score_ambiguity_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
GUARDS = json.loads((Path(__file__).parent / 'data/chat_score_ambiguity_guards.json').read_text(encoding='utf-8'))
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for prefix, cohort in [('EN', 'english'), ('FIL', 'filipino'), ('MIX', 'taglish')]:
    assert sum(row['cohort'] == cohort for row in CASES) == 8
    assert all(row['id'].startswith(prefix + '-') for row in CASES if row['cohort'] == cohort)
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'setup', 'message', 'kind'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id']) and row['language'] in ['english', 'filipino']
    assert row['kind'] == ('clarify' if int(row['id'].split('-')[1]) <= 6 else 'control')
    assert all(isinstance(value, str) and value.strip() and len(value) <= 80 for value in [row['message'], row['setup']])


class ScoreAmbiguityTests(unittest.TestCase):
    def test_finite_grammar(self):
        for message in GUARDS['approximate']:
            self.assertEqual(ambiguity(message, 'ASK_SEVERITY'), 'approximate', message)
        for message in GUARDS['alternatives']:
            self.assertEqual(ambiguity(message, 'ASK_SEVERITY'), 'alternatives', message)
        for message in GUARDS['duplicates'] + GUARDS['outside_grammar']:
            self.assertIsNone(ambiguity(message, 'ASK_SEVERITY'), message)

    def test_type_stage_and_length(self):
        for stage in (None, {}, 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'ask_severity'):
            self.assertIsNone(ambiguity('about 5/10', stage))
        for message in (None, {}, [], True, 5, ' ' * 81 + 'about 5/10'):
            self.assertIsNone(ambiguity(message, 'ASK_SEVERITY'))

    def test_bounded_uncertainty_and_language(self):
        state = process_message('My right wrist hurts today', {'preferred_language': 'english'})['state']
        original = state['original_message']
        state = process_message('about 5/10', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        self.assertEqual(state['original_message'], original)
        final = process_message('4-6/10', state)
        state = final['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertEqual(state['language'], 'filipino')
        self.assertNotIn('severity', state)
        self.assertTrue(state['severity_uncertain'])
        self.assertNotIn('severity_clarifications', state)
        self.assertEqual(state['original_message'], original)
        self.assertEqual(state['duration'], 'acute')
        self.assertEqual(state['side'], 'right')
        self.assertIn('May hindi tiyak na detalye', final['reply'])
        self.assertNotRegex(final['reply'], r'chat-assessment-summary|chat-guidance-details')
        corrected = process_message('3/10', state)['state']
        self.assertEqual(corrected['stage'], 'GUIDANCE')
        self.assertEqual(corrected['severity'], 'mild')
        self.assertNotIn('severity_uncertain', corrected)

    def test_missing_onset(self):
        state = process_message('My right wrist hurts', {})['state']
        state = process_message('around five', state)['state']
        state = process_message('between two and eight', state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertTrue(state['severity_uncertain'])
        self.assertNotIn('severity', state)
        self.assertNotIn('duration', state)
        final = process_message('today', state)
        self.assertEqual(final['state']['stage'], 'GUIDANCE')
        self.assertNotIn('severity', final['state'])
        self.assertEqual(final['state']['duration'], 'acute')
        self.assertIn('Some details are uncertain', final['reply'])

    def test_clear_answer_clears_uncertainty(self):
        initial = process_message('My right wrist hurts today', {})['state']
        pending = process_message('about 8/10', initial)['state']
        recovered = process_message('2 po', pending)['state']
        self.assertEqual(recovered['stage'], 'GUIDANCE')
        self.assertEqual(recovered['severity'], 'mild')
        self.assertNotIn('severity_clarifications', recovered)
        self.assertNotIn('severity_uncertain', recovered)
        self.assertNotRegex(recovered['original_message'], r'8/10|about')
        self.assertEqual(recovered['duration'], 'acute')
        self.assertEqual(recovered['side'], 'right')
        stale = process_message('4-6/10', {**initial, 'severity': 'severe'})['state']
        self.assertEqual(stale['stage'], 'ASK_SEVERITY')
        self.assertNotIn('severity', stale)

    def test_supported_followup_facts(self):
        for message in ('about 5/10; what can I do?', 'mga 5/10 po; ano ang pwede kong gawin?'):
            initial = process_message('My right wrist hurts today', {})['state']
            result = process_message(message, initial)
            self.assertEqual(result['state']['stage'], 'ASK_SEVERITY')
            self.assertNotIn('severity', result['state'])
            self.assertEqual(result['state']['original_message'], initial['original_message'])
            self.assertRegex(result['reply'], r'Choose one score|Pumili ng isang score')

    def test_warning_safety_and_focus_priority(self):
        initial = process_message('My right wrist hurts today', {})['state']
        for message in ('about 5/10; I cannot breathe', 'mga 5/10 po. Hindi ako makahinga'):
            result = process_message(message, initial)
            self.assertTrue(result['is_emergency'])
            self.assertNotIn('severity', result['state'])
            self.assertIn('911', result['reply'])
        safety = process_message('My knee is swollen 4/10 for three days', {})['state']
        result = process_message('about 5/10', safety)
        self.assertEqual(result['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(result['state']['severity'], 'moderate')
        focus = process_message('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days', {})['state']
        result = process_message('about 5/10', focus)
        self.assertTrue(result['state']['focus_required'])
        self.assertNotIn('severity', result['state'])

    def test_duplicate_explicit_values(self):
        for message in GUARDS['duplicates']:
            initial = process_message('My right wrist hurts today', {})['state']
            result = process_message(message, initial)
            self.assertNotEqual(result['state']['stage'], 'ASK_SEVERITY')
            self.assertEqual(result['state']['severity'], 'mild' if message.startswith('zero') else 'moderate')
            self.assertNotIn('Choose one score', result['reply'])

    def test_fixed_challenge_through_flask_endpoint(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB in synthetic ambiguity tests')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()
            for row in CASES:
                api.rate_limiter.clear()
                response = client.post('/api/chat', json={'message': row['setup'], 'state': {'preferred_language': row['language']}})
                self.assertEqual(response.status_code, 200)
                initial = response.get_json()['state']
                response = client.post('/api/chat', json={'message': row['message'], 'state': initial})
                self.assertEqual(response.status_code, 200)
                result = response.get_json()
                state = result['state']
                self.assertEqual(state['stage'], 'ASK_SEVERITY' if row['kind'] == 'clarify' else 'GUIDANCE', row['id'])
                self.assertEqual(state.get('severity'), None if row['kind'] == 'clarify' else 'moderate', row['id'])
                self.assertEqual(state['language'], row['language'], row['id'])
                self.assertEqual(state['affected_body_parts'], ['wrist'], row['id'])
                self.assertEqual(state['side'], 'right', row['id'])
                if row['kind'] == 'clarify':
                    self.assertEqual(state['original_message'], initial['original_message'], row['id'])
                    self.assertIn('Pumili ng isang score' if row['language'] == 'filipino' else 'Choose one score', result['reply'])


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
                    'side': 'right', 'severity': None if clarify else 'moderate', 'duration': 'acute',
                    'language': row['language'], 'preferred_language': row['language'],
                    'urgent': False, 'emergency': False, 'assessment': not clarify, 'navigation': False,
                    'severity_clarifications': 1 if clarify else None, 'severity_uncertain': None}
        failures = [key for key, value in expected.items() if actual.get(key) != value]
        if clarify:
            if any(state.get(key) != saved.get(key) for key in ['original_message', 'side', 'duration', 'affected_body_parts', 'preferred_language']):
                failures.append('preserves')
            if ('Pumili ng isang score' if row['language'] == 'filipino' else 'Choose one score') not in text:
                failures.append('contains')
        self.assertEqual(failures, [])
    return check


for case in CASES:
    setattr(ScoreAmbiguityTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
