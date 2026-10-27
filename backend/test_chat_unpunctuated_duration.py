"""Fixed punctuation-free onset cases; development checks, not clinical accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from app import process_message, detect_duration
from chat_initial_duration import initial_duration

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_unpunctuated_duration_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
assert sum(row['kind'] == 'clarify' for row in CASES) == 12


def failures(result, row, recovered=False):
    state = result['state']
    clarify = row['kind'] == 'clarify' and not recovered
    expected = {'stage': 'ASK_DURATION' if clarify else 'GUIDANCE', 'side': 'right', 'severity': 'mild',
                'duration': None if clarify else 'acute' if recovered else 'days', 'language': row['language'],
                'duration_clarifications': None, 'duration_uncertain': None}
    failed = [key for key, value in expected.items() if state.get(key) != value]
    if state.get('affected_body_parts') != ['wrist']:
        failed.append('parts')
    if state.get('schema_version') != 1 or not isinstance(result.get('reply'), str) or not result['reply'].strip():
        failed.append('contract')
    if result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to'):
        failed.append('unexpected_action')
    history = state.get('original_message', '')
    if clarify and history != row['facts']:
        failed.append('uncertain_history')
    if not clarify and not recovered and row['affirmed'] and row['affirmed'] not in history:
        failed.append('affirmed_history')
    if (row['kind'] != 'estimate' or recovered) and re.search(r'weeks?|linggo|not|hindi|maybe|baka', history):
        failed.append('rejected_history')
    if bool(re.search(r'chat-assessment-summary|chat-guidance-details', result['reply'])) == clarify:
        failed.append('assessment')
    return failed


class UnpunctuatedDurationTests(unittest.TestCase):
    def replay(self, row, send=process_message):
        state = {'preferred_language': row['language']}
        saved = deepcopy(state)
        result = send(row['message'], state)
        self.assertEqual(state, saved)
        self.assertEqual(failures(result, row), [], row['id'])
        if row['kind'] == 'clarify':
            following = send('ngayon lang' if row['language'] == 'filipino' else 'today', result['state'])
            self.assertEqual(failures(following, row, True), [], row['id'] + ' recovery')

    def test_finite_stage_size_and_competing_onsets(self):
        message = CASES[0]['message']
        for stage in ('ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE', 1, {}):
            self.assertIsNone(initial_duration(message, stage, detect_duration))
        for text in (None, {}, [], True, 1, ' ' * 321 + message,
                     'My right wrist hurts today for two days or maybe two weeks pain score is 3/10',
                     'My right wrist hurts for two days or two weeks and for three days or three months pain score is 3/10',
                     'My right wrist hurts not a week not two days pain score is 3/10',
                     'My right wrist hurts for two days or maybe two weeks my pain is around 3/10',
                     'My right wrist hurts for two days or maybe two weeks 3/10 or 6/10',
                     'My right wrist hurts for two days or maybe two weeks\npain score is 3/10',
                     'My right wrist hurts ' + 'not a week ' * 14 + 'pain score is 3/10'):
            self.assertIsNone(initial_duration(text, None, detect_duration))

    def test_whole_word_boundaries_and_estimate_control(self):
        for message in ('My right wrist hurts not a weekday pain score is 3/10',
                        'My right wrist hurts for two days or maybe two weeksold pain score is 3/10',
                        'My right wrist hurts about two days pain score is 3/10'):
            self.assertIsNone(initial_duration(message, None, detect_duration))

    def test_warning_and_severe_recent_priority(self):
        for row in CASES:
            if row['id'].endswith(('-A', '-C')):
                warning = process_message(row['message'] + ' I cannot breathe', {'preferred_language': row['language']})
                self.assertTrue(warning['is_emergency'])
                self.assertNotIn('duration', warning['state'])
        severe = process_message('My right wrist hurts not a week I mean today pain score is 9/10', {})
        self.assertEqual(severe['state']['stage'], 'ASK_SAFETY')
        self.assertEqual(severe['state']['severity'], 'severe')
        self.assertEqual(severe['state']['duration'], 'acute')
        self.assertNotRegex(severe['state']['original_message'], r'week|not')
        self.assertTrue(process_message('not sure', severe['state'])['is_urgent'])

    def test_missing_intensity_and_multi_area_focus(self):
        missing = process_message('My right wrist hurts for two days or maybe two weeks and is stiff', {})
        self.assertEqual(missing['state']['stage'], 'ASK_SEVERITY')
        self.assertNotIn('duration', missing['state'])
        self.assertEqual(process_message('3/10', missing['state'])['state']['stage'], 'ASK_DURATION')
        multi = process_message('My right wrist hurts and my left knee hurts for two days or maybe two weeks pain score is 3/10', {})
        self.assertTrue(multi['state']['focus_required'])
        self.assertEqual(multi['state']['stage'], 'ASK_SYMPTOMS')
        self.assertNotIn('duration', multi['state'])

    def test_same_category_and_uncertain_replacement(self):
        for message, words in (
                ('My right wrist hurts two days or three days pain score is 3/10', 'two days or three days'),
                ('Dalawang araw o tatlong araw masakit ang kanang pulso ko 3/10', 'dalawang araw o tatlong araw')):
            result = process_message(message, {})
            self.assertEqual(result['state']['stage'], 'GUIDANCE')
            self.assertEqual(result['state']['duration'], 'days')
            self.assertIn(words, result['state']['original_message'])
        unclear = process_message('My right wrist hurts not a month I mean two days or maybe two weeks pain score is 3/10', {})
        self.assertEqual(unclear['state']['stage'], 'ASK_DURATION')
        self.assertNotIn('duration', unclear['state'])
        self.assertNotRegex(unclear['state']['original_message'], r'month|days|weeks|not|maybe')

    def test_language_retry_budget_and_clear_correction(self):
        state = process_message(CASES[0]['message'], {'preferred_language': 'english'})['state']
        history = state['original_message']
        state = process_message('not about a week', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['duration_clarifications'], 1)
        state = process_message('two days or maybe two weeks', state)['state']
        self.assertTrue(state['duration_uncertain'])
        self.assertEqual(state['original_message'], history)
        state = process_message('dalawang araw na', state)['state']
        self.assertEqual(state['duration'], 'days')
        self.assertNotIn('duration_uncertain', state)
        self.assertNotIn('duration_clarifications', state)
        self.assertEqual(state['language'], 'filipino')
        self.assertNotRegex(state['original_message'], r'weeks?|linggo|not|maybe|baka')

    def test_mixed_selfcare_reset_and_repeatability(self):
        mixed = process_message(CASES[0]['message'] + '; what can I do?', {})
        self.assertEqual(mixed['state']['stage'], 'ASK_DURATION')
        self.assertNotIn('duration', mixed['state'])
        self.assertNotRegex(mixed['state']['original_message'], r'what can|weeks|maybe')
        old = process_message('My left knee hurts 6/10 for two weeks', {})['state']
        next_state = process_message(CASES[0]['message'], process_message('new symptoms', old)['state'])['state']
        self.assertEqual(next_state['side'], 'right')
        self.assertEqual(next_state['severity'], 'mild')
        self.assertEqual(next_state['affected_body_parts'], ['wrist'])
        self.assertNotRegex(next_state['original_message'], r'knee|6/10|two weeks')
        for row in CASES:
            self.replay(row)

    def test_flask_fixed_dialogues_without_database_or_external_http(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB access')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()

            def send(message, state):
                response = client.post('/api/chat', json={'message': message, 'state': state})
                self.assertEqual(response.status_code, 200)
                return response.get_json()

            for row in CASES:
                api.rate_limiter.clear()
                self.replay(row, send)


def make_case(row):
    def check(self):
        self.replay(row)
    return check


for row in CASES:
    setattr(UnpunctuatedDurationTests, 'test_' + row['id'].replace('-', '_'), make_case(row))

if __name__ == '__main__':
    unittest.main()
