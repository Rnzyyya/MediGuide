"""Fixed synthetic mixed updates; not clinical or independent language accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

import app as api
from app import process_message
from app import detect_duration
from chat_followup_uncertainty import followup_uncertainty
from test_chat_followup_uncertainty import failures as followup_failures

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_mixed_update_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
assert sum(len(row['messages']) for row in CASES) == 87


def failures(result, row, index):
    family = next(family for family in CHALLENGE['families'] if family['id'] == row['id'].split('-')[1])
    return followup_failures(result, row, index, family=family)


class MixedUpdateTests(unittest.TestCase):
    def seed(self):
        return process_message(CASES[0]['messages'][0], {'preferred_language': 'english'})['state']

    def test_bounded_standalone_history_and_clear_correction_guards(self):
        state, update = self.seed(), CASES[4]['messages'][2]
        for history in (state['original_message'] + '. around 6/10',
                        state['original_message'] + '. my left knee hurts 6/10',
                        state['original_message'] + '. I had a different episode 6/10',
                        state['original_message'] + '. ' + '. '.join(['6/10'] * 7),
                        'My left and right wrist hurt 3/10 for two days. 6/10'):
            self.assertIsNone(followup_uncertainty(update, {**state, 'original_message': history}, detect_duration))
        for message in ('9/10, not around three', 'four days, not one month', '6/10'):
            self.assertIsNone(followup_uncertainty(message, state, detect_duration))

    def test_warning_and_later_severe_recent_screening(self):
        for row in CASES:
            if row['id'].endswith(('-A', '-B', '-C', '-D')):
                self.assertTrue(process_message(row['messages'][1] + '; I cannot breathe', self.seed())['is_emergency'])
        state = process_message('Actually my right wrist hurts 9/10 for two days or maybe two weeks', self.seed())['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        state = process_message('today', state)['state']
        self.assertEqual((state['stage'], state['safety_screen']), ('ASK_SAFETY', 'joint_infection'))
        urgent = process_message('not sure', state)
        self.assertTrue(urgent['is_urgent'])
        self.assertTrue(process_message(CASES[0]['messages'][1], urgent['state'])['is_urgent'])

    def test_previous_negative_safety_screen_is_not_reused(self):
        state = process_message('My right wrist hurts 9/10 today', {})['state']
        state = process_message('no', state)['state']
        self.assertEqual(state['safety_outcome'], 'clear')
        state = process_message('Actually my right wrist hurts around 3/10 today', state)['state']
        self.assertEqual((state['stage'], state['duration']), ('ASK_SEVERITY', 'acute'))
        self.assertNotIn('safety_outcome', state)
        self.assertEqual(process_message('9/10', state)['state']['stage'], 'ASK_SAFETY')

    def test_unknown_answers_and_language_keep_new_known_onset(self):
        state = process_message(CASES[0]['messages'][1], self.seed())['state']
        state = process_message('unclear answer', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        self.assertEqual(state['duration'], 'chronic')
        state = process_message('Hindi ko alam', state)['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertTrue(state['severity_uncertain'])
        self.assertEqual(state['duration'], 'chronic')
        state = process_message('3/10', state)['state']
        self.assertEqual((state['severity'], state['duration']), ('mild', 'chronic'))
        self.assertNotRegex(state['original_message'], r'6/10|two days|around')

    def test_active_area_keeps_the_second_report_isolated(self):
        areas = json.loads((Path(__file__).parent / 'data/chat_area_reports_challenge.json').read_text(encoding='utf-8'))
        state = process_message(areas['cases'][0]['message'], {})['state']
        state = process_message('Hand', state)['state']
        saved = deepcopy(state['area_reports'])
        state = process_message(CASES[3]['messages'][1], state)['state']
        self.assertEqual(state['affected_body_parts'], ['hand'])
        self.assertEqual((state['stage'], state['severity']), ('ASK_DURATION', 'moderate'))
        self.assertEqual(state['area_reports'], saved)
        state = process_message('for two days', state)['state']
        other = process_message('Discuss Toe', state)['state']
        self.assertEqual(other['affected_body_parts'], ['toe'])
        self.assertEqual((other['side'], other['duration']), ('left', 'chronic'))
        self.assertNotRegex(other['original_message'], r'hand|maybe|two days')

    def test_contract_rejects_stale_known_details_and_inferred_unknowns(self):
        for case_id, change in (('EN-C', {'original_message': 'my right wrist hurts for two days'}),
                                ('EN-D', {'original_message': 'my right wrist hurts 3/10'}),
                                ('EN-C', {'severity': 'moderate'}), ('EN-D', {'duration': 'days'})):
            row = next(row for row in CASES if row['id'] == case_id)
            result = process_message(row['messages'][1], self.seed())
            self.assertTrue(failures({**result, 'state': {**result['state'], **change}}, row, 1))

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
    setattr(MixedUpdateTests, 'test_' + row['id'].replace('-', '_'), make_case(row))

if __name__ == '__main__':
    unittest.main()
