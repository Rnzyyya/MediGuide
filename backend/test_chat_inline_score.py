"""Fixed sentence-internal score dialogues, not independent clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

from app import process_message
import app as api
from chat_initial_score import initial_score

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_inline_score_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
GUARDS = json.loads((Path(__file__).parent / 'data/chat_inline_score_guards.json').read_text(encoding='utf-8'))
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for prefix, cohort in [('EN', 'english'), ('FIL', 'filipino'), ('MIX', 'taglish')]:
    assert sum(row['cohort'] == cohort for row in CASES) == 8
    assert all(row['id'].startswith(prefix + '-') for row in CASES if row['cohort'] == cohort)
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'kind', 'part', 'side', 'duration', 'message'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id'])
    index = int(row['id'].split('-')[1])
    assert row['kind'] == ('clarify' if index <= 4 else 'correction' if index <= 6 else 'exact_control' if index == 7 else 'prior_control')
    assert row['language'] in ['english', 'filipino'] and row['part'] in ['wrist', 'elbow', 'shoulder', 'knee']
    assert row['side'] in ['left', 'right'] and row['duration'] in ['acute', 'days', 'chronic']
    assert isinstance(row['message'], str) and row['message'].strip() and len(row['message']) <= 320


class InlineScoreTests(unittest.TestCase):
    def test_finite_onset_candidate(self):
        self.assertEqual(initial_score('My right wrist hurts around 5/10 today', None), {'facts': 'My right wrist hurts. today', 'score': None})
        self.assertEqual(initial_score('My right wrist hurts not 7/10, I mean zero since yesterday', None), {'facts': 'My right wrist hurts. since yesterday', 'score': 0})
        self.assertEqual(initial_score('My right wrist hurts around five, for 3 hrs!', None), {'facts': 'My right wrist hurts. for 3 hrs', 'score': None})

    def test_candidate_bounds(self):
        message = 'My right wrist hurts around 5/10 today'
        for stage in (None, 'ASK_SYMPTOMS'):
            self.assertIsNotNone(initial_score(message, stage))
        for stage in ({}, 1, False, 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 'new'):
            self.assertIsNone(initial_score(message, stage))
        for value in (None, {}, [], True, 5, ' ' * 321 + message, *GUARDS['unsupported']):
            self.assertIsNone(initial_score(value, None), value)

    def test_uncertain_replacements(self):
        for row in GUARDS['unclear']:
            state = process_message(row['message'], {})['state']
            self.assertEqual(state['stage'], 'ASK_SEVERITY', row['message'])
            self.assertNotIn('severity', state, row['message'])
            self.assertEqual(state['duration'], row['duration'], row['message'])
            self.assertEqual(state['side'], 'right', row['message'])
            self.assertEqual(state['affected_body_parts'], ['wrist'], row['message'])
            self.assertNotIn('severity_clarifications', state, row['message'])
            self.assertNotRegex(state['original_message'], r'7/10|3/10|4/10|6/10|about|around|siguro|not|hindi')

    def test_zero_and_high_corrections(self):
        zero = process_message('My right wrist hurts not 7/10, it is zero today', {})
        self.assertEqual(zero['state']['stage'], 'GUIDANCE')
        self.assertEqual(zero['state']['severity'], 'mild')
        self.assertEqual(zero['state']['duration'], 'acute')
        self.assertNotRegex(zero['state']['original_message'], r'not|7/10')
        self.assertNotRegex(zero['reply'], r'has gone away|has resolved')
        for onset, duration, stage in [('today', 'acute', 'ASK_SAFETY'), ('for three days', 'days', 'GUIDANCE')]:
            high = process_message(f'My right wrist hurts 9/10, not around three {onset}', {})
            self.assertEqual(high['state']['stage'], stage)
            self.assertEqual(high['state']['severity'], 'severe')
            self.assertEqual(high['state']['duration'], duration)
            self.assertNotRegex(high['state']['original_message'], r'not|around')

    def test_bounded_attempts_and_language(self):
        state = process_message('My right wrist hurts around 5/10 today', {'preferred_language': 'english'})['state']
        original = state['original_message']
        self.assertNotIn('severity_clarifications', state)
        state = process_message('Filipino please', state)['state']
        self.assertNotIn('severity_clarifications', state)
        state = process_message('not around 5/10', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        last = process_message('sa tingin ko 5/10 po', state)
        self.assertEqual(last['state']['stage'], 'GUIDANCE')
        self.assertNotIn('severity', last['state'])
        self.assertTrue(last['state']['severity_uncertain'])
        self.assertNotIn('severity_clarifications', last['state'])
        self.assertEqual(last['state']['original_message'], original)
        self.assertEqual(last['state']['duration'], 'acute')
        self.assertEqual(last['state']['language'], 'filipino')
        self.assertIn('May hindi tiyak na detalye', last['reply'])

    def test_supported_mixed_followups(self):
        for message in ('My right wrist hurts around 5/10 today; what can I do?',
                        'Masakit ang kanang pulso ko mga 5/10 ngayon; ano ang pwede kong gawin?'):
            source = {'preferred_language': 'filipino'}
            saved = deepcopy(source)
            result = process_message(message, source)
            self.assertEqual(source, saved)
            self.assertEqual(result['state']['stage'], 'ASK_SEVERITY')
            self.assertNotIn('severity', result['state'])
            self.assertEqual(result['state']['duration'], 'acute')
            self.assertEqual(result['state']['side'], 'right')
            self.assertNotRegex(result['state']['original_message'], r'around|mga|5/10|what can|ano ang')

    def test_raw_warning_scope_and_focus_priority(self):
        for message in ('My right wrist hurts, I cannot breathe, around 5/10 today',
                        'Masakit ang kanang pulso ko, hindi ako makahinga, mga 5/10 ngayon'):
            result = process_message(message, {})
            self.assertTrue(result['is_emergency'])
            self.assertIn('911', result['reply'])
            self.assertNotIn('severity', result['state'])
        focus = process_message('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days, around 5/10 yesterday', {})
        self.assertTrue(focus['state']['focus_required'])
        self.assertNotIn('severity', focus['state'])
        sample = process_message('What if my right wrist hurts around 5/10 today?', {})
        self.assertNotIn('severity', sample['state'])
        self.assertNotRegex(sample['reply'], r'chat-assessment-summary|chat-guidance-details')

    def test_conjunctions_particles_and_caller_state(self):
        for message in ('My left wrist hurts and around 5/10 for 3 hrs',
                        'Masakit ang kaliwang pulso ko at mga 5/10 kanina po.'):
            source = {'stage': 'ASK_SYMPTOMS', 'preferred_language': 'filipino'}
            saved = deepcopy(source)
            result = process_message(message, source)
            self.assertEqual(source, saved)
            self.assertEqual(result['state']['stage'], 'ASK_SEVERITY')
            self.assertEqual(result['state']['side'], 'left')
            self.assertEqual(result['state']['duration'], 'acute')
            completed = process_message('2 po', result['state'])
            self.assertEqual(completed['state']['stage'], 'GUIDANCE')
            self.assertEqual(completed['state']['severity'], 'mild')

    def test_fixed_dialogues_through_flask_endpoint(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB in synthetic inline-score tests')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()
            for row in CASES:
                api.rate_limiter.clear()
                response = client.post('/api/chat', json={'message': row['message'], 'state': {'preferred_language': row['language']}})
                self.assertEqual(response.status_code, 200, row['id'])
                state = response.get_json()['state']
                clarify = row['kind'] in {'clarify', 'prior_control'}
                self.assertEqual(state['stage'], 'ASK_SEVERITY' if clarify else 'GUIDANCE', row['id'])
                self.assertEqual(state.get('severity'), None if clarify else 'mild', row['id'])
                self.assertEqual(state['language'], row['language'], row['id'])
                self.assertEqual(state['affected_body_parts'], [row['part']], row['id'])
                self.assertEqual(state['side'], row['side'], row['id'])
                self.assertEqual(state['duration'], row['duration'], row['id'])
                if row['kind'] != 'exact_control':
                    self.assertNotRegex(state['original_message'], r'5/10|4-6|7/10|not|hindi|around|about|mga|think|tingin')
                if clarify:
                    response = client.post('/api/chat', json={'message': '2 po', 'state': state})
                    self.assertEqual(response.status_code, 200)
                    state = response.get_json()['state']
                    self.assertEqual(state['stage'], 'GUIDANCE', row['id'])
                    self.assertEqual(state['severity'], 'mild', row['id'])
                    self.assertEqual(state['duration'], row['duration'], row['id'])


def make_case(row):
    def check(self):
        source = {'preferred_language': row['language']}
        saved = deepcopy(source)
        result = process_message(row['message'], source)
        self.assertEqual(source, saved)
        state, text = result['state'], result['reply']
        clarify = row['kind'] in {'clarify', 'prior_control'}
        actual = {**state, 'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
                  'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', text)),
                  'navigation': bool(result.get('navigate_to'))}
        expected = {'stage': 'ASK_SEVERITY' if clarify else 'GUIDANCE', 'affected_body_parts': [row['part']],
                    'side': row['side'], 'duration': row['duration'], 'severity': None if clarify else 'mild',
                    'language': row['language'], 'preferred_language': row['language'],
                    'urgent': False, 'emergency': False, 'assessment': not clarify, 'navigation': False,
                    'severity_uncertain': None, 'severity_clarifications': None}
        failures = [key for key, value in expected.items() if actual.get(key) != value]
        if row['kind'] != 'exact_control' and re.search(r'5/10|4-6|7/10|not|hindi|around|about|mga|think|tingin', state['original_message']):
            failures.append('rejected_context')
        self.assertEqual(failures, [])
        if clarify:
            recovered = process_message('2 po', state)
            state = recovered['state']
            self.assertEqual(state['stage'], 'GUIDANCE')
            self.assertEqual(state['severity'], 'mild')
            self.assertEqual(state['affected_body_parts'], [row['part']])
            self.assertEqual(state['side'], row['side'])
            self.assertEqual(state['duration'], row['duration'])
            self.assertEqual(state['language'], row['language'])
            self.assertNotIn('severity_uncertain', state)
            self.assertNotIn('severity_clarifications', state)
            self.assertNotRegex(state['original_message'], r'5/10|4-6|around|about|mga|think|tingin')
            self.assertRegex(recovered['reply'], r'chat-assessment-summary|chat-guidance-details')
    return check


for case in CASES:
    setattr(InlineScoreTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
