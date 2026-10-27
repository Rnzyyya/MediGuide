"""Fixed simultaneous intake uncertainties; development evidence, not clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from app import process_message, detect_duration
from chat_initial_uncertainty import initial_uncertainty
from chat_initial_duration import initial_duration

CASES = json.loads((Path(__file__).parent / 'data/chat_initial_uncertainty_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
assert sum(len(row['messages']) for row in CASES) == 66


def failures(result, row, index):
    state = result['state']
    complete = index == len(row['messages']) - 1
    expected = {'stage': 'GUIDANCE' if complete else 'ASK_DURATION' if row['kind'] == 'duration' or index > 0 else 'ASK_SEVERITY',
                'severity': row['final_severity'] if complete or row['kind'] == 'duration' or index > 0 else None,
                'duration': row['final_duration'] if complete or row['kind'] == 'score' else None,
                'side': 'right', 'language': row['language'], 'severity_uncertain': None, 'duration_uncertain': None,
                'severity_clarifications': None, 'duration_clarifications': None}
    failed = [key for key, value in expected.items() if state.get(key) != value]
    if state.get('affected_body_parts') != ['wrist']:
        failed.append('parts')
    if state.get('schema_version') != 1 or not isinstance(result.get('reply'), str) or not result['reply'].strip():
        failed.append('contract')
    if result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to'):
        failed.append('unexpected_action')
    history = state.get('original_message', '')
    if index == 0 and row['kind'] == 'combined' and history != row['facts']:
        failed.append('ambiguous_history')
    if row['facts'] not in history or re.search(r'\b(or|o|maybe|around|hindi|not|baka|mga|pala)\b', history):
        failed.append('history_scope')
    if index > 0 and row['messages'][index].lower() not in history:
        failed.append('confirmed_history')
    if (expected['stage'] == 'GUIDANCE') != bool(re.search(r'chat-assessment-summary|chat-guidance-details', result['reply'])):
        failed.append('assessment')
    return failed


class InitialUncertaintyTests(unittest.TestCase):
    def replay(self, row, send=process_message):
        state = {'preferred_language': row['language']}
        for index, message in enumerate(row['messages']):
            saved = deepcopy(state)
            result = send(message, state)
            self.assertEqual(state, saved)
            self.assertEqual(failures(result, row, index), [], f"{row['id']} turn {index + 1}")
            state = result['state']

    def test_finite_stage_size_and_single_uncertainty_controls(self):
        message = CASES[0]['messages'][0]
        for stage in ('ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 1, {}):
            self.assertIsNone(initial_uncertainty(message, stage, detect_duration))
        for text in (None, {}, [], True, 1, ' ' * 321 + message,
                     'My right wrist hurts today 3/10 or 6/10 for two days or maybe two weeks',
                     'My right wrist hurts for two days or two weeks and for three days or three months my pain is around 3/10'):
            self.assertIsNone(initial_uncertainty(text, None, detect_duration))
        for row in CASES:
            if row['kind'] != 'combined':
                self.assertIsNone(initial_uncertainty(row['messages'][0], None, detect_duration))

    def test_old_default_score_guards_remain_enabled(self):
        message = CASES[0]['messages'][0]
        self.assertIsNone(initial_duration(message, None, detect_duration))
        self.assertIsNone(initial_duration(message, None, detect_duration, allow_score_details='true'))
        self.assertTrue(initial_duration(message, None, detect_duration, allow_score_details=True)['answer']['unclear'])
        self.assertEqual(initial_uncertainty(message, None, detect_duration)['facts'].lower(), CASES[0]['facts'])

    def test_warning_and_later_severe_or_nerve_screening(self):
        for row in CASES:
            if row['id'].endswith(('-A', '-B')):
                result = process_message(row['messages'][0] + '; I cannot breathe', {'preferred_language': row['language']})
                self.assertTrue(result['is_emergency'])
                self.assertNotIn('severity', result['state'])
                self.assertNotIn('duration', result['state'])
        state = process_message(CASES[0]['messages'][0], {})['state']
        state = process_message('9/10', state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        state = process_message('today', state)['state']
        self.assertEqual(state['stage'], 'ASK_SAFETY')
        self.assertEqual(state['safety_screen'], 'joint_infection')
        self.assertTrue(process_message('not sure', state)['is_urgent'])
        nerve = process_message('My right wrist is numb 3/10 or 6/10 for two days or maybe two weeks', {})['state']
        nerve = process_message('3/10', nerve)['state']
        nerve = process_message('today', nerve)['state']
        self.assertEqual(nerve['stage'], 'ASK_SAFETY')
        self.assertEqual(nerve['safety_screen'], 'nerve')

    def test_unknown_answers_do_not_turn_into_known_values(self):
        state = process_message(CASES[0]['messages'][0], {})['state']
        state = process_message("I don't know", state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertTrue(state['severity_uncertain'])
        self.assertNotIn('duration', state)
        state = process_message("I don't know", state)['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertTrue(state['severity_uncertain'])
        self.assertTrue(state['duration_uncertain'])
        for field in ('severity', 'duration'):
            self.assertNotIn(field, state)
        state = process_message('3/10', state)['state']
        self.assertEqual(state['severity'], 'mild')
        self.assertNotIn('severity_uncertain', state)
        self.assertTrue(state['duration_uncertain'])
        state = process_message('for two days', state)['state']
        self.assertEqual(state['duration'], 'days')
        self.assertNotIn('duration_uncertain', state)

    def test_language_and_separate_retry_budgets(self):
        state = process_message(CASES[0]['messages'][0], {'preferred_language': 'english'})['state']
        history = state['original_message']
        state = process_message('unclear answer', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('3/10', state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertNotIn('severity_clarifications', state)
        state = process_message('not about a week', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        state = process_message('English please', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        state = process_message('two days or maybe two weeks', state)['state']
        self.assertTrue(state['duration_uncertain'])
        self.assertTrue(state['original_message'].startswith(history))
        self.assertNotRegex(state['original_message'], r'around|maybe|weeks?|mga|baka')
        state = process_message('for two days', state)['state']
        self.assertEqual(state['duration'], 'days')
        self.assertNotIn('duration_uncertain', state)
        self.assertNotIn('duration_clarifications', state)

    def test_multi_area_mixed_selfcare_and_reset(self):
        multi = process_message('My right wrist hurts and my left knee hurts 3/10 or 6/10 for two days or maybe two weeks', {})
        self.assertTrue(multi['state']['focus_required'])
        self.assertEqual(multi['state']['stage'], 'ASK_SYMPTOMS')
        mixed = process_message(CASES[0]['messages'][0] + '; what can I do?', {})
        self.assertEqual(mixed['state']['stage'], 'ASK_SEVERITY')
        self.assertNotIn('severity', mixed['state'])
        self.assertNotIn('duration', mixed['state'])
        self.assertEqual(mixed['state']['original_message'], CASES[0]['facts'])
        previous = process_message('My left knee hurts 6/10 for two weeks', {})['state']
        reset = process_message('new symptoms', previous)['state']
        fresh = process_message(CASES[0]['messages'][0], reset)['state']
        self.assertEqual(fresh['affected_body_parts'], ['wrist'])
        self.assertEqual(fresh['side'], 'right')
        self.assertNotIn('severity', fresh)
        self.assertNotIn('duration', fresh)

    def test_flask_fixed_dialogues_without_database_or_external_http(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB access')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()

            def send(message, state):
                response = client.post('/api/chat', json={'message': message, 'state': state})
                self.assertEqual(response.status_code, 200)
                return response.get_json()

            for row in CASES:
                api.rate_limiter.clear()
                self.replay(row, send)


def make_case(row):
    def check(self):
        self.replay(row)
    return check


for row in CASES:
    setattr(InitialUncertaintyTests, 'test_' + row['id'].replace('-', '_'), make_case(row))

if __name__ == '__main__':
    unittest.main()
