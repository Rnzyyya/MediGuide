"""Archive paging and role checks with synthetic database results."""
import unittest

import app as api
from test_record_access import Cursor, RecordAccessTests


class ArchivePaginationTests(unittest.TestCase):
    call = RecordAccessTests.call

    def setUp(self):
        self.client = api.app.test_client()

    def test_appointments_page_before_details_and_keep_doctor_scope(self):
        cursor = Cursor(lists=[[{"id": str(index)} for index in range(21)]])
        response = self.call("GET", "/api/appointments?archived=true&page=2", cursor)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(len(response.get_json()["appointments"]), 20)
        self.assertTrue(response.get_json()["has_more"])
        self.assertEqual(len(cursor.calls), 1)
        sql, params = cursor.calls[0]
        self.assertIn("a.archived_at is not null", sql)
        self.assertIn("a.doctor_id = %s", sql)
        self.assertIn("order by a.archived_at desc, a.id desc limit %s offset %s", sql)
        self.assertEqual(params[-2:], (21, 20))

    def test_doctors_and_schedules_archive_pages(self):
        for path, key, order in (
            ("/api/doctors", "doctors", "order by d.id, d.name asc limit %s offset %s"),
            ("/api/schedules", "schedules", "order by s.archived_at desc, s.id desc limit %s offset %s"),
        ):
            with self.subTest(path=path):
                cursor = Cursor(lists=[[{"id": str(index)} for index in range(21)]])
                response = self.call("GET", f"{path}?archived=true&page=3", cursor,
                                     {"clinic_role": "clinic_admin"})
                self.assertEqual(response.status_code, 200, response.get_json())
                self.assertEqual(len(response.get_json()[key]), 20)
                self.assertTrue(response.get_json()["has_more"])
                self.assertIn(order, cursor.calls[0][0])
                self.assertEqual(cursor.calls[0][1][-2:], (21, 40))

    def test_staff_archive_page_stays_super_admin_only(self):
        cursor = Cursor(lists=[[{"user_id": str(index)} for index in range(21)]])
        response = self.call("GET", "/api/staff?archived=true&page=2", cursor,
                             {"clinic_role": "super_admin"})
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(len(response.get_json()["staff"]), 20)
        self.assertTrue(response.get_json()["has_more"])
        self.assertEqual(cursor.calls[0][1], (True, 21, 20))
        self.assertIn("s.user_id", cursor.calls[0][0])

        denied = Cursor()
        response = self.call("GET", "/api/staff?archived=true&page=2", denied,
                             {"clinic_role": "clinic_admin"})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(denied.calls, [])

    def test_patient_pages_use_stable_name_order(self):
        cursor = Cursor(results=[{"total": 40}], lists=[[{"id": "patient-2", "full_name": "Same Name"}]])
        response = self.call("GET", "/api/patients?page=2", cursor,
                             {"clinic_role": "clinic_admin"})
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(response.get_json()["pagination"]["page"], 2)
        self.assertEqual(response.get_json()["pagination"]["pages"], 2)
        self.assertIn("order by p.full_name asc, p.id asc", cursor.calls[1][0])
        self.assertEqual(cursor.calls[1][1][-2:], (20, 20))

    def test_invalid_pages_and_archive_roles_stop_before_database(self):
        for path in (
            "/api/appointments?archived=true&page=0",
            "/api/doctors?archived=true&page=1001",
            "/api/schedules?archived=true&page=bad",
            "/api/staff?archived=true&page=0",
            "/api/patients?page=0",
        ):
            with self.subTest(path=path):
                cursor = Cursor()
                response = self.call("GET", path, cursor, {"clinic_role": "super_admin"})
                self.assertEqual(response.status_code, 400)
                self.assertEqual(cursor.calls, [])
        for path in ("/api/doctors?archived=true&page=2", "/api/schedules?archived=true&page=2"):
            with self.subTest(path=path):
                cursor = Cursor()
                response = self.call("GET", path, cursor, {"clinic_role": "doctor"})
                self.assertEqual(response.status_code, 403)
                self.assertEqual(cursor.calls, [])


if __name__ == "__main__":
    unittest.main()
