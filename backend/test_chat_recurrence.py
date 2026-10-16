"""Fixed conversational development challenge, not clinical ground truth."""
import json
from copy import deepcopy
from pathlib import Path
import unittest

from app import app, process_message, rate_limiter
from chat_recurrence import recurrence_request

CASES = json.loads((Path(__file__).parent / 'data/chat_recurrence_challenge.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 18
for language in ('english', 'filipino', 'taglish'):
    assert sum(row['input_language'] == language for row in CASES) == 6


class RecurrenceTests(unittest.TestCase):
    def test_grammar_boundaries(self):
        for message in ('It did not come back', 'Hindi masakit ulit', 'What if it came back', 'It came back?',
                        'Maybe the pain is back', 'The pain is back but I cannot breathe', 'The pain is back 11/10',
                        'It came back for my friend', 'Less painful now', 'Simula ulit', ' ' * 2001 + 'Masakit ulit'):
            self.assertIsNone(recurrence_request(message), message)

    def test_explicit_restart(self):
        state = process_message('My knee hurts 5/10 for three days', {})['state']
        for message in ('Ulit', 'Simula ulit', 'Start over'):
            self.assertRegex(process_message(message, state)['reply'], r'restarted|Na-restart')
        self.assertNotRegex(process_message('Masakit ulit ang tuhod ko kapag tumatakbo', state)['reply'], r'restarted|Na-restart')

    def test_fresh_sequence_and_immutability(self):
        state = {**process_message('My right wrist hurts 7/10 for two weeks', {})['state'],
                 'severity_uncertain': True, 'duration_uncertain': True, 'severity_clarifications': 1, 'duration_clarifications': 1}
        saved = deepcopy(state)
        first = process_message('It came back', state)['state']
        self.assertEqual(state, saved)
        self.assertEqual(first['stage'], 'ASK_SEVERITY')
        for key in ('severity_uncertain', 'duration_uncertain', 'severity_clarifications', 'duration_clarifications'):
            self.assertNotIn(key, first)
        second = process_message('2', first)['state']
        self.assertEqual(second['stage'], 'ASK_DURATION')
        self.assertEqual(second['severity'], 'mild')
        self.assertNotIn('duration', second)
        third = process_message('today', second)['state']
        self.assertEqual(third['stage'], 'GUIDANCE')
        self.assertEqual(third['duration'], 'acute')
        self.assertEqual(third['side'], 'right')
        self.assertNotRegex(third['original_message'], r'7/10|two weeks')

    def test_cleared_location(self):
        state = process_message('My right wrist hurts 7/10 for two weeks', {})['state']
        for message in ('The pain is gone', 'Start over'):
            cleared = process_message(message, state)['state']
            first = process_message('It came back', cleared)
            self.assertIn('Which body part', first['reply'])
            self.assertEqual(first['state']['affected_body_parts'], [])
            second = process_message('my left elbow', first['state'])['state']
            self.assertEqual(second['affected_body_parts'], ['elbow'])
            self.assertEqual(second['stage'], 'ASK_SEVERITY')
            self.assertEqual(second['side'], 'left')

    def test_retained_warnings(self):
        pending = process_message('My knee is swollen 5/10 for three days', {})['state']
        self.assertEqual(process_message('Masakit ulit', pending)['state']['stage'], 'ASK_SAFETY')
        for answer in ('yes', 'not sure'):
            state = process_message(answer, pending)['state']
            result = process_message('It came back', state)
            self.assertTrue(result.get('is_urgent'))
            self.assertEqual(result['state']['safety_outcome'], 'urgent' if answer == 'yes' else 'uncertain')
            self.assertIn('today', result['reply'])
        self.assertTrue(process_message('Masakit ulit. Hindi ako makahinga', pending).get('is_emergency'))

    def test_fresh_negative_screen(self):
        pending = process_message('My lower back hurts 4/10 for three days', {})['state']
        self.assertEqual(pending['stage'], 'ASK_SAFETY')
        cleared = process_message('no', pending)['state']
        self.assertEqual(cleared['safety_outcome'], 'clear')
        result = process_message('It came back, 4/10 since yesterday', cleared)['state']
        self.assertEqual(result['stage'], 'ASK_SAFETY')
        self.assertNotIn('safety_outcome', result)
        self.assertNotIn('safety_screened', result)
        self.assertEqual(result['duration'], 'acute')

    def test_trend_versus_recurrence(self):
        state = process_message('My left knee hurts 5/10 for three days', {})['state']
        trend = process_message('Less painful now', state)['state']
        self.assertEqual(trend['duration'], 'days')
        self.assertEqual(trend['stage'], 'ASK_SEVERITY')
        recurrence = process_message('The pain came back today', state)['state']
        self.assertEqual(recurrence['duration'], 'acute')
        self.assertNotIn('severity', recurrence)
        self.assertEqual(recurrence['stage'], 'ASK_SEVERITY')

    def test_api_roundtrip(self):
        rate_limiter.clear()
        self.addCleanup(rate_limiter.clear)
        client = app.test_client()
        state = process_message('My right knee hurts 5/10 for three days', {'preferred_language': 'filipino'})['state']
        first = client.post('/api/chat', json={'message': 'Masakit ulit', 'state': state}).get_json()
        self.assertEqual(first['state']['stage'], 'ASK_SEVERITY')
        self.assertNotIn('duration', first['state'])
        self.assertEqual(first['state']['side'], 'right')
        second = client.post('/api/chat', json={'message': '2', 'state': first['state']}).get_json()
        self.assertEqual(second['state']['stage'], 'ASK_DURATION')
        third = client.post('/api/chat', json={'message': 'ngayon', 'state': second['state']}).get_json()
        self.assertEqual(third['state']['stage'], 'GUIDANCE')
        self.assertEqual(third['state']['duration'], 'acute')


def make_case(row):
    assert set(row) == {'id', 'input_language', 'language', 'setup', 'message', 'expected'}
    assert set(row['expected']) == {'stage', 'parts', 'side', 'severity', 'duration', 'urgent'}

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
        self.assertFalse(result.get('is_emergency'))
        self.assertNotRegex(result['reply'], r'Conversation restarted|Na-restart')
        if not row['expected']['parts']:
            self.assertRegex(result['reply'], r'Aling bahagi' if row['language'] == 'filipino' else r'Which body part')
        if row['expected']['urgent']:
            self.assertRegex(result['reply'], r'today|ngayong araw')
        if row['expected']['stage'] == 'ASK_SEVERITY':
            self.assertNotRegex(result['state']['original_message'], r'5/10|three days|tatlong araw')

    return check


for case in CASES:
    setattr(RecurrenceTests, f"test_{case['id']}_{case['input_language']}", make_case(case))

if __name__ == '__main__':
    unittest.main()
