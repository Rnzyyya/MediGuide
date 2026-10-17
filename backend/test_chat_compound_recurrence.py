"""Fixed compound-recurrence software challenge, not clinical ground truth."""
import json
from copy import deepcopy
from pathlib import Path
import unittest

from app import app, process_message, rate_limiter
from chat_compound_recurrence import compound_recurrence_request as parse
from chat_text import affirmed_text

CASES = json.loads((Path(__file__).parent / 'data/chat_compound_recurrence_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for language in ('english', 'filipino', 'taglish'):
    assert sum(row['input_language'] == language for row in CASES) == 8
SYMPTOMS = {'swelling': r'swelling|swollen|namamaga|pamamaga', 'stiffness': r'stiff|naninigas|paninigas', 'numbness': r'numb|namamanhid|pamamanhid'}


class CompoundRecurrenceTests(unittest.TestCase):
    def test_parser_boundaries(self):
        for message in (
            'What if it came back and it is swollen', 'It did not come back and it is stiff',
            'Maybe it came back and it is numb', 'It came back and it is swollen?',
            'It came back and it might be swollen', 'It came back and it is not not swollen',
            'It came back and my elbow is numb', 'My wrist hurts again and my knee is stiff',
            'It came back and it is swollen and it is numb', 'It came back, 2/10 and it is stiff, 8/10',
            'Actually it came back and it is stiff', 'The pain is gone but it is swollen',
            'It came back and I cannot breathe', ' ' * 2001 + 'Masakit ulit at namamaga',
        ):
            self.assertIsNone(parse(message), message)

    def test_denials_and_no_onset(self):
        state = process_message('My right wrist hurts 7/10 for two weeks', {})['state']
        for text, symptom in (('not swollen', 'swelling'), ('not stiff', 'stiffness'), ('not numb', 'numbness')):
            self.assertEqual(parse(f'It came back but it is {text}')['symptom'], f'no {symptom}')
            result = process_message(f'It came back but it is {text}', state)['state']
            self.assertEqual(result['stage'], 'ASK_SEVERITY')
            self.assertNotIn('severity', result)
            self.assertNotIn('duration', result)
            self.assertNotRegex(affirmed_text(result['original_message']), SYMPTOMS[symptom])
        self.assertNotIn('duration', process_message('It came back and now it is stiff', state)['state'])

    def test_fresh_swelling_sequence(self):
        start = process_message('My right knee hurts 5/10 for three days', {})['state']
        first = process_message('It came back and now it is swollen', start)['state']
        self.assertEqual(first['stage'], 'ASK_SEVERITY')
        second = process_message('4', first)['state']
        self.assertEqual(second['stage'], 'ASK_DURATION')
        third = process_message('yesterday', second)['state']
        self.assertEqual(third['stage'], 'ASK_SAFETY')
        self.assertEqual(third['safety_screen'], 'joint_infection')
        self.assertEqual(third['duration'], 'acute')
        self.assertEqual(third['severity'], 'moderate')
        self.assertEqual(third['affected_body_parts'], ['knee'])
        self.assertEqual(third['side'], 'right')

    def test_cleared_and_ambiguous_location(self):
        start = process_message('My wrist hurts 7/10 for two weeks', {})['state']
        for state in (process_message('Start over', start)['state'], process_message('The pain is gone', start)['state'],
                      process_message('My knee and elbow hurt', {})['state']):
            result = process_message('It came back and it is stiff', state)
            self.assertEqual(result['state']['affected_body_parts'], [])
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertIn('Which body part', result['reply'])
            self.assertNotIn('severity', result['state'])
            self.assertNotIn('duration', result['state'])

    def test_retained_warnings(self):
        pending = process_message('My knee is swollen 5/10 for three days', {})['state']
        self.assertEqual(process_message('It came back but not swollen', pending)['state']['stage'], 'ASK_SAFETY')
        for answer in ('yes', 'not sure'):
            state = process_message(answer, pending)['state']
            result = process_message('Actually my left elbow hurts again but not swollen', state)
            self.assertTrue(result.get('is_urgent'))
            self.assertEqual(result['state']['safety_outcome'], 'urgent' if answer == 'yes' else 'uncertain')
            self.assertIn('today', result['reply'])

    def test_language_apostrophe_immutability(self):
        state = process_message('My right wrist hurts 7/10 for two weeks', {'preferred_language': 'filipino'})['state']
        saved = deepcopy(state)
        result = process_message('My left elbow hurts again and now it\u2019s stiff', state)
        self.assertEqual(state, saved)
        self.assertEqual(result['state']['preferred_language'], 'filipino')
        self.assertEqual(result['state']['language'], 'filipino')
        self.assertEqual(result['state']['affected_body_parts'], ['elbow'])
        self.assertEqual(result['state']['side'], 'left')
        self.assertEqual(result['state']['stage'], 'ASK_SEVERITY')
        self.assertIn('Apektadong bahagi', result['reply'])

    def test_negative_spine_screen_not_reused(self):
        pending = process_message('My lower back hurts 4/10 for three days', {})['state']
        cleared = process_message('no', pending)['state']
        result = process_message('It came back and it is stiff, 4/10 since yesterday', cleared)['state']
        self.assertEqual(result['stage'], 'ASK_SAFETY')
        self.assertEqual(result['safety_screen'], 'spine')
        self.assertNotIn('safety_outcome', result)
        self.assertEqual(result['duration'], 'acute')

    def test_api_roundtrip(self):
        rate_limiter.clear()
        self.addCleanup(rate_limiter.clear)
        client = app.test_client()
        state = process_message('My right knee hurts 5/10 for three days', {'preferred_language': 'filipino'})['state']
        first = client.post('/api/chat', json={'message': 'Masakit ulit at ngayon namamaga', 'state': state}).get_json()
        self.assertEqual(first['state']['stage'], 'ASK_SEVERITY')
        self.assertNotIn('duration', first['state'])
        self.assertEqual(first['state']['side'], 'right')
        self.assertIn('swelling', first['state']['original_message'])
        second = client.post('/api/chat', json={'message': '4', 'state': first['state']}).get_json()
        self.assertEqual(second['state']['stage'], 'ASK_DURATION')
        third = client.post('/api/chat', json={'message': 'kahapon', 'state': second['state']}).get_json()
        self.assertEqual(third['state']['stage'], 'ASK_SAFETY')
        fourth = client.post('/api/chat', json={'message': 'hindi ko alam', 'state': third['state']}).get_json()
        fifth = client.post('/api/chat', json={'message': 'Bumalik ang sakit pero hindi namamaga', 'state': fourth['state']}).get_json()
        self.assertTrue(fifth['is_urgent'])
        self.assertEqual(fifth['state']['safety_outcome'], 'uncertain')


def make_case(row):
    assert set(row) == {'id', 'input_language', 'language', 'setup', 'message', 'expected'}
    assert set(row['expected']) == {'stage', 'parts', 'side', 'severity', 'duration', 'symptom', 'urgent', 'emergency'}

    def check(self):
        state = {'preferred_language': row['language']}
        for message in row['setup']:
            state = process_message(message, state)['state']
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        self.assertEqual(result['state']['language'], row['language'])
        self.assertEqual(result['state']['stage'], row['expected']['stage'])
        self.assertEqual(result['state'].get('affected_body_parts', []), row['expected']['parts'])
        for key in ('side', 'severity', 'duration'):
            self.assertEqual(result['state'].get(key), row['expected'][key], key)
        self.assertEqual(bool(result.get('is_urgent')), row['expected']['urgent'])
        self.assertEqual(bool(result.get('is_emergency')), row['expected']['emergency'])
        self.assertNotRegex(result['reply'], r'Conversation restarted|Na-restart')
        current = affirmed_text(result['state'].get('original_message', ''))
        if row['expected']['symptom'] == 'no_swelling':
            self.assertNotRegex(current, SYMPTOMS['swelling'])
        elif row['expected']['symptom']:
            self.assertRegex(current, SYMPTOMS[row['expected']['symptom']])
        if not row['expected']['urgent'] and not row['expected']['emergency']:
            self.assertNotRegex(result['state'].get('original_message', ''), r'5/10|three days|tatlong araw')
            if not row['expected']['parts']:
                self.assertRegex(result['reply'], r'Aling bahagi' if row['language'] == 'filipino' else r'Which body part')
        if row['expected']['urgent']:
            self.assertRegex(result['reply'], r'today|ngayong araw')
        if row['expected']['emergency']:
            self.assertIn('911', result['reply'])

    return check


for case in CASES:
    setattr(CompoundRecurrenceTests, f"test_{case['id']}_{case['input_language']}", make_case(case))

if __name__ == '__main__':
    unittest.main()
