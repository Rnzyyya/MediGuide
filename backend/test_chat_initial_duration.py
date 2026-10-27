"""Fixed initial-duration dialogues; not independent clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from app import process_message, detect_duration
from chat_initial_duration import initial_duration

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_initial_duration_challenge.json').read_text(encoding='utf-8'))
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
CASES = CHALLENGE['cases']
GUARDS = json.loads((Path(__file__).parent / 'data/chat_initial_duration_guards.json').read_text(encoding='utf-8'))
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for row in CASES:
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id'])
    assert row['cohort'] == {'EN': 'english', 'FIL': 'filipino', 'MIX': 'taglish'}[row['id'].split('-')[0]]
    assert row['language'] in ('english', 'filipino') and len(row['message']) <= 320 and row['message'].startswith(row['facts'])
    group = int(row['id'].split('-')[1])
    assert row['kind'] == ('clarify' if group <= 4 else 'correction' if group <= 6 else 'estimate' if group == 7 else 'same_group')
    assert row['duration'] == (None if group <= 4 else 'days')
for cohort in ('english', 'filipino', 'taglish'):
    assert sum(row['cohort'] == cohort for row in CASES) == 8


class InitialDurationTests(unittest.TestCase):
    def test_helper_bounds_and_score_clauses(self):
        message = CASES[0]['message']
        for stage in ('ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 1, {}):
            self.assertIsNone(initial_duration(message, stage, detect_duration))
        for text in (None, {}, [], True, 1, ' ' * 321 + message, *GUARDS['unsupported']):
            self.assertIsNone(initial_duration(text, None, detect_duration))
        self.assertTrue(initial_duration(message, 'ASK_SYMPTOMS', detect_duration)['answer']['unclear'])

    def test_specific_body_and_focus_required(self):
        unknown = process_message('I have pain 3/10 for two days or maybe two weeks', {})
        self.assertEqual(unknown['state']['stage'], 'ASK_SYMPTOMS')
        self.assertEqual(unknown['state']['affected_body_parts'], [])
        focused = process_message('My right knee hurts 3/10, my left elbow hurts 6/10 for two days or maybe two weeks', {})
        self.assertTrue(focused['state']['focus_required'])
        self.assertNotEqual(focused['state']['stage'], 'GUIDANCE')

    def test_affirmed_and_same_category_wording(self):
        for row in GUARDS['clear']:
            state = process_message(row['message'], {})['state']
            self.assertEqual(state['stage'], 'GUIDANCE')
            self.assertEqual(state['duration'], 'days')
            self.assertEqual(state['severity'], 'mild')
            self.assertIn(row['text'], state['original_message'])
            self.assertNotRegex(state['original_message'], r'weeks?|linggo|not|hindi|about|mga')

    def test_bounded_attempts_language_and_correction(self):
        state = process_message(CASES[0]['message'], {'preferred_language': 'english'})['state']
        original = state['original_message']
        self.assertNotIn('duration_clarifications', state)
        state = process_message('not about three days', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        uncertain = process_message('two days or maybe two weeks', state)
        state = uncertain['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertNotIn('duration', state)
        self.assertTrue(state['duration_uncertain'])
        self.assertEqual(state['original_message'], original)
        self.assertEqual(state['severity'], 'mild')
        self.assertIn('May hindi tiyak na detalye', uncertain['reply'])
        corrected = process_message('for two days', state)
        self.assertEqual(corrected['state']['duration'], 'days')
        self.assertNotIn('duration_uncertain', corrected['state'])
        self.assertEqual(corrected['state']['language'], 'filipino')

    def test_warning_and_safety_priority(self):
        for message in (CASES[0]['message'] + '; I cannot breathe', CASES[8]['message'] + '; Hindi ako makahinga'):
            warning = process_message(message, {})
            self.assertTrue(warning['is_emergency'])
            self.assertIn('911', warning['reply'])
            self.assertNotIn('duration', warning['state'])
        severe = process_message('My right wrist hurts 9/10 not about a week, I mean today', {})
        self.assertEqual(severe['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(severe['state']['safety_screen'], 'joint_infection')
        self.assertEqual(severe['state']['severity'], 'severe')
        self.assertEqual(severe['state']['duration'], 'acute')
        urgent = process_message("I'm not sure", severe['state'])
        self.assertTrue(urgent['is_urgent'])
        self.assertEqual(urgent['state']['safety_outcome'], 'uncertain')

    def test_missing_and_verbal_intensity(self):
        missing = process_message('My right wrist hurts for two days or maybe two weeks', {})
        self.assertEqual(missing['state']['stage'], 'ASK_SEVERITY')
        self.assertNotIn('severity', missing['state'])
        self.assertNotIn('duration', missing['state'])
        next_turn = process_message('3/10', missing['state'])
        self.assertEqual(next_turn['state']['stage'], 'ASK_DURATION')
        self.assertEqual(next_turn['state']['severity'], 'mild')
        verbal = process_message('My right wrist has moderate pain for two days or maybe two weeks', {})
        self.assertEqual(verbal['state']['stage'], 'ASK_DURATION')
        self.assertEqual(verbal['state']['severity'], 'moderate')

    def test_supported_mixed_selfcare(self):
        for message, stage, duration in (
                (CASES[0]['message'] + '; what can I do?', 'ASK_DURATION', None),
                (GUARDS['clear'][0]['message'] + '; what can I do?', 'GUIDANCE', 'days')):
            result = process_message(message, {})
            self.assertEqual(result['state']['stage'], stage)
            self.assertEqual(result['state'].get('duration'), duration)
            self.assertEqual(result['state']['severity'], 'mild')
            self.assertNotRegex(result['state']['original_message'], r'what can|weeks?|about|not')

    def test_reset_starts_fresh(self):
        previous = process_message('My left knee hurts 6/10 for two weeks', {})['state']
        snapshot = deepcopy(previous)
        reset = process_message('new symptoms', previous)['state']
        self.assertEqual(previous, snapshot)
        state = process_message(CASES[0]['message'], reset)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertEqual(state['side'], 'right')
        self.assertEqual(state['severity'], 'mild')
        self.assertNotIn('duration', state)
        self.assertNotRegex(state['original_message'], r'knee|6/10|weeks?')

    def test_fixed_dialogues_through_flask(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No synthetic initial-duration DB access')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()
            for row in CASES:
                api.rate_limiter.clear()
                response = client.post('/api/chat', json={'message': row['message'], 'state': {'preferred_language': row['language']}})
                self.assertEqual(response.status_code, 200, row['id'])
                state = response.get_json()['state']
                self.assertEqual(state['stage'], 'ASK_DURATION' if row['kind'] == 'clarify' else 'GUIDANCE', row['id'])
                self.assertEqual(state.get('duration'), row['duration'], row['id'])
                self.assertEqual(state['side'], 'right', row['id'])
                self.assertEqual(state['severity'], 'mild', row['id'])
                self.assertEqual(state['language'], row['language'], row['id'])
                if row['kind'] == 'clarify':
                    self.assertEqual(state['original_message'], row['facts'].lower(), row['id'])
                    response = client.post('/api/chat', json={'message': 'today', 'state': state})
                    self.assertEqual(response.status_code, 200)
                    state = response.get_json()['state']
                    self.assertEqual(state['stage'], 'GUIDANCE', row['id'])
                    self.assertEqual(state['duration'], 'acute', row['id'])
                elif row['kind'] == 'correction':
                    self.assertNotRegex(state['original_message'], r'weeks?|linggo|not|hindi|about|mga')


def make_case(row):
    def check(self):
        source = {'preferred_language': row['language']}
        saved = deepcopy(source)
        result = process_message(row['message'], source)
        self.assertEqual(source, saved)
        state = result['state']
        clarify = row['kind'] == 'clarify'
        expected = {'stage': 'ASK_DURATION' if clarify else 'GUIDANCE', 'affected_body_parts': ['wrist'],
                    'side': 'right', 'severity': 'mild', 'duration': row['duration'],
                    'language': row['language'], 'preferred_language': row['language'],
                    'duration_clarifications': None, 'duration_uncertain': None,
                    'urgent': False, 'emergency': False, 'assessment': not clarify, 'navigation': False}
        actual = {**state, 'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
                  'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', result['reply'])),
                  'navigation': bool(result.get('navigate_to'))}
        failures = [key for key, value in expected.items() if actual.get(key) != value]
        if clarify and state['original_message'] != row['facts'].lower():
            failures.append('uncertain_history')
        if not clarify and row['affirmed'] not in state['original_message']:
            failures.append('affirmed_history')
        if row['kind'] == 'correction' and re.search(r'weeks?|linggo|not|hindi|about|mga', state['original_message']):
            failures.append('denied_history')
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
            self.assertNotRegex(state['original_message'], r'weeks?|linggo|about|mga|siguro|not|hindi')
            self.assertRegex(recovered['reply'], r'chat-assessment-summary|chat-guidance-details')
    return check


for case in CASES:
    setattr(InitialDurationTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
