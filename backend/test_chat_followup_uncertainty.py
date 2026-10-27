"""Fixed ongoing uncertainty cases; not clinical or independent language accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from app import process_message, detect_duration, detect_severity
from chat_followup_uncertainty import followup_uncertainty

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_followup_uncertainty_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
FAMILIES = {row['id']: row for row in CHALLENGE['families']}
assert len(CASES) == len({row['id'] for row in CASES}) == 24
assert sum(len(row['messages']) for row in CASES) == 84


def failures(result, row, index, *, family=None):
    state = result['state']
    family = FAMILIES[row['id'].split('-')[1]] if family is None else family
    expected = {**family['expect'][index], 'language': row['language'], 'side': 'right',
                'severity_uncertain': None, 'duration_uncertain': None,
                'severity_clarifications': None, 'duration_clarifications': None}
    failed = [key for key, value in expected.items() if state.get(key) != value]
    if state.get('affected_body_parts') != ['wrist']:
        failed.append('parts')
    if state.get('schema_version') != 1 or not isinstance(result.get('reply'), str) or not result['reply'].strip():
        failed.append('contract')
    if result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to'):
        failed.append('unexpected_action')
    history = state.get('original_message', '')
    if not re.search(r'wrist|pulso', history) or not re.search(r'hurt|masakit', history):
        failed.append('affirmed_complaint')
    if family['id'] == 'F' and not re.search(r'stiff|naninigas', history):
        failed.append('retained_symptom')
    if index > 0 and family['id'] != 'H':
        if re.search(r'\b(or|o|maybe|around|hindi|not|baka|mga|pala)\b', history):
            failed.append('history_scope')
        if expected['severity'] is None and detect_severity(history):
            failed.append('stale_score_history')
        if expected['duration'] is None and detect_duration(history) != 'unknown':
            failed.append('stale_onset_history')
        if family['id'] in ('C', 'F') and expected['duration'] is not None and detect_duration(history) != expected['duration']:
            failed.append('retained_onset')
        if family['id'] == 'D' and detect_severity(history) != expected['severity']:
            failed.append('retained_score')
    if (expected['stage'] == 'GUIDANCE') != bool(re.search(r'chat-assessment-summary|chat-guidance-details', result['reply'])):
        failed.append('assessment')
    return failed


class FollowupUncertaintyTests(unittest.TestCase):
    def seed(self):
        return process_message(CASES[0]['messages'][0], {'preferred_language': 'english'})['state']

    def test_helper_stage_type_size_and_history_guards(self):
        state, correction = self.seed(), CASES[0]['messages'][1]
        for change in ({'stage': 'ASK_SYMPTOMS'}, {'stage': 'ASK_SAFETY'}, {'focus_required': True},
                       {'reference_required': True}, {'safety_screen': 'nerve'}, {'safety_outcome': 'urgent'},
                       {'safety_outcome': 'uncertain'}, {'original_message': ''}, {'original_message': 'x' * 481},
                       {'original_message': 'My wrist hurts 3/10 today and my knee hurts 6/10 for two weeks'}):
            self.assertIsNone(followup_uncertainty(correction, {**state, **change}, detect_duration))
        for source in (None, [], 1, 'state'):
            self.assertIsNone(followup_uncertainty(correction, source, detect_duration))
        for message in (None, {}, [], True, 1, ' ' * 321 + correction):
            self.assertIsNone(followup_uncertainty(message, state, detect_duration))
        self.assertIsNone(followup_uncertainty('6/10', state, detect_duration))

    def test_warning_interrupts_each_phase_and_urgent_result_is_preserved(self):
        state = self.seed()
        for message in (CASES[0]['messages'][1], '9/10', 'today'):
            self.assertTrue(process_message('I cannot breathe', state)['is_emergency'])
            state = process_message(message, state)['state']
        self.assertEqual(state['stage'], 'ASK_SAFETY')
        self.assertEqual(state['safety_screen'], 'joint_infection')
        result = process_message('not sure', state)
        self.assertTrue(result['is_urgent'])
        result = process_message(CASES[0]['messages'][1], result['state'])
        self.assertTrue(result['is_urgent'])
        self.assertEqual(result['state']['safety_outcome'], 'uncertain')

    def test_previous_negative_screen_is_invalidated_for_recheck(self):
        state = process_message('My right wrist hurts 9/10 today', {})['state']
        state = process_message('no', state)['state']
        self.assertEqual(state['safety_outcome'], 'clear')
        state = process_message(CASES[0]['messages'][1], state)['state']
        self.assertNotIn('safety_outcome', state)
        self.assertNotIn('safety_screened', state)
        state = process_message('9/10', state)['state']
        state = process_message('today', state)['state']
        self.assertEqual(state['stage'], 'ASK_SAFETY')

    def test_unknown_answers_and_language_preserve_independent_budgets(self):
        state = process_message(CASES[0]['messages'][1], self.seed())['state']
        state = process_message('unclear answer', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message("I don't know", state)['state']
        self.assertTrue(state['severity_uncertain'])
        self.assertEqual(state['stage'], 'ASK_DURATION')
        state = process_message("I don't know", state)['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertTrue(state['duration_uncertain'])
        self.assertNotIn('severity', state)
        self.assertNotIn('duration', state)
        state = process_message('3/10', state)['state']
        self.assertTrue(state['duration_uncertain'])
        state = process_message('for two days', state)['state']
        self.assertEqual((state['severity'], state['duration']), ('mild', 'days'))

    def test_different_concern_does_not_reuse_wrist_history(self):
        state = process_message('My left knee hurts 3/10 or 6/10 for two days or maybe two weeks', self.seed())['state']
        self.assertEqual(state['affected_body_parts'], ['knee'])
        self.assertEqual(state['side'], 'left')
        self.assertNotRegex(state['original_message'], r'wrist')

    def test_active_area_uncertainty_preserves_saved_second_report(self):
        areas = json.loads((Path(__file__).parent / 'data/chat_area_reports_challenge.json').read_text(encoding='utf-8'))
        state = process_message(areas['cases'][0]['message'], {})['state']
        state = process_message('Hand', state)['state']
        saved = deepcopy(state['area_reports'])
        state = process_message(CASES[0]['messages'][1], state)['state']
        self.assertEqual(state['stage'], 'ASK_SEVERITY')
        self.assertEqual(state['area_reports'], saved)
        state = process_message('3/10', state)['state']
        state = process_message('for two days', state)['state']
        other = process_message('Discuss Toe', state)['state']
        self.assertEqual(other['affected_body_parts'], ['toe'])
        self.assertEqual((other['severity'], other['duration']), ('moderate', 'chronic'))
        self.assertNotRegex(other['original_message'], r'hand|around|maybe')

    def replay(self, row, send=process_message):
        state = {'preferred_language': row['language']}
        for index, message in enumerate(row['messages']):
            saved = deepcopy(state)
            result = send(message, state)
            self.assertEqual(state, saved)
            self.assertEqual(failures(result, row, index), [], f"{row['id']} turn {index + 1}")
            state = result['state']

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
    setattr(FollowupUncertaintyTests, 'test_' + row['id'].replace('-', '_'), make_case(row))

if __name__ == '__main__':
    unittest.main()
