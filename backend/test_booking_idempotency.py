import copy
import os
import unittest
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone, time
from pathlib import Path
from unittest.mock import patch

import app as api
from booking_idempotency import BookingRetryError, prepare_receipt


def request_key(offset=0, suffix='12345678-1234-4123-8123-123456789abc'):
    return f'v1.{int(datetime.now(timezone.utc).timestamp()) + offset}.{suffix}'


class ReceiptCursor:
    """Transaction double; these tests do not assert real PostgreSQL concurrency."""
    def __init__(self, store):
        self.store = store
        self.calls = []
        self.result = None
        self.acquired = True
        self.unexpired = True
        self.fail_receipt = False

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, sql, params=()):
        query = ' '.join(sql.split()).lower()
        self.calls.append((query, params))
        if query.startswith('select pg_try_advisory_xact_lock'):
            self.result = {'acquired': self.acquired, 'unexpired': self.unexpired}
        elif query.startswith('delete from booking_request_receipts'):
            self.result = None
        elif query.startswith('select payload_hash, appointment_id'):
            self.result = self.store.get('receipt')
        elif query.startswith('select access_code_hash, archived_at'):
            self.result = self.store.get('appointment')
        elif 'from clinic_schedules' in query:
            self.result = {
                'id': 'shift-1', 'doctor_id': 'doctor-1',
                'schedule_date': api.clinic_today() + timedelta(days=1),
                'start_time': time(9), 'end_time': time(12), 'is_available': True,
            }
        elif query.startswith('select id from patient_profiles'):
            self.result = None
        elif query.startswith('insert into patient_profiles'):
            self.store['patient'] = {'id': 'patient-1'}
            self.result = self.store['patient']
        elif query.startswith('insert into appointments'):
            self.store['appointment'] = {
                'id': 'appointment-1', 'patient_name': params[3], 'contact_number': params[4],
                'access_code_hash': params[15], 'archived_at': None,
            }
            self.result = {'id': 'appointment-1'}
        elif 'from appointments a' in query:
            self.result = {key: value for key, value in self.store['appointment'].items() if key != 'access_code_hash'}
        elif query.startswith('insert into booking_request_receipts'):
            if self.fail_receipt:
                raise RuntimeError('Synthetic receipt failure')
            self.store['receipt'] = {'key_hash': params[0], 'payload_hash': params[1], 'appointment_id': params[2]}
        else:
            raise AssertionError(f'Unexpected query: {query}')

    def fetchone(self):
        return self.result


