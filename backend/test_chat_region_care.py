"""Development advice-selection checks, not clinical validation."""
from copy import deepcopy
import unittest

from app import app, process_message
from nlp_engine import mediguide_nlp as nlp
from chat_anatomy import PARTS
from chat_region_care import POLICY, region_care


class RegionCareTests(unittest.TestCase):
    def test_non_joint_care(self):
        for language in ('english', 'filipino'):
            for part in ('calf', 'thigh', 'shin', 'forearm', 'biceps', 'collarbone'):
                with self.subTest(language=language, part=part):
                    tips = nlp.guidance_for('joint', language, [part], part + ' pain')
                    self.assertEqual(len(tips), 4)
                    self.assertTrue(all(isinstance(tip, str) and tip.strip() for tip in tips))
                    self.assertNotRegex(' '.join(tips), r'affected joint|swollen joint|kasukasuan|cold pack|cold compress|warmth|warm compress')
                    self.assertRegex(' '.join(tips), r'does not establish its cause' if language == 'english' else r'hindi.*matutukoy ang sanhi')

    def test_calf_state_and_guidance(self):
        for language in ('english', 'filipino'):
            result = process_message('My calf hurts 3/10 for three days', {'preferred_language': language})
            state = result['state']
            self.assertEqual(state['care_category'], 'joint')
            self.assertEqual(state['affected_body_parts'], ['calf'])
            self.assertEqual(state['severity'], 'mild')
            self.assertEqual(state['duration'], 'days')
            self.assertIn('one leg' if language == 'english' else 'isang binti', result['reply'])
            self.assertNotRegex(result['reply'], r'affected joint|kasukasuan')
            self.assertRegex(result['reply'], r'class="chat-assessment-safety"[\s\S]*?</ul>\s*<details')
            self.assertEqual(result['reply'].count('one leg' if language == 'english' else 'isang binti'), 1)

    def test_followup_safety(self):
        for language in ('english', 'filipino'):
            state = process_message('My calf hurts 3/10 for three days', {'preferred_language': language})['state']
            saved = deepcopy(state)
            questions = ('What can I do?', 'What should I avoid?', 'When should I see a doctor?') if language == 'english' else ('Ano ang pwede kong gawin?', 'Ano ang dapat kong iwasan?', 'Kailan ako dapat magpatingin?')
            for question in questions:
                result = process_message(question, state)
                self.assertIn('one leg' if language == 'english' else 'isang binti', result['reply'])
                self.assertNotRegex(result['reply'], r'affected joint|kasukasuan')
                self.assertEqual(result['state']['affected_body_parts'], ['calf'])
            self.assertEqual(state, saved)

    def test_other_categories_preserved(self):
        for category, part, text, expected in (
            ('joint', 'knee', 'knee pain', 'Reduce running'),
            ('joint', 'wrist', 'wrist pain', 'Pause lifting'),
            ('muscle', 'calf', 'calf cramp', 'Pause strenuous'),
            ('injury', 'calf', 'calf injury', 'Rest and protect'),
            ('nerve', 'forearm', 'forearm numbness', 'Avoid repetitive'),
            ('bone', 'tibia', 'tibia pain', 'Reduce impact'),
        ):
            self.assertIn(expected, nlp.guidance_for(category, 'english', [part], text)[0])

    def test_warning_preserved(self):
        result = process_message('My calf is cold and pale', {})
        self.assertTrue(result['is_emergency'])
        self.assertIn('911', result['reply'])
        self.assertNotIn('chat-guidance-details', result['reply'])
        self.assertTrue(process_message('My calf hurts and I cannot breathe', {})['is_emergency'])

    def test_chat_api(self):
        response = app.test_client().post('/api/chat', json={
            'message': 'My calf hurts 3/10 for three days', 'state': {'preferred_language': 'filipino'},
        })
        self.assertEqual(response.status_code, 200)
        self.assertIn('isang binti', response.get_json()['reply'])
        self.assertNotIn('kasukasuan', response.get_json()['reply'])

    def test_policy_integrity_and_unknown_input(self):
        keys = {part['key'] for part in PARTS}
        for items in (POLICY['joint_advice_sites'], POLICY['leg_sites']):
            self.assertEqual(len(items), len(set(items)))
            self.assertTrue(set(items).issubset(keys))
        for language in ('english', 'filipino'):
            self.assertEqual(len(POLICY[language]['guidance']), 3)
            for text in [*POLICY[language]['guidance'], POLICY[language]['general_safety'], POLICY[language]['leg_safety']]:
                self.assertTrue(isinstance(text, str) and text.strip())
                self.assertNotRegex(text, r'[<>]')
        for parts in ([], ['unknown private text'], ['knee'], ['wrist']):
            self.assertIsNone(region_care('joint', parts, 'english'))
        tips = region_care('joint', ['calf'], 'english')
        tips[0] = 'Changed'
        self.assertNotEqual(region_care('joint', ['calf'], 'english')[0], 'Changed')
        for part in ('leg', 'thigh', 'forearm'):
            self.assertEqual(process_message(f'My {part} hurts 3/10 for three days', {})['state']['display_label'], 'Orthopedic concern')

    def test_mixed_locations_and_questions(self):
        state = process_message('My calf and knee hurt 3/10 for three days', {})['state']
        self.assertEqual(sorted(state['affected_body_parts']), ['calf', 'knee'])
        result = process_message('What can I do? What should I avoid? When should I see a doctor?', state)
        self.assertEqual(result['reply'].count('one leg'), 1)
        self.assertLessEqual(result['reply'].count('<li>'), 6)
        self.assertNotIn('affected joint', result['reply'])
        self.assertEqual(result['state']['affected_body_parts'], state['affected_body_parts'])

    def test_uncertainty_and_new_concern(self):
        state = process_message('My calf hurts', {})['state']
        state = process_message("I don't know", state)['state']
        state = process_message("I don't know", state)['state']
        self.assertNotIn('Pause activities', process_message('What can I do?', state)['reply'])
        completed = process_message('My calf hurts 3/10 for three days', {})['state']
        next_state = process_message('My wrist hurts', completed)['state']
        self.assertEqual(next_state['affected_body_parts'], ['wrist'])
        self.assertNotIn('severity', next_state)
        self.assertNotIn('duration', next_state)


if __name__ == '__main__':
    unittest.main()
