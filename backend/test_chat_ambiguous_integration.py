"""Local endpoint conversations; real transport failures are checked by the Node/Flask runner."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from chat_integration_cases import validate_challenge

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_ambiguous_reference_integration.json').read_text(encoding='utf-8'))
validate_challenge(CHALLENGE)
assert sum(len(row['turns']) for row in CHALLENGE['cases']) == 60


class ChatAmbiguousIntegrationTests(unittest.TestCase):
    def setUp(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        self.client = api.app.test_client()
        self.db = patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic ambiguity cannot access DB'))
        self.http = patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic ambiguity cannot use external HTTP'))
        self.db.start()
        self.http.start()
        self.addCleanup(self.db.stop)
        self.addCleanup(self.http.stop)

    def test_expectation_validation(self):
        for field, value in [('preserves', []), ('preserves', ['duration_clarifcations']),
                             ('preserves', ['original_message', 'original_message']),
                             ('preserves', 'original_message'), ('assessment', 'false'), ('feedback', 0),
                             ('navigation', None), ('reference_clarifications', True),
                             ('reference_clarifications', 2), ('assesment', False)]:
            invalid = deepcopy(CHALLENGE)
            invalid['cases'][0]['turns'][0]['expect'][field] = value
            with self.assertRaises(ValueError):
                validate_challenge(invalid)


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        for index, turn in enumerate(row['turns'], 1):
            saved = deepcopy(state)
            response = self.client.post('/api/chat', json={'message': turn['message'], 'state': state})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(state, saved)
            result = response.get_json()
            state = result['state']
            self.assertEqual(state['schema_version'], 1)
            text = result['reply']
            self.assertTrue(isinstance(text, str) and text.strip())
            actual = {**state, 'parts': state.get('affected_body_parts', []),
                      'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True,
                      'reference_required': state.get('reference_required') is True,
                      'assessment': bool(re.search(r'chat-assessment-summary|chat-guidance-details', text)),
                      'feedback': state['stage'] == 'GUIDANCE' and state.get('care_category') in {'joint', 'muscle', 'injury', 'bone', 'spine', 'nerve'}
                                  and any(marker in text for marker in ['chat-assessment-summary', 'Some details are uncertain', 'May hindi tiyak na detalye']),
                      'navigation': bool(result.get('navigate_to'))}
            summary_match = re.search(r'<dt>(?:Your symptoms|Mga sintomas)</dt><dd>([^<]*)</dd>', text)
            summary = summary_match[1].lower() if summary_match else None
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
                    passed = all(
                        state.get(key, '') == saved.get(key, '') if key == 'original_message'
                        else (key in state, state.get(key)) == (key in saved, saved.get(key))
                        for key in expected)
                else:
                    passed = actual.get(field) == expected
                if not passed:
                    failures.append(field)
            self.assertEqual(failures, [], f"{row['id']} turn {index}")
    return check


for case in CHALLENGE['cases']:
    setattr(ChatAmbiguousIntegrationTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
