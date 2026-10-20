"""Fixed informal-question software regressions; not clinical validation."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
import hashlib
from unittest.mock import patch
import app as api
from app import process_message
from chat_boundaries import boundary_request, RULES

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_informal_boundary_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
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
    assert e['stage'] in ['ASK_SYMPTOMS', 'ASK_DURATION', 'GUIDANCE'] and e['language'] == row['language']
    assert e['severity'] in [None, 'moderate'] and e['duration'] in [None, 'days']
    assert isinstance(e['parts'], list) and all(part == 'knee' for part in e['parts'])
    assert type(e['urgent']) is bool and type(e['emergency']) is bool
    assert all(isinstance(e[key], list) and all(isinstance(text, str) and text.strip() for text in e[key]) for key in ['contains', 'excludes'])
    assert e['contains'] or e['excludes']


class ChatInformalBoundaryTests(unittest.TestCase):
    def test_finite_grammar(self):
        for text in ['Can I take the bus?', 'What can I take for my exam?', 'Ilang beses mag-stretch?',
                     'Ilang beses uminom ng tubig?', 'I took ibuprofen yesterday', 'My doctor diagnosed arthritis',
                     'What is arthritis?', 'Pwede ba akong uminom ng tubig?', 'x' * 2001]:
            self.assertIsNone(boundary_request(text), text)
        self.assertEqual(boundary_request('Ilang beses uminom ng gamot?')['kinds'], ['medicine'])

    def test_mixed_facts(self):
        self.assertEqual(boundary_request('My knee hurts 4.5/10 for three days and any meds para dito?'),
                         {'kinds': ['medicine'], 'facts': 'My knee hurts 4.5/10 for three days'})
        self.assertEqual(boundary_request('Arthritis kaya ito? Baka arthritis na ito?')['kinds'], ['diagnosis'])
        result = process_message('My knee hurts 4/10 for three days at anong dosage pwede sakin?', {})
        self.assertEqual(result['state']['severity'], 'moderate')
        self.assertNotRegex(result['state']['original_message'], r'dosage|sakin')
        self.assertIn('doctor or pharmacist', result['reply'])

    def test_current_warnings(self):
        for text in ['Any meds because I cannot breathe now?', 'Baka arthritis na ito? Hindi ako makahinga',
                     'My mother cannot breathe now. Can I stop my medication?', 'Can I stop my medication because I cannot breathe?']:
            result = process_message(text, {})
            self.assertTrue(result.get('is_emergency'), text)
            self.assertNotRegex(result['reply'], r'recommend a medicine or dose|confirm a diagnosis')

    def test_pending_state(self):
        pending = process_message('My knee is swollen 4/10 for three days', {})['state']
        self.assertEqual(process_message('Any meds para dito?', pending)['state']['stage'], 'ASK_SAFETY')
        unsure = process_message("I'm not sure", pending)['state']
        self.assertTrue(process_message('Baka arthritis na ito?', unsure).get('is_urgent'))
        for text in ['The other knee hurts', 'My knee hurts', 'My knee hurts 4/10',
                     'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']:
            state = process_message(text, {})['state']
            next_state = process_message('Anong dosage pwede sakin?', state)['state']
            for key in ['stage', 'original_message', 'severity', 'duration', 'reference_required', 'focus_required',
                        'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications']:
                self.assertEqual(next_state.get(key), state.get(key), key)

    def test_report_tasks(self):
        for text in ['Translate "Any meds para sa knee pain?".', 'What if I have arthritis?']:
            result = process_message(text, {})
            self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
            self.assertNotRegex(result['reply'], r'recommend a medicine or dose|confirm a diagnosis|chat-assessment-summary')
            self.assertFalse(result['state'].get('original_message'))

    def test_unchanged_copy(self):
        text = json.dumps({key: RULES[key] for key in ['copy', 'prompts', 'sources']}, ensure_ascii=False, separators=(',', ':'))
        self.assertEqual(hashlib.sha256(text.encode('utf-8')).hexdigest(),
                         'ed55dbd47e2b6911fb7218ac5d01649ce75cb57821be603fb10d2c4e4f7ca65e')

    def test_education_and_fresh_assessment(self):
        result = process_message('What is arthritis? Any meds para dito?', {'preferred_language': 'filipino'})
        self.assertIn('AAOS', result['reply'])
        self.assertIn('doktor o pharmacist', result['reply'])
        self.assertEqual(result['state']['stage'], 'ASK_SYMPTOMS')
        self.assertFalse(result['state'].get('original_message'))
        actual = process_message('My knee hurts 4/10 for three days', result['state'])
        self.assertEqual(actual['state']['affected_body_parts'], ['knee'])
        self.assertNotRegex(actual['state']['original_message'], r'arthritis|meds')
        self.assertNotIn('original_message', process_message('Start over', actual['state'])['state'])

    def test_api_contract(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic informal test cannot access DB')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic informal test cannot use external HTTP')):
            client = api.app.test_client()
            for text in ['Any meds para dito?', 'Baka arthritis na ito?', 'Any meds because I cannot breathe now?']:
                result = client.post('/api/chat', json={'message': text, 'state': {'preferred_language': 'english'}})
                self.assertEqual(result.status_code, 200)
                body = result.get_json()
                self.assertEqual(body['state']['schema_version'], 1)
                self.assertIs(body['is_emergency'], 'cannot breathe' in text)
                if not body['is_emergency']:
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
        if row['mode'] == 'mixed':
            self.assertNotRegex(result['state']['original_message'], r'arthritis')
    return check


for case in CASES:
    setattr(ChatInformalBoundaryTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
