"""Explicit separate reports: researcher-authored software checks, not accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

import app as api
from app import process_message
from chat_area_reports import capture_area_reports, valid_area_reports

CASES = json.loads((Path(__file__).parent / 'data/chat_area_reports_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 9


class AreaReportTests(unittest.TestCase):
    def check_report(self, result, own, other, language):
        state = result['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertEqual(state['affected_body_parts'], [own['part']])
        self.assertEqual(state.get('side'), own['side'])
        self.assertEqual(state['severity'], own['severity'])
        self.assertEqual(state['duration'], own['duration'])
        self.assertEqual(state['language'], language)
        for word in (own['score'], own['onset'], own['symptom']):
            self.assertIn(word, state['original_message'])
        for word in (other['score'], other['onset'], other['part']):
            self.assertNotIn(word, state['original_message'])
        self.assertFalse(result.get('is_urgent'))
        self.assertFalse(result.get('is_emergency'))
        self.assertFalse(result.get('navigate_to'))
        self.assertRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')

    def replay(self, row, send=process_message):
        initial = {'preferred_language': row['language']}
        saved = deepcopy(initial)
        choice = send(row['message'], initial)
        self.assertEqual(initial, saved)
        self.assertTrue(choice['state']['focus_required'])
        self.assertIsNone(choice['state']['area_reports']['active'])
        for field in ('severity', 'duration', 'side', 'care_category', 'symptoms', 'area_flow'):
            self.assertNotIn(field, choice['state'])
        snapshot = deepcopy(choice['state'])
        first = send(row['first'], choice['state'])
        self.assertEqual(choice['state'], snapshot)
        own, other = row['reports'][row['selected']], row['reports'][1 - row['selected']]
        self.check_report(first, own, other, row['language'])
        self.assertEqual(first['state']['area_reports']['active'], own['part'])
        self.assertIn(row['next'], first['chips'])
        snapshot = deepcopy(first['state'])
        second = send(row['next'], first['state'])
        self.assertEqual(first['state'], snapshot)
        self.check_report(second, other, own, row['language'])
        self.assertNotIn('area_reports', second['state'])
        self.assertNotIn('area_flow', second['state'])

    def test_selection_and_language(self):
        start = process_message(CASES[0]['message'], {'preferred_language': 'english'})['state']
        selected = process_message('my hand first', start)['state']
        self.assertEqual(selected['severity'], 'mild')
        changed = process_message('Filipino please', selected)
        self.assertEqual(changed['state']['language'], 'filipino')
        self.assertIn('Sunod: Daliri ng paa', changed['chips'])
        second = process_message('Discuss Toe', changed['state'])
        self.assertEqual(second['state']['severity'], 'moderate')
        self.assertEqual(second['state']['duration'], 'chronic')
        self.assertEqual(second['state']['affected_body_parts'], ['toe'])
        self.assertEqual(second['state']['language'], 'filipino')

    def test_bounded_selection(self):
        state = process_message(CASES[0]['message'], {})['state']
        state = process_message('not sure', state)['state']
        self.assertEqual(state['focus_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['focus_clarifications'], 1)
        self.assertIn('area_reports', state)
        state = process_message('hindi ko alam', state)['state']
        self.assertNotIn('area_reports', state)
        self.assertNotIn('focus_required', state)

    def test_correction_does_not_change_the_other_report(self):
        choice = process_message(CASES[0]['message'], {})['state']
        first = process_message('Hand', choice)['state']
        saved = deepcopy(first['area_reports'])
        corrected = process_message('Actually my right hand hurts 4/10 for three days', first)['state']
        self.assertEqual(corrected['severity'], 'moderate')
        self.assertEqual(corrected['area_reports'], saved)
        second = process_message('Discuss Toe', corrected)['state']
        self.assertEqual(second['severity'], 'moderate')
        self.assertEqual(second['duration'], 'chronic')
        self.assertEqual(second['side'], 'left')
        self.assertNotRegex(second['original_message'], r'4/10|three days|hand')

    def test_warning_and_safety_priority(self):
        choice = process_message(CASES[0]['message'], {})['state']
        active = process_message('Hand', choice)['state']
        for source in ({}, choice, active):
            emergency = process_message('I cannot breathe. ' + CASES[0]['message'], source)
            self.assertTrue(emergency['is_emergency'])
            self.assertNotIn('area_reports', emergency['state'])
        pending = process_message('Actually my hand hurts 9/10 today', active)['state']
        self.assertEqual(pending['stage'], 'ASK_SAFETY')
        for message in ('Toe', 'Discuss Toe', 'Sunod: Daliri ng paa'):
            held = process_message(message, pending)
            self.assertEqual(held['state']['stage'], 'ASK_SAFETY')
            self.assertEqual(held['state']['affected_body_parts'], ['hand'])
            self.assertNotIn('Discuss Toe', held['chips'])
        unsafe = process_message("I don't know", pending)
        self.assertTrue(unsafe['is_urgent'])
        self.assertNotIn('area_reports', unsafe['state'])
        self.assertNotIn('Discuss Toe', unsafe['chips'])

    def test_reset_navigation_and_new_complaint(self):
        choice = process_message(CASES[0]['message'], {})['state']
        active = process_message('Hand', choice)['state']
        for source in (choice, active):
            self.assertNotIn('area_reports', process_message('Start over', source)['state'])
            self.assertNotIn('area_reports', process_message('Book appointment', source)['state'])
            different = process_message('My knee hurts', source)['state']
            self.assertNotIn('area_reports', different)
            self.assertNotIn('severity', different)
        self.assertNotIn('area_reports', process_message('My left hand hurts', choice)['state'])

    def test_grammar_boundaries(self):
        message = CASES[0]['message']
        for text in (message.replace('6/10', '9/10'), message.replace('are stiff', 'are swollen'),
                     message.replace('are stiff', 'are numb'), message.replace('are stiff', 'are not stiff'),
                     'What if ' + message, message + '?', message + '; my knee hurts',
                     message + ' and I have a fever', message.replace('3/10', '3/10 or 5/10'),
                     message.replace('two days', 'two days or two weeks'), message.replace('3/10', '0/10'),
                     message.replace('hand', 'wrist').replace('toes', 'finger'), message.replace('hand', 'back'),
                     message + '<script>alert(1)</script>', ' ' * 481 + message):
            self.assertIsNone(capture_area_reports(text, {}), text)
        for source in ({'stage': 'GUIDANCE'}, {'original_message': 'elbow pain'}, {'area_flow': {'phase': 'choose'}}, {'reference_required': True}):
            self.assertIsNone(capture_area_reports(message, source))

    def test_untrusted_metadata(self):
        valid = capture_area_reports(CASES[0]['message'], {})
        self.assertIsNotNone(valid_area_reports(valid))
        for value in (None, [], {}, 1, {**valid, 'active': True}, {**valid, 'active': []},
                      {**valid, 'reports': [valid['reports'][0]]}, {**valid, 'reports': valid['reports'] * 2},
                      {**valid, 'reports': [None, valid['reports'][1]]}, {**valid, 'reports': [{}, valid['reports'][1]]},
                      {**valid, 'extra': 'private arbitrary text'}, {**valid, 'reports': ['unknown medical text', valid['reports'][1]]},
                      {**valid, 'reports': [valid['reports'][0], valid['reports'][0]]}):
            self.assertIsNone(valid_area_reports(value))
            process_message('My knee hurts', {'area_reports': value})

    def test_one_followup_offer(self):
        choice = process_message(CASES[0]['message'], {})['state']
        active = process_message('Hand', choice)['state']
        saved = deepcopy(active)
        followup = process_message('what can I do?', active)
        self.assertEqual(active, saved)
        self.assertEqual(followup['reply'].count('Would you like to discuss'), 1)
        self.assertEqual(followup['chips'].count('Discuss Toe'), 1)

    def test_flask_roundtrips_for_fixed_cases_without_db_or_external_http(self):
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
                self.replay(row, send)


def make_case(row):
    def check(self):
        self.replay(row)
    return check


for row in CASES:
    setattr(AreaReportTests, f"test_{row['id'].replace('-', '_')}", make_case(row))

if __name__ == '__main__':
    unittest.main()
