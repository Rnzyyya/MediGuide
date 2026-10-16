"""Software metadata/transport contracts, not clinical outcome ground truth."""
import json
import hashlib
from pathlib import Path
import unittest

from app import app, process_message, rate_limiter

CASES = json.loads((Path(__file__).parent / 'data/chat_warning_transport_cases.json').read_text(encoding='utf-8'))['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24


def content_fingerprint():
    rows = []
    for row in CASES:
        result = process_message(row['message'], {'preferred_language': row['language']})
        if row['answer']:
            result = process_message(row['answer'], result['state'])
        rows.append({key: result.get(key) for key in ('reply', 'state', 'chips', 'navigate_to')})
    return hashlib.sha256(json.dumps(rows, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


class WarningContractTests(unittest.TestCase):
    def setUp(self):
        rate_limiter.clear()

    def tearDown(self):
        rate_limiter.clear()

    def test_content_fingerprint(self):
        self.assertEqual(content_fingerprint(), 'dd4ba67679e393179a31f42d57cce4fbef6039ef45bca19551e869ba9ce8ec92')

    def test_pending_and_negative_controls(self):
        client = app.test_client()
        first = client.post('/api/chat', json={'message': 'My knee is swollen 5/10 for three days'}).get_json()
        self.assertEqual(first['state']['stage'], 'ASK_SAFETY')
        self.assertIs(first['is_urgent'], False)
        self.assertIs(first['is_emergency'], False)
        result = client.post('/api/chat', json={'message': 'No', 'state': first['state']}).get_json()
        self.assertEqual(result['state']['safety_outcome'], 'clear')
        self.assertIs(result['is_urgent'], False)
        self.assertIs(result['is_emergency'], False)

    def test_retained_uncertainty_and_language(self):
        for language in ('english', 'filipino'):
            pending = process_message('My back hurts 5/10 for three days', {'preferred_language': language})['state']
            state = process_message("I'm not sure", pending)['state']
            for message in ('What should I avoid?', 'English please', 'Filipino please'):
                result = app.test_client().post('/api/chat', json={'message': message, 'state': state}).get_json()
                self.assertEqual(result['state']['safety_outcome'], 'uncertain')
                self.assertIs(result['is_urgent'], True)
                self.assertIs(result['is_emergency'], False)

    def test_emergency_overrides_retained_uncertainty(self):
        pending = process_message('My knee is swollen 5/10 for three days', {})['state']
        state = process_message("I'm not sure", pending)['state']
        result = app.test_client().post('/api/chat', json={'message': 'I cannot breathe', 'state': state}).get_json()
        self.assertIs(result['is_emergency'], True)
        self.assertIs(result['is_urgent'], False)


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        result = process_message(row['message'], state)
        if row['answer']:
            state = result['state']
            result = process_message(row['answer'], state)
        urgent = row['expected'] != 'emergency'
        self.assertIs(result.get('is_emergency', False), not urgent)
        self.assertIs(result.get('is_urgent', False), urgent)
        if urgent:
            if 'safety_outcome' in result['state']:
                self.assertEqual(result['state']['safety_outcome'], row['expected'])
            self.assertRegex(result['reply'], r'today|ngayong araw')
        else:
            self.assertIn('911', result['reply'])
        response = app.test_client().post('/api/chat', json={'message': row['answer'] or row['message'], 'state': state})
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertIs(body.get('is_emergency'), not urgent)
        self.assertIs(body.get('is_urgent'), urgent)
        self.assertEqual(body['reply'], result['reply'])
        self.assertEqual(body['state'], result['state'])

    return check


for case in CASES:
    setattr(WarningContractTests, 'test_' + case['id'].replace('-', '_'), make_case(case))

if __name__ == '__main__':
    unittest.main()
