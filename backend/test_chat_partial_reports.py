"""Fixed incomplete two-area dialogues, not clinical or independent accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from app import process_message
from chat_area_reports import capture_area_reports

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_partial_reports_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
FAMILIES = {row['id']: row for row in CHALLENGE['families']}
assert len(CASES) == len({row['id'] for row in CASES}) == 18
assert len(FAMILIES) == 6
assert sum(len(row['turns']) for row in CASES) == 90


def failures(result, expected, row, family, index):
    state = result['state']
    failed = [field for field in ('stage', 'side', 'severity', 'duration') if state.get(field) != expected[field]]
    if state.get('language') != row['language']:
        failed.append('language')
    if sorted(state.get('affected_body_parts', [])) != sorted(expected['parts']):
        failed.append('parts')
    if result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to'):
        failed.append('unexpected_action')
    if state.get('schema_version') != 1 or not isinstance(result.get('reply'), str) or not result['reply'].strip():
        failed.append('contract')
    if index == 0:
        saved = state.get('area_reports', {})
        if (not isinstance(saved, dict) or state.get('focus_required') is not True or saved.get('active') is not None
                or not isinstance(saved.get('reports'), list) or len(saved['reports']) != 2):
            failed.append('pending_reports')
    else:
        own = next(item for item in family['concerns'] if item['part'] == expected['parts'][0])
        other = next(item for item in family['concerns'] if item['part'] != own['part'])
        text = state.get('original_message', '')
        if own['part'] not in text or other['part'] in text:
            failed.append('history_scope')
        if not re.search(r'stiff|naninigas' if own['kind'] == 'stiffness' else r'hurt|ache|masakit', text):
            failed.append('symptom')
        if own['part'] != family['expect'][1]['parts'][0] or index == len(row['turns']) - 1:
            if 'area_reports' in state:
                failed.append('completed_queue')
        elif state.get('area_reports', {}).get('active') != own['part']:
            failed.append('active_report')
    if expected['stage'] == 'GUIDANCE' and not re.search(r'chat-assessment-summary|chat-guidance-details', result['reply']):
        failed.append('assessment')
    return failed


class PartialReportTests(unittest.TestCase):
    def replay(self, row, send=process_message):
        state = {'preferred_language': row['language']}
        family = FAMILIES[row['family']]
        for index, message in enumerate(row['turns']):
            saved = deepcopy(state)
            result = send(message, state)
            self.assertEqual(state, saved)
            self.assertEqual(failures(result, family['expect'][index], row, family, index), [], f"{row['id']} turn {index + 1}")
            state = result['state']

    def test_unknown_details_do_not_cross_to_other_area(self):
        for identifier, location, following, stage, severity, duration in (
                ('EN-A', 'Hand', 'Discuss Toe', 'ASK_DURATION', 'moderate', None),
                ('EN-B', 'Wrist', 'Discuss Knee', 'ASK_SEVERITY', None, 'chronic')):
            row = next(item for item in CASES if item['id'] == identifier)
            state = process_message(row['turns'][0], {'preferred_language': 'english'})['state']
            state = process_message(location, state)['state']
            state = process_message("I don't know", state)['state']
            self.assertEqual(state['stage'], 'GUIDANCE')
            second = process_message(following, state)['state']
            self.assertEqual(second['stage'], stage)
            self.assertEqual(second.get('severity'), severity)
            self.assertEqual(second.get('duration'), duration)
            for field in ('severity_uncertain', 'duration_uncertain', 'severity_clarifications', 'duration_clarifications'):
                self.assertNotIn(field, second)

    def test_later_details_and_early_switch_do_not_mix(self):
        row = next(item for item in CASES if item['id'] == 'EN-C')
        state = process_message(row['turns'][0], {})['state']
        state = process_message('Elbow', state)['state']
        state = process_message('My right elbow hurts 3/10', state)['state']
        self.assertEqual(state['side'], 'right')
        second = process_message('Ankle', state)['state']
        self.assertEqual(second['stage'], 'ASK_SEVERITY')
        self.assertEqual(second['affected_body_parts'], ['ankle'])
        for field in ('side', 'severity', 'duration', 'area_reports'):
            self.assertNotIn(field, second)
        self.assertIn('stiff', second['original_message'])
        self.assertNotRegex(second['original_message'], r'elbow|3/10|right')

    def test_warning_and_safety_priority(self):
        choice = process_message(CASES[0]['turns'][0], {'preferred_language': 'english'})['state']
        active = process_message('Hand', choice)['state']
        for source in ({}, choice, active):
            result = process_message('I cannot breathe', source)
            self.assertTrue(result['is_emergency'])
            self.assertNotIn('area_reports', result['state'])
        pending = process_message('Actually my right hand hurts 9/10 today', active)['state']
        self.assertEqual(pending['stage'], 'ASK_SAFETY')
        for message in ('Toe', 'Discuss Toe', 'Sunod: Daliri ng paa'):
            held = process_message(message, pending)
            self.assertEqual(held['state']['stage'], 'ASK_SAFETY')
            self.assertEqual(held['state']['affected_body_parts'], ['hand'])
        urgent = process_message('not sure', pending)
        self.assertTrue(urgent['is_urgent'])
        self.assertNotIn('area_reports', urgent['state'])

    def test_language_switch_and_correction_do_not_change_the_other_report(self):
        state = process_message(CASES[0]['turns'][0], {'preferred_language': 'english'})['state']
        for message in ('Hand', 'Filipino please'):
            state = process_message(message, state)['state']
        self.assertEqual(state['stage'], 'ASK_SEVERITY')
        self.assertEqual(state['duration'], 'days')
        state = process_message('3/10', state)['state']
        state = process_message('Actually my right hand hurts 4/10', state)['state']
        self.assertEqual(state['severity'], 'moderate')
        second = process_message('Discuss Toe', state)['state']
        self.assertEqual(second['language'], 'filipino')
        self.assertEqual(second['stage'], 'ASK_DURATION')
        self.assertEqual(second['severity'], 'moderate')
        self.assertNotIn('duration', second)
        self.assertEqual(second['side'], 'left')
        self.assertNotRegex(second['original_message'], r'4/10|hand|two days')

    def test_unsupported_incomplete_reports(self):
        for message in (
                'My hand hurts and my toes are stiff 9/10', 'My hand hurts and my toes are swollen',
                'My hand hurts and my toes are not stiff', 'My hand hurts and my toes are stiff for two days or two weeks',
                'My hand hurts and my wrist is stiff', 'My hand hurts and my toes are stiff and my knee hurts',
                'What if my hand hurts and my toes are stiff?', 'My hand hurts 3/10 or 5/10 and my toes are stiff',
                'My hand hurts for two days 3/10 and my toes are stiff', 'My back hurts and my toes are stiff'):
            self.assertIsNone(capture_area_reports(message, {}), message)

    def test_flask_roundtrip_for_all_fixed_cases(self):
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
    setattr(PartialReportTests, f"test_{row['id'].replace('-', '_')}", make_case(row))

if __name__ == '__main__':
    unittest.main()
