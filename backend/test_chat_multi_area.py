"""Software routing checks for fixed invented pairs, not clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

import app as api
from app import process_message
from chat_multi_area import shared_pain_pair, valid_area_flow

CASES = json.loads((Path(__file__).parent / 'data/chat_multi_area_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 9


class MultiAreaTests(unittest.TestCase):
    def replay(self, row, send=process_message):
        state = {'preferred_language': row['language']}

        def turn(message, stage, parts):
            nonlocal state
            saved = deepcopy(state)
            result = send(message, state)
            self.assertEqual(state, saved)
            state = result['state']
            self.assertEqual(state['stage'], stage, message)
            self.assertEqual(state['affected_body_parts'], parts, message)
            self.assertEqual(state['language'], row['language'])
            self.assertFalse(result.get('is_emergency'))
            self.assertFalse(result.get('is_urgent'))
            self.assertFalse(result.get('navigate_to'))
            return result

        turn(row['message'], 'ASK_SYMPTOMS', [] if row['confirm'] else sorted(row['parts']))
        self.assertEqual(state['area_flow']['phase'], 'confirm' if row['confirm'] else 'choose')
        self.assertEqual(state['area_flow']['parts'], row['parts'])
        for field in ('original_message', 'severity', 'duration'):
            self.assertNotIn(field, state)
        if row['confirm']:
            turn('Oo' if row['language'] == 'filipino' else 'Yes', 'ASK_SYMPTOMS', sorted(row['parts']))
            self.assertEqual(state['area_flow']['phase'], 'choose')
        turn(row['first'], 'ASK_SEVERITY', [row['parts'][0]])
        self.assertEqual(state['area_flow']['active'], row['parts'][0])
        turn('3/10', 'ASK_DURATION', [row['parts'][0]])
        complete = turn('for two days', 'GUIDANCE', [row['parts'][0]])
        self.assertEqual(state['severity'], 'mild')
        self.assertEqual(state['duration'], 'days')
        self.assertIn(row['second'], complete['chips'])
        self.assertRegex(complete['reply'], r'chat-assessment-summary|chat-guidance-details')
        turn(row['second'], 'ASK_SEVERITY', [row['parts'][1]])
        for field in ('area_flow', 'severity', 'duration', 'side', 'safety_screened', 'severity_uncertain', 'duration_uncertain'):
            self.assertNotIn(field, state)
        self.assertEqual(state['original_message'], f"{row['parts'][1]} pain")
        turn('6/10', 'ASK_DURATION', [row['parts'][1]])
        turn('for one week', 'GUIDANCE', [row['parts'][1]])
        self.assertEqual(state['severity'], 'moderate')
        self.assertEqual(state['duration'], 'chronic')
        self.assertNotRegex(state['original_message'], r'3/10|two days')

    def test_confirmation_denial_bounded_retries_and_language(self):
        initial = process_message(CASES[1]['message'], {'preferred_language': 'english'})
        self.assertRegex(initial['reply'], r'Do you mean.*hand and toes')
        self.assertEqual(initial['chips'], ['Yes', 'No'])
        denied = process_message('No', initial['state'])
        self.assertNotIn('area_flow', denied['state'])
        self.assertEqual(denied['state']['affected_body_parts'], [])
        first = process_message('not sure', initial['state'])
        self.assertEqual(first['state']['area_flow']['attempts'], 1)
        changed = process_message('Filipino please', first['state'])
        self.assertEqual(changed['state']['area_flow']['attempts'], 1)
        self.assertIn('ibig mo bang sabihin', changed['reply'])
        last = process_message('hindi ko alam', changed['state'])
        self.assertNotIn('area_flow', last['state'])
        self.assertEqual(last['state']['affected_body_parts'], [])
        self.assertNotIn('chat-assessment-summary', last['reply'])

    def test_reverse_choice_and_language(self):
        state = process_message(CASES[0]['message'], {'preferred_language': 'english'})['state']
        for text in ('Toe', '3/10', 'Filipino please'):
            state = process_message(text, state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertEqual(state['area_flow']['active'], 'toe')
        complete = process_message('for two days', state)
        self.assertIn('Sunod: Kamay', complete['chips'])
        self.assertNotIn('severity', process_message('Sunod: Kamay', complete['state'])['state'])

    def test_warning_and_safety_priority(self):
        choose = process_message(CASES[0]['message'], {})['state']
        confirm = process_message(CASES[1]['message'], {})['state']
        active = process_message('Hand', choose)['state']
        for state in (choose, confirm, active):
            warning = process_message('I cannot breathe', state)
            self.assertTrue(warning['is_emergency'])
            self.assertNotIn('area_flow', warning['state'])
            self.assertEqual(warning['chips'], [])
        severe = process_message('My hand hurts 9/10 today', active)
        self.assertEqual(severe['state']['stage'], 'ASK_SAFETY')
        self.assertNotIn('Discuss Toe', severe['chips'])
        cannot_skip = process_message('Toe', severe['state'])
        self.assertEqual(cannot_skip['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(cannot_skip['state']['affected_body_parts'], ['hand'])
        unsafe = process_message("I don't know", severe['state'])
        self.assertTrue(unsafe['is_urgent'])
        self.assertNotIn('area_flow', unsafe['state'])
        self.assertNotIn('Discuss Toe', unsafe['chips'])
        self.assertTrue(process_message('Discuss Toe', unsafe['state'])['is_urgent'])

    def test_non_pair_reports_and_boundaries(self):
        for text in ('My hand hurts 3/10 for two days and my toes hurt 8/10 today',
                     'No hand pain and my toes hurt', 'What if my hand and toes hurt?',
                     'My hand and toes hurt after an accident', 'My hand and toes hurt 3/10 today',
                     'My hand and finger hurts', 'My jaw and toes hurt', 'My hands and hand hurt',
                     'My hand and toes and knees hurt', ' ' * 241 + CASES[0]['message']):
            self.assertIsNone(shared_pain_pair(text), text)
        result = process_message('My hand hurts 3/10 for two days and my toes hurt 8/10 today', {})
        self.assertTrue(result['state']['focus_required'])
        self.assertNotIn('area_flow', result['state'])
        self.assertNotEqual(result['state']['stage'], 'GUIDANCE')

    def test_reset_new_complaint_navigation_and_early_switch(self):
        state = process_message(CASES[0]['message'], {})['state']
        for text in ('Hand', 'My right hand hurts 3/10'):
            state = process_message(text, state)['state']
        early = process_message('Toe', state)['state']
        self.assertEqual(early['affected_body_parts'], ['toe'])
        for field in ('side', 'severity', 'area_flow'):
            self.assertNotIn(field, early)
        state = process_message('for two days', state)['state']
        self.assertNotIn('area_flow', process_message('Start over', state)['state'])
        fresh = process_message('My knee hurts', state)['state']
        self.assertEqual(fresh['affected_body_parts'], ['knee'])
        self.assertNotIn('area_flow', fresh)
        self.assertNotIn('severity', fresh)
        navigation = process_message('Book appointment', state)
        self.assertEqual(navigation['navigate_to'], '/appointments')
        self.assertNotIn('area_flow', navigation['state'])

    def test_untrusted_metadata(self):
        valid = shared_pain_pair(CASES[0]['message'])
        self.assertIsNotNone(valid_area_flow(valid))
        process_message('Toe', {'stage': 'ASK_SAFETY', 'safety_screen': 'invalid',
                                'area_flow': {**valid, 'phase': 'active', 'active': 'hand'}})
        for value in (None, [], 1, {}, {**valid, 'attempts': True}, {**valid, 'attempts': 2},
                      {**valid, 'active': 'hand'}, {**valid, 'phase': []}, {**valid, 'parts': [{}, 'toe']},
                      {**valid, 'parts': ['hand', 'hand']}, {**valid, 'parts': ['hand', 'toe', 'knee']},
                      {**valid, 'history': 'private arbitrary text'}, {**valid, 'phase': 'active', 'active': 'knee'}):
            self.assertIsNone(valid_area_flow(value))
            process_message('My elbow hurts', {'area_flow': value})

    def test_completed_followup_has_one_offer(self):
        state = process_message(CASES[0]['message'], {})['state']
        for text in ('Hand', '3/10', 'for two days'):
            state = process_message(text, state)['state']
        result = process_message('what can I do? I have hand pain', state)
        self.assertEqual(result['reply'].count('Would you like to discuss'), 1)

    def test_fixed_dialogues_through_flask_without_db_or_external_http(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No database access')), \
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
    setattr(MultiAreaTests, f"test_{row['id'].replace('-', '_')}", make_case(row))

if __name__ == '__main__':
    unittest.main()
