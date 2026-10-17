"""Fixed reference clarification challenge, not clinical validation."""
import json
from copy import deepcopy
from pathlib import Path
import unittest

from app import app, process_message, rate_limiter
from chat_reference import partial_reference

CASES = json.loads((Path(__file__).parent / 'data/chat_reference_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for language in ('english', 'filipino', 'taglish'):
    assert sum(row['input_language'] == language for row in CASES) == 8


class ReferenceTests(unittest.TestCase):
    def test_grammar(self):
        for message in ('On the other hand, my knee hurts', 'Sa kabilang banda masakit ang tuhod',
                        'not the other knee', 'hindi ang kabilang tuhod', 'my other appointment is tomorrow',
                        'another question', ' ' * 2001 + 'the other knee hurts'):
            self.assertFalse(partial_reference(message), message)
        for message in ('my opposite wrist hurts', 'yung kabila', 'the other side'):
            self.assertTrue(partial_reference(message), message)

    def test_fresh_details(self):
        old = process_message('My right knee hurts 5/10 for three days', {})['state']
        saved = deepcopy(old)
        question = process_message('The other one hurts', old)
        self.assertEqual(old, saved)
        self.assertEqual(question['chips'], ['Left knee', 'Right knee'])
        named = process_message('Left knee', question['state'])['state']
        self.assertEqual(named['stage'], 'ASK_SYMPTOMS')
        self.assertNotIn('reference_required', named)
        self.assertEqual(named['side'], 'left')
        self.assertEqual(named['affected_body_parts'], ['knee'])
        self.assertNotRegex(named['original_message'], r'right|5/10|three days')
        symptom = process_message('Pain', named)['state']
        self.assertEqual(symptom['stage'], 'ASK_SEVERITY')
        self.assertNotIn('duration', symptom)
        score = process_message('3', symptom)['state']
        self.assertEqual(score['stage'], 'ASK_DURATION')
        self.assertNotIn('duration', score)

    def test_language_budget(self):
        initial = process_message('Yung kabila', {})['state']
        switched = process_message('English please', initial)['state']
        self.assertIs(switched['reference_required'], True)
        self.assertNotIn('reference_clarifications', switched)
        partial = process_message('left', switched)['state']
        self.assertIs(partial['reference_required'], True)
        self.assertEqual(partial['reference_clarifications'], 1)
        self.assertNotIn('side', partial)
        switched_back = process_message('Filipino please', partial)['state']
        self.assertEqual(switched_back['reference_clarifications'], 1)
        stopped = process_message('hindi ko alam', switched_back)
        self.assertNotIn('reference_required', stopped['state'])
        self.assertIn('Hindi ko matukoy', stopped['reply'])

    def test_repeat_and_reset(self):
        initial = process_message('The other knee hurts', {})['state']
        first = process_message('the other one', {**initial, 'reference_clarifications': True})['state']
        self.assertIs(first['reference_required'], True)
        self.assertEqual(first['reference_clarifications'], 1)
        self.assertNotIn('reference_required', process_message('the other one', first)['state'])
        reset = process_message('Start over', initial)['state']
        for field in ('reference_required', 'reference_clarifications', 'original_message'):
            self.assertNotIn(field, reset)

    def test_no_implicit_escape(self):
        old = process_message('My right knee hurts 5/10 for three days', {})['state']
        initial = process_message('The other knee hurts', old)['state']
        for message in ('It came back', 'It is getting worse', 'It is gone now'):
            result = process_message(message, initial)['state']
            self.assertIs(result.get('reference_required'), True, message)
            self.assertNotIn('severity', result)
            self.assertNotIn('duration', result)

    def test_warning_precedence(self):
        pending = process_message('My knee is swollen 5/10 for three days', {})['state']
        self.assertEqual(process_message('The other knee hurts', pending)['state']['stage'], 'ASK_SAFETY')
        urgent = process_message('yes', pending)['state']
        self.assertTrue(process_message('The other knee hurts', urgent).get('is_urgent'))
        initial = process_message('The other knee hurts', {})['state']
        self.assertTrue(process_message('I cannot breathe', initial).get('is_emergency'))
        self.assertTrue(process_message('My calf is swollen', initial).get('is_urgent'))

    def test_explicit_and_conflicting_details(self):
        old = process_message('My right knee hurts 7/10 for two weeks', {})['state']
        initial = process_message('The other knee hurts', old)['state']
        result = process_message('My left wrist hurts 4/10 for three days', initial)['state']
        self.assertEqual(result['affected_body_parts'], ['wrist'])
        self.assertEqual(result['side'], 'left')
        self.assertEqual(result['severity'], 'moderate')
        self.assertEqual(result['duration'], 'days')
        self.assertNotRegex(result['original_message'], r'knee|7/10|two weeks')
        ambiguous = process_message('My left or right knee hurts', initial)['state']
        self.assertIs(ambiguous['reference_required'], True)
        self.assertNotIn('side', ambiguous)
        self.assertEqual(process_message('Both knees hurt', initial)['state']['side'], 'both')

    def test_api_roundtrip(self):
        rate_limiter.clear()
        self.addCleanup(rate_limiter.clear)
        client = app.test_client()
        old = client.post('/api/chat', json={'message': 'My right knee hurts 5/10 for three days', 'state': {'preferred_language': 'english'}}).get_json()['state']
        question = client.post('/api/chat', json={'message': 'The other knee hurts', 'state': old}).get_json()['state']
        self.assertIs(question['reference_required'], True)
        selected = client.post('/api/chat', json={'message': 'My left knee hurts', 'state': question}).get_json()['state']
        self.assertEqual(selected['stage'], 'ASK_SEVERITY')
        self.assertEqual(selected['side'], 'left')
        self.assertNotIn('severity', selected)
        self.assertNotIn('duration', selected)


def make_case(row):
    assert set(row) == {'id', 'input_language', 'language', 'setup', 'message', 'mode', 'parts'}
    assert row['mode'] in {'reference', 'explicit', 'warning'}

    def check(self):
        state = {'preferred_language': row['language']}
        for message in row['setup']:
            state = process_message(message, state)['state']
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        self.assertEqual(result['state']['language'], row['language'])
        self.assertEqual(sorted(result['state'].get('affected_body_parts', [])), sorted(row['parts']))
        self.assertFalse(result.get('is_emergency'))
        if row['mode'] == 'reference':
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertIs(result['state'].get('reference_required'), True)
            for field in ('severity', 'duration', 'side', 'symptoms', 'care_category', 'safety_outcome'):
                self.assertNotIn(field, result['state'])
            self.assertRegex(result['reply'], r'left|kaliwa')
            self.assertNotIn('chat-assessment-summary', result['reply'])
            self.assertFalse(result.get('is_urgent'))
        elif row['mode'] == 'explicit':
            self.assertEqual(result['state']['stage'], 'GUIDANCE')
            self.assertEqual(result['state']['side'], 'left')
            self.assertEqual(result['state']['severity'], 'moderate')
            self.assertEqual(result['state']['duration'], 'days')
            self.assertNotIn('reference_required', result['state'])
        else:
            self.assertTrue(result.get('is_urgent'))
            self.assertEqual(result['state']['safety_outcome'], 'uncertain')
            self.assertNotIn('reference_required', result['state'])
            self.assertRegex(result['reply'], r'today|ngayong araw')

    return check


for case in CASES:
    setattr(ReferenceTests, f"test_{case['id']}_{case['input_language']}", make_case(case))

if __name__ == '__main__':
    unittest.main()
