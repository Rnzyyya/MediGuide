"""Fixed development challenge; expectations are not clinical ground truth."""
import json
from pathlib import Path
import unittest

from app import app, process_message
from chat_leg_warning import leg_warning

CASES = json.loads((Path(__file__).parent / 'data/chat_leg_scope_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == len({row['message'] for row in CASES}) == 24


class LegScopeTests(unittest.TestCase):
    def test_uncertain_followups(self):
        state = process_message('My calf might be swollen', {})['state']
        saved = dict(state)
        for message in ('What should I avoid?', 'When should I see a doctor?', 'Filipino please'):
            result = process_message(message, state)
            self.assertEqual(result['state'].get('safety_outcome'), 'uncertain')
            self.assertTrue(result.get('is_urgent'))
            self.assertRegex(result['reply'], r'uncertain|Hindi tiyak')
            self.assertNotIn('chat-guidance-details', result['reply'])
        self.assertEqual(state, saved)

    def test_hypothetical_coordination(self):
        for message in ('What if my calf and wrist are swollen?', 'What if my wrist and calf are swollen?'):
            self.assertIsNone(leg_warning(message))
        for message in ('My calf is swollen and what if I get chest pain?',
                        'My calf and wrist are swollen and what if I get chest pain?'):
            self.assertEqual(leg_warning(message)['outcome'], 'urgent')

    def test_unresolved_history_and_new_facts(self):
        self.assertEqual(leg_warning('My calf was swollen last year')['outcome'], 'urgent')
        self.assertEqual(leg_warning('My calf was swollen last year but it is normal now and my thigh is swollen now')['outcome'], 'urgent')
        state = process_message('My calf might be swollen', {})['state']
        self.assertEqual(process_message('My calf is swollen now', state)['state']['safety_outcome'], 'urgent')

    def test_api_uncertain_to_emergency(self):
        client = app.test_client()
        result = client.post('/api/chat', json={'message': 'Hindi ko alam kung namamaga ang binti ko',
                                             'state': {'preferred_language': 'filipino'}}).get_json()
        self.assertEqual(result['state']['safety_outcome'], 'uncertain')
        result = client.post('/api/chat', json={'message': 'Masakit ang dibdib ko', 'state': result['state']}).get_json()
        self.assertTrue(result['is_emergency'])


def make_case(row):
    assert set(row) == {'id', 'cohort', 'language', 'message', 'expected'}
    assert row['expected'] in {'urgent', 'uncertain', 'emergency', None}

    def check(self):
        warning = leg_warning(row['message'])
        self.assertEqual(warning['outcome'] if warning else None, row['expected'])
        result = process_message(row['message'], {'preferred_language': 'filipino' if row['language'] == 'filipino' else 'english'})
        if row['expected'] == 'emergency':
            self.assertTrue(result.get('is_emergency'))
            self.assertIn('911', result['reply'])
        elif row['expected']:
            self.assertEqual(result['state'].get('safety_outcome'), row['expected'])
            self.assertTrue(result.get('is_urgent'))
            self.assertNotIn('chat-guidance-details', result['reply'])
        else:
            self.assertNotEqual(result['state'].get('safety_screened'), 'leg_swelling')
            self.assertFalse(result.get('is_emergency'))

    return check


for case in CASES:
    setattr(LegScopeTests, f"test_{case['id']}_{case['cohort']}_{case['language']}", make_case(case))

if __name__ == '__main__':
    unittest.main()
