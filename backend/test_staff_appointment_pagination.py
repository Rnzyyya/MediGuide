import unittest
from contextlib import contextmanager
from unittest.mock import patch

import app as api


class StaffPageCursor:
    def __init__(self, appointments, messages=None, documents=None):
        self.appointments = appointments
        self.messages = messages or []
        self.documents = documents or []
        self.calls = []
        self.result = None

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, query, params=()):
        sql = " ".join(query.split()).lower()
        self.calls.append((sql, params))
        if "from appointments a" in sql:
            self.result = self.appointments
        elif "from clinic_messages" in sql:
            self.result = self.messages
        elif "from appointment_documents" in sql:
            self.result = self.documents
        else:
            raise AssertionError(f"Unexpected query: {sql}")

    def fetchall(self):
        return self.result


class StaffAppointmentPaginationTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()

    def list_page(self, query, *, appointments=None, messages=None, documents=None, role="clinic_admin"):
        cursor = StaffPageCursor(appointments or [], messages, documents)

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        user = {"id": "staff-1", "clinic_role": role, "clinic_staff_doctor_id": "doctor-1"}
        with patch.object(api, "authenticate_admin_request", return_value=(user, None)), patch.object(
            api, "get_connection", connection
        ), patch.object(api, "signed_document_url", side_effect=lambda path: f"https://example.invalid/{path}"):
            response = self.client.get(
                f"/api/appointments?{query}", headers={"Authorization": "Bearer synthetic"}
            )
        return response, cursor

    def test_requests_filter_before_paging_and_return_only_visible_details(self):
        rows = [{"id": str(index)} for index in range(21)]
        messages = [{"id": "message-1", "appointment_id": "0", "message": "hello"}]
        documents = [{
            "id": "document-1", "appointment_id": "0", "document_type": "doctor_referral",
            "storage_path": "safe/path",
        }]
        response, cursor = self.list_page(
            "view=requests&page=2", appointments=rows,
            messages=messages, documents=documents,
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        body = response.get_json()
        self.assertEqual(len(body["appointments"]), 20)
        self.assertTrue(body["has_more"])
        self.assertEqual(body["messages"], messages)
        self.assertEqual(body["documents"][0]["signed_url"], "https://example.invalid/safe/path")
        self.assertNotIn("storage_path", body["documents"][0])
        sql, params = cursor.calls[0]
        self.assertIn("a.status in ('pending', 'declined', 'cancelled')", sql)
        self.assertIn("a.created_at desc, a.id desc", sql)
        self.assertEqual(params[-2:], (21, 20))
        self.assertEqual(cursor.calls[1][1][0], [str(index) for index in range(20)])
        self.assertEqual(cursor.calls[2][1][0], [str(index) for index in range(20)])

    def test_doctor_scope_and_status_filter_apply_to_appointments(self):
        response, cursor = self.list_page(
            "view=appointments&status=approved", appointments=[{"id": "appointment-1"}],
            role="doctor",
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertFalse(response.get_json()["has_more"])
        sql, params = cursor.calls[0]
        self.assertIn("a.status in ('approved', 'confirmed', 'completed')", sql)
        self.assertIn("a.status = %s", sql)
        self.assertIn("a.doctor_id = %s", sql)
        self.assertIn("order by (a.preferred_date < %s) asc", sql)
        self.assertIn("doctor-1", params)
        self.assertIn("approved", params)

    def test_empty_page_does_not_fetch_unrelated_messages_or_documents(self):
        response, cursor = self.list_page("view=appointments&page=4")
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(response.get_json()["messages"], [])
        self.assertEqual(response.get_json()["documents"], [])
        self.assertEqual(len(cursor.calls), 1)

    def test_invalid_view_combinations_and_pages_are_rejected(self):
        for query in (
            "view=other", "view=requests&page=0", "view=requests&page=1001",
            "view=requests&month=2026-09", "view=appointments&archived=true",
        ):
            with self.subTest(query=query):
                response, cursor = self.list_page(query)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(cursor.calls, [])

    def test_public_lookup_cannot_use_staff_view(self):
        response = self.client.get("/api/appointments?view=requests")
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
