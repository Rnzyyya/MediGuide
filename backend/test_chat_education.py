"""Fixed educational-question software checks, not clinical validation."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch
from urllib.parse import urlparse

import app as api
from app import process_message
from chat_education import educational_request, educational_reply, RULES

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_education_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for cohort in ('english', 'filipino', 'taglish'):
    assert sum(row['cohort'] == cohort for row in CASES) == 8
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'mode', 'message', 'setup', 'expect'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id'])
    assert row['language'] in ('english', 'filipino') and row['mode'] in ('education', 'current', 'warning', 'personal')
    assert isinstance(row['setup'], list) and len(row['setup']) <= 2
    assert all(isinstance(text, str) and text.strip() and len(text) <= 2000 for text in [*row['setup'], row['message']])
    expected = row['expect']
    assert set(expected) == {'contains', 'duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'}
    assert expected['language'] == row['language'] and expected['stage'] in ('GUIDANCE', 'ASK_SYMPTOMS', 'ASK_SEVERITY')
    assert expected['severity'] in (None, 'moderate') and expected['duration'] in (None, 'days')
    assert type(expected['urgent']) is bool and type(expected['emergency']) is bool
    assert isinstance(expected['parts'], list) and all(part == 'knee' for part in expected['parts'])
    assert isinstance(expected['contains'], list) and expected['contains'] and all(isinstance(item, str) and item.strip() for item in expected['contains'])


class ChatEducationTests(unittest.TestCase):
    def test_finite_grammar(self):
        for message in ['What is my knee pain?', 'Explain how I hurt my wrist', 'Ano ang bawal gawin?',
                        'What is the weather?', 'What is arthritis 9/10?', '"What is a sprain?"', ' ' * 2001 + 'What is arthritis?']:
            self.assertIsNone(educational_request(message), message)
        for term in ['rayuma', 'pilay', 'bursitis']:
            self.assertEqual(educational_request(f'What is {term}?')['topics'], ['unknown'])
        self.assertEqual(educational_request('What is a broken bone?')['topics'], ['fracture'])

    def test_static_sources(self):
        for key, topic in RULES['topics'].items():
            url = urlparse(topic['source'])
            self.assertEqual(url.scheme, 'https')
            self.assertEqual(url.hostname, 'www.orthoinfo.org')
            self.assertFalse(url.query)
            for language in ['english', 'filipino']:
                text = educational_reply([key], language)
                self.assertIn(topic['source'], text)
                self.assertIn('target="_blank" rel="noopener noreferrer"', text)
                self.assertNotRegex(text, r'<script|onclick=|javascript:')
        unknown = educational_reply(['<img src=x onerror=alert(1)>'], 'english')
        self.assertIn('reliable explanation', unknown)
        self.assertNotRegex(unknown, r'<img|onerror|href=')

    def test_clarification_budgets(self):
        for message in ['My knee hurts', 'My knee hurts 4/10', 'The other knee hurts',
                        'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']:
            state = process_message(message, {})['state']
            saved = deepcopy(state)
            next_state = process_message('What is a muscle strain?', state)['state']
            self.assertEqual(state, saved)
            for field in ['stage', 'original_message', 'severity', 'duration', 'reference_required', 'focus_required',
                          'scope_focus', 'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications']:
                self.assertEqual(next_state.get(field), saved.get(field), field)

    def test_safety_precedence(self):
        pending = process_message('My knee is swollen 4/10 for three days', {})['state']
        unsure = process_message("I'm not sure", pending)['state']
        self.assertEqual(process_message('What is arthritis?', pending)['state']['stage'], 'ASK_SAFETY')
        self.assertTrue(process_message('What is arthritis?', unsure).get('is_urgent'))
        for message in ['What is arthritis? I cannot breathe', 'I cannot breathe. What is a sprain?',
                        'What is a fracture and I cannot breathe now', 'My mother cannot breathe now. What is arthritis?']:
            result = process_message(message, {})
            self.assertTrue(result.get('is_emergency'), message)
            self.assertNotIn('General orthopedic information', result['reply'])

    def test_mixed_facts(self):
        self.assertEqual(educational_request('My knee hurts 4.5/10 for three days and what is a fracture?'),
                         {'facts': 'My knee hurts 4.5/10 for three days', 'topics': ['fracture']})
        result = process_message('My knee hurts 4/10 for three days and what is a fracture? What is arthritis?', {})
        self.assertEqual(result['state']['stage'], 'GUIDANCE')
        self.assertEqual(result['state']['care_category'], 'joint')
        self.assertEqual(result['state']['affected_body_parts'], ['knee'])
        self.assertNotRegex(result['state']['original_message'], r'fracture|arthritis')
        self.assertIn('AAOS', result['reply'])
        excessive = 'What is arthritis? What is a fracture? What is a sprain? I cannot breathe'
        self.assertIsNone(educational_request(excessive))
        self.assertTrue(process_message(excessive, {}).get('is_emergency'))

    def test_report_scope_priority(self):
        for message in ['Translate "What is a fracture?".', 'What if I have arthritis?']:
            result = process_message(message, {})
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertNotRegex(result['reply'], r'AAOS|chat-assessment-summary|chat-guidance-details')
            self.assertFalse(result['state'].get('original_message'))

    def test_later_personal_report(self):
        definition = process_message('What is a fracture?', {'preferred_language': 'filipino', 'injected': '<script>x</script>'})
        self.assertNotIn('injected', definition['state'])
        self.assertFalse(definition.get('navigate_to'))
        actual = process_message('My knee hurts 4/10 for three days', definition['state'])
        self.assertEqual(actual['state']['language'], 'filipino')
        self.assertEqual(actual['state']['care_category'], 'joint')
        self.assertEqual(actual['state']['affected_body_parts'], ['knee'])
        self.assertNotIn('fracture', actual['state']['original_message'])
        self.assertNotIn('original_message', process_message('Start over', actual['state'])['state'])

    def test_api_contract(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic education test cannot access DB')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic education test cannot use external HTTP')):
            client = api.app.test_client()
            for message, emergency in [('What is arthritis?', False), ('What is a fracture?', False), ('What is arthritis? I cannot breathe', True)]:
                response = client.post('/api/chat', json={'message': message, 'state': {'preferred_language': 'english'}})
                self.assertEqual(response.status_code, 200)
                result = response.get_json()
                self.assertIs(result['is_emergency'], emergency)
                self.assertEqual(result['state']['schema_version'], 1)
                if not emergency:
                    self.assertIn('AAOS', result['reply'])
                    self.assertFalse(result['state'].get('original_message'))


def make_case(row):
    def check(self):
        state = {'preferred_language': row['language']}
        for message in row['setup']:
            state = process_message(message, state)['state']
        saved = deepcopy(state)
        result = process_message(row['message'], state)
        self.assertEqual(state, saved)
        actual = {**result['state'], 'parts': result['state'].get('affected_body_parts', []),
                  'urgent': result.get('is_urgent') is True, 'emergency': result.get('is_emergency') is True}
        self.assertTrue(isinstance(result['reply'], str) and result['reply'].strip())
        self.assertEqual(result['state']['schema_version'], 1)
        failures = [field for field, value in row['expect'].items() if field != 'contains' and actual.get(field) != value]
        failures += [f'contains:{item}' for item in row['expect']['contains'] if item.lower() not in result['reply'].lower()]
        self.assertEqual(failures, [])
        if row['mode'] == 'education':
            self.assertEqual(result['state'].get('original_message', ''), saved.get('original_message', ''))
            self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')
            self.assertFalse(result.get('navigate_to'))
        if row['mode'] == 'current':
            self.assertNotRegex(result['state']['original_message'], r'fracture|bali ng buto')
        if row['mode'] == 'personal':
            self.assertNotRegex(result['reply'].lower(), r'you have arthritis|may arthritis ka')
    return check


for case in CASES:
    setattr(ChatEducationTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
