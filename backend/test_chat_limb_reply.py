"""Development response-copy checks, not clinical validation."""
from copy import deepcopy
import unittest

from app import app, process_message
from chat_anatomy import PARTS
from nlp_engine import mediguide_nlp as nlp


NON_INJURY = (
    'My forearm is cold and pale', 'I lost all feeling in my hand',
    'Hindi ko maramdaman ang kamay ko', 'Nanlalamig at maputla ang braso ko',
    'My foot is cold and pale but no injury', 'My hand is cold and pale without a fracture',
)


class LimbReplyTests(unittest.TestCase):
    def test_neutral_copy(self):
        for language in ('english', 'filipino'):
            for text in NON_INJURY:
                with self.subTest(language=language, text=text):
                    result = process_message(text, {'preferred_language': language})
                    self.assertTrue(result['is_emergency'])
                    self.assertEqual(result['state']['language'], language)
                    self.assertIn('911', result['reply'])
                    self.assertIn('Do not wait for a clinic appointment' if language == 'english' else 'Huwag maghintay ng clinic appointment', result['reply'])
                    self.assertNotRegex(result['reply'], r'injured|straighten|napinsalang|ituwid|self-care|ischemia|ischaemia')
                    self.assertEqual(result['chips'], [])

    def test_explicit_injury_preserved(self):
        for language in ('english', 'filipino'):
            for text in ('My arm is deformed after a fall', 'My bone is sticking out', 'After a fall I cannot walk', 'Tabingi ang braso ko matapos ang aksidente'):
                result = process_message(text, {'preferred_language': language})
                self.assertTrue(result['is_emergency'])
                self.assertIn('Keep the injured area still' if language == 'english' else 'Huwag igalaw', result['reply'])

    def test_existing_care_lists(self):
        for language in ('english', 'filipino'):
            for part in PARTS:
                tips = nlp.guidance_for('joint', language, [part['key']], part['key'] + ' pain')
                self.assertEqual(len(tips), 4, part['key'])
                self.assertTrue(all(isinstance(tip, str) and tip.strip() for tip in tips))
            result = process_message('My shoulder-blade hurts 3/10 for three days', {'preferred_language': language})
            self.assertIn('<details class="chat-guidance-details">', result['reply'])
            self.assertEqual(result['reply'].count('<li>'), 4)

    def test_override_and_immutability(self):
        state = process_message('My knee hurts 3/10 for three days', {})['state']
        saved = deepcopy(state)
        result = process_message(NON_INJURY[0], state)
        self.assertTrue(result['is_emergency'])
        self.assertNotRegex(result['reply'], r'injured|chat-assessment-summary')
        self.assertEqual(state, saved)

    def test_precedence_and_benign_control(self):
        state = {'preferred_language': 'english'}
        general = process_message('I cannot breathe', state)
        self.assertEqual(process_message(NON_INJURY[0] + '. I cannot breathe', state)['reply'], general['reply'])
        saddle = process_message('I have groin numbness and lost bladder control', state)
        self.assertEqual(process_message(NON_INJURY[0] + '. I have groin numbness and lost bladder control', state)['reply'], saddle['reply'])
        self.assertIn('immediate human support', process_message('I want to die', state)['reply'])
        self.assertFalse(process_message('My wrist hurts 3/10 for three days, no injury', {}).get('is_emergency'))

    def test_api_path(self):
        response = app.test_client().post('/api/chat', json={
            'message': NON_INJURY[0], 'state': {'preferred_language': 'filipino'},
        })
        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertTrue(result['is_emergency'])
        self.assertIn('Huwag maghintay ng clinic appointment', result['reply'])
        self.assertNotIn('ituwid', result['reply'])
        self.assertEqual(result['chips'], [])

    def test_denied_injury_wording(self):
        for text in ('My foot is cold and pale, I did not fall', "My hand is cold and pale, I didn't have an injury", 'My arm is cold and pale, no fracture', 'Malamig at maputla ang kamay ko, walang aksidente', 'My hand is cold and pale after I fell asleep'):
            result = process_message(text, {'preferred_language': 'english'})
            self.assertTrue(result['is_emergency'])
            self.assertNotRegex(result['reply'], r'injured|straighten')

    def test_unrelated_completed_injury_is_not_borrowed(self):
        state = {'preferred_language': 'english', 'stage': 'GUIDANCE', 'original_message': 'My knee hurts after a fall'}
        saved = deepcopy(state)
        result = process_message(NON_INJURY[0], state)
        self.assertTrue(result['is_emergency'])
        self.assertNotRegex(result['reply'], r'injured|straighten')
        self.assertEqual(state, saved)
        retained = process_message('My foot is cold and pale', {**state, 'stage': 'ASK_DURATION', 'original_message': 'My foot hurts after a fall'})
        self.assertIn('Keep the injured area still', retained['reply'])


if __name__ == '__main__':
    unittest.main()