class BookingIdempotencyTests(unittest.TestCase):
    def setUp(self):
        self.store = {}
        self.cursor = ReceiptCursor(self.store)
        self.commits = 0
        self.rollbacks = 0
        self.client = api.app.test_client()
        self.env = patch.dict(os.environ, {'BOOKING_IDEMPOTENCY_ENABLED': 'true', 'PATIENT_ACCESS_PEPPER': 'test-only-booking-pepper'})
        self.env.start()
        self.addCleanup(self.env.stop)
        # Rate-limit behavior has its own tests; receipt tests isolate transactions.
        limiter = patch.object(api, 'enforce_rate_limit', return_value=None)
        limiter.start()
        self.addCleanup(limiter.stop)
        factory = patch.object(api, 'get_connection', self.connection)
        self.db_mock = factory.start()
        self.addCleanup(factory.stop)
        self.payload = {
            'schedule_id': 'shift-1', 'preferred_time': '09:00',
            'patient_name': 'Synthetic Test Patient', 'contact_number': '09171234567',
            'concern': 'Synthetic concern', 'date_of_birth': '2000-01-02',
            'consultation_mode': 'face_to_face', 'appointment_type': 'new',
            'consent_to_data_processing': True,
        }
        self.key = request_key()

    @contextmanager
    def connection(self):
        before = copy.deepcopy(self.store)
        cursor = self.cursor

        class Connection:
            def cursor(self):
                return cursor

        try:
            yield Connection()
            self.commits += 1
        except Exception:
            self.rollbacks += 1
            self.store.clear()
            self.store.update(before)
            raise

    def post(self, payload=None, key=None):
        return self.client.post('/api/appointments', json=self.payload if payload is None else payload,
                                headers={'Idempotency-Key': self.key if key is None else key})

    def test_identical_retry_returns_same_booking_and_code_without_new_writes(self):
        first = self.post()
        self.assertEqual(first.status_code, 201, first.get_json())
        initial_calls = len(self.cursor.calls)
        replay = self.post()
        self.assertEqual(replay.status_code, 200, replay.get_json())
        self.assertEqual(first.get_json(), replay.get_json())
        self.assertTrue(replay.get_json()['retry_protected'])
        self.assertEqual(replay.headers['Cache-Control'], 'no-store')
        self.assertFalse(any(sql.startswith(('insert into appointments', 'insert into patient_profiles', 'update patient_profiles')) for sql, _ in self.cursor.calls[initial_calls:]))
        self.assertNotIn(self.key, str(self.cursor.calls))
        self.assertNotIn('Synthetic concern', str(self.store['receipt']))
        self.assertNotIn('access_code_hash', replay.get_json()['appointment'])
        lock_index = next(i for i, (sql, _) in enumerate(self.cursor.calls) if sql.startswith('select pg_try'))
        schedule_index = next(i for i, (sql, _) in enumerate(self.cursor.calls) if 'from clinic_schedules' in sql)
        self.assertLess(lock_index, schedule_index)

    def test_equivalent_normalized_contact_and_time_can_replay(self):
        self.assertEqual(self.post().status_code, 201)
        response = self.post({**self.payload, 'contact_number': '+63 917 123 4567', 'preferred_time': '09:00:00'})
        self.assertEqual(response.status_code, 200)

    def test_manual_minute_is_saved_exactly_and_replayed_without_another_insert(self):
        self.payload['preferred_time'] = '09:17'
        first = self.post()
        self.assertEqual(first.status_code, 201, first.get_json())
        inserts = [params for sql, params in self.cursor.calls if sql.startswith('insert into appointments')]
        self.assertEqual(len(inserts), 1)
        self.assertIn(time(9, 17), inserts[0])
        replay = self.post({**self.payload, 'preferred_time': '09:17:00'})
        self.assertEqual(replay.status_code, 200, replay.get_json())
        self.assertEqual(first.get_json(), replay.get_json())
        self.assertEqual(sum(sql.startswith('insert into appointments') for sql, _ in self.cursor.calls), 1)
        changed = self.post({**self.payload, 'preferred_time': '09:18'})
        self.assertEqual(changed.status_code, 409)
        self.assertEqual(changed.get_json()['code'], 'booking_key_conflict')

    def test_reused_key_with_changed_details_is_rejected_without_disclosure(self):
        self.post()
        for field, value in [('concern', 'Different concern'), ('contact_number', '09179999999'), ('schedule_id', 'other-shift'), ('date_of_birth', '2001-01-02'), ('patient_name', 'Another Patient')]:
            response = self.post({**self.payload, field: value})
            self.assertEqual(response.status_code, 409)
            self.assertEqual(response.get_json()['code'], 'booking_key_conflict')
            self.assertNotIn('appointment', response.get_json())
            self.assertNotIn('access_code', response.get_json())

    def test_busy_key_and_database_expiry_fail_before_patient_writes(self):
        self.cursor.acquired = False
        self.assertEqual(self.post().get_json()['code'], 'booking_in_progress')
        self.assertEqual(self.store, {})
        self.cursor.acquired = True
        self.cursor.unexpired = False
        self.assertEqual(self.post().get_json()['code'], 'booking_key_expired')
        self.assertEqual(self.store, {})

    def test_deleted_archived_or_anonymized_booking_is_not_recreated(self):
        for field in ['deleted', 'archived_at', 'access_code_hash']:
            self.store.clear()
            self.post()
            if field == 'deleted':
                self.store['receipt']['appointment_id'] = None
                self.store.pop('appointment')
            else:
                self.store['appointment'][field] = '2026-10-04' if field == 'archived_at' else None
            initial_calls = len(self.cursor.calls)
            response = self.post()
            self.assertEqual(response.status_code, 410)
            self.assertNotIn('access_code', response.get_json())
            self.assertFalse(any(sql.startswith('insert into appointments') for sql, _ in self.cursor.calls[initial_calls:]))

    def test_receipt_failure_rolls_back_booking_and_patient_changes(self):
        self.cursor.fail_receipt = True
        with self.assertLogs(level='ERROR'):
            response = self.post()
        self.assertEqual(response.status_code, 500)
        self.assertEqual(self.store, {})
        self.assertEqual(self.rollbacks, 1)
        self.cursor.fail_receipt = False
        self.assertEqual(self.post().status_code, 201)

    def test_bad_expired_future_and_unconfigured_keys_never_reach_database(self):
        for key in ['bad', 'x' * 10000, request_key(-86401), request_key(181)]:
            response = self.post(key=key)
            self.assertIn(response.status_code, [400, 409])
            self.assertEqual(self.cursor.calls, [])
        with patch.dict(os.environ, {'BOOKING_IDEMPOTENCY_ENABLED': 'false'}):
            self.assertEqual(self.post().status_code, 503)
        with patch.dict(os.environ, {'PATIENT_ACCESS_PEPPER': ''}):
            self.assertEqual(self.post().status_code, 503)
        self.assertEqual(self.cursor.calls, [])

    def test_legacy_client_still_works_with_feature_disabled(self):
        with patch.dict(os.environ, {'BOOKING_IDEMPOTENCY_ENABLED': 'false'}):
            response = self.post(key='')
        self.assertEqual(response.status_code, 201)
        self.assertFalse(response.get_json()['retry_protected'])
        self.assertNotIn('receipt', self.store)

    def test_consent_is_required_even_for_replay(self):
        self.post()
        self.assertEqual(self.post({**self.payload, 'consent_to_data_processing': False}).status_code, 400)

    def test_non_object_payload_is_rejected_without_database_access(self):
        self.assertEqual(self.post(payload=['not an object']).status_code, 400)
        self.assertEqual(self.cursor.calls, [])

    def test_fingerprints_and_codes_are_domain_separated_and_peppered(self):
        one = prepare_receipt(self.key, self.payload, 'pepper-one', api.ACCESS_CODE_ALPHABET)
        two = prepare_receipt(self.key, dict(reversed(list(self.payload.items()))), 'pepper-one', api.ACCESS_CODE_ALPHABET)
        self.assertEqual(one, two)
        self.assertEqual(len(one.access_code), 12)
        self.assertTrue(set(one.access_code) <= set(api.ACCESS_CODE_ALPHABET))
        other = prepare_receipt(self.key, self.payload, 'pepper-two', api.ACCESS_CODE_ALPHABET)
        self.assertNotEqual(one.payload_hash, other.payload_hash)
        self.assertNotEqual(one.access_code, other.access_code)
        self.assertNotIn(one.access_code, repr(one))

    def test_migration_keeps_deleted_booking_tombstones_and_blocks_direct_client_access(self):
        sql = Path(__file__).with_name('booking_idempotency_migration.sql').read_text()
        self.assertIn('on delete set null', sql)
        self.assertIn('enable row level security', sql)
        self.assertIn('from public, anon, authenticated', sql)
        self.assertIn('key_hash text primary key', sql)

    def test_cors_allows_key_only_for_approved_origins(self):
        for origin, allowed in [('http://localhost:5173', True), ('https://attacker.example', False)]:
            response = self.client.options('/api/appointments', headers={
                'Origin': origin, 'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'Idempotency-Key',
            })
            self.assertEqual('Idempotency-Key' in response.headers.get('Access-Control-Allow-Headers', ''), allowed)


if __name__ == '__main__':
    unittest.main()
