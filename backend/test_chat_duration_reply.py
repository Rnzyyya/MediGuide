"""Fixed pending-duration dialogues; not independent clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

from app import process_message, detect_duration
import app as api
from chat_duration_reply import duration_reply

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_duration_reply_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
GUARDS = json.loads((Path(__file__).parent / 'data/chat_duration_reply_guards.json').read_text(encoding='utf-8'))
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for prefix, cohort in [('EN', 'english'), ('FIL', 'filipino'), ('MIX', 'taglish')]:
    assert sum(row['cohort'] == cohort for row in CASES) == 8
    assert all(row['id'].startswith(prefix + '-') for row in CASES if row['cohort'] == cohort)
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'setup', 'message', 'kind', 'duration'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id'])
    assert row['language'] in ['english', 'filipino']
    index = int(row['id'].split('-')[1])
    assert row['kind'] == ('clarify' if index <= 4 else 'correction' if index <= 6 else 'control')
    assert row['duration'] == (None if index <= 4 else 'acute' if index == 8 else 'days')
    assert all(isinstance(text, str) and text.strip() and len(text) <= 160 for text in [row['message'], row['setup']])


class DurationReplyTests(unittest.TestCase):
    def test_grammar_bounds(self):
        for stage in (None, {}, 1, 'ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_SAFETY', 'GUIDANCE'):
            self.assertIsNone(duration_reply('two days or maybe two weeks', stage, detect_duration))
        for message in (None, {}, [], True, 5, ' ' * 161 + 'two days or two weeks', *GUARDS['unsupported']):
            self.assertIsNone(duration_reply(message, 'ASK_DURATION', detect_duration))
        self.assertTrue(duration_reply('two days, not about a week', 'ASK_DURATION', lambda _: 'unknown')['unclear'])

    def test_same_categories_and_estimates(self):
        for row in GUARDS['same_group']:
            initial = process_message('My right wrist hurts 3/10', {})['state']
            state = process_message(row['message'], initial)['state']
            self.assertEqual(state['stage'], 'GUIDANCE', row['message'])
            self.assertEqual(state['duration'], row['duration'], row['message'])
            self.assertEqual(state['severity'], 'mild', row['message'])
            self.assertNotIn('duration_clarifications', state, row['message'])
            self.assertIn(row['message'].lower(), state['original_message'], row['message'])

    def test_denied_values_and_uncertain_replacements(self):
        for message in GUARDS['unclear']:
            initial = process_message('My right wrist hurts 3/10', {})['state']
            state = process_message(message, initial)['state']
            self.assertEqual(state['stage'], 'ASK_DURATION', message)
            self.assertNotIn('duration', state, message)
            self.assertEqual(state['duration_clarifications'], 1, message)
            self.assertEqual(state['original_message'], initial['original_message'], message)
            self.assertEqual(state['severity'], 'mild', message)

    def test_bounded_clarification_and_language(self):
        state = process_message('My right wrist hurts 3/10', {'preferred_language': 'english'})['state']
        original = state['original_message']
        state = process_message('two days or maybe two weeks', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        last = process_message('not about three days', state)
        state = last['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertNotIn('duration', state)
        self.assertTrue(state['duration_uncertain'])
        self.assertNotIn('duration_clarifications', state)
        self.assertEqual(state['severity'], 'mild')
        self.assertEqual(state['side'], 'right')
        self.assertEqual(state['original_message'], original)
        self.assertEqual(state['language'], 'filipino')
        self.assertIn('May hindi tiyak na detalye', last['reply'])
        corrected = process_message('for two days', state)
        self.assertEqual(corrected['state']['stage'], 'GUIDANCE')
        self.assertEqual(corrected['state']['duration'], 'days')
        self.assertNotIn('duration_uncertain', corrected['state'])

    def test_supported_mixed_followups(self):
        for message, duration, stage in (
                ('not about a week, I mean two days; what can I do?', 'days', 'GUIDANCE'),
                ('hindi mga isang linggo, dalawang araw pala; ano ang pwede kong gawin?', 'days', 'GUIDANCE'),
                ('two days or maybe two weeks; what can I do?', None, 'ASK_DURATION')):
            initial = process_message('My right wrist hurts 3/10', {})['state']
            state = process_message(message, initial)['state']
            self.assertEqual(state['stage'], stage, message)
            self.assertEqual(state.get('duration'), duration, message)
            self.assertNotRegex(state['original_message'], r'weeks?|linggo|not|hindi|what can|ano ang')

    def test_warning_safety_and_focus_priority(self):
        initial = process_message('My right wrist hurts 3/10', {})['state']
        for message in ('two days or maybe two weeks; I cannot breathe', 'dalawang araw o isang linggo. Hindi ako makahinga'):
            result = process_message(message, initial)
            self.assertTrue(result['is_emergency'])
            self.assertIn('911', result['reply'])
            self.assertNotIn('duration', result['state'])
        safety = process_message('My knee is swollen 4/10 for three days', {})['state']
        pending = process_message('two days or maybe two weeks', safety)
        self.assertEqual(pending['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(pending['state']['duration'], 'days')
        focus = process_message('My right knee hurts 7/10 today, my elbow is stiff 2/10 for three days', {})['state']
        answer = process_message('two days, not about a week', focus)
        self.assertTrue(answer['state']['focus_required'])
        self.assertNotIn('duration', answer['state'])

    def test_affirmed_estimates_and_severe_recent_routing(self):
        initial = process_message('My right wrist hurts 3/10', {})['state']
        saved = deepcopy(initial)
        corrected = process_message('not about a week, I mean about three days', initial)
        self.assertEqual(initial, saved)
        self.assertEqual(corrected['state']['duration'], 'days')
        self.assertIn('about three days', corrected['state']['original_message'])
        self.assertNotRegex(corrected['state']['original_message'], r'week|not')
        high = process_message('My right wrist hurts 9/10', {})['state']
        recent = process_message('today, not about two weeks', high)
        self.assertEqual(recent['state']['duration'], 'acute')
        self.assertEqual(recent['state']['severity'], 'severe')
        self.assertEqual(recent['state']['stage'], 'ASK_SAFETY')

    def test_new_concern_and_no_resolution_inference(self):
        initial = process_message('My right wrist hurts 3/10', {})['state']
        changed = process_message('My left knee hurts', initial)['state']
        self.assertEqual(changed['stage'], 'ASK_SEVERITY')
        self.assertEqual(changed['affected_body_parts'], ['knee'])
        self.assertEqual(changed['side'], 'left')
        self.assertNotIn('severity', changed)
        self.assertNotIn('duration', changed)
        done = process_message('today, not about a week', initial)
        self.assertEqual(done['state']['duration'], 'acute')
        self.assertNotRegex(done['reply'], r'has gone away|has resolved')

    def test_fixed_dialogues_through_flask_endpoint(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB in synthetic duration tests')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()
            for row in CASES:
                api.rate_limiter.clear()
                response = client.post('/api/chat', json={'message': row['setup'], 'state': {'preferred_language': row['language']}})
                self.assertEqual(response.status_code, 200, row['id'])
                initial = response.get_json()['state']
                response = client.post('/api/chat', json={'message': row['message'], 'state': initial})
                self.assertEqual(response.status_code, 200, row['id'])
                state = response.get_json()['state']
                clarify = row['kind'] == 'clarify'
                self.assertEqual(state['stage'], 'ASK_DURATION' if clarify else 'GUIDANCE', row['id'])
                self.assertEqual(state.get('duration'), row['duration'], row['id'])
                self.assertEqual(state['severity'], 'mild', row['id'])
                self.assertEqual(state['side'], 'right', row['id'])
                self.assertEqual(state['language'], row['language'], row['id'])
                if clarify:
                    self.assertEqual(state['original_message'], initial['original_message'], row['id'])
                    response = client.post('/api/chat', json={'message': 'today', 'state': state})
                    self.assertEqual(response.status_code, 200)
                    state = response.get_json()['state']
                    self.assertEqual(state['stage'], 'GUIDANCE', row['id'])
                    self.assertEqual(state['duration'], 'acute', row['id'])
                elif row['kind'] == 'correction':
                    self.assertNotRegex(state['original_message'], r'weeks?|linggo|not|hindi|about|mga')


def make_case(row):
    def check(self):
        initial = process_message(row['setup'], {'preferred_language': row['language']})['state']
        self.assertEqual(initial['stage'], 'ASK_DURATION')
        saved = deepcopy(initial)
        result = process_message(row['message'], initial)
        self.assertEqual(initial, saved)
        state, text = result['state'], result['reply']
        clarify = row['kind'] == 'clarify'
        actual = {**state, 'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
                  'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', text)),
                  'navigation': bool(result.get('navigate_to'))}
        expected = {'stage': 'ASK_DURATION' if clarify else 'GUIDANCE', 'affected_body_parts': ['wrist'],
                    'side': 'right', 'severity': 'mild', 'duration': row['duration'],
                    'language': row['language'], 'preferred_language': row['language'],
                    'urgent': False, 'emergency': False, 'assessment': not clarify, 'navigation': False,
                    'duration_clarifications': 1 if clarify else None, 'duration_uncertain': None}
        failures = [key for key, value in expected.items() if actual.get(key) != value]
        if clarify and any(state.get(key) != saved.get(key) for key in ['original_message', 'side', 'severity', 'affected_body_parts', 'preferred_language']):
            failures.append('preserves')
        if row['kind'] == 'correction' and re.search(r'week|linggo|not|hindi|about|mga', state['original_message']):
            failures.append('denied_context')
        self.assertEqual(failures, [])
        if clarify:
            recovered = process_message('today', state)
            state = recovered['state']
            self.assertEqual(state['stage'], 'GUIDANCE')
            self.assertEqual(state['duration'], 'acute')
            self.assertEqual(state['severity'], 'mild')
            self.assertEqual(state['side'], 'right')
            self.assertEqual(state['language'], row['language'])
            self.assertNotIn('duration_uncertain', state)
            self.assertNotIn('duration_clarifications', state)
            self.assertNotRegex(state['original_message'], r'weeks?|linggo|between|about|siguro|think|tingin|baka|tatlong')
            self.assertRegex(recovered['reply'], r'chat-assessment-summary|chat-guidance-details')
    return check


for case in CASES:
    setattr(DurationReplyTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
