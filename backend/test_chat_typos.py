"""Finite typo regressions, not independent clinical/language validation."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest

from app import process_message
import app as api
from chat_text import TYPO_RULES, affirmed_text, assessment_text, retract_symptoms
from app import detect_severity

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_typo_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'version', 'status', 'cases'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 36
for cohort in ['english', 'filipino', 'taglish']:
    assert sum(row['cohort'] == cohort for row in CASES) == 12
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'message', 'expect'}
    assert re.fullmatch(r'(EN|FIL|MIX)-(?:[1-9]|1[0-2])', row['id'])
    assert row['language'] in ['english', 'filipino']
    assert isinstance(row['message'], str) and row['message'].strip() and len(row['message']) <= 2000
    e = row['expect']
    assert set(e) == {'duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'}
    assert e['language'] == row['language'] and e['stage'] in ['GUIDANCE', 'ASK_SYMPTOMS', 'ASK_DURATION', 'ASK_SAFETY']
    assert e['severity'] in [None, 'moderate'] and e['duration'] in [None, 'days']
    assert type(e['urgent']) is bool and type(e['emergency']) is bool
    assert isinstance(e['parts'], list) and all(part in ['wrist', 'elbow', 'shoulder', 'ankle', 'knee'] for part in e['parts'])


class ChatTypoTests(unittest.TestCase):
    def test_policy(self):
        self.assertEqual(set(TYPO_RULES), {'version', 'scope', 'aliases'})
        self.assertEqual(TYPO_RULES['version'], 1)
        self.assertEqual(len(TYPO_RULES['aliases']), 19)
        for alias, canonical in TYPO_RULES['aliases'].items():
            self.assertRegex(alias, r'^[a-z]{4,20}$')
            self.assertRegex(canonical, r'^[a-z]{4,20}$')
            self.assertNotIn(canonical, TYPO_RULES['aliases'])
            self.assertEqual(affirmed_text(alias.upper()), canonical)
            self.assertEqual(affirmed_text(canonical), canonical)
            for token in [f'x{alias}', f'{alias}x', f'{alias}_id', f'3{alias}', f'\u00e9{alias}']:
                self.assertEqual(affirmed_text(token), token)
        self.assertEqual(affirmed_text('(WIRST), tuohd!'), '(wrist), tuhod!')

    def test_no_guesses(self):
        text = 'leg leeg leeeeg paa pa nooo hindiii cant cannot not blarg ibuprofne paracetmol 5mg 4.5/10 -3hrs 3m right left'
        self.assertEqual(affirmed_text(text), text)

    def test_denial(self):
        self.assertNotRegex(affirmed_text('no swellling or numbness'), r'swelling|numbness')
        self.assertNotIn('namamaga', affirmed_text('hindi namamagaa'))
        self.assertIsNone(detect_severity('not moerate'))
        self.assertIsNone(detect_severity('hindi katamtamann'))
        for term in ['banayad', 'katamtaman', 'malubha']:
            self.assertIsNone(detect_severity(f'hindi {term}'))
        self.assertEqual(detect_severity('not moerate, mild'), 'mild')
        self.assertNotIn('swelling', retract_symptoms('knee swelling', 'actually no swellling'))
        self.assertEqual(assessment_text('not moerate'), assessment_text('not moderate'))

    def test_short_answers(self):
        state = {'preferred_language': 'filipino'}
        for message, stage in [('My wirst', 'ASK_SYMPTOMS'), ('Masakt', 'ASK_SEVERITY'), ('Moerate', 'ASK_DURATION'), ('three days', 'GUIDANCE')]:
            state = process_message(message, state)['state']
            self.assertEqual(state['stage'], stage)
            self.assertEqual(state['affected_body_parts'], ['wrist'])
            self.assertEqual(state['language'], 'filipino')
        self.assertEqual(state['severity'], 'moderate')
        self.assertEqual(state['duration'], 'days')

    def test_new_body(self):
        before = process_message('My right knee hurts 7/10 for two weeks', {})['state']
        after = process_message('My elbwo huurts', before)['state']
        self.assertEqual(after['stage'], 'ASK_SEVERITY')
        self.assertEqual(after['affected_body_parts'], ['elbow'])
        for field in ['side', 'severity', 'duration']:
            self.assertNotIn(field, after)

    def test_warning_scope(self):
        for message in ['No swellling, but I cannot brethe', 'Hindi namamagaa pero hindi ako makahnga']:
            result = process_message(message, {})
            self.assertTrue(result.get('is_emergency'))
            self.assertNotIn('chat-assessment-summary', result['reply'])
        for message in ['What if I cannot brethe?', 'Paano kung hindi ako makahnga?']:
            result = process_message(message, {})
            self.assertFalse(result.get('is_emergency'))
            self.assertFalse(result.get('is_urgent'))
            self.assertFalse(result['state'].get('original_message'))

    def test_distinct_bodies(self):
        for message, part in [('My leg hurts 4/10 for three days', 'leg'), ('Masakit leeg ko 4/10 tatlong araw na', 'neck'), ('Masakit paa ko 4/10 tatlong araw na', 'foot')]:
            self.assertEqual(process_message(message, {})['state']['affected_body_parts'], [part])

    def test_no_invented_details(self):
        missing = process_message('My wirst huurts', {})['state']
        self.assertEqual(missing['stage'], 'ASK_SEVERITY')
        self.assertNotIn('severity', missing)
        time = process_message('My wirst huurts 4/10 for 3m', {})['state']
        self.assertEqual(time['stage'], 'ASK_DURATION')
        self.assertNotIn('duration', time)

    def test_http_challenge(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        client = api.app.test_client()
        for row in CASES:
            with self.subTest(case=row['id']):
                api.rate_limiter.clear()
                response = client.post('/api/chat', json={'message': row['message'], 'state': {'preferred_language': row['language']}})
                self.assertEqual(response.status_code, 200)
                result = response.get_json()
                actual = {**result['state'], 'parts': result['state'].get('affected_body_parts', []),
                          'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True}
                self.assertEqual([key for key, value in row['expect'].items() if actual.get(key) != value], [])


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        actual = {**result['state'], 'parts': result['state'].get('affected_body_parts', []),
                  'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True}
        self.assertTrue(isinstance(result['reply'], str) and result['reply'].strip())
        self.assertEqual(result['state']['schema_version'], 1)
        self.assertEqual([key for key, value in row['expect'].items() if actual.get(key) != value], [])
    return check


for case in CASES:
    setattr(ChatTypoTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
