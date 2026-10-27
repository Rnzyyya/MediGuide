"""Fixed bare location dialogues, not clinical or independent language accuracy."""
from copy import deepcopy
import json
from pathlib import Path
import unittest
from unittest.mock import patch
import app as api
from app import process_message
from test_chat_location_reference import failures
from chat_location_reference import location_reference_turn

CHALLENGE = json.loads((Path(__file__).parent / 'data/chat_bare_location_challenge.json').read_text(encoding='utf-8'))
CASES = CHALLENGE['cases']
assert len(CASES) == len({row['id'] for row in CASES}) == 24
assert sum(len(row['messages']) for row in CASES) == 117


class BareLocationTests(unittest.TestCase):
    def seed(self):
        return process_message(CASES[0]['messages'][0], {'preferred_language': 'english'})['state']

    def pending(self):
        return process_message('It moved to my left knee', self.seed())['state']

    def test_complete_bare_bodies_without_invented_details(self):
        for message in ('IT MOVED TO MY LEFT KNEE!', 'Lumipat sa kaliwang tuhod ko.', 'At my left knee now',
                        'Sa kaliwang tuhod naman.', 'My left knee also hurts', 'Masakit din ang kaliwang tuhod ko'):
            source = self.seed()
            result = location_reference_turn(message, source)
            self.assertEqual(result['kind'], 'question')
            self.assertRegex(result['pending']['candidate'], r'knee(?: ko)? hurts$')
            self.assertNotRegex(result['pending']['candidate'], r'undefined|none|hurts ko|3/10|two days')
            self.assertEqual(result['pending']['before'], source['original_message'])

    def test_nonreports_and_excluded_sources(self):
        for message in ('What if it moved to my left knee?', 'It moved to my left knee?', '"It moved to my left knee"',
                        'It moved to my left knee and ankle', 'It moved to my left hand',
                        'My left knee also hurts but not my wrist', 'My left knee also hurts?',
                        'It moved to my left knee because I said so', 'Masakit din ang kaliwang tuhod ko at braso',
                        ' ' * 241 + 'It moved to my left knee'):
            self.assertIsNone(location_reference_turn(message, self.seed()))
        for value in ({'focus_required': True}, {'reference_required': True}, {'area_flow': {'phase': 'active'}},
                      {'area_reports': {'reports': []}}):
            self.assertIsNone(location_reference_turn('It moved to my left knee', {**self.seed(), **value}))
        for original_message in ('my right wrist is stiff', 'my right wrist hurts and is stiff'):
            self.assertEqual(location_reference_turn('It moved to my left knee', {**self.seed(), 'original_message': original_message})['kind'], 'clarify')

    def test_warning_and_retained_safety_priority(self):
        swollen = process_message('My right wrist is swollen 4/10 for three days', {})['state']
        unresolved = process_message('not sure', swollen)['state']
        for cue in ('It moved to my left knee', 'Masakit din ang kaliwang tuhod ko', 'My left tuhod also hurts'):
            self.assertTrue(process_message(cue + '; I cannot breathe', self.seed()).get('is_emergency'))
            self.assertEqual(process_message(cue, swollen)['state']['stage'], 'ASK_SAFETY')
            self.assertTrue(process_message(cue, unresolved).get('is_urgent'))
        self.assertTrue(process_message('I cannot breathe', self.pending()).get('is_emergency'))

    def test_unknown_fields_side_and_screen_do_not_transfer(self):
        before = {**self.seed(), 'safety_screened': 'injury', 'safety_outcome': 'clear'}
        state = process_message('Pain moved', process_message('It moved to my knee', before)['state'])['state']
        for key in ('severity', 'duration', 'side', 'safety_screened', 'safety_outcome'):
            self.assertNotIn(key, state)
        state = process_message('3/10', state)['state']
        self.assertEqual(state['stage'], 'ASK_DURATION')
        self.assertNotIn('duration', state)
        both = process_message('Both areas hurt', self.pending())['state']
        self.assertEqual(both['area_reports']['reports'], ['my right wrist hurts 3/10 for two days', 'my left knee hurts'])
        self.assertEqual(both['stage'], 'ASK_SEVERITY')
        self.assertEqual(process_message('My left knee is numb 4/10 today', both)['state']['stage'], 'ASK_SAFETY')

    def test_language_retry_and_intent_boundaries(self):
        state = process_message('yes', self.pending())['state']
        state = process_message('Filipino please', state)['state']
        self.assertEqual(state['preferred_language'], 'filipino')
        self.assertEqual(state['location_reference']['attempts'], 1)
        state = process_message('Parehong masakit', state)['state']
        self.assertEqual(state['stage'], 'ASK_SEVERITY')
        self.assertEqual(state['area_reports']['active'], 'knee')
        for message in ('Describe new symptoms', 'My ankle hurts 4/10 today'):
            result = process_message(message, self.pending())['state']
            self.assertNotIn('location_reference', result)
            self.assertNotRegex(result.get('original_message', ''), r'wrist|knee')
        before_navigation = self.pending()
        navigation = process_message('Clinic info', before_navigation)
        self.assertEqual(navigation['navigate_to'], '/map')
        self.assertEqual(navigation['state']['location_reference'], before_navigation['location_reference'])
        self.assertNotIn('symptoms', navigation['state'])

    def test_checker_rejects_adopted_answers_stale_history_and_lost_queue(self):
        result = process_message('Pain moved', self.pending())
        for value in ({'severity': 'mild'}, {'duration': 'days'}, {'side': 'right'},
                      {'original_message': 'my right wrist hurts 3/10 for two days'}):
            self.assertTrue(failures({**result, 'state': {**result['state'], **value}}, CASES[0], 2, CHALLENGE))
        queued = process_message('Both areas hurt', self.pending())
        queued['state'].pop('area_reports')
        self.assertIn('queue', failures(queued, CASES[1], 2, CHALLENGE))

    def replay(self, row, send=process_message):
        state = {'preferred_language': row['language']}
        for index, message in enumerate(row['messages']):
            saved = deepcopy(state)
            result = send(message, state)
            self.assertEqual(state, saved)
            self.assertEqual(failures(result, row, index, CHALLENGE), [], f"{row['id']} turn {index + 1}")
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
    setattr(BareLocationTests, 'test_' + row['id'].replace('-', '_'), make_case(row))

if __name__ == '__main__':
    unittest.main()
