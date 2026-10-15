"""New development phrase challenge, not independent clinical/language validation."""
import json
from pathlib import Path
import unittest
from copy import deepcopy

from app import process_message
from chat_anatomy import CATALOG, normalize_anatomy
from nlp_engine import mediguide_nlp as nlp

FIXTURE = json.loads((Path(__file__).parent / 'data/chat_anatomy_phrase_cases.json').read_text())


class AnatomyPhraseTests(unittest.TestCase):
    def test_integrity(self):
        self.assertEqual(FIXTURE['schema_version'], 1)
        self.assertEqual(len(FIXTURE['cases']), 48)
        self.assertEqual(len({c['id'] for c in FIXTURE['cases']}), 48)
        self.assertEqual(len({c['text'] for c in FIXTURE['cases']}), 48)
        keys = {part['key'] for part in CATALOG['parts']}
        for cohort in ('english','filipino','taglish'):
            self.assertEqual(sum(c['cohort'] == cohort for c in FIXTURE['cases']), 16)
        for c in FIXTURE['cases']:
            self.assertEqual(set(c), {'id','cohort','text','parts'} | ({'clarify'} if c.get('clarify') else set()))
            self.assertIsInstance(c['parts'], list)
            self.assertTrue(all(key in keys for key in c['parts']))
            if c.get('clarify'):
                self.assertIn(c['clarify'], CATALOG['clarifications'])

    def test_numeric_and_non_anatomical_boundaries(self):
        self.assertIn('3-4/10 for 2-3 days', normalize_anatomy('My shoulder-blade hurts 3-4/10 for 2-3 days'))
        for text in ('the sole-purpose of the project', 'the thumb-drive is broken', 'the radius of a circle'):
            self.assertEqual(nlp.extract_body_parts(nlp.normalize_assessment(text)), [], text)

    def test_normalization_integrity(self):
        import re
        seen = {}
        for part in CATALOG['parts']:
            for alias in [part['key'], *part['aliases'], *part['tl']]:
                key = re.sub(r'[\s-]+', ' ', alias)
                self.assertEqual(seen.get(key, part['key']), part['key'])
                seen[key] = part['key']
                value = normalize_anatomy(alias)
                self.assertEqual(normalize_anatomy(value), value)

    def test_details_context_and_booking_state(self):
        for text, key, language in (
            ('My left shoulder-blade hurts 3/10 for three days.', 'shoulder blade', 'english'),
            ('Masakit sa likod ng aking kanang binti 3/10 tatlong araw na.', 'calf', 'filipino'),
            ('Yung right hinlalaki-ng-kamay ko hurts 3/10 for three days.', 'thumb', 'filipino'),
        ):
            state = process_message(text, {'preferred_language':language})['state']
            self.assertEqual(state['affected_body_parts'], [key])
            self.assertEqual(state['severity'], 'mild')
            self.assertEqual(state['duration'], 'days')
            self.assertEqual(state['language'], language)
            saved = deepcopy(state)
            corrected = process_message('Actually my upper-back hurts', state)['state']
            self.assertEqual(corrected['affected_body_parts'], ['upper back'])
            self.assertEqual(corrected['duration'], 'days')
            next_state = process_message('My collar-bone hurts', state)['state']
            self.assertEqual(next_state['affected_body_parts'], ['collarbone'])
            self.assertEqual(next_state['stage'], 'ASK_SEVERITY')
            self.assertNotIn('severity', next_state)
            self.assertNotIn('duration', next_state)
            self.assertEqual(state, saved)

    def test_warning_guards(self):
        for text in ('My forearm is cold and pale', 'I cannot breathe and my shoulder-blade aches', 'Hindi ko makontrol ang ihi at namamanhid ang singit ko'):
            self.assertTrue(process_message(text, {}).get('is_emergency'))
        self.assertFalse(process_message('No shoulder-blade pain. My wrist hurts 3/10 for three days.', {}).get('is_emergency'))


def make_case(c):
    def check(self):
        self.assertEqual(sorted(nlp.extract_body_parts(nlp.normalize_assessment(c['text']))), sorted(c['parts']))
        language = 'english' if c['cohort'] == 'english' else 'filipino'
        result = process_message(c['text'], {'preferred_language':language})
        if c['parts']:
            self.assertEqual(sorted(result['state']['affected_body_parts']), sorted(c['parts']))
        if c.get('clarify'):
            self.assertEqual(result['reply'], CATALOG['clarifications'][c['clarify']][language])
            self.assertEqual(result['chips'], CATALOG['clarification_choices'][c['clarify']][language])
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertEqual(result['state']['affected_body_parts'], [])
    return check


for c in FIXTURE['cases']:
    setattr(AnatomyPhraseTests, 'test_' + c['id'].replace('-', '_'), make_case(c))


if __name__ == '__main__':
    unittest.main()
