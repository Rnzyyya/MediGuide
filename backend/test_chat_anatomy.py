"""Vocabulary/software coverage, not clinical accuracy or an independent holdout."""
from copy import deepcopy
import unittest

from app import process_message
from chat_anatomy import CATALOG
from nlp_engine import mediguide_nlp as nlp


def parts(text):
    return nlp.extract_body_parts(nlp.normalize_assessment(text))


class ChatAnatomyTests(unittest.TestCase):
    def test_natural_side_qualifiers(self):
        for text, key in (
            ('Masakit sa likod ng kanang binti ko', 'calf'),
            ('Pain at the back of my left knee', 'back of knee'),
            ('Masakit ang buto ng aking hita', 'femur'),
        ):
            self.assertEqual(parts(text), [key], text)

    def test_no_invented_joint_label(self):
        self.assertEqual(nlp.classify('My shin hurts')['display_label'], 'Orthopedic concern')
        symptoms = nlp.classify('My shoulder blade hurts')['extracted_symptoms']
        self.assertIn('shoulder blade pain', symptoms)
        self.assertNotIn('shoulder pain', symptoms)

    def test_catalog_integrity(self):
        keys = {part['key'] for part in CATALOG['parts']}
        self.assertEqual(len(keys), len(CATALOG['parts']))
        seen = {}
        for part in CATALOG['parts']:
            self.assertIn(part['parent'], keys)
            self.assertTrue(part['label'] and part['filipino'] and part['group'])
            for alias in [part['key'], *part['aliases'], *part['tl']]:
                self.assertEqual(seen.get(alias, part['key']), part['key'], alias)
                seen[alias] = part['key']

    def test_details_and_language(self):
        for key in ('calf', 'shin', 'forearm', 'tailbone', 'shoulder blade', 'big toe', 'achilles tendon'):
            part = next(p for p in CATALOG['parts'] if p['key'] == key)
            for language in ('english', 'filipino'):
                text = f'My left {key} hurts 3/10 for three days.' if language == 'english' else f"Masakit kaliwang {(part['tl'] or [key])[0]} ko 3/10 tatlong araw na."
                with self.subTest(key=key, language=language):
                    state = process_message(text, {'preferred_language': language})['state']
                    self.assertEqual(state['affected_body_parts'], [key])
                    self.assertEqual(state['side'], 'left')
                    self.assertEqual(state['severity'], 'mild')
                    self.assertEqual(state['duration'], 'days')
                    self.assertEqual(state['language'], language)
                    self.assertIn(state['stage'], ('GUIDANCE', 'ASK_SAFETY'))

    def test_context_and_safety(self):
        start = process_message('My calf hurts 3/10 for three days.', {})['state']
        saved = deepcopy(start)
        next_state = process_message('My forearm hurts', start)['state']
        self.assertEqual(next_state['affected_body_parts'], ['forearm'])
        self.assertEqual(next_state['stage'], 'ASK_SEVERITY')
        self.assertNotIn('severity', next_state)
        self.assertNotIn('duration', next_state)
        self.assertEqual(start, saved)
        corrected = process_message('Actually my shin hurts', start)['state']
        self.assertEqual(corrected['affected_body_parts'], ['shin'])
        self.assertEqual(corrected['duration'], 'days')
        self.assertEqual(sorted(parts('My calf and forearm hurt')), ['calf', 'forearm'])
        self.assertEqual(parts('No calf pain. My wrist hurts.'), ['wrist'])
        self.assertTrue(process_message('My forearm is cold and pale', {}).get('is_emergency'))
        self.assertFalse(process_message('My calf hurts. My calf is not cold.', {}).get('is_emergency'))
        self.assertTrue(process_message('I cannot breathe and my forearm hurts', {}).get('is_emergency'))
        self.assertTrue(process_message('Hindi ko makontrol ang ihi at namamanhid ang singit ko', {}).get('is_emergency'))
        for text in ('My ankle is red and swollen and I have chills', 'Ang tuhod ko ay namamaga at may lagnat ako'):
            self.assertEqual(nlp.check_emergency(text), 'URGENT')
        self.assertFalse(process_message('My ankle hurts 3/10 for three days. I have no fever.', {}).get('is_urgent'))

    def test_non_anatomical_and_ambiguous(self):
        for text in ('The sole purpose is to test', 'The radius of a circle', 'My thumb drive is broken', 'Highlight this text', 'Masakit ang hinlalaki ko'):
            self.assertEqual(parts(text), [], text)
        start = process_message('Masakit ang hinlalaki ko', {'preferred_language': 'filipino'})
        self.assertRegex(start['reply'], r'kamay.*paa')
        self.assertEqual(start['chips'], ['Hinlalaki ng kamay', 'Hinlalaki ng paa'])
        self.assertEqual(start['state']['affected_body_parts'], [])
        self.assertEqual(process_message('Sa paa', start['state'])['state']['affected_body_parts'], ['foot'])


def make_case(part):
    def check(self):
        for term in set([part['key'], *part['aliases'], *part['tl']]):
            with self.subTest(term=term):
                self.assertEqual(parts(f'I have pain in my {term}'), [part['key']])
    return check


for part in CATALOG['parts']:
    setattr(ChatAnatomyTests, 'test_part_' + part['key'].replace(' ', '_'), make_case(part))


if __name__ == '__main__':
    unittest.main()
