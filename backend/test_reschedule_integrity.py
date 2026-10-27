import unittest
from contextlib import contextmanager
from datetime import date, time
from unittest.mock import patch

import app as api


class RescheduleCursor:
    def __init__(self, *, available=True, status="approved", same_schedule=True):
        self.calls = []
        self.result = None
        self.current = {
            "id": "appointment-1",
            "status": status,
            "schedule_id": "shift-1",
            "doctor_id": "doctor-1",
            "preferred_time": time(9, 30),
        }
        self.schedule = {
            "id": "shift-1" if same_schedule else "shift-2",
            "doctor_id": "doctor-1",
            "schedule_date": date(2099, 1, 6),
            "start_time": time(9),
            "end_time": time(11),
            "is_available": available,
        }

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, sql, params=()):
        query = " ".join(sql.split()).lower()
        self.calls.append((query, params))
        if query.startswith("select id, status, schedule_id"):
            self.result = self.current
        elif query.startswith("select id, doctor_id, schedule_date"):
            self.result = self.schedule
        elif query.startswith("update appointments"):
            self.result = {"id": self.current["id"]}
        elif query.startswith("select"):
            self.result = self.current
        elif query.startswith("insert into audit_logs"):
            self.result = None
        else:
            raise AssertionError(f"Unexpected query: {query}")

    def fetchone(self):
        return self.result

    def appointment_update(self):
        return next((call for call in self.calls if call[0].startswith("update appointments")), None)


class RescheduleIntegrityTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()

    def call(self, data, *, available=True, status="approved", same_schedule=True, patient=False):
        cursor = RescheduleCursor(available=available, status=status, same_schedule=same_schedule)

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        manager = {"id": "manager-1", "email": "manager@example.invalid", "clinic_role": "clinic_admin"}
        headers = {} if patient else {"Authorization": "Bearer synthetic"}
        with patch.object(api, "authenticate_admin_request", return_value=(manager, None)), patch.object(
            api, "verify_patient_access", return_value=(cursor.current, None)
        ), patch.object(api, "get_connection", connection):
            response = self.client.patch("/api/appointments/appointment-1", json=data, headers=headers)
        return response, cursor

    def test_unavailable_shift_rejects_a_new_time_on_same_shift(self):
        response, cursor = self.call(
            {"schedule_id": "shift-1", "preferred_time": "10:00"}, available=False
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.get_json()["code"], "slot_unavailable")
        self.assertIsNone(cursor.appointment_update())

    def test_unavailable_shift_keeps_existing_time(self):
        response, cursor = self.call({"schedule_id": "shift-1"}, available=False)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(cursor.appointment_update()[1][3], time(9, 30))

    def test_schedule_only_update_preserves_existing_time(self):
        response, cursor = self.call({"schedule_id": "shift-1"})
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(cursor.appointment_update()[1][3], time(9, 30))

    def test_unavailable_new_shift_is_rejected(self):
        response, cursor = self.call(
            {"schedule_id": "shift-2", "preferred_time": "09:00"},
            available=False, same_schedule=False,
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.get_json()["code"], "slot_unavailable")
        self.assertIsNone(cursor.appointment_update())

    def test_closed_patient_request_cannot_reschedule(self):
        response, cursor = self.call(
            {"schedule_id": "shift-1", "preferred_time": "10:00"},
            status="completed", patient=True,
        )
        self.assertEqual(response.status_code, 409)
        self.assertIsNone(cursor.appointment_update())

    def test_closed_request_cannot_reopen_on_unavailable_shift(self):
        response, cursor = self.call(
            {"schedule_id": "shift-1", "status": "approved"},
            status="completed", available=False,
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.get_json()["code"], "slot_unavailable")
        self.assertIsNone(cursor.appointment_update())

    def test_patient_no_op_does_not_reset_approval(self):
        response, cursor = self.call({"schedule_id": "shift-1"}, patient=True)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertNotIn("status = %s", cursor.appointment_update()[0])

    def test_patient_new_time_returns_to_pending(self):
        response, cursor = self.call(
            {"schedule_id": "shift-1", "preferred_time": "10:00"}, patient=True
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertIn("status = %s", cursor.appointment_update()[0])
        self.assertIn("pending", cursor.appointment_update()[1])

    def test_manual_minute_is_preserved_for_patient_rescheduling(self):
        response, cursor = self.call(
            {"schedule_id": "shift-1", "preferred_time": "10:17:00"}, patient=True
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(cursor.appointment_update()[1][3], time(10, 17))
        self.assertIn("pending", cursor.appointment_update()[1])


if __name__ == "__main__":
    unittest.main()
