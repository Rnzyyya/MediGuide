"""Staff recovery tests with synthetic identities and no external calls."""
from unittest.mock import patch
import unittest
from test_record_access import Cursor
import test_record_access
import app as api


class StaffRestoreTests(unittest.TestCase):
    call = test_record_access.RecordAccessTests.call

    def setUp(self):
        self.client = api.app.test_client()

    def test_archive_list_is_explicit(self):
        for archived in (False, True):
            cursor = Cursor()
            response = self.call('GET', '/api/staff' + ('?archived=true' if archived else ''),
                                 cursor, {'clinic_role': 'super_admin'})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(cursor.calls[0][1], (archived, 21, 0) if archived else (archived,))

    def test_restore_requires_super_admin(self):
        for role in ('doctor', 'secretary', 'clinic_admin'):
            cursor = Cursor()
            response = self.call('POST', '/api/staff/old-user/restore', cursor, {'clinic_role': role})
            self.assertEqual(response.status_code, 403)
            self.assertEqual(cursor.calls, [])

    def test_missing_or_changed_identity_cannot_restore(self):
        for member, expected in ((None, 404), ({'identity_matches': False}, 409)):
            cursor = Cursor([member])
            response = self.call('POST', '/api/staff/old-user/restore', cursor, {'clinic_role': 'super_admin'})
            self.assertEqual(response.status_code, expected)
            self.assertEqual(len(cursor.calls), 1)

    def test_restore_keeps_access_disabled_and_does_not_rebind(self):
        cursor = Cursor([{'identity_matches': True}, {'user_id': 'old-user', 'is_active': False}])
        with patch.object(api, 'write_audit_log') as audit:
            response = self.call('POST', '/api/staff/old-user/restore', cursor, {'clinic_role': 'super_admin'})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.get_json()['staff']['is_active'])
        sql, params = cursor.calls[1]
        self.assertIn('is_active = false', sql)
        self.assertNotIn('set user_id', sql)
        self.assertNotIn('doctor_id =', sql)
        self.assertEqual(params, ('old-user',))
        self.assertEqual(len(cursor.calls), 2)
        audit.assert_called_once_with(cursor, 'restore', 'clinic_staff', 'old-user', {'is_active': False})
