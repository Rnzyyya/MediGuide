"""Fixed presentation regression checks, not clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import unittest
from unittest.mock import patch
import app as api
from app import process_message
from chat_location_reference import location_reference_turn

CASES = json.loads((Path(__file__).parent / 'data/chat_release_clarification_cases.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 12


class ReleaseClarificationTests(unittest.TestCase):
    def source(self):
        return process_message(CASES[0]['seed'], {'preferred_language': 'english'})['state']

    def question(self):
        return process_message(CASES[0]['cue'], self.source())['state']

    def test_history_bounds_and_unsupported_contexts(self):
        for history in (None, {}, '', 'x' * 201, 'my wrist is ordinary', 'what if my wrist hurts',
                        'my wrist and ankle hurt', 'my left knee hurts and is stiff'):
            self.assertIsNone(location_reference_turn(CASES[0]['cue'], {**self.source(), 'original_message': history}))
        for value in ({'focus_required': True}, {'reference_required': True}, {'area_reports': {'reports': []}},
                      {'area_flow': {'phase': 'active'}}, {'stage': 'DONE'}):
            self.assertIsNone(location_reference_turn(CASES[0]['cue'], {**self.source(), **value}))

    def test_raw_candidate_and_retained_safety(self):
        swollen = process_message('My right wrist is swollen 4/10 for two days', {})['state']
        unresolved = process_message('not sure', swollen)['state']
        for row in CASES:
            self.assertTrue(process_message(row['cue'] + '; I cannot breathe', self.source()).get('is_emergency'))
            self.assertEqual(process_message(row['cue'], swollen)['state']['stage'], 'ASK_SAFETY')
            self.assertTrue(process_message(row['cue'], unresolved).get('is_urgent'))
        candidate = process_message('It moved to my left knee and is numb 4/10 today', self.source())
        self.assertEqual(candidate['state']['stage'], 'ASK_SAFETY')
        self.assertNotRegex(candidate['state']['original_message'], r'wrist|stiff')

    def test_existing_language_and_finite_retry_behavior(self):
        state = process_message('Filipino please', self.question())['state']
        self.assertEqual(state['language'], 'filipino')
        self.assertIs(state.get('reference_required'), True)
        state = process_message('4/10', state)['state']
        self.assertEqual(state['reference_clarifications'], 1)
        state = process_message('5/10', state)['state']
        self.assertEqual(state['stage'], 'ASK_SYMPTOMS')
        self.assertNotIn('reference_required', state)
        self.assertNotIn('original_message', state)

    def test_client_fields_are_not_adopted_during_pending_clarification(self):
        supplied = {**self.question(), 'severity': 'mild', 'duration': 'days', 'side': 'right'}
        saved = deepcopy(supplied)
        result = process_message('Filipino please', supplied)['state']
        self.assertEqual(supplied, saved)
        for field in ('severity', 'duration', 'side', 'symptoms', 'care_category'):
            self.assertNotIn(field, result)

    def replay(self, row, send=process_message):
        state = send(row['seed'], {'preferred_language': row['language']})['state']
        saved = deepcopy(state)
        question = send(row['cue'], state)
        self.assertEqual(state, saved)
        state = question['state']
        self.assertEqual(state['stage'], 'ASK_SYMPTOMS')
        self.assertIs(state.get('reference_required'), True)
        self.assertEqual(state['original_message'], 'knee')
        self.assertEqual(state['affected_body_parts'], ['knee'])
        self.assertEqual(state['language'], row['language'])
        for field in ('severity', 'duration', 'side', 'symptoms', 'care_category', 'area_reports', 'area_flow', 'location_reference'):
            self.assertNotIn(field, state)
        self.assertFalse(question.get('is_urgent') or question.get('is_emergency') or question.get('navigate_to'))
        self.assertNotRegex(question['reply'], r'chat-assessment-summary|chat-guidance-details')
        self.assertRegex(question['reply'], r'current symptom|kasalukuyang sintomas')
        state = send(row['report'], state)['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertEqual(state['severity'], 'moderate')
        self.assertEqual(state['duration'], 'acute')
        self.assertEqual(state['side'], 'left')
        self.assertEqual(state['affected_body_parts'], ['knee'])
        self.assertNotRegex(state['original_message'], r'stiff|naninigas|wrist|pulso|3/10|6/10|week|linggo')
        self.assertNotIn('reference_required', state)

    def test_flask_without_database_or_external_http(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB')), \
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
    setattr(ReleaseClarificationTests, 'test_' + row['id'].replace('-', '_'), make_case(row))
