import unittest
from contextlib import contextmanager
from datetime import date
from unittest.mock import patch

import app as api


class AppointmentCursor:
    def __init__(self, rows):
        self.rows = rows
        self.calls = []

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, query, params=()):
        self.calls.append((" ".join(query.split()).lower(), params))

    def fetchall(self):
        return self.rows


class CalendarPaginationTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()

    def list_month(self, query, *, rows=None, role="clinic_admin", doctor_id="doctor-1"):
        cursor = AppointmentCursor(rows if rows is not None else [])

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        user = {"id": "staff-1", "clinic_role": role, "clinic_staff_doctor_id": doctor_id}
        with patch.object(api, "authenticate_admin_request", return_value=(user, None)), patch.object(
            api, "get_connection", connection
        ):
            response = self.client.get(
                f"/api/appointments?{query}", headers={"Authorization": "Bearer synthetic"}
            )
        return response, cursor

    def list_schedule_month(self, query, *, rows=None, role="clinic_admin", doctor_id="doctor-1"):
        cursor = AppointmentCursor(rows if rows is not None else [])

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        user = {"id": "staff-1", "clinic_role": role, "clinic_staff_doctor_id": doctor_id}
        with patch.object(api, "authenticate_admin_request", return_value=(user, None)), patch.object(
            api, "get_connection", connection
        ):
            response = self.client.get(
                f"/api/schedules?{query}", headers={"Authorization": "Bearer synthetic"}
            )
        return response, cursor

    def test_month_page_reports_more_without_dropping_a_row(self):
        rows = [{"id": str(index)} for index in range(101)]
        response, cursor = self.list_month("month=2026-12&page=2", rows=rows)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(len(response.get_json()["appointments"]), 100)
        self.assertTrue(response.get_json()["has_more"])
        sql, params = cursor.calls[0]
        self.assertIn("a.preferred_date >= %s", sql)
        self.assertIn("a.preferred_date < %s", sql)
        self.assertIn("a.status in ('approved', 'confirmed', 'completed')", sql)
        self.assertIn("a.id asc limit %s offset %s", sql)
        self.assertEqual(params[-4:], (date(2026, 12, 1), date(2027, 1, 1), 101, 100))

    def test_last_page_has_no_more_rows(self):
        response, _ = self.list_month("month=2026-09&page=3", rows=[{"id": "last"}])
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(response.get_json()["appointments"], [{"id": "last"}])
        self.assertFalse(response.get_json()["has_more"])

    def test_doctor_scope_applies_to_each_calendar_page(self):
        response, cursor = self.list_month("month=2026-09", role="doctor")
        self.assertEqual(response.status_code, 200, response.get_json())
        sql, params = cursor.calls[0]
        self.assertIn("a.doctor_id = %s", sql)
        self.assertIn("doctor-1", params)

    def test_unlinked_doctor_cannot_load_calendar_appointments(self):
        response, cursor = self.list_month("month=2026-09", role="doctor", doctor_id=None)
        self.assertEqual(response.status_code, 403, response.get_json())
        self.assertEqual(response.get_json()["code"], "doctor_profile_required")
        self.assertEqual(cursor.calls, [])

    def test_invalid_month_or_page_is_rejected_without_database_access(self):
        for query in ("month=2026-00", "month=not-a-month", "month=9999-12", "month=2026-09&page=0", "month=2026-09&page=101", "page=2"):
            with self.subTest(query=query):
                response, cursor = self.list_month(query)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(cursor.calls, [])

    def test_public_lookup_cannot_request_calendar_month(self):
        response = self.client.get("/api/appointments?month=2026-09")
        self.assertEqual(response.status_code, 401)

    def test_schedule_month_pages_and_scopes_doctor(self):
        rows = [{"id": str(index)} for index in range(101)]
        response, cursor = self.list_schedule_month("month=2026-12&page=2", rows=rows, role="doctor")
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(len(response.get_json()["schedules"]), 100)
        self.assertTrue(response.get_json()["has_more"])
        sql, params = cursor.calls[0]
        self.assertIn("s.schedule_date >= %s", sql)
        self.assertIn("s.schedule_date < %s", sql)
        self.assertIn("s.doctor_id = %s", sql)
        self.assertIn("s.id asc limit %s offset %s", sql)
        self.assertEqual(params[-5:], (date(2026, 12, 1), date(2027, 1, 1), "doctor-1", 101, 100))

    def test_schedule_month_rejects_invalid_queries_and_unlinked_doctor(self):
        for query in ("month=2026-00", "month=9999-12", "month=2026-09&page=0",
                      "month=2026-09&page=101", "month=2026-09&archived=true"):
            with self.subTest(query=query):
                response, cursor = self.list_schedule_month(query)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(cursor.calls, [])
        response, cursor = self.list_schedule_month("month=2026-09", role="doctor", doctor_id=None)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(cursor.calls, [])

    def test_public_schedule_lookup_cannot_request_staff_month(self):
        response = self.client.get("/api/schedules?month=2026-09")
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
