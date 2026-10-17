"""Rendered symptom-row development checks, not clinical ground truth."""
import hashlib
import json
from pathlib import Path
import re
import unittest

from app import app, build_guidance_response, process_message, rate_limiter
from chat_symptom_summary import reported_symptoms

CASES = json.loads((Path(__file__).parent / 'data/chat_symptom_summary_challenge.json').read_text(encoding='utf-8'))['cases']
LABELS = {
    'english': {key: rf'\b{key}\b' for key in ('pain', 'swelling', 'stiffness', 'numbness', 'tingling', 'weakness')},
    'filipino': dict(zip(('pain', 'swelling', 'stiffness', 'numbness', 'tingling', 'weakness'),
                         (r'\bsakit\b', r'\bpamamaga\b', r'\bpaninigas\b', r'\bpamamanhid\b', r'\bpangingilig\b', r'\bpanghihina\b'))),
}
STATES = []


def run(row):
    result = {'state': {'preferred_language': row['language']}}
    for message in row['messages']:
        result = process_message(message, result['state'])
        STATES.append(result['state'])
        if result['state']['stage'] == 'ASK_SAFETY':
            result = process_message('no', result['state'])
            STATES.append(result['state'])
    return result


assert len(CASES) == len({row['id'] for row in CASES}) == 24
for language in ('english', 'filipino', 'taglish'):
    assert sum(row['input_language'] == language for row in CASES) == 8
RESULTS = [run(row) for row in CASES]
FINGERPRINT = hashlib.sha256(json.dumps(STATES, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
print('Display challenge state fingerprint:', FINGERPRINT)


class SymptomSummaryTests(unittest.TestCase):
    def test_state_fingerprint(self):
        self.assertEqual(FINGERPRINT, 'aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924')

    def test_immutable_union_and_duplicates(self):
        source = ['knee pain']
        self.assertEqual(reported_symptoms(source, 'My knee hurts and is swollen'), ['knee pain', 'swelling'])
        self.assertEqual(source, ['knee pain'])
        self.assertEqual(reported_symptoms(['knee pain', 'knee pain'], 'pain pain swelling swelling'), ['knee pain', 'swelling'])

    def test_denial_scope(self):
        self.assertEqual(reported_symptoms([], 'No swelling, numbness started yesterday'), ['numbness'])
        self.assertEqual(reported_symptoms([], 'No swelling, stiffness or numbness. My knee hurts'), ['pain'])
        self.assertEqual(reported_symptoms([], 'Walang pamamaga, paninigas at pamamanhid. Masakit tuhod'), ['pain'])
        self.assertEqual(reported_symptoms(['stiffness'], 'No knee stiffness; wrist numbness'), ['numbness'])
        for symptom in LABELS['english']:
            self.assertEqual(reported_symptoms([symptom], f'no {symptom}'), [])

    def test_definition_hypothetical_scope(self):
        for tail in ('What is swelling?', 'What if there is numbness?', 'If there is weakness.', 'Ano ang pamamaga?', 'Paano kung may pamamanhid?'):
            self.assertEqual(reported_symptoms([], f'My knee hurts. {tail}'), ['pain'])
        self.assertEqual(reported_symptoms([], 'arthritis infection fracture diagnosis'), [])

    def test_escaping_bounds_and_legacy_labels(self):
        from copy import deepcopy
        state = {'language': 'english', 'care_category': 'joint', 'severity': 'mild', 'duration': 'days',
                 'symptoms': ['<img src=x onerror=alert(1)>'], 'original_message': ''}
        saved = deepcopy(state)
        self.assertIn('&lt;img src=x onerror=alert(1)&gt;', build_guidance_response(state))
        self.assertEqual(state, saved)
        self.assertEqual(reported_symptoms(['swelling'], 'ankle injury'), ['swelling'])
        self.assertEqual(reported_symptoms([], ' ' * 2000 + 'numbness'), [])
        self.assertEqual(len(reported_symptoms(['x'] * 20, '')), 1)

    def test_warning_precedence(self):
        pending = process_message('My knee is swollen 4/10 for three days', {})['state']
        for answer in ('yes', 'not sure'):
            result = process_message(answer, pending)
            self.assertTrue(result.get('is_urgent'))
            self.assertNotIn('<dt>Your symptoms</dt>', result['reply'])
        self.assertTrue(process_message('I cannot breathe', {}).get('is_emergency'))

    def test_language_and_rendered_correction(self):
        cell = re.search(r'<dt>Mga sintomas</dt><dd>([^<]*)</dd>', RESULTS[8]['reply'])[1]
        self.assertIn('sakit', cell)
        self.assertIn('pamamaga', cell)
        cell = re.search(r'<dt>Your symptoms</dt><dd>([^<]*)</dd>', RESULTS[3]['reply'])[1]
        self.assertIn('pain', cell)
        self.assertNotIn('swelling', cell)

    def test_api_roundtrip(self):
        rate_limiter.clear()
        self.addCleanup(rate_limiter.clear)
        client = app.test_client()
        first = client.post('/api/chat', json={'message': 'My right knee hurts 5/10 for three days',
                                             'state': {'preferred_language': 'english'}}).get_json()
        second = client.post('/api/chat', json={'message': 'It came back and now it is swollen, 4/10 since yesterday',
                                              'state': first['state']}).get_json()
        self.assertEqual(second['state']['stage'], 'ASK_SAFETY')
        third = client.post('/api/chat', json={'message': 'no', 'state': second['state']}).get_json()
        cell = re.search(r'<dt>Your symptoms</dt><dd>([^<]*)</dd>', third['reply'])[1]
        self.assertIn('pain', cell)
        self.assertIn('swelling', cell)
        self.assertEqual(third['state']['severity'], 'moderate')
        self.assertEqual(third['state']['duration'], 'acute')


def make_case(index, row):
    assert set(row) == {'id', 'input_language', 'language', 'messages', 'present', 'absent'}
    assert row['present']
    assert set(row['present'] + row['absent']).issubset(LABELS['english'])

    def check(self):
        result = RESULTS[index]
        self.assertEqual(result['state']['stage'], 'GUIDANCE')
        self.assertEqual(result['state']['language'], row['language'])
        self.assertFalse(result.get('is_urgent'))
        self.assertFalse(result.get('is_emergency'))
        cell = re.search(r'<dt>(?:Your symptoms|Mga sintomas)</dt><dd>([^<]*)</dd>', result['reply'])
        self.assertIsNotNone(cell, 'visible symptom row')
        for key in row['present']:
            self.assertRegex(cell[1], LABELS[row['language']][key], key)
        for key in row['absent']:
            self.assertNotRegex(cell[1], LABELS[row['language']][key], key)

    return check


for index, case in enumerate(CASES):
    setattr(SymptomSummaryTests, f"test_{case['id']}_{case['input_language']}", make_case(index, case))

if __name__ == '__main__':
    unittest.main()
