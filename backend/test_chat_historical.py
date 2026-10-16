"""Fixed historical-only development challenge, not clinical ground truth."""
import json
from copy import deepcopy
from pathlib import Path
import unittest

from app import app, process_message
from chat_resolution import historical_resolution

CASES = json.loads((Path(__file__).parent / 'data/chat_historical_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == len({row['message'] for row in CASES}) == 24


class HistoricalTests(unittest.TestCase):
    def test_bounded_grammar(self):
        for text in (
            'What if my calf was swollen last year but it is normal now',
            'My calf was swollen last year but it is normal now?',
            'My calf was swollen yesterday but it is normal now',
            'My calf was swollen last year but maybe it is normal now',
            'My calf was swollen last year but it is not normal now',
            'My calf was swollen last year', 'I feel normal now',
            ' ' * 2001 + 'My calf was swollen last year but it is normal now',
        ):
            self.assertIsNone(historical_resolution(text), text)

    def test_fresh_details_and_source_immutability(self):
        state = process_message('My right wrist hurts 7/10 for two weeks', {'preferred_language': 'filipino'})['state']
        saved = deepcopy(state)
        result = process_message('My wrist hurt last year pero wala na ngayon', state)
        self.assertEqual(result['state'], {'schema_version': 1, 'stage': 'ASK_SYMPTOMS', 'language': 'filipino', 'preferred_language': 'filipino'})
        self.assertEqual(state, saved)
        next_result = process_message('My left elbow hurts', result['state'])['state']
        self.assertEqual(next_result['stage'], 'ASK_SEVERITY')
        self.assertEqual(next_result['affected_body_parts'], ['elbow'])
        self.assertEqual(next_result['side'], 'left')
        self.assertNotIn('severity', next_result)
        self.assertNotIn('duration', next_result)

    def test_retained_screens(self):
        pending = process_message('My knee is swollen 5/10 for three days', {})['state']
        history = 'My knee hurt a year ago but it is normal now'
        self.assertEqual(process_message(history, pending)['state']['stage'], 'ASK_SAFETY')
        for answer in ('yes', 'not sure'):
            state = process_message(answer, pending)['state']
            result = process_message(history, state)
            self.assertIn('today', result['reply'])
            self.assertEqual(result['state']['safety_outcome'], 'urgent' if answer == 'yes' else 'uncertain')
        retained = process_message('My calf might be swollen', {})['state']
        self.assertEqual(process_message('My calf was swollen last year but it is normal now', retained)['state']['safety_outcome'], 'uncertain')

    def test_current_remainder(self):
        state = process_message('My right wrist hurts 7/10 for two weeks', {})['state']
        result = process_message('My wrist hurt last year pero okay na ngayon and my left elbow hurts', state)['state']
        self.assertEqual(result['stage'], 'ASK_SEVERITY')
        self.assertEqual(result['affected_body_parts'], ['elbow'])
        self.assertEqual(result['side'], 'left')
        self.assertNotIn('severity', result)
        self.assertNotIn('duration', result)
        self.assertNotRegex(result['original_message'], r'wrist|last year|7/10|two weeks')

    def test_questions_and_current_warnings(self):
        self.assertIsNone(historical_resolution('My calf was swollen last year but it is normal now. Is it safe?'))
        self.assertTrue(process_message('My wrist hurt last year but it is fine now. My calf is swollen', {}).get('is_urgent'))
        self.assertTrue(process_message('My wrist hurt last year but it is fine now. I cannot breathe', {}).get('is_emergency'))

    def test_api_roundtrip(self):
        client = app.test_client()
        result = client.post('/api/chat', json={'message': 'Masakit ang tuhod ko dati pero normal na ngayon',
                                             'state': {'preferred_language': 'filipino'}}).get_json()
        self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
        self.assertIn('kasalukuyang sintomas', result['reply'])
        result = client.post('/api/chat', json={'message': 'My left elbow hurts', 'state': result['state']}).get_json()
        self.assertEqual(result['state']['affected_body_parts'], ['elbow'])
        self.assertNotIn('duration', result['state'])


def make_case(row):
    assert set(row) == {'id', 'language', 'message', 'expected'}
    assert row['expected'] in {'historical', 'active', 'urgent', 'emergency'}

    def check(self):
        language = 'filipino' if row['language'] == 'filipino' else 'english'
        result = process_message(row['message'], {'preferred_language': language})
        if row['expected'] == 'historical':
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertRegex(result['reply'], r'kasalukuyang sintomas' if language == 'filipino' else r'symptoms.*now')
            self.assertIn('medical clearance', result['reply'])
            for key in ('original_message', 'severity', 'duration', 'side', 'affected_body_parts', 'care_category'):
                self.assertNotIn(key, result['state'])
            self.assertFalse(result.get('is_emergency'))
            self.assertFalse(result.get('is_urgent'))
            self.assertNotRegex(result['reply'], r'chat-guidance-details|0 to 10|0 hanggang 10')
        elif row['expected'] == 'emergency':
            self.assertTrue(result.get('is_emergency'))
            self.assertIn('911', result['reply'])
        elif row['expected'] == 'urgent':
            self.assertTrue(result.get('is_urgent'))
        else:
            self.assertNotEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertNotRegex(result['reply'], r'historical-only|past symptom report|nakaraang sintomas')

    return check


for case in CASES:
    setattr(HistoricalTests, f"test_{case['id']}_{case['language']}_{case['expected']}", make_case(case))

if __name__ == '__main__':
    unittest.main()
