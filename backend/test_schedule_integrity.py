import unittest
from contextlib import contextmanager
from unittest.mock import patch

import app as api


class ScheduleCursor:
    def __init__(self, *, booked=False, duplicate=False):
        self.booked = booked
        self.duplicate = duplicate
        self.calls = []
        self.result = None
        self.schedule = {
            "id": "shift-1",
            "doctor_id": "doctor-1",
            "schedule_date": "2026-10-01",
            "start_time": "09:00:00",
            "end_time": "10:00:00",
            "slot_label": "Consultation",
            "is_available": True,
            "created_at": "2026-09-26T00:00:00Z",
            "archived_at": None,
            "archived_by": None,
            "archive_reason": None,
        }

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, sql, params=()):
        query = " ".join(sql.split()).lower()
        self.calls.append((query, params))
        if query.startswith("select 1 from doctors"):
            self.result = {"exists": 1}
        elif query.startswith("insert into clinic_schedules"):
            self.result = None if self.duplicate else self.schedule
        elif query.startswith("select id, end_time from clinic_schedules"):
            self.result = {
                "id": self.schedule["id"],
                "end_time": self.schedule["end_time"],
            }
        elif query.startswith("select doctor_id, schedule_date, start_time, end_time from clinic_schedules"):
            self.result = self.schedule
        elif query.startswith("select id from clinic_schedules"):
            self.result = {"id": self.schedule["id"]}
        elif query.startswith("select 1 from appointments"):
            self.result = {"exists": 1} if self.booked else None
        elif query.startswith("update clinic_schedules"):
            self.result = self.schedule
        elif query.startswith("insert into audit_logs"):
            self.result = None
        else:
            raise AssertionError(f"Unexpected query: {query}")

    def fetchone(self):
        return self.result

    def query_index(self, prefix):
        return next(index for index, (sql, _) in enumerate(self.calls) if sql.startswith(prefix))


class ScheduleIntegrityTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()

    def call(self, method, path, data, *, booked=False, duplicate=False):
        cursor = ScheduleCursor(booked=booked, duplicate=duplicate)

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        user = {"id": "manager-1", "email": "manager@example.invalid", "clinic_role": "clinic_admin"}
        with patch.object(api, "authenticate_admin_request", return_value=(user, None)), patch.object(
            api, "get_connection", connection
        ):
            response = self.client.open(path, method=method, json=data)
        return response, cursor

    def test_booked_shift_rejects_structural_edit_after_lock(self):
        response, cursor = self.call(
            "PATCH", "/api/schedules/shift-1", {"end_time": "09:30:00"}, booked=True
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.get_json()["code"], "schedule_has_active_appointment")
        self.assertLess(
            cursor.query_index("select doctor_id, schedule_date, start_time, end_time from clinic_schedules"),
            cursor.query_index("select 1 from appointments"),
        )
        self.assertIn("for update", cursor.calls[0][0])
        self.assertFalse(any(sql.startswith("update clinic_schedules") for sql, _ in cursor.calls))

    def test_booked_shift_can_close_to_new_requests(self):
        response, cursor = self.call(
            "PATCH", "/api/schedules/shift-1", {"is_available": False}, booked=True
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertFalse(any(sql.startswith("select 1 from appointments") for sql, _ in cursor.calls))
        self.assertTrue(any(sql.startswith("update clinic_schedules") for sql, _ in cursor.calls))

    def test_booked_shift_accepts_unchanged_hours(self):
        response, cursor = self.call(
            "PATCH", "/api/schedules/shift-1", {"end_time": "10:00"}, booked=True
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertFalse(any(sql.startswith("select 1 from appointments") for sql, _ in cursor.calls))

    def test_unbooked_shift_can_change_hours(self):
        response, cursor = self.call(
            "PATCH", "/api/schedules/shift-1", {"end_time": "11:00"}
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertTrue(any(sql.startswith("select 1 from appointments") for sql, _ in cursor.calls))

    def test_duplicate_save_cannot_shorten_a_booked_shift(self):
        response, cursor = self.call("POST", "/api/schedules", {
            "doctor_id": "doctor-1",
            "schedule_date": "2026-10-01",
            "start_time": "09:00:00",
            "end_time": "09:30:00",
        }, booked=True, duplicate=True)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.get_json()["code"], "schedule_has_active_appointment")
        self.assertIn("do nothing", cursor.calls[cursor.query_index("insert into clinic_schedules")][0])
        self.assertIn("for update", cursor.calls[cursor.query_index("select id, end_time from clinic_schedules")][0])
        self.assertLess(
            cursor.query_index("select id, end_time from clinic_schedules"),
            cursor.query_index("select 1 from appointments"),
        )
        self.assertFalse(any(sql.startswith("update clinic_schedules") for sql, _ in cursor.calls))

    def test_duplicate_save_can_relabel_booked_shift_without_moving_it(self):
        response, cursor = self.call("POST", "/api/schedules", {
            "doctor_id": "doctor-1",
            "schedule_date": "2026-10-01",
            "start_time": "09:00:00",
            "end_time": "10:00:00",
            "slot_label": "Clinic hours",
        }, booked=True, duplicate=True)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertFalse(any(sql.startswith("select 1 from appointments") for sql, _ in cursor.calls))
        self.assertTrue(any(sql.startswith("update clinic_schedules") for sql, _ in cursor.calls))

    def test_duplicate_save_can_change_unbooked_hours(self):
        response, cursor = self.call("POST", "/api/schedules", {
            "doctor_id": "doctor-1",
            "schedule_date": "2026-10-01",
            "start_time": "09:00:00",
            "end_time": "11:00:00",
        }, duplicate=True)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertTrue(any(sql.startswith("select 1 from appointments") for sql, _ in cursor.calls))
        self.assertTrue(any(sql.startswith("update clinic_schedules") for sql, _ in cursor.calls))

    def test_new_shift_can_be_created(self):
        response, cursor = self.call("POST", "/api/schedules", {
            "doctor_id": "doctor-1",
            "schedule_date": "2026-10-01",
            "start_time": "09:00:00",
            "end_time": "10:00:00",
        })
        self.assertEqual(response.status_code, 201, response.get_json())
        self.assertFalse(any(sql.startswith("select id, end_time from clinic_schedules") for sql, _ in cursor.calls))

    def test_archive_checks_active_bookings_after_lock(self):
        response, cursor = self.call(
            "POST", "/api/schedules/shift-1/archive", {}, booked=True
        )
        self.assertEqual(response.status_code, 409)
        self.assertLess(
            cursor.query_index("select id from clinic_schedules"),
            cursor.query_index("select 1 from appointments"),
        )
        self.assertIn("for update", cursor.calls[0][0])
        self.assertFalse(any(sql.startswith("update clinic_schedules") for sql, _ in cursor.calls))

    def test_unbooked_shift_can_be_archived(self):
        response, cursor = self.call("POST", "/api/schedules/shift-1/archive", {})
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertTrue(any(sql.startswith("update clinic_schedules") for sql, _ in cursor.calls))


if __name__ == "__main__":
    unittest.main()
