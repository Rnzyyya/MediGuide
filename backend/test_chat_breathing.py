"""Breathing warning software regressions, not independent clinical labels."""
import json
from pathlib import Path
import unittest
from copy import deepcopy

from app import app, process_message, rate_limiter
from chat_breathing_warning import breathing_warning

CASES = json.loads((Path(__file__).parent / 'data/chat_breathing_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == len({row['message'] for row in CASES}) == 24


class BreathingTests(unittest.TestCase):
    def setUp(self):
        rate_limiter.clear()

    def tearDown(self):
        rate_limiter.clear()

    def test_original_failure_and_source_immutability(self):
        pending = process_message('Namamanhid ang kamay ko 5/10 ilang araw na', {'preferred_language': 'filipino'})['state']
        state = process_message('Hindi ko alam', pending)['state']
        saved = deepcopy(state)
        result = process_message('Hirap akong huminga', state)
        self.assertTrue(result.get('is_urgent'))
        self.assertFalse(result.get('is_emergency'))
        self.assertEqual(result['state']['safety_screened'], 'breathing')
        self.assertIn('ngayong araw', result['reply'])
        self.assertNotRegex(result['reply'], r'Nasa usapan pa|orthopedia lang')
        self.assertEqual(state, saved)

    def test_unknown_updates_retain_advice(self):
        nerve = process_message('not sure', process_message('My hand is numb 5/10 for three days', {})['state'])
        joint = process_message('yes', process_message('My knee is swollen 5/10 for three days', {})['state'])
        for start in (nerve, joint, process_message('My calf might be swollen', {}), process_message('I am short of breath', {})):
            for message in ('I am confused about that', 'what is the weather', 'What if I have difficulty breathing?', 'I am not short of breath'):
                result = process_message(message, start['state'])
                self.assertTrue(result.get('is_urgent'))
                self.assertEqual(result['state']['safety_outcome'], start['state']['safety_outcome'])
                self.assertEqual(result['reply'], start['reply'])

    def test_language_and_restart(self):
        state = process_message('Hirap akong huminga', {'preferred_language': 'filipino'})['state']
        english = process_message('English please', state)
        self.assertTrue(english.get('is_urgent'))
        self.assertEqual(english['state']['language'], 'english')
        state = process_message('Filipino please', english['state'])['state']
        self.assertTrue(process_message('My wrist hurts', state).get('is_urgent'))
        restarted = process_message('Start over', state)['state']
        self.assertNotIn('safety_screened', restarted)
        self.assertEqual(restarted['preferred_language'], 'filipino')
        fresh = process_message('My wrist hurts', restarted)
        self.assertEqual(fresh['state']['stage'], 'ASK_SEVERITY')
        self.assertFalse(fresh.get('is_urgent'))

    def test_api_roundtrip(self):
        client = app.test_client()
        result = client.post('/api/chat', json={'message': 'Hirap akong huminga', 'state': {'preferred_language': 'filipino'}}).get_json()
        self.assertIs(result['is_urgent'], True)
        result = client.post('/api/chat', json={'message': 'I am confused about that', 'state': result['state']}).get_json()
        self.assertEqual(result['state']['safety_screened'], 'breathing')
        self.assertIs(result['is_urgent'], True)
        result = client.post('/api/chat', json={'message': 'Hirap na hirap akong huminga', 'state': result['state']}).get_json()
        self.assertIs(result['is_emergency'], True)
        self.assertIs(result['is_urgent'], False)

    def test_scoped_phrases(self):
        for message in ('No chest pain, but hirap akong huminga', 'Hindi ko alam kung nahihirapan akong huminga',
                        'Hindi ako hirap huminga. Nahihirapan akong huminga ngayon', 'I have difficulty breathing and what if my wrist hurts'):
            self.assertEqual(breathing_warning(message), 'urgent')
        for message in ('Hindi ako sobrang hirap huminga', 'What if hirap na hirap akong huminga?', 'Hindi ako nahihirapan huminga',
                        'Masakit tuhod ko 4/10 ilang araw na, walang pananakit ng dibdib o hirap huminga',
                        'No chest pain or difficulty breathing. My wrist hurts'):
            self.assertIsNone(breathing_warning(message))

    def test_severe_precedence_and_neutral_copy(self):
        for message in ('My ankle is red and swollen and I have chills. Sobrang hirap akong huminga',
                        'I twisted my ankle. Hirap na hirap akong huminga'):
            result = process_message(message, {})
            self.assertTrue(result.get('is_emergency'))
            self.assertIn('911', result['reply'])
            self.assertNotRegex(result['reply'], r'straighten|injured area|chat-guidance-details')
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')


def make_case(row):
    assert set(row) == {'id', 'language', 'message', 'expected'}
    assert row['expected'] in {'urgent', 'emergency', None}

    def check(self):
        result = process_message(row['message'], {'preferred_language': 'filipino' if row['language'] == 'filipino' else 'english'})
        self.assertEqual(result.get('is_emergency', False), row['expected'] == 'emergency')
        self.assertEqual(result.get('is_urgent', False), row['expected'] == 'urgent')
        if row['expected'] == 'emergency':
            self.assertIn('911', result['reply'])
        if row['expected'] == 'urgent':
            self.assertRegex(result['reply'], r'today|ngayong araw')
            self.assertNotRegex(result['reply'], r'chat-guidance-details|chat-assessment-summary')
            self.assertIsNone(result.get('navigate_to'))

    return check


for case in CASES:
    setattr(BreathingTests, 'test_' + case['id'], make_case(case))

if __name__ == '__main__':
    unittest.main()
