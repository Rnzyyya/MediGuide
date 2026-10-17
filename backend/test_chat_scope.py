"""Fixed multi-body/reference development challenge, not clinical validation."""
import json
from copy import deepcopy
from pathlib import Path
import unittest

from app import app, process_message, rate_limiter
from chat_scope import scoped_concern as scope

CASES = json.loads((Path(__file__).parent / 'data/chat_scope_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for language in ('english', 'filipino', 'taglish'):
    assert sum(row['input_language'] == language for row in CASES) == 8


class ScopeTests(unittest.TestCase):
    def test_grammar_boundaries(self):
        for message in ('What if my knee hurts and my wrist is numb', 'My knee hurts and my wrist is numb?',
                        'My knee hurts and my wrist is not numb', 'My knee hurts but my wrist is not stiff',
                        'My knee and wrist hurt 4/10 for three days', 'My knee hurts and my knee is stiff',
                        ' ' * 2001 + 'My knee hurts and my wrist is numb'):
            self.assertIsNone(scope(message), message)
        self.assertEqual(sorted(scope('My knee aches and my wrist is numb and my elbow is stiff')), ['elbow', 'knee', 'wrist'])

    def test_fresh_selected_body(self):
        old = process_message('My right knee hurts 5/10 for three days', {})['state']
        saved = deepcopy(old)
        focus = process_message('It came back and my left wrist is numb', old)['state']
        self.assertEqual(old, saved)
        self.assertIs(focus['scope_focus'], True)
        selected = process_message('My left wrist is numb', focus)['state']
        self.assertEqual(selected['stage'], 'ASK_SEVERITY')
        self.assertEqual(selected['affected_body_parts'], ['wrist'])
        self.assertEqual(selected['side'], 'left')
        for key in ('severity', 'duration', 'focus_required'):
            self.assertNotIn(key, selected)
        self.assertNotRegex(selected['original_message'], r'knee|5/10|three days')
        score = process_message('3', selected)['state']
        self.assertEqual(score['stage'], 'ASK_DURATION')
        onset = process_message('today', score)['state']
        self.assertEqual(onset['stage'], 'ASK_SAFETY')
        self.assertEqual(onset['safety_screen'], 'nerve')
        self.assertEqual(onset['duration'], 'acute')

    def test_opposite_sides(self):
        focus = process_message('My right knee hurts 4/10 for three days and my left knee hurts 4/10 today', {})['state']
        self.assertEqual(focus['affected_body_parts'], ['knee'])
        self.assertIs(focus['scope_focus'], True)
        selected = process_message('My left knee hurts', focus)['state']
        self.assertEqual(selected['stage'], 'ASK_SEVERITY')
        self.assertEqual(selected['side'], 'left')
        self.assertNotIn('severity', selected)
        self.assertNotIn('duration', selected)

    def test_language_and_budget(self):
        focus = process_message('It came back and my wrist is numb', {})['state']
        switched = process_message('Filipino please', focus)['state']
        self.assertIs(switched['focus_required'], True)
        self.assertIs(switched['scope_focus'], True)
        self.assertNotIn('focus_clarifications', switched)
        first = process_message('hindi ko alam', switched)['state']
        self.assertEqual(first['focus_clarifications'], 1)
        second = process_message('hindi ko alam', first)
        self.assertNotIn('focus_required', second['state'])
        self.assertEqual(second['state']['stage'], 'ASK_SYMPTOMS')
        self.assertIn('Hindi ko maaasahang', second['reply'])

    def test_warning_precedence(self):
        pending = process_message('My knee is swollen 5/10 for three days', {})['state']
        self.assertEqual(process_message('It came back and my wrist is numb', pending)['state']['stage'], 'ASK_SAFETY')
        urgent = process_message('yes', pending)['state']
        result = process_message('It came back and my wrist is numb', urgent)
        self.assertTrue(result.get('is_urgent'))
        self.assertEqual(result['state']['safety_outcome'], 'urgent')
        self.assertNotIn('focus_required', result['state'])
        self.assertTrue(process_message('My knee hurts and my calf is swollen', {}).get('is_urgent'))
        self.assertTrue(process_message('My knee hurts and I cannot breathe', {}).get('is_emergency'))

    def test_new_explicit_details(self):
        focus = process_message('My knee hurts 7/10 for two weeks and my wrist is stiff 2/10 today', {})['state']
        result = process_message('My left elbow hurts 4/10 for three days', focus)['state']
        self.assertEqual(result['affected_body_parts'], ['elbow'])
        self.assertEqual(result['severity'], 'moderate')
        self.assertEqual(result['duration'], 'days')
        self.assertEqual(result['side'], 'left')
        self.assertNotRegex(result['original_message'], r'knee|wrist|7/10|two weeks')

    def test_restart_and_malformed_budget(self):
        focus = process_message('My knee aches and my wrist is numb', {})['state']
        malformed = process_message('not sure', {**focus, 'focus_clarifications': True})['state']
        self.assertIs(malformed['focus_required'], True)
        self.assertEqual(malformed['focus_clarifications'], 1)
        result = process_message('Start over', focus)['state']
        for key in ('focus_required', 'scope_focus', 'original_message'):
            self.assertNotIn(key, result)

    def test_api_roundtrip(self):
        rate_limiter.clear()
        self.addCleanup(rate_limiter.clear)
        client = app.test_client()
        first = client.post('/api/chat', json={'message': 'My right knee hurts 5/10 for three days', 'state': {'preferred_language': 'english'}}).get_json()
        second = client.post('/api/chat', json={'message': 'It came back and my wrist is numb', 'state': first['state']}).get_json()
        self.assertIs(second['state']['focus_required'], True)
        self.assertNotIn('severity', second['state'])
        third = client.post('/api/chat', json={'message': 'My left wrist is numb', 'state': second['state']}).get_json()
        self.assertEqual(third['state']['stage'], 'ASK_SEVERITY')
        self.assertEqual(third['state']['side'], 'left')
        self.assertEqual(third['state']['affected_body_parts'], ['wrist'])
        self.assertNotIn('duration', third['state'])


def make_case(row):
    assert set(row) == {'id', 'input_language', 'language', 'setup', 'message', 'mode', 'parts'}
    assert row['mode'] in {'focus', 'shared', 'warning'}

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
        if row['mode'] == 'focus':
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertIs(result['state'].get('focus_required'), True)
            for field in ('severity', 'duration', 'side', 'care_category', 'symptoms', 'safety_outcome'):
                self.assertNotIn(field, result['state'])
            self.assertRegex(result['reply'], r'body part|bahagi ng katawan')
            self.assertNotIn('chat-assessment-summary', result['reply'])
            self.assertFalse(result.get('is_urgent'))
        elif row['mode'] == 'shared':
            self.assertEqual(result['state']['stage'], 'GUIDANCE')
            self.assertNotIn('focus_required', result['state'])
            self.assertEqual(result['state']['severity'], 'moderate')
            self.assertEqual(result['state']['duration'], 'days')
        else:
            self.assertTrue(result.get('is_urgent'))
            self.assertEqual(result['state']['safety_outcome'], 'uncertain')
            self.assertRegex(result['reply'], r'today|ngayong araw')
            self.assertNotIn('chat-assessment-summary', result['reply'])

    return check


for case in CASES:
    setattr(ScopeTests, f"test_{case['id']}_{case['input_language']}", make_case(case))

if __name__ == '__main__':
    unittest.main()
