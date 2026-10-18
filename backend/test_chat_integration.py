"""Complete synthetic conversation checks through the local Flask endpoint."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from chat_integration_cases import validate_challenge

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_integration_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
validate_challenge(CHALLENGE)


class ChatIntegrationTests(unittest.TestCase):
    def setUp(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        self.client = api.app.test_client()
        self.db = patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic chat cannot access database'))
        self.http = patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic chat cannot use external HTTP'))
        self.db.start()
        self.http.start()
        self.addCleanup(self.db.stop)
        self.addCleanup(self.http.stop)

    def test_invalid_expectations(self):
        for field, value in [('severtiy', None), ('urgent', 'false'), ('stage', 'DONE')]:
            invalid = deepcopy(CHALLENGE)
            invalid['cases'][0]['turns'][0]['expect'][field] = value
            with self.assertRaises(ValueError):
                validate_challenge(invalid)
        invalid = deepcopy(CHALLENGE)
        invalid['cases'][0]['turns'][0]['expect'] = {}
        with self.assertRaises(ValueError):
            validate_challenge(invalid)
        invalid = deepcopy(CHALLENGE)
        invalid['cases'][1]['id'] = invalid['cases'][0]['id']
        with self.assertRaises(ValueError):
            validate_challenge(invalid)


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        failures = []
        for index, turn in enumerate(row['turns'], 1):
            saved = deepcopy(state)
            response = self.client.post('/api/chat', json={'message': turn['message'], 'state': state})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(state, saved)
            result = response.get_json()
            state = result['state']
            actual = {**state, 'parts': state.get('affected_body_parts', []), 'urgent': result.get('is_urgent') is True,
                      'emergency': result.get('is_emergency') is True, 'reference_required': state.get('reference_required') is True,
                      'focus_required': state.get('focus_required') is True}
            summary_match = re.search(r'<dt>(?:Your symptoms|Mga sintomas)</dt><dd>([^<]*)</dd>', result['reply'])
            summary = summary_match[1].lower() if summary_match else None
            for field, expected in turn['expect'].items():
                if field == 'summary_contains':
                    passed = summary is not None and all(item.lower() in summary for item in expected)
                elif field == 'summary_excludes':
                    passed = summary is not None and not any(item.lower() in summary for item in expected)
                elif field == 'contains':
                    passed = all(item.lower() in result['reply'].lower() for item in expected)
                elif field == 'excludes':
                    passed = not any(item.lower() in result['reply'].lower() for item in expected)
                elif field == 'parts':
                    passed = sorted(actual['parts']) == sorted(expected)
                else:
                    passed = actual.get(field) == expected
                if not passed:
                    failures.append(f'turn {index}: {field}')
        self.assertEqual(failures, [])
    return check


for case in CASES:
    setattr(ChatIntegrationTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
