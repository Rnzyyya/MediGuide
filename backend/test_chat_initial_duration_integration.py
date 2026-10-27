"""Fixed initial-duration dialogues; actual transport failures use the Node/Flask runner."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from chat_integration_cases import validate_challenge

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_initial_duration_integration.json').read_text(encoding='utf-8'))
validate_challenge(CHALLENGE)
assert sum(len(row['turns']) for row in CHALLENGE['cases']) == 108


def failures(result, expected, previous=None):
    state, text = result['state'], result['reply']
    actual = {**state, 'parts': state.get('affected_body_parts', []),
              'duration_uncertain': state.get('duration_uncertain') is True,
              'severity_uncertain': state.get('severity_uncertain') is True,
              'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
              'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', text)),
              'feedback': state['stage'] == 'GUIDANCE' and state.get('care_category') in {'joint', 'muscle', 'injury', 'bone', 'spine', 'nerve'}
                          and any(marker in text for marker in ['chat-assessment-summary', 'Some details are uncertain', 'May hindi tiyak na detalye']),
              'navigation': bool(result.get('navigate_to'))}
    original = state.get('original_message', '').lower()
    errors = []
    for field, value in expected.items():
        if field == 'original_contains':
            passed = all(item.lower() in original for item in value)
        elif field == 'original_excludes':
            passed = not any(item.lower() in original for item in value)
        elif field == 'contains':
            passed = all(item.lower() in text.lower() for item in value)
        elif field == 'parts':
            passed = sorted(actual['parts']) == sorted(value)
        elif field == 'preserves':
            passed = previous is not None and all((key in state, state.get(key)) == (key in previous, previous.get(key)) for key in value)
        elif field in {'duration_clarifications', 'severity_clarifications'}:
            count = actual.get(field)
            passed = count is None if value is None else type(count) is int and count == value
        else:
            passed = actual.get(field) == value
        if not passed:
            errors.append(field)
    if 'duration_uncertain' in state and type(state['duration_uncertain']) is not bool:
        errors.append('response_contract')
    return errors


class ChatInitialDurationIntegrationTests(unittest.TestCase):
    def setUp(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        self.client = api.app.test_client()
        self.db = patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic duration tests cannot access DB'))
        self.http = patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic duration tests cannot use external HTTP'))
        self.db.start()
        self.http.start()
        self.addCleanup(self.db.stop)
        self.addCleanup(self.http.stop)

    def test_duration_expectation_contract(self):
        for field, value in [('duration_clarifications', True), ('duration_clarifications', False),
                             ('duration_clarifications', '1'), ('duration_clarifications', 1.5),
                             ('duration_clarifications', 2), ('duration_clarifcations', 1),
                             ('duration_uncertain', 1), ('duration_uncertain', 'true'),
                             ('duration_uncertain', None), ('original_excludes', []),
                             ('original_contains', 'wrist'), ('original_excludes', ['']),
                             ('original_contains', ['wrist', 'wrist'])]:
            invalid = deepcopy(CHALLENGE)
            invalid['cases'][0]['turns'][0]['expect'][field] = value
            with self.assertRaises(ValueError):
                validate_challenge(invalid)
        for count in (None, 0, 1):
            valid = deepcopy(CHALLENGE)
            valid['cases'][0]['turns'][0]['expect']['duration_clarifications'] = count
            validate_challenge(valid)

    def test_explicit_fields_and_transport_matrix(self):
        for cohort in ('english', 'filipino', 'taglish'):
            rows = [row for row in CHALLENGE['cases'] if row['cohort'] == cohort]
            turns = [turn for row in rows for turn in row['turns']]
            self.assertEqual(len(turns), 36)
            self.assertEqual({mode: sum(turn['transport'] == mode for turn in turns)
                              for mode in ('api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning')},
                             {'api': 4, 'unavailable': 5, 'malformed': 3, 'cooldown': 6, 'recovery': 13, 'warning': 5})
            for turn in turns:
                self.assertTrue({'side', 'severity', 'duration', 'duration_clarifications', 'severity_clarifications'} <= set(turn['expect']))
                for field in ('duration_uncertain', 'severity_uncertain', 'assessment', 'feedback', 'navigation'):
                    self.assertIs(type(turn['expect'][field]), bool)
            self.assertIsNone(rows[0]['turns'][0]['expect']['duration_clarifications'])
            self.assertEqual(rows[0]['turns'][2]['expect']['duration_clarifications'], 1)
            self.assertTrue(any(rows[0]['turns'][8]['message'].endswith(text) for text in rows[0]['turns'][8]['expect']['original_contains']))
            self.assertIs(rows[1]['turns'][2]['expect']['duration_uncertain'], True)
            self.assertIs(rows[1]['turns'][3]['expect']['duration_uncertain'], False)
            self.assertEqual(rows[1]['turns'][6]['expect']['stage'], 'ASK_SEVERITY')
            self.assertEqual(rows[1]['turns'][7]['expect']['severity'], 'mild')
            self.assertEqual(rows[2]['turns'][4]['expect']['stage'], 'ASK_SAFETY')
            self.assertEqual(rows[2]['turns'][6]['expect']['safety_outcome'], 'uncertain')
            self.assertIs(rows[2]['turns'][7]['expect']['urgent'], True)

    def test_history_checks_detect_rejected_and_missing_durations(self):
        initial = api.process_message(CHALLENGE['cases'][0]['turns'][0]['message'], {})['state']
        result = api.process_message('two days, not about a week', initial)
        expected = {'original_contains': ['two days'], 'original_excludes': ['a week']}
        self.assertEqual(failures(result, expected), [])
        changed = deepcopy(result)
        changed['state']['original_message'] += ' a week'
        self.assertEqual(failures(changed, expected), ['original_excludes'])
        self.assertEqual(failures(result, {'original_contains': ['three days']}), ['original_contains'])

    def test_counter_and_uncertainty_checks(self):
        initial = api.process_message(CHALLENGE['cases'][0]['turns'][0]['message'], {})['state']
        result = api.process_message('two days or maybe two weeks', initial)
        expected = {'duration_clarifications': 1, 'duration_uncertain': False}
        self.assertEqual(failures(result, expected), [])
        for change in ({'duration_clarifications': None}, {'duration_clarifications': 0},
                       {'duration_clarifications': True}, {'duration_clarifications': '1'},
                       {'duration_clarifications': 1.5}, {'duration_uncertain': True},
                       {'duration_uncertain': 1}, {'duration_uncertain': 'false'}):
            changed = {**result, 'state': {**result['state'], **change}}
            self.assertTrue(failures(changed, expected))


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        for index, turn in enumerate(row['turns'], 1):
            saved = deepcopy(state)
            response = self.client.post('/api/chat', json={'message': turn['message'], 'state': state})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(state, saved)
            result = response.get_json()
            self.assertEqual(result['state']['schema_version'], 1)
            self.assertTrue(isinstance(result['reply'], str) and result['reply'].strip())
            self.assertEqual(failures(result, turn['expect'], saved), [], f'{row["id"]} turn {index}')
            state = result['state']
    return check


for case in CHALLENGE['cases']:
    setattr(ChatInitialDurationIntegrationTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
