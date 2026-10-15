"""Researcher-authored routing regressions, not clinical accuracy."""
from copy import deepcopy
import unittest

from app import app, process_message as reply
from chat_leg_warning import leg_warning, POLICY
from chat_anatomy import PARTS


class LegWarningTests(unittest.TestCase):
    def test_urgent_before_details(self):
        for language in ('english', 'filipino'):
            for message in ('My left calf hurts and is swollen', 'My thigh is swollen',
                            'My right leg hurts and the skin is red',
                            'Namamaga ang kaliwang binti ko', 'Masakit ang hita ko at namamaga',
                            'My calf is namamaga po'):
                with self.subTest(language=language, message=message):
                    result = reply(message, {'preferred_language': language})
                    self.assertEqual(result['state'].get('safety_screened'), 'leg_swelling')
                    self.assertEqual(result['state'].get('safety_outcome'), 'urgent')
                    self.assertFalse(result.get('is_emergency'))
                    self.assertIn('assessment today' if language == 'english' else 'ngayong araw', result['reply'])
                    self.assertNotRegex(result['reply'], r'hot or red swollen joint|kasukasuan|chat-guidance-details')
                    self.assertNotIn('Book appointment', result['chips'])

    def test_emergency_combination(self):
        for language in ('english', 'filipino'):
            for message in ('My calf is swollen and I have chest pain',
                            'My thigh hurts and I feel short of breath',
                            'Namamaga ang binti ko at hirap akong huminga',
                            'Masakit ang hita ko at masakit ang dibdib ko'):
                with self.subTest(language=language, message=message):
                    result = reply(message, {'preferred_language': language})
                    self.assertTrue(result.get('is_emergency'))
                    self.assertIn('911', result['reply'])
                    self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
                    self.assertEqual(result['chips'], [])

    def test_negative_controls(self):
        for message in ('My calf hurts 3/10 for three days, no swelling', 'My calf is not swollen',
                        'Hindi namamaga ang binti ko', 'My calf hurts and my wrist is swollen',
                        'What if my calf becomes swollen?', 'My calf hurts but no chest pain and no swelling'):
            with self.subTest(message=message):
                result = reply(message, {})
                self.assertNotEqual(result['state'].get('safety_screened'), 'leg_swelling')
                self.assertFalse(result.get('is_emergency'))

    def test_denied_chest_breathing(self):
        for message in ('My calf is swollen, no chest pain or shortness of breath',
                        'Namamaga ang binti ko, walang sakit sa dibdib o hirap huminga'):
            result = reply(message, {})
            self.assertFalse(result.get('is_emergency'))
            self.assertEqual(result['state'].get('safety_outcome'), 'urgent')

    def test_context(self):
        initial = reply('My calf hurts 3/10 for three days', {})['state']
        urgent = reply('It is swollen now', initial)
        self.assertEqual(urgent['state'].get('safety_screened'), 'leg_swelling')
        self.assertTrue(reply('I have chest pain', urgent['state']).get('is_emergency'))

    def test_followups_and_new_concern(self):
        urgent = reply('My calf is swollen', {})['state']
        saved = deepcopy(urgent)
        for question in ('What can I do?', 'What should I avoid?', 'Filipino please'):
            result = reply(question, urgent)
            self.assertEqual(result['state'].get('safety_outcome'), 'urgent')
            self.assertNotIn('chat-guidance-details', result['reply'])
        self.assertEqual(urgent, saved)
        next_state = reply('My wrist hurts', urgent)['state']
        self.assertEqual(next_state['affected_body_parts'], ['wrist'])
        self.assertNotIn('safety_outcome', next_state)

    def test_clear_and_emergency_priority(self):
        state = reply('My calf hurts 3/10 for three days', {})['state']
        result = reply('My calf is swollen now', {**state, 'safety_screened': 'leg_swelling', 'safety_outcome': 'clear'})
        self.assertEqual(result['state'].get('safety_outcome'), 'urgent')
        self.assertTrue(reply('My calf is cold and pale', {}).get('is_emergency'))
        self.assertTrue(reply('My calf is swollen and I cannot breathe', {}).get('is_emergency'))

    def test_api(self):
        response = app.test_client().post('/api/chat', json={
            'message': 'Namamaga ang binti ko', 'state': {'preferred_language': 'filipino'},
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()['state'].get('safety_screened'), 'leg_swelling')

    def test_additional_denials(self):
        for message in ('No calf swelling', 'My calf is no longer swollen',
                        'Hindi na namamaga ang binti ko', 'Wala namang pamamaga sa hita ko',
                        'My calf hurts but it is not red', 'My calf hurts. My wrist is swollen.',
                        'My calf is fine and I have chest pain'):
            with self.subTest(message=message):
                self.assertIsNone(leg_warning(message))
        self.assertEqual(leg_warning('My wrist hurts; my calf is swollen')['outcome'], 'urgent')
        self.assertEqual(leg_warning('My calf is swollen. What if I get chest pain?')['outcome'], 'urgent')
        self.assertEqual(leg_warning('What if my wrist is swollen? My calf is swollen now')['outcome'], 'urgent')

    def test_policy_and_api_roundtrip(self):
        self.assertEqual(len(POLICY['leg_sites']), len(set(POLICY['leg_sites'])))
        self.assertTrue(set(POLICY['leg_sites']).issubset({part['key'] for part in PARTS}))
        for language in ('english', 'filipino'):
            self.assertTrue(POLICY['urgent'][language].strip())
            self.assertNotRegex(POLICY['urgent'][language], r'[<>]')
        client = app.test_client()
        urgent = client.post('/api/chat', json={'message': 'My calf is swollen', 'state': {}}).get_json()
        result = client.post('/api/chat', json={'message': 'What should I avoid?', 'state': urgent['state']}).get_json()
        self.assertEqual(result['state']['safety_outcome'], 'urgent')
        result = client.post('/api/chat', json={'message': 'I have chest pain', 'state': urgent['state']}).get_json()
        self.assertTrue(result['is_emergency'])


if __name__ == '__main__':
    unittest.main()
