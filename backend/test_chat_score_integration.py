"""Fixed synthetic score dialogues; real network failures use the Node/Flask runner."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from chat_integration_cases import validate_challenge

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_score_integration.json').read_text(encoding='utf-8'))
validate_challenge(CHALLENGE)
assert sum(len(row['turns']) for row in CHALLENGE['cases']) == 96


def failures(result, expected, previous=None):
    state, text = result['state'], result['reply']
    actual = {**state, 'parts': state.get('affected_body_parts', []),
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
        elif field == 'severity_clarifications':
            count = actual.get(field)
            passed = count is None if value is None else type(count) is int and count == value
        else:
            passed = actual.get(field) == value
        if not passed:
            errors.append(field)
    return errors


class ChatScoreIntegrationTests(unittest.TestCase):
    def setUp(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        self.client = api.app.test_client()
        self.db = patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic scores cannot access DB'))
        self.http = patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic scores cannot use external HTTP'))
        self.db.start()
        self.http.start()
        self.addCleanup(self.db.stop)
        self.addCleanup(self.http.stop)

    def test_score_expectation_contract(self):
        for field, value in [('severity_clarifications', True), ('severity_clarifications', False),
                             ('severity_clarifications', '1'), ('severity_clarifications', 2),
                             ('severity_clarifcations', 1), ('severity_uncertain', 1),
                             ('severity_uncertain', 'true'), ('severity_uncertain', None),
                             ('original_excludes', []), ('original_contains', 'wrist'),
                             ('original_excludes', ['']), ('original_contains', ['wrist', 'wrist'])]:
            invalid = deepcopy(CHALLENGE)
            invalid['cases'][0]['turns'][0]['expect'][field] = value
            with self.assertRaises(ValueError):
                validate_challenge(invalid)

    def test_explicit_score_fields_and_transport_matrix(self):
        for cohort in ('english', 'filipino', 'taglish'):
            turns = [turn for row in CHALLENGE['cases'] if row['cohort'] == cohort for turn in row['turns']]
            self.assertEqual(len(turns), 32)
            self.assertEqual({mode: sum(turn['transport'] == mode for turn in turns)
                              for mode in ('api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning')},
                             {'api': 5, 'unavailable': 4, 'malformed': 3, 'cooldown': 7, 'recovery': 9, 'warning': 4})
            for turn in turns:
                self.assertTrue({'side', 'severity', 'duration', 'severity_clarifications'} <= set(turn['expect']))
                for field in ('severity_uncertain', 'assessment', 'feedback', 'navigation'):
                    self.assertIs(type(turn['expect'][field]), bool)

    def test_original_context_checks_catch_rejected_or_missing_scores(self):
        result = api.process_message(CHALLENGE['cases'][0]['turns'][0]['message'], {})
        self.assertEqual(failures(result, {'original_contains': ['wrist'], 'original_excludes': ['5/10']}), [])
        changed = deepcopy(result)
        changed['state']['original_message'] += ' 5/10'
        self.assertEqual(failures(changed, {'original_excludes': ['5/10']}), ['original_excludes'])
        self.assertEqual(failures(result, {'original_contains': ['3/10']}), ['original_contains'])

    def test_counter_and_uncertainty_checks(self):
        initial = api.process_message(CHALLENGE['cases'][0]['turns'][0]['message'], {})['state']
        result = api.process_message('not around 5/10', initial)
        expected = {'severity_clarifications': 1, 'severity_uncertain': False}
        self.assertEqual(failures(result, expected), [])
        for change in ({'severity_clarifications': None}, {'severity_clarifications': 0},
                       {'severity_clarifications': True}, {'severity_clarifications': 1.0},
                       {'severity_clarifications': '1'}, {'severity_uncertain': True}):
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
    setattr(ChatScoreIntegrationTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
