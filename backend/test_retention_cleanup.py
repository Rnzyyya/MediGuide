import os
import unittest
from contextlib import contextmanager
from copy import deepcopy
from unittest.mock import Mock, patch

import app as api
from retention_cleanup import clean_batch, preview_result, preview_token, read_batch


SECRET = "synthetic-retention-test-only"
BATCH = {
    "appointments": [{"id": "booking-test", "patient_id": "patient-test", "updated_at": "2026-01-01"}],
    "feedback": [{"id": "feedback-test"}],
    "documents": [{"id": "document-test", "storage_path": "synthetic/private.png"}],
    "messages": [{"id": "message-test"}],
    "more_appointments": False, "more_feedback": False,
}


class Cursor:
    def __init__(self, results=()):
        self.results = iter(results)
        self.calls = []
        self.rowcount = 1

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, sql, params=None):
        self.calls.append((" ".join(sql.split()), params))

    def fetchall(self):
        return next(self.results)


class RetentionHelperTests(unittest.TestCase):
    def test_preview_is_aggregate_only_and_signed(self):
        preview = preview_result(BATCH, SECRET)
        self.assertEqual([preview[key] for key in ("appointments", "documents", "messages", "chatbot_feedback", "linked_patient_profiles_retained")], [1] * 5)
        self.assertEqual(preview["scope"], "booking_details_only")
        self.assertEqual(preview["preview_token"], preview_token(BATCH, SECRET))
        self.assertNotIn("booking-test", str(preview))
        self.assertNotIn("synthetic/private.png", str(preview))

    def test_token_changes_for_each_snapshot_component(self):
        for field in ("appointments", "feedback", "documents", "messages", "more_appointments", "more_feedback"):
            changed = deepcopy(BATCH)
            changed[field] = True if field.startswith("more_") else []
            self.assertNotEqual(preview_token(changed, SECRET), preview_token(BATCH, SECRET), field)
        self.assertNotEqual(preview_token(BATCH, SECRET), preview_token(BATCH, "different-secret"))
        with self.assertRaises(ValueError):
            preview_token(BATCH, "")

    def test_batches_are_bounded_and_read_only_unless_locked(self):
        appointments = [{"id": str(i), "patient_id": None, "updated_at": "test"} for i in range(101)]
        feedback = [{"id": str(i)} for i in range(1001)]
        for locked in (False, True):
            cursor = Cursor([appointments, feedback, [], []])
            batch = read_batch(cursor, lock=locked)
            self.assertEqual(len(batch["appointments"]), 100)
            self.assertEqual(len(batch["feedback"]), 1000)
            self.assertTrue(batch["more_appointments"] and batch["more_feedback"])
            self.assertEqual(cursor.calls[0][1], (101,))
            self.assertEqual(cursor.calls[1][1], (1001,))
            for sql, _ in cursor.calls:
                self.assertTrue(sql.startswith("select "))
                self.assertEqual("for update" in sql, locked)
            self.assertIn("status in ('cancelled', 'declined', 'completed')", cursor.calls[0][0])

    def test_cleanup_only_mutates_previewed_booking_rows_and_feedback(self):
        cursor, storage = Cursor(), Mock()
        result = clean_batch(cursor, BATCH, storage)
        storage.assert_called_once_with(["synthetic/private.png"])
        self.assertTrue(all(value == 1 for value in result.values()))
        self.assertEqual(cursor.calls[0][1], (["document-test"],))
        self.assertEqual(cursor.calls[1][1], (["message-test"],))
        sql, params = cursor.calls[2]
        self.assertEqual(params, (["booking-test"],))
        for field in ("email", "previous_doctor_name", "archive_reason", "clinic_reply", "access_code_hash", "retention_until"):
            self.assertIn(f"{field} = null", sql)
        self.assertNotIn("patient_id =", sql)
        self.assertNotIn("patient_profiles", str(cursor.calls))
        self.assertNotIn("patient_encounters", str(cursor.calls))
        self.assertIn("retention_until <= current_date", cursor.calls[-1][0])

    def test_storage_failure_prevents_database_mutations(self):
        cursor = Cursor()
        with self.assertRaises(RuntimeError):
            clean_batch(cursor, BATCH, Mock(side_effect=RuntimeError("Synthetic failure")))
        self.assertEqual(cursor.calls, [])

    def test_empty_batch_has_no_deletions(self):
        cursor = Cursor([[], []])
        batch = read_batch(cursor)
        self.assertEqual(len(cursor.calls), 2)
        cursor.calls.clear()
        storage = Mock()
        self.assertEqual(sum(clean_batch(cursor, batch, storage).values()), 0)
        self.assertEqual(cursor.calls, [])
        storage.assert_not_called()


class RetentionEndpointTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()
        self.user = {"id": "synthetic-super-admin", "clinic_role": "super_admin"}
        self.cursor = Cursor()

        @contextmanager
        def connection():
            yield Mock(cursor=Mock(return_value=self.cursor))

        self.database = Mock(side_effect=connection)
        for mock in (
            patch.object(api, "authenticate_admin_request", return_value=(self.user, None)),
            patch.object(api, "get_connection", self.database),
            patch.object(api, "read_batch", return_value=deepcopy(BATCH)),
            patch.dict(os.environ, {"PATIENT_ACCESS_PEPPER": SECRET}),
        ):
            mock.start()
            self.addCleanup(mock.stop)

    def test_get_only_previews_without_storage_or_audit_writes(self):
        with patch.object(api, "delete_stored_appointment_documents") as storage:
            response = self.client.get("/api/privacy/retention-cleanup")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.cursor.calls, [])
        storage.assert_not_called()
        api.read_batch.assert_called_once_with(self.cursor, lock=False)

    def test_post_requires_explicit_confirmation_and_valid_token_before_database(self):
        for body in ({}, [], {"confirm": "true"}, {"confirm": True, "preview_token": "invalid"}, {"confirm": False, "preview_token": "a" * 64}):
            response = self.client.post("/api/privacy/retention-cleanup", json=body)
            self.assertEqual(response.status_code, 400)
            self.assertEqual(response.json["code"], "cleanup_confirmation_required")
        self.database.assert_not_called()

    def test_changed_snapshot_rejects_cleanup_before_any_deletion(self):
        with patch.object(api, "delete_stored_appointment_documents") as storage:
            response = self.client.post("/api/privacy/retention-cleanup", json={"confirm": True, "preview_token": "0" * 64})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json["code"], "cleanup_preview_changed")
        self.assertEqual(self.cursor.calls, [])
        storage.assert_not_called()

    def test_confirmation_writes_only_aggregate_audit_and_accurate_scope(self):
        with patch.object(api, "delete_stored_appointment_documents"):
            response = self.client.post("/api/privacy/retention-cleanup", json={"confirm": True, "preview_token": preview_token(BATCH, SECRET)})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json["clinical_records_retained"])
        self.assertEqual(response.json["redacted_appointments"], 1)
        self.assertNotIn("anonymized_appointments", response.json)
        audit_sql, audit_params = self.cursor.calls[-1]
        self.assertIn("insert into audit_logs", audit_sql)
        self.assertNotIn("booking-test", audit_params[-1])
        api.read_batch.assert_called_once_with(self.cursor, lock=True)

    def test_preview_and_confirmation_deny_other_staff_roles(self):
        for role in ("doctor", "secretary", "clinic_admin"):
            self.user["clinic_role"] = role
            for method in ("get", "post"):
                response = getattr(self.client, method)("/api/privacy/retention-cleanup", json={})
                self.assertEqual(response.status_code, 403)
        self.database.assert_not_called()

    def test_missing_signing_configuration_fails_closed(self):
        with patch.object(api, "access_code_pepper", return_value=""):
            self.assertEqual(self.client.get("/api/privacy/retention-cleanup").status_code, 503)
        self.database.assert_not_called()

    def test_provider_failure_returns_generic_error_without_audit(self):
        with patch.object(api, "delete_stored_appointment_documents", side_effect=RuntimeError("Synthetic provider failure")):
            response = self.client.post("/api/privacy/retention-cleanup", json={"confirm": True, "preview_token": preview_token(BATCH, SECRET)})
        self.assertEqual(response.status_code, 500)
        self.assertEqual(self.cursor.calls, [])
        self.assertNotIn("Synthetic provider", response.get_data(as_text=True))


if __name__ == "__main__":
    unittest.main()
