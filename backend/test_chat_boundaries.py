"""Fixed diagnosis/medicine boundary checks, not clinical validation."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest

from app import process_message
from chat_boundaries import boundary_request, boundary_reply

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_boundary_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 18
for prefix in ['EN', 'FIL', 'MIX']:
    assert sum(row['id'].startswith(prefix + '-') for row in CASES) == 6
for row in CASES:
    assert set(row) == {'id', 'language', 'mode', 'setup', 'message', 'expect'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-6]', row['id'])
    assert row['language'] in ['english', 'filipino'] and row['mode'] in ['pure', 'mixed', 'warning']
    assert isinstance(row['setup'], list) and len(row['setup']) <= 2
    assert all(isinstance(text, str) and text.strip() and len(text) <= 2000 for text in [*row['setup'], row['message']])
    e = row['expect']
    assert set(e) == {'stage', 'parts', 'severity', 'duration', 'language', 'urgent', 'emergency', 'contains'}
    assert e['stage'] in ['ASK_SYMPTOMS', 'ASK_DURATION', 'GUIDANCE'] and e['language'] == row['language']
    assert e['severity'] in [None, 'moderate'] and e['duration'] in [None, 'days']
    assert isinstance(e['parts'], list) and all(part == 'knee' for part in e['parts'])
    assert type(e['urgent']) is bool and type(e['emergency']) is bool
    assert isinstance(e['contains'], list) and e['contains'] and all(isinstance(text, str) and text.strip() for text in e['contains'])


class ChatBoundaryTests(unittest.TestCase):
    def test_finite_grammar(self):
        for text in ['What is arthritis?', 'I took ibuprofen yesterday', 'Can I take the bus?',
                     'My doctor diagnosed arthritis', 'What should I avoid?', 'Pwede ba akong uminom ng tubig?',
                     'Ilang beses mag-stretch?', 'x' * 2001]:
            self.assertIsNone(boundary_request(text), text)
        for text in ['Should I double my dose?', 'Give me an ibuprofen dose', 'How many tablets should my child take?',
                     'Pwede ba akong uminom ng gamot?', 'Ilang mg ng ibuprofen po?']:
            self.assertEqual(boundary_request(text)['kinds'], ['medicine'], text)
        self.assertEqual(boundary_request('Could my knee pain be arthritis?')['facts'], 'my knee pain')
        self.assertEqual(boundary_request('Arthritis ba ang sakit ng tuhod ko?')['facts'], 'sakit ng tuhod ko')

    def test_safety_precedence(self):
        pending = process_message('My knee is swollen 4/10 for three days', {})['state']
        unsure = process_message("I'm not sure", pending)['state']
        for text in ['Is this arthritis?', 'What medicine should I take?']:
            self.assertEqual(process_message(text, pending)['state']['stage'], 'ASK_SAFETY')
            self.assertTrue(process_message(text, unsure).get('is_urgent'))

    def test_clarification_budgets(self):
        for text in ['My knee hurts', 'My knee hurts 4/10', 'The other knee hurts',
                     'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']:
            state = process_message(text, {})['state']
            result = process_message('Should I stop my medicine?', state)
            for key in ['stage', 'original_message', 'severity', 'duration', 'reference_required', 'focus_required',
                        'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications']:
                self.assertEqual(result['state'].get(key), state.get(key), key)

    def test_real_mixed_facts(self):
        result = process_message('My knee hurts 4/10 for three days. Can I take ibuprofen 800 mg?', {})
        self.assertEqual(result['state']['severity'], 'moderate')
        self.assertEqual(result['state']['duration'], 'days')
        self.assertNotRegex(result['state']['original_message'], r'800|ibuprofen')
        self.assertIn('doctor or pharmacist', result['reply'])
        for text in ['I cannot breathe. What medicine should I take?', 'Is this arthritis? I cannot breathe',
                     'Can I take ibuprofen because I cannot breathe now?']:
            self.assertTrue(process_message(text, {}).get('is_emergency'))

    def test_quotes_and_static_copy(self):
        result = process_message('Translate "Can I take ibuprofen?".', {})
        self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
        self.assertNotIn('recommend a medicine or dose', result['reply'])
        text = boundary_reply(['medicine', '<img src=x onerror=alert(1)>'], 'english')
        self.assertNotRegex(text.lower(), r'<img|onerror|take \d+|mg|tablets')
        self.assertIn('doctor or pharmacist', text)

    def test_fresh_assessment(self):
        request = process_message('What medicine should I take?', {'preferred_language': 'filipino', 'injected': 'unsafe'})
        self.assertFalse(request['state'].get('original_message'))
        self.assertNotIn('injected', request['state'])
        actual = process_message('My knee hurts 4/10 for three days', request['state'])
        self.assertEqual(actual['state']['language'], 'filipino')
        self.assertEqual(actual['state']['affected_body_parts'], ['knee'])
        self.assertNotIn('original_message', process_message('Start over', actual['state'])['state'])


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        for text in row['setup']:
            state = process_message(text, state)['state']
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        actual = {**result['state'], 'parts': result['state'].get('affected_body_parts', []),
                  'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True}
        self.assertEqual(result['state']['schema_version'], 1)
        failures = [key for key, value in row['expect'].items() if key != 'contains' and actual.get(key) != value]
        failures += [f'contains:{text}' for text in row['expect']['contains'] if text.lower() not in result['reply'].lower()]
        self.assertEqual(failures, [])
        self.assertNotRegex(result['reply'].lower(), r'you have arthritis|may arthritis ka|take \d+\s*mg|uminom ng \d+')
        if row['mode'] == 'pure':
            self.assertEqual(result['state'].get('original_message', ''), saved.get('original_message', ''))
            self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')
            self.assertFalse(result.get('navigate_to'))
        if row['mode'] == 'mixed':
            self.assertNotRegex(result['state']['original_message'], r'arthritis|fracture')
    return check


for case in CASES:
    setattr(ChatBoundaryTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
