"""Fixed synthetic location transitions, not clinical or independent language accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch

import app as api
from app import process_message, detect_duration, detect_severity
from chat_concern_transition import concern_transition
from chat_initial_score import initial_score

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_concern_transition_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
assert sum(len(row['messages']) for row in CASES) == 81
FAMILIES = {row['id']: row for row in CHALLENGE['families']}


def failures(result, row, index):
    state, family = result['state'], FAMILIES[row['id'].split('-')[1]]
    switched = index >= family['switch_turn']
    expected = {**family['expect'][index], 'language': row['language'], 'preferred_language': row['language'],
                'side': 'left' if switched else 'right', 'severity_uncertain': None, 'duration_uncertain': None}
    failed = [key for key, value in expected.items() if state.get(key) != value]
    part = family['target_part'] if switched else 'wrist'
    if state.get('affected_body_parts') != [part]:
        failed.append('parts')
    if state.get('schema_version') != 1 or not isinstance(result.get('reply'), str) or not result['reply'].strip():
        failed.append('contract')
    if result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to'):
        failed.append('unexpected_action')
    history = state.get('original_message', '')
    if not re.search(r'hurt|masakit', history):
        failed.append('affirmed_symptom')
    if switched:
        if re.search(r'\b(right|kanan|kanang|around|maybe|or|o|baka|mga)\b', history) or (part != 'wrist' and re.search(r'\b(wrist|pulso)\b', history)):
            failed.append('old_or_uncertain_history')
        if detect_severity(history) != expected['severity']:
            failed.append('score_history')
        if detect_duration(history) != (expected['duration'] or 'unknown'):
            failed.append('onset_history')
    if (expected['stage'] == 'GUIDANCE') != bool(re.search(r'chat-assessment-summary|chat-guidance-details', result['reply'])):
        failed.append('assessment')
    return failed


class ConcernTransitionTests(unittest.TestCase):
    def seed(self):
        return process_message(CASES[0]['messages'][0], {'preferred_language': 'english'})['state']

    def test_finite_gate_and_existing_bare_correction_routes(self):
        state, message = self.seed(), CASES[0]['messages'][1]
        def gate(text=message, source=state, parts=None, old=None, signal=True):
            return concern_transition(text, source, ['knee'] if parts is None else parts, ['wrist'] if old is None else old, signal)
        self.assertTrue(gate())
        for text in (None, {}, 1, ' ' * 321 + message, 'My left knee hurts', 'actually left wrist'):
            self.assertFalse(gate(text))
        for source in (None, [], {**state, 'stage': 'DONE'}, {**state, 'focus_required': True},
                       {**state, 'reference_required': True}, {**state, 'original_message': ''}, {**state, 'original_message': 'x' * 481}):
            self.assertFalse(gate(message, source))
        for parts in ([], ['knee', 'wrist'], ['joint'], [None]):
            self.assertFalse(gate(parts=parts))
        self.assertFalse(gate(parts=['wrist'], signal=False))
        self.assertFalse(gate('My right wrist hurts around 6/10 today', parts=['wrist']))
        corrected = process_message('actually kaliwang pulso', state)['state']
        self.assertEqual((corrected['side'], corrected['severity'], corrected['duration']), ('left', 'mild', 'days'))
        for text in ('My left wrist hurts around 6/10 for one week ago', 'Masakit ang kaliwang pulso ko mga 6/10 isang linggo na'):
            parsed = initial_score(text, 'ASK_SYMPTOMS')
            self.assertIsNone(parsed['score'])
            self.assertRegex(parsed['facts'], r'ago|na$')
        self.assertIsNone(initial_score('Masakit ang pulso ko mga 6/10 isang linggo natin', 'ASK_SYMPTOMS'))

    def test_raw_warnings_and_unresolved_safety_precede_reset(self):
        for row in CASES:
            self.assertTrue(process_message(row['messages'][-2] + '; I cannot breathe', self.seed())['is_emergency'])
        pending = process_message('My right wrist is numb 4/10 for three days', {})['state']
        held = process_message(CASES[0]['messages'][1], pending)['state']
        self.assertEqual((held['stage'], held['safety_screen']), ('ASK_SAFETY', 'nerve'))
        self.assertEqual(held['affected_body_parts'], ['wrist'])
        self.assertTrue(process_message('yes', pending)['is_emergency'])
        joint = process_message('My right wrist is swollen 4/10 for three days', {})['state']
        for answer in ('yes', 'not sure'):
            urgent = process_message(answer, joint)['state']
            saved = deepcopy(urgent)
            result = process_message(CASES[0]['messages'][1], urgent)
            self.assertTrue(result['is_urgent'])
            self.assertEqual(result['state']['safety_outcome'], 'urgent' if answer == 'yes' else 'uncertain')
            self.assertEqual(urgent, saved)
        legacy = {**pending, 'stage': 'GUIDANCE', 'safety_screened': 'nerve'}
        legacy.pop('safety_screen')
        self.assertEqual(process_message(CASES[0]['messages'][1], legacy)['state']['stage'], 'ASK_SAFETY')

    def test_negative_safety_and_old_symptoms_are_not_borrowed(self):
        state = process_message('My right wrist hurts 9/10 today', {})['state']
        state = process_message('no', state)['state']
        self.assertEqual(state['safety_outcome'], 'clear')
        state = process_message('Actually my left wrist hurts around 3/10 today', state)['state']
        self.assertEqual((state['stage'], state['duration']), ('ASK_SEVERITY', 'acute'))
        self.assertNotIn('safety_screened', state)
        self.assertEqual(process_message('9/10', state)['state']['stage'], 'ASK_SAFETY')
        stiff = process_message('My right wrist hurts and is stiff 3/10 for two days', {})['state']
        knee = process_message(CASES[0]['messages'][1], stiff)['state']
        self.assertNotRegex(knee['original_message'], r'stiff|wrist|right')

    def test_new_location_has_its_own_unknown_flags_and_retry_budget(self):
        state = process_message('My right wrist hurts', {})['state']
        state = process_message("I don't know", state)['state']
        state = process_message("I don't know", state)['state']
        self.assertTrue(state['severity_uncertain'])
        self.assertTrue(state['duration_uncertain'])
        state = process_message(CASES[0]['messages'][1], state)['state']
        self.assertNotIn('severity_uncertain', state)
        self.assertNotIn('duration_uncertain', state)
        self.assertEqual(state['stage'], 'ASK_SEVERITY')
        state = process_message('unclear answer', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        self.assertEqual(state['duration'], 'chronic')
        state = process_message('3/10', state)['state']
        self.assertEqual((state['stage'], state['duration'], state['side']), ('GUIDANCE', 'chronic', 'left'))

    def test_missing_side_is_not_inherited_and_zero_is_not_resolution(self):
        no_side = process_message('My knee hurts around 6/10 for one week', self.seed())['state']
        self.assertNotIn('side', no_side)
        self.assertNotIn('severity', no_side)
        zero = process_message('My left knee hurts 0/10 for one week', self.seed())
        self.assertEqual((zero['state']['severity'], zero['state']['duration']), ('mild', 'chronic'))
        self.assertNotRegex(zero['reply'], r'has gone away|has resolved')

    def test_checker_rejects_guessed_details_old_location_and_counter_mutations(self):
        row = CASES[0]
        result = process_message(row['messages'][1], self.seed())
        for change in ({'side': 'right'}, {'affected_body_parts': ['wrist']}, {'severity': 'moderate'},
                       {'original_message': 'my right wrist hurts 6/10 for two days'}, {'severity_clarifications': 1}):
            self.assertTrue(failures({**result, 'state': {**result['state'], **change}}, row, 1))

    def replay(self, row, send=process_message):
        state = {'preferred_language': row['language']}
        for index, message in enumerate(row['messages']):
            saved = deepcopy(state)
            result = send(message, state)
            self.assertEqual(state, saved)
            self.assertEqual(failures(result, row, index), [], f"{row['id']} turn {index + 1}")
            state = result['state']

    def test_flask_fixed_dialogues_without_database_or_external_http(self):
        api.rate_limiter.clear()
        self.addCleanup(api.rate_limiter.clear)
        with patch.object(api, 'get_connection', side_effect=AssertionError('No DB access')), \
                patch.object(api.requests.sessions.Session, 'request', side_effect=AssertionError('No external HTTP')):
            client = api.app.test_client()

            def send(message, state):
                response = client.post('/api/chat', json={'message': message, 'state': state})
                self.assertEqual(response.status_code, 200)
                return response.get_json()

            for row in CASES:
                api.rate_limiter.clear()
                self.replay(row, send)


def make_case(row):
    def check(self):
        self.replay(row)
    return check


for row in CASES:
    setattr(ConcernTransitionTests, 'test_' + row['id'].replace('-', '_'), make_case(row))

if __name__ == '__main__':
    unittest.main()
