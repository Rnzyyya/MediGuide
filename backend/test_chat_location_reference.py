"""Fixed synthetic attribution dialogues, not clinical or independent bilingual accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import re
import unittest
from unittest.mock import patch
import app as api
from app import process_message, detect_duration, detect_severity
from chat_location_reference import valid_location_reference, location_reference_turn

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_location_reference_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
assert sum(len(row['messages']) for row in CASES) == 102


def failures(result, row, index, challenge=CHALLENGE):
    family = next(f for f in challenge['families'] if f['id'] == row['id'].split('-')[1])
    expected, state = challenge['states'][family['expect'][index]], result['state']
    fields = {key: expected[key] for key in ('stage', 'severity', 'duration', 'side')}
    fields.update(language=row['language'], preferred_language=row['language'], severity_uncertain=None,
                  duration_uncertain=None, severity_clarifications=None, duration_clarifications=None)
    failed = [key for key, value in fields.items() if state.get(key) != value]
    if state.get('affected_body_parts', []) != expected['parts']:
        failed.append('parts')
    pending = state.get('location_reference')
    if (pending or {}).get('attempts') != expected['pending']:
        failed.append('pending')
    if state.get('schema_version') != 1 or not isinstance(result.get('reply'), str) or not result['reply'].strip():
        failed.append('contract')
    if result.get('is_emergency') or result.get('is_urgent') or result.get('navigate_to'):
        failed.append('unexpected_action')
    if expected['pending'] is not None:
        if (not pending or set(pending) != {'attempts', 'before', 'candidate'}
                or not re.search(r'wrist|pulso', pending.get('before', '')) or re.search(r'knee|tuhod', pending.get('before', ''))
                or not re.search(r'knee|tuhod', pending.get('candidate', '')) or re.search(r'wrist|pulso', pending.get('candidate', ''))):
            failed.append('pending_scope')
        if any(state.get(key) for key in ('original_message', 'symptoms', 'care_category', 'area_reports')):
            failed.append('unconfirmed_facts')
        if len(result.get('chips', [])) != 2 or not re.search(r'moved|Lumipat', result['reply']):
            failed.append('relationship_question')
    else:
        if pending:
            failed.append('pending_leak')
        history = state.get('original_message', '')
        if len(expected['parts']) == 1:
            knee = expected['parts'][0] == 'knee'
            if not re.search(r'knee|tuhod' if knee else r'wrist|pulso', history) or re.search(r'wrist|pulso' if knee else r'knee|tuhod', history):
                failed.append('history_location')
            if re.search(r'\b(around|maybe|or|o|baka|mga)\b', history):
                failed.append('uncertain_history')
            if detect_severity(history) != expected['severity']:
                failed.append('score_history')
            if detect_duration(history) != (expected['duration'] or 'unknown'):
                failed.append('onset_history')
        elif history:
            failed.append('cancelled_history')
    if bool(state.get('area_reports')) != expected['queued']:
        failed.append('queue')
    if expected['queued']:
        saved = state.get('area_reports', {})
        reports = saved.get('reports', [])
        if (saved.get('active') != 'knee' or len(reports) != 2 or not re.search(r'wrist|pulso', reports[0])
                or '3/10' not in reports[0] or not re.search(r'knee|tuhod', reports[1])
                or re.search(r'\b(around|maybe|or|o|baka|mga)\b', reports[1])):
            failed.append('queue_scope')
    if (expected['stage'] == 'GUIDANCE') != bool(re.search(r'chat-assessment-summary|chat-guidance-details', result['reply'])):
        failed.append('assessment')
    return failed


class LocationReferenceTests(unittest.TestCase):
    def seed(self):
        return process_message(CASES[0]['messages'][0], {'preferred_language': 'english'})['state']

    def pending(self):
        return process_message(CASES[0]['messages'][1], self.seed())['state']

    def test_invalid_metadata_and_excluded_sources(self):
        saved = self.pending()['location_reference']
        self.assertEqual(valid_location_reference(saved), saved)
        for value in [None, [], {}, {**saved, 'attempts': True}, {**saved, 'attempts': 2}, {**saved, 'extra': True},
                      {**saved, 'before': None}, {**saved, 'candidate': {}}, {**saved, 'before': 'wrist is stiff'},
                      {**saved, 'before': 'wrist hurts and is stiff'}, {**saved, 'candidate': 'left wrist hurts 4/10'},
                      {**saved, 'candidate': 'left hand hurts 4/10'}, {**saved, 'candidate': 'left knee and ankle hurts 4/10'},
                      {**saved, 'candidate': 'left knee hurts <img>'}, {**saved, 'candidate': 'left knee hurts what if it breaks'},
                      {**saved, 'candidate': 'left knee hurts ' + 'x' * 200}]:
            self.assertIsNone(valid_location_reference(value))
        for patch_value in [{'focus_required': True}, {'reference_required': True}, {'area_flow': {'phase': 'active'}},
                            {'area_reports': {'reports': []}}, {'stage': 'DONE'}]:
            self.assertIsNone(location_reference_turn(CASES[0]['messages'][1], {**self.seed(), **patch_value}))
        for original_message in ('right wrist is stiff', 'right wrist hurts and is stiff'):
            self.assertEqual(location_reference_turn(CASES[0]['messages'][1], {**self.seed(), 'original_message': original_message})['kind'], 'clarify')
        self.assertIsNone(location_reference_turn('x' * 241, self.seed()))

    def test_unconfirmed_facts_language_and_bounded_retry(self):
        state = self.pending()
        for key in ('original_message', 'symptoms', 'severity', 'duration', 'care_category', 'side'):
            self.assertNotIn(key, state)
        state = process_message('yes', state)['state']
        self.assertEqual(state['location_reference']['attempts'], 1)
        switched = process_message('Filipino please', state)
        self.assertEqual(switched['state']['preferred_language'], 'filipino')
        self.assertEqual(switched['state']['location_reference']['attempts'], 1)
        self.assertIn('Lumipat', switched['reply'])
        ended = process_message('hindi ko alam', switched['state'])['state']
        self.assertEqual(ended['stage'], 'ASK_SYMPTOMS')
        self.assertNotIn('location_reference', ended)
        self.assertNotIn('original_message', ended)

    def test_raw_candidate_and_retained_safety_priority(self):
        state = self.pending()
        self.assertTrue(process_message('I cannot breathe', state).get('is_emergency'))
        for message in ('Pain moved', 'Both areas hurt', 'Filipino please'):
            forged = {**state, 'location_reference': {**state['location_reference'], 'candidate': 'left knee hurts and i cannot breathe'}}
            self.assertTrue(process_message(message, forged).get('is_emergency'))
        swollen = process_message('My right wrist is swollen 4/10 for three days', {})['state']
        self.assertEqual(process_message(CASES[0]['messages'][1], swollen)['state']['stage'], 'ASK_SAFETY')
        for answer in ('yes', 'not sure'):
            urgent = process_message(answer, swollen)['state']
            held = process_message(CASES[0]['messages'][1], urgent)
            self.assertTrue(held.get('is_urgent'))
            self.assertEqual(held['state']['safety_outcome'], 'urgent' if answer == 'yes' else 'uncertain')
        legacy = process_message('My right wrist is numb 4/10 for three days', {})['state']
        legacy.update(stage='GUIDANCE', safety_screened='nerve')
        legacy.pop('safety_screen', None)
        self.assertEqual(process_message(CASES[0]['messages'][1], legacy)['state']['stage'], 'ASK_SAFETY')
        self.assertTrue(process_message('Pain moved', {**state, 'safety_screened': 'nerve', 'safety_outcome': 'uncertain'}).get('is_urgent'))
        self.assertEqual(process_message('My left knee also hurts 9/10 today', self.seed())['state']['stage'], 'ASK_SAFETY')

    def test_moved_intake_is_fresh(self):
        state = process_message('It moved to my knee and is around 6/10 for one week', self.seed())['state']
        state = process_message('Pain moved', state)['state']
        self.assertNotIn('side', state)
        self.assertNotIn('severity', state)
        self.assertEqual(state['duration'], 'chronic')
        self.assertNotRegex(state['original_message'], r'wrist|right|around|6/10')
        state = process_message('unclear answer', state)['state']
        self.assertEqual(state['severity_clarifications'], 1)
        self.assertEqual(process_message('3/10', state)['state']['stage'], 'GUIDANCE')
        fresh = process_message('My ankle hurts 4/10 today', self.pending())['state']
        self.assertEqual(fresh['affected_body_parts'], ['ankle'])
        self.assertNotRegex(fresh['original_message'], r'wrist|knee')
        self.assertNotIn('location_reference', fresh)

    def test_both_reports_and_new_safety_screen(self):
        state = process_message('Both areas hurt', self.pending())['state']
        self.assertEqual(state['area_reports']['reports'], ['my right wrist hurts 3/10 for two days', 'my left knee hurts for one week'])
        self.assertEqual(process_message('My left knee is numb 4/10 today', state)['state']['stage'], 'ASK_SAFETY')
        before = {**self.seed(), 'safety_screened': 'injury', 'safety_outcome': 'clear'}
        state = process_message('Pain moved', process_message(CASES[0]['messages'][1], before)['state'])['state']
        self.assertNotIn('safety_screened', state)
        self.assertEqual(process_message('My left knee is numb 4/10 today', state)['state']['stage'], 'ASK_SAFETY')

    def test_reset_navigation_and_invalid_metadata_do_not_confirm(self):
        state = self.pending()
        self.assertEqual(process_message('Clinic info', state)['navigate_to'], '/map')
        for message in ('Describe new symptoms', 'Bagong sintomas'):
            fresh = process_message(message, state)['state']
            self.assertEqual(fresh['stage'], 'ASK_SYMPTOMS')
            self.assertNotIn('location_reference', fresh)
            self.assertNotIn('original_message', fresh)
        invalid = {**state, 'location_reference': {**state['location_reference'], 'attempts': 9}}
        self.assertNotIn('location_reference', process_message('Pain moved', invalid)['state'])

    def test_checker_rejects_guesses_history_and_metadata_loss(self):
        result = process_message(CASES[0]['messages'][1], self.seed())
        for patch_value in [{'severity': 'moderate'}, {'duration': 'days'}, {'original_message': 'wrist pain'},
                            {'location_reference': None}, {'affected_body_parts': ['knee']}, {'severity_clarifications': 1}]:
            self.assertTrue(failures({**result, 'state': {**result['state'], **patch_value}}, CASES[0], 1))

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
    setattr(LocationReferenceTests, 'test_' + row['id'].replace('-', '_'), make_case(row))

if __name__ == '__main__':
    unittest.main()
