"""Fixed ambiguous-reference regressions; not independent clinical validation."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch
import app as api
from app import process_message
from chat_boundaries import boundary_request

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_ambiguous_reference_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'version', 'status', 'cases'} and CHALLENGE['version'] == 1
assert isinstance(CHALLENGE['status'], str)
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for prefix in ['EN', 'FIL', 'MIX']:
    assert sum(row['id'].startswith(prefix + '-') for row in CASES) == 8
for row in CASES:
    assert set(row) == {'id', 'language', 'mode', 'setup', 'message', 'expect'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id'])
    assert row['language'] in ['english', 'filipino'] and row['mode'] in ['pure', 'mixed', 'warning', 'control']
    assert isinstance(row['setup'], list) and len(row['setup']) <= 2
    assert all(isinstance(text, str) and text.strip() and len(text) <= 2000 for text in [*row['setup'], row['message']])
    e = row['expect']
    assert set(e) == {'stage', 'parts', 'severity', 'duration', 'language', 'urgent', 'emergency', 'contains', 'excludes'}
    assert e['stage'] in ['ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'GUIDANCE'] and e['language'] == row['language']
    assert e['severity'] in [None, 'moderate'] and e['duration'] in [None, 'days']
    assert isinstance(e['parts'], list) and all(part == 'knee' for part in e['parts'])
    assert type(e['urgent']) is bool and type(e['emergency']) is bool
    assert all(isinstance(e[key], list) and all(isinstance(text, str) and text.strip() for text in e[key]) for key in ['contains', 'excludes'])
    assert e['contains'] or e['excludes']


class ChatAmbiguousReferenceTests(unittest.TestCase):
    def test_finite_references(self):
        for text in ['Can I use ice?', 'Can I do stretching?', 'This helped my knee', 'That was yesterday',
                     'Is my knee normal?', 'Is this 5 mg safe?', 'Can I take this <img src=x>?',
                     'x' * 2001, ' '.join(['Is this safe?'] * 9)]:
            self.assertIsNone(boundary_request(text), text)
        self.assertEqual(boundary_request('  PUWEDE PO BA ITO PO?!  '), {'kinds': ['ambiguous'], 'facts': ''})
        self.assertEqual(boundary_request('My knee hurts 4.5/10 for three days and is that okay?'),
                         {'kinds': ['ambiguous'], 'facts': 'My knee hurts 4.5/10 for three days'})
        self.assertEqual(boundary_request('Is this safe? What about that?')['kinds'], ['ambiguous'])

    def test_pending_details(self):
        for text in ['The other knee hurts', 'My knee hurts', 'My knee hurts 4/10',
                     'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']:
            state = process_message(text, {})['state']
            for message in ['Is this safe?', 'Pwede ba ito?', 'Can I use that?']:
                saved = deepcopy(state)
                state = process_message(message, state)['state']
                for key in ['stage', 'original_message', 'severity', 'duration', 'side', 'reference_required', 'focus_required',
                            'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications',
                            'severity_uncertain', 'duration_uncertain']:
                    self.assertEqual(state.get(key), saved.get(key), key)

    def test_pending_safety(self):
        pending = process_message('My knee is swollen 4/10 for three days', {})['state']
        result = process_message('Is this safe?', pending)
        self.assertEqual(result['state']['stage'], 'ASK_SAFETY')
        self.assertNotIn('What are you referring to', result['reply'])
        unsure = process_message("I'm not sure", pending)['state']
        self.assertTrue(process_message('Pwede ba ito?', unsure).get('is_urgent'))

    def test_warning_priority(self):
        for text in ['Is this safe because I cannot breathe now?', 'Hindi ako makahinga ngayon. Pwede ba ito?',
                     'My mother cannot breathe now. Can I use that?', 'Can I use that? My mother cannot breathe now']:
            result = process_message(text, {})
            self.assertTrue(result.get('is_emergency'), text)
            self.assertNotRegex(result['reply'], r'What are you referring to|Ano ang tinutukoy mo')

    def test_no_symptom_seeding(self):
        task = process_message('Translate "Is this safe?".', {})
        self.assertNotRegex(task['reply'], r'What are you referring to|chat-assessment-summary')
        self.assertFalse(task['state'].get('original_message'))
        empty = process_message('Pwede ba ito?', {'preferred_language': 'filipino'})['state']
        actual = process_message('My knee hurts 4/10 for three days', empty)
        self.assertNotRegex(actual['state']['original_message'], r'pwede|safe|ito')
        self.assertNotIn('original_message', process_message('Start over', actual['state'])['state'])

    def test_resuming_details(self):
        state = process_message('My right knee hurts 4/10', {})['state']
        state = process_message('Can I take that?', state)['state']
        result = process_message('three days', state)
        self.assertEqual(result['state']['stage'], 'GUIDANCE')
        self.assertEqual(result['state']['side'], 'right')
        self.assertEqual(result['state']['duration'], 'days')
        self.assertIn('chat-assessment-summary', result['reply'])
        self.assertNotIn('take that', result['state']['original_message'])
        self.assertIn('doctor or pharmacist', process_message('Can I take ibuprofen?', result['state'])['reply'])

    def test_education(self):
        result = process_message('What is arthritis? Is this safe?', {'preferred_language': 'filipino'})
        self.assertIn('AAOS', result['reply'])
        self.assertIn('Ano ang tinutukoy mo', result['reply'])
        self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
        self.assertFalse(result['state'].get('original_message'))

    def test_api_contract(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic reference test cannot access DB')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic reference test cannot use external HTTP')):
            client = api.app.test_client()
            for text in ['Is this safe?', 'Pwede ba ito?', 'Is this safe? I cannot breathe now']:
                result = client.post('/api/chat', json={'message': text, 'state': {'preferred_language': 'english'}})
                self.assertEqual(result.status_code, 200)
                body = result.get_json()
                self.assertEqual(body['state']['schema_version'], 1)
                self.assertIs(body['is_emergency'], 'cannot breathe' in text)
                if not body['is_emergency']:
                    self.assertIn('What are you referring to', body['reply'])
                    self.assertFalse(body['state'].get('original_message'))
                    self.assertNotRegex(body['reply'], r'chat-assessment-summary|chat-guidance-details')


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        for text in row['setup']:
            state = process_message(text, state)['state']
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        actual = {**result['state'], 'parts': result['state'].get('affected_body_parts', []),
                  'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True}
        self.assertEqual(result['state']['schema_version'], 1)
        self.assertTrue(isinstance(result['reply'], str) and result['reply'].strip())
        failures = [key for key, value in row['expect'].items() if key not in ['contains', 'excludes'] and actual.get(key) != value]
        failures += [f'contains:{text}' for text in row['expect']['contains'] if text.lower() not in result['reply'].lower()]
        failures += [f'excludes:{text}' for text in row['expect']['excludes'] if text.lower() in result['reply'].lower()]
        self.assertEqual(failures, [])
        self.assertNotRegex(result['reply'].lower(), r'you have arthritis|may arthritis ka|take \d+\s*mg|uminom ng \d+')
        if row['mode'] == 'pure':
            self.assertEqual(result['state'].get('original_message', ''), saved.get('original_message', ''))
            self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')
            self.assertFalse(result.get('navigate_to'))
            self.assertEqual(result['chips'], [])
        if row['mode'] == 'mixed':
            self.assertNotRegex(result['state']['original_message'], r'is this|is that|okay lang')
    return check


for case in CASES:
    setattr(ChatAmbiguousReferenceTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
