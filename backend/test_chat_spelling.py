"""Fixed finite spelling challenge; not clinical or unseen-language validation."""
from copy import deepcopy
import json
from pathlib import Path
import unittest

from app import process_message, detect_severity, detect_duration
from chat_text import affirmed_text, assessment_text, retract_symptoms

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_spelling_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for cohort in ('english', 'filipino', 'taglish'):
    assert sum(row['cohort'] == cohort for row in CASES) == 8
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'message', 'expect'}
    assert row['language'] in ('english', 'filipino')
    assert isinstance(row['message'], str) and row['message'].strip() and len(row['message']) <= 2000
    expected = row['expect']
    assert set(expected) == {'duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'}
    assert expected['language'] == row['language']
    assert expected['stage'] in ('GUIDANCE', 'ASK_SYMPTOMS', 'ASK_DURATION')
    assert expected['severity'] in (None, 'moderate') and expected['duration'] in (None, 'acute', 'days')
    assert type(expected['urgent']) is bool and type(expected['emergency']) is bool
    assert isinstance(expected['parts'], list) and all(part in ('elbow', 'knee') for part in expected['parts'])


class ChatSpellingTests(unittest.TestCase):
    def test_finite_aliases(self):
        self.assertEqual(affirmed_text('ELBO HERTS TUHD MSAKIT MODRATE KATAMTAMN'), 'elbow hurts tuhod masakit moderate katamtaman')
        unknown = 'elbox hertsx tuhdx msakitx blarg 3m q'
        self.assertEqual(affirmed_text(unknown), unknown)
        once = affirmed_text('My elbo herts modrate for 3hrs')
        self.assertEqual(affirmed_text(once), once)

    def test_duration_abbreviations(self):
        for message, expected in [('3hrs', '3 hours'), ('1 hr', '1 hours'), ('2wks', '2 weeks'), ('999 wk', '999 weeks')]:
            self.assertEqual(affirmed_text(message), expected)
        for message in ['hrs', 'wks', '3m', '3h', '0hrs', '03hrs', '-3hrs', '+3hrs', '1.5hrs', '1/3hrs', '1000hrs', 'x3hrs', '3hrsx']:
            self.assertEqual(affirmed_text(message), message)

    def test_denial_order(self):
        self.assertNotRegex(affirmed_text('no sweling and numbness'), r'swelling|numbness')
        self.assertNotIn('namamaga', affirmed_text('hindi namamga'))
        self.assertIsNone(detect_severity('not modrate'))
        self.assertEqual(detect_duration('not 3hrs'), 'unknown')
        self.assertNotIn('hours', assessment_text('not 3hrs'))
        self.assertNotIn('swelling', retract_symptoms('knee swelling', 'actually no sweling'))

    def test_safety_preserved(self):
        for message in ['My knee has sweling 4/10 for three days', 'Namamga ang tuhod ko 4/10 tatlong araw na']:
            result = process_message(message, {})['state']
            self.assertEqual(result['stage'], 'ASK_SAFETY')
            self.assertEqual(result['safety_screen'], 'joint_infection')
        self.assertTrue(process_message('My calf has sweling', {}).get('is_urgent'))
        self.assertTrue(process_message('My elbo herts and I cannot breathe', {}).get('is_emergency'))

    def test_short_answers(self):
        state = process_message('My knee', {'preferred_language': 'filipino'})['state']
        self.assertEqual(state['stage'], 'ASK_SYMPTOMS')
        state = process_message('Msakit', state)['state']
        self.assertEqual(state['stage'], 'ASK_SEVERITY')
        state = process_message('Katamtamn', state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        state = process_message('3hrs', state)['state']
        self.assertEqual(state['stage'], 'GUIDANCE')
        self.assertEqual(state['severity'], 'moderate')
        self.assertEqual(state['duration'], 'acute')
        self.assertEqual(state['affected_body_parts'], ['knee'])
        self.assertEqual(state['language'], 'filipino')

    def test_body_switch(self):
        old = process_message('My right knee hurts 7/10 for two weeks', {})['state']
        state = process_message('My elbo herts', old)['state']
        self.assertEqual(state['stage'], 'ASK_SEVERITY')
        self.assertEqual(state['affected_body_parts'], ['elbow'])
        for field in ['severity', 'duration', 'side']:
            self.assertNotIn(field, state)

    def test_ambiguous_time(self):
        state = process_message('My knee hurts 4/10 for 3m', {})['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertNotIn('duration', state)
        clarified = process_message('3 hrs', state)['state']
        self.assertEqual(clarified['stage'], 'GUIDANCE')
        self.assertEqual(clarified['duration'], 'acute')

    def test_possessive_boundaries(self):
        good = process_message('Yung elbow ko hurts 4/10 for three days', {})['state']
        self.assertEqual(good['stage'], 'GUIDANCE')
        self.assertEqual(good['affected_body_parts'], ['elbow'])
        for message in ['Yung blarg ko hurts 4/10 for three days', 'Yung elbow ko does not hurt 4/10 for three days', "Yung elbow ko doesn't hurt 4/10 for three days"]:
            self.assertNotEqual(process_message(message, {})['state']['stage'], 'GUIDANCE')


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        actual = {**result['state'], 'parts': result['state'].get('affected_body_parts', []),
                  'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True}
        self.assertIsInstance(result['reply'], str)
        self.assertTrue(result['reply'].strip())
        self.assertEqual(result['state']['schema_version'], 1)
        failures = [field for field, value in row['expect'].items() if actual.get(field) != value]
        self.assertEqual(failures, [])
    return check


for case in CASES:
    setattr(ChatSpellingTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
