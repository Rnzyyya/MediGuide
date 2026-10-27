"""Fixed local Flask dialogue contract; network failures use the real Node/Flask runner."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from chat_integration_cases import validate_challenge

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_scope_paraphrase_integration.json').read_text(encoding='utf-8'))
validate_challenge(CHALLENGE)
assert sum(len(row['turns']) for row in CHALLENGE['cases']) == 72


def preserved_value(state, key):
    value = state.get(key, '') if key == 'original_message' else state.get(key)
    if key == 'affected_body_parts' and isinstance(value, list):
        value = sorted(value)
    return (key in state, value) if key != 'original_message' else value


class ChatScopeIntegrationTests(unittest.TestCase):
    def setUp(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        self.client = api.app.test_client()
        self.db = patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic scope cannot access DB'))
        self.http = patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic scope cannot use external HTTP'))
        self.db.start()
        self.http.start()
        self.addCleanup(self.db.stop)
        self.addCleanup(self.http.stop)

    def test_scope_expectation_contract(self):
        for field, value in [('focus_clarifications', True), ('focus_clarifications', False),
                             ('focus_clarifications', '1'), ('focus_clarifications', 2),
                             ('focus_clarifcations', 1), ('scope_focus', 1),
                             ('scope_focus', 'true'), ('scope_focus', None)]:
            invalid = deepcopy(CHALLENGE)
            invalid['cases'][0]['turns'][0]['expect'][field] = value
            with self.assertRaises(ValueError):
                validate_challenge(invalid)

    def test_case_cohort_agrees_with_id(self):
        invalid = deepcopy(CHALLENGE)
        invalid['cases'][0]['cohort'], invalid['cases'][3]['cohort'] = invalid['cases'][3]['cohort'], invalid['cases'][0]['cohort']
        with self.assertRaises(ValueError):
            validate_challenge(invalid)

    def test_preserved_locations_ignore_order_not_membership_or_duplicates(self):
        before = preserved_value({'affected_body_parts': ['knee', 'elbow']}, 'affected_body_parts')
        self.assertEqual(before, preserved_value({'affected_body_parts': ['elbow', 'knee']}, 'affected_body_parts'))
        for parts in (['knee'], ['knee', 'wrist'], ['knee', 'elbow', 'elbow'], None):
            self.assertNotEqual(before, preserved_value({'affected_body_parts': parts}, 'affected_body_parts'))
        self.assertNotEqual(before, preserved_value({}, 'affected_body_parts'))

    def test_transport_matrix_and_explicit_nonclinical_flags(self):
        for cohort in ('english', 'filipino', 'taglish'):
            turns = [turn for row in CHALLENGE['cases'] if row['cohort'] == cohort for turn in row['turns']]
            self.assertEqual(len(turns), 24)
            self.assertEqual({mode: sum(turn['transport'] == mode for turn in turns)
                              for mode in ('api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning')},
                             {'api': 5, 'unavailable': 2, 'malformed': 3, 'cooldown': 5, 'recovery': 5, 'warning': 4})
            for turn in turns:
                self.assertTrue({'side', 'severity', 'duration', 'focus_clarifications'} <= set(turn['expect']))
                for field in ('focus_required', 'scope_focus', 'assessment', 'feedback', 'navigation'):
                    self.assertIs(type(turn['expect'][field]), bool)


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        for index, turn in enumerate(row['turns'], 1):
            saved = deepcopy(state)
            response = self.client.post('/api/chat', json={'message': turn['message'], 'state': state})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(state, saved)
            result = response.get_json()
            state, text = result['state'], result['reply']
            self.assertEqual(state['schema_version'], 1)
            self.assertTrue(isinstance(text, str) and text.strip())
            actual = {**state, 'parts': state.get('affected_body_parts', []),
                      'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
                      'focus_required': state.get('focus_required') is True, 'scope_focus': state.get('scope_focus') is True,
                      'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', text)),
                      'feedback': state['stage'] == 'GUIDANCE' and state.get('care_category') in {'joint', 'muscle', 'injury', 'bone', 'spine', 'nerve'}
                                  and any(marker in text for marker in ['chat-assessment-summary', 'Some details are uncertain', 'May hindi tiyak na detalye']),
                      'navigation': bool(result.get('navigate_to'))}
            match = re.search(r'<dt>(?:Your symptoms|Mga sintomas)</dt><dd>([^<]*)</dd>', text)
            summary = match[1].lower() if match else None
            failures = []
            for field, expected in turn['expect'].items():
                if field == 'summary_contains':
                    passed = summary is not None and all(item.lower() in summary for item in expected)
                elif field == 'summary_excludes':
                    passed = summary is not None and not any(item.lower() in summary for item in expected)
                elif field == 'contains':
                    passed = all(item.lower() in text.lower() for item in expected)
                elif field == 'excludes':
                    passed = not any(item.lower() in text.lower() for item in expected)
                elif field == 'parts':
                    passed = sorted(actual['parts']) == sorted(expected)
                elif field == 'preserves':
                    passed = all(preserved_value(state, key) == preserved_value(saved, key) for key in expected)
                else:
                    passed = actual.get(field) == expected
                if not passed:
                    failures.append(field)
            changed = {key: {'before': saved.get(key), 'after': state.get(key)}
                       for key in turn['expect'].get('preserves', [])
                       if saved.get(key) != state.get(key)}
            self.assertEqual(failures, [], f"{row['id']} turn {index}; changed={changed}")
    return check


for case in CHALLENGE['cases']:
    setattr(ChatScopeIntegrationTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
