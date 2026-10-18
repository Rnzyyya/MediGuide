"""Fixed report-scope regressions; not clinical or independent language accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from app import process_message
from chat_report import report_scope

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_report_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert set(CHALLENGE) == {'cases', 'status', 'version'} and CHALLENGE['version'] == 1
assert len(CASES) == len({row['id'] for row in CASES}) == 24
for cohort in ('english', 'filipino', 'taglish'):
    assert sum(row['cohort'] == cohort for row in CASES) == 8
for row in CASES:
    assert set(row) == {'id', 'cohort', 'language', 'mode', 'message', 'setup', 'expect'}
    assert re.fullmatch(r'(EN|FIL|MIX)-[1-8]', row['id'])
    assert row['language'] in ('english', 'filipino') and row['mode'] in ('clarify', 'current', 'warning')
    assert isinstance(row['setup'], list) and len(row['setup']) <= 2
    assert all(isinstance(text, str) and text.strip() and len(text) <= 2000 for text in [*row['setup'], row['message']])
    expected = row['expect']
    assert set(expected) == {'duration', 'emergency', 'language', 'parts', 'severity', 'stage', 'urgent'}
    assert expected['language'] == row['language'] and expected['stage'] in ('GUIDANCE', 'ASK_SYMPTOMS')
    assert expected['severity'] in (None, 'moderate') and expected['duration'] in (None, 'days')
    assert type(expected['urgent']) is bool and type(expected['emergency']) is bool
    assert isinstance(expected['parts'], list) and all(part == 'knee' for part in expected['parts'])


class ChatReportTests(unittest.TestCase):
    def test_task_boundaries(self):
        for message in ['Translate "I cannot breathe".', "Isalin 'hindi ako makahinga'.", 'Please translate: "My knee hurts." to Filipino']:
            self.assertTrue(report_scope(message)['clarify'])
            self.assertFalse(process_message(message, {}).get('is_emergency'))
        for message in ['"I cannot breathe"', 'I am telling you "I cannot breathe"', 'I am unsure if I cannot breathe',
                        'Translate "I cannot breathe', ' ' * 2001 + 'What if I cannot breathe?']:
            self.assertIsNone(report_scope(message), message)

    def test_warning_positions(self):
        for message in ['I cannot breathe. Translate "knee pain".', 'Translate "knee pain". I cannot breathe',
                        'I cannot breathe and what if my wrist hurts?', 'What if my wrist hurts? I cannot breathe',
                        'What if my wrist hurts but I cannot breathe now', 'I am not sure if I cannot breathe',
                        'My father says "I cannot breathe" now', 'Hindi makahinga ang tatay ko ngayon',
                        'If possible help me, I cannot breathe', 'If I am honest, I cannot breathe',
                        'Kung pwede tulungan mo ako, hindi ako makahinga']:
            self.assertTrue(process_message(message, {}).get('is_emergency'), message)
        self.assertRegex(process_message('What if I cannot breathe?', {})['reply'], r'If the warning.*actually happening.*911')
        self.assertRegex(process_message('Paano kung hindi ako makahinga?', {'preferred_language': 'filipino'})['reply'], r'totoong nangyayari.*911')

    def test_current_details(self):
        for message in ['Translate "my wrist hurts 9/10 for two weeks". My knee hurts 4/10 for three days',
                        'My knee hurts 4/10 for three days. Suppose my wrist hurts 9/10 for two weeks',
                        'Kung masakit ang pulso ko 9/10 dalawang linggo na? Masakit ang tuhod ko 4/10 tatlong araw na']:
            state = process_message(message, {})['state']
            self.assertEqual(state['stage'], 'GUIDANCE')
            self.assertEqual(state['affected_body_parts'], ['knee'])
            self.assertEqual(state['severity'], 'moderate')
            self.assertEqual(state['duration'], 'days')
            self.assertNotRegex(state['original_message'], r'wrist|pulso|9/10|weeks|linggo')

    def test_pending_safety(self):
        pending = process_message('My knee is swollen 4/10 for three days', {})['state']
        ambiguous = process_message("I'm not sure", pending)['state']
        for message in ['What if I cannot breathe?', 'Translate "yes".', "My mother's wrist hurts 9/10 for two weeks"]:
            still = process_message(message, pending)
            self.assertEqual(still['state']['stage'], 'ASK_SAFETY')
            self.assertEqual(still['state']['safety_screen'], 'joint_infection')
            self.assertEqual(still['state'].get('safety_clarifications'), pending.get('safety_clarifications'))
            self.assertNotRegex(still['state']['original_message'], r'mother|wrist|cannot breathe')
            result = process_message(message, ambiguous)
            self.assertTrue(result.get('is_urgent'))
            self.assertEqual(result['state']['safety_outcome'], 'uncertain')

    def test_pending_focus(self):
        for initial in ['The other knee hurts', 'My knee hurts 3/10 for three days and my wrist hurts 6/10 for two weeks']:
            state = process_message(initial, {})['state']
            saved = deepcopy(state)
            next_state = process_message('Translate "my ankle hurts 9/10 for two weeks".', state)['state']
            self.assertEqual(state, saved)
            for field in ['reference_required', 'reference_clarifications', 'focus_required', 'focus_clarifications', 'scope_focus']:
                self.assertEqual(next_state.get(field), saved.get(field), field)
            self.assertEqual(next_state['original_message'], saved['original_message'])
            self.assertNotIn('severity', next_state)

    def test_caregiver_then_personal(self):
        old = process_message('My left knee hurts 4/10 for three days', {})['state']
        saved = deepcopy(old)
        clarified = process_message("My mother's wrist hurts 9/10 for two weeks", old)['state']
        self.assertEqual(old, saved)
        self.assertEqual(clarified['original_message'], old['original_message'])
        fresh = process_message('My right elbow hurts 3/10 for two days', clarified)['state']
        self.assertEqual(fresh['affected_body_parts'], ['elbow'])
        self.assertEqual(fresh['side'], 'right')
        self.assertEqual(fresh['severity'], 'mild')
        self.assertNotRegex(fresh['original_message'], r'knee|mother|wrist|9/10|weeks')
        self.assertNotIn('original_message', process_message('Start over', clarified)['state'])

    def test_static_clarification(self):
        result = process_message('Isalin "<img src=x onerror=alert(1)> tuhod 9/10".',
                                 {'preferred_language': 'filipino', 'untrusted': '<script>x</script>'})
        self.assertEqual(result['state']['language'], 'filipino')
        self.assertEqual(result['state']['preferred_language'], 'filipino')
        self.assertNotIn('untrusted', result['state'])
        self.assertNotRegex(result['reply'], r'<img|<script|9/10')

    def test_api_contract(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('Synthetic test cannot access DB')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('Synthetic test cannot use external HTTP')):
            client = api.app.test_client()
            for message, emergency in [('Translate "I cannot breathe".', False), ('What if my knee hurts 9/10?', False), ('My mother cannot breathe now', True)]:
                response = client.post('/api/chat', json={'message': message, 'state': {'preferred_language': 'english'}})
                self.assertEqual(response.status_code, 200)
                result = response.get_json()
                self.assertIs(result['is_emergency'], emergency)
                self.assertEqual(result['state']['schema_version'], 1)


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
        self.assertIsInstance(result['reply'], str)
        self.assertTrue(result['reply'].strip())
        self.assertEqual(result['state']['schema_version'], 1)
        self.assertEqual([field for field, value in row['expect'].items() if actual.get(field) != value], [])
        if row['mode'] == 'clarify':
            self.assertEqual(result['state'].get('original_message', ''), saved.get('original_message', ''))
            self.assertNotRegex(result['reply'], r'chat-assessment-summary|chat-guidance-details')
            self.assertRegex(result['reply'], r'current|ngayon')
        if row['mode'] == 'current':
            self.assertNotRegex(result['state']['original_message'], r'wrist|pulso|9/10|two weeks|linggo')
    return check


for case in CASES:
    setattr(ChatReportTests, f"test_{case['id'].replace('-', '_')}", make_case(case))

if __name__ == '__main__':
    unittest.main()
