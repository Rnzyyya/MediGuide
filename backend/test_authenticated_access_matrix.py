"""Direct API authorization matrix with synthetic Auth and staff-directory identities."""

import io
import unittest
from contextlib import contextmanager
from unittest.mock import Mock, patch

import app as api
from auth_test_support import synthetic_access_token, verified_totp


IDENTITIES = {
    "doctor-a-token": ("staff-a", "doctor", "doctor-a"),
    "doctor-b-token": ("staff-b", "doctor", "doctor-b"),
    "secretary-token": ("staff-s", "secretary", None),
    "clinic-admin-token": ("staff-c", "clinic_admin", None),
    "super-admin-token": ("staff-root", "super_admin", None),
}


class SyntheticCursor:
    def __init__(self, allow_lists=False):
        self.calls = []
        self.result = None
        self.allow_lists = allow_lists

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def execute(self, sql, params=()):
        query = " ".join(sql.split()).lower()
        self.calls.append((query, params))
        if "from clinic_staff where user_id = %s" in query:
            identity = next((item for item in IDENTITIES.values() if item[0] == params[0]), None)
            self.result = ({
                "user_id": identity[0],
                "email": f"{identity[0]}@example.invalid",
                "full_name": f"Synthetic {identity[0]}",
                "doctor_id": identity[2],
                "role": identity[1],
                "is_active": True,
            } if identity else None)
        elif "from clinic_staff_requests where user_id = %s" in query:
            self.result = None
        elif query.startswith("select 1 from appointments") or query.startswith("select 1 from patient_encounters") or query.startswith("select 1 from patient_documents"):
            self.result = None
        elif "from clinic_staff s" in query and "s.role = 'doctor'" in query:
            self.result = []
        elif self.allow_lists and query.startswith("select count(*) as total from patient_profiles p"):
            self.result = {"total": 0}
        elif self.allow_lists and query.startswith("select"):
            self.result = []
        else:
            raise AssertionError(f"Unexpected data query: {query}")

    def fetchone(self):
        return self.result

    def fetchall(self):
        return self.result


class AuthenticatedAccessMatrixTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()

    def call(self, token, method, path, data=None, allow_lists=False, multipart=False):
        cursor = SyntheticCursor(allow_lists=allow_lists)

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        def auth_response(url, headers, timeout):
            self.assertEqual(url, "https://auth.example.invalid/auth/v1/user")
            self.assertEqual(timeout, 8)
            token_value = headers["Authorization"].removeprefix("Bearer ")
            identity = next((value for value in IDENTITIES.values() if synthetic_access_token(value[0]) == token_value), None)
            if token_value == "unregistered-token":
                identity = ("staff-x", "super_admin", None)
            if not identity:
                return Mock(status_code=401)
            # Deliberately claim super-admin in Auth metadata for every role.
            return Mock(status_code=200, json=lambda: {
                "id": identity[0],
                "email": f"{identity[0]}@example.invalid",
                "app_metadata": {"role": "super_admin"},
                "factors": [verified_totp()],
            })

        bearer = synthetic_access_token(IDENTITIES[token][0]) if token in IDENTITIES else token
        headers = {"Authorization": f"Bearer {bearer}"} if token else {}
        with patch.object(api, "supabase_auth_config", return_value=("https://auth.example.invalid", "synthetic-key")), \
             patch.object(api, "supabase_storage_config", return_value=("https://storage.example.invalid", "synthetic-service-key")), \
             patch.object(api, "admin_email_allowlist", return_value=set()), \
             patch.object(api.requests, "get", side_effect=auth_response), \
             patch.object(api, "get_connection", connection):
            request_data = {"method": method, "headers": headers}
            if multipart:
                request_data.update(data=data, content_type="multipart/form-data")
            else:
                request_data["json"] = data
            response = self.client.open(path, **request_data)
        return response, cursor.calls

    def test_authoritative_staff_role_overrides_forged_metadata(self):
        for token, (staff_id, role, _) in IDENTITIES.items():
            with self.subTest(token=token):
                response, calls = self.call(token, "GET", "/api/admin/session")
                self.assertEqual(response.status_code, 200, response.get_json())
                self.assertEqual(response.get_json()["user"]["role"], role)
                self.assertEqual(response.get_json()["user"]["id"], staff_id)
                self.assertEqual(len(calls), 1)

    def test_missing_or_invalid_session_cannot_enter_staff_api(self):
        for token, status, code in [
            (None, 401, "admin_auth_required"),
            ("invalid-token", 401, "admin_auth_invalid"),
        ]:
            for path in ("/api/staff", "/api/staff?archived=true&page=2"):
                with self.subTest(token=token, path=path):
                    response, calls = self.call(token, "GET", path)
                    self.assertEqual(response.status_code, status, response.get_json())
                    self.assertEqual(response.get_json()["code"], code)
                    self.assertEqual(calls, [])

    def test_valid_auth_user_without_staff_approval_cannot_use_claimed_role(self):
        response, calls = self.call("unregistered-token", "GET", "/api/staff")
        self.assertEqual(response.status_code, 403, response.get_json())
        self.assertEqual(response.get_json()["code"], "admin_forbidden")
        self.assertEqual(len(calls), 2)

    def test_doctor_and_secretary_cannot_call_clinic_manager_apis(self):
        routes = [
            ("GET", "/api/doctors/candidates", None),
            ("GET", "/api/doctors?archived=true", None),
            ("GET", "/api/doctors?archived=true&page=2", None),
            ("POST", "/api/doctors", {}),
            ("PATCH", "/api/doctors/doctor-b", {}),
            ("POST", "/api/doctors/doctor-b/archive", {}),
            ("POST", "/api/doctors/doctor-b/restore", {}),
            ("GET", "/api/schedules?archived=true", None),
            ("GET", "/api/schedules?archived=true&page=2", None),
            ("POST", "/api/schedules", {}),
            ("PATCH", "/api/schedules/schedule-b", {}),
            ("POST", "/api/schedules/schedule-b/archive", {}),
            ("POST", "/api/schedules/schedule-b/restore", {}),
        ]
        for token in ("doctor-a-token", "secretary-token"):
            for method, path, data in routes:
                with self.subTest(token=token, method=method, path=path):
                    response, calls = self.call(token, method, path, data)
                    self.assertEqual(response.status_code, 403, response.get_json())
                    self.assertEqual(response.get_json()["code"], "clinic_manager_required")
                    self.assertEqual(len(calls), 1)

    def test_only_super_admin_can_call_staff_audit_delete_and_cleanup_apis(self):
        routes = [
            ("GET", "/api/staff", None),
            ("GET", "/api/staff?archived=true&page=2", None),
            ("GET", "/api/staff/requests", None),
            ("POST", "/api/staff/requests/staff-b/approve", {"role": "doctor"}),
            ("POST", "/api/staff/requests/staff-b/decline", {}),
            ("PATCH", "/api/staff/staff-b", {"role": "doctor"}),
            ("POST", "/api/staff/staff-b/archive", {}),
            ("POST", "/api/staff/staff-b/restore", {}),
            ("GET", "/api/audit-logs", None),
            ("GET", "/api/chat-feedback/summary", None),
            ("POST", "/api/privacy/retention-cleanup", {}),
            ("DELETE", "/api/doctors/doctor-b", None),
            ("DELETE", "/api/schedules/schedule-b", None),
            ("DELETE", "/api/patients/patient-b", None),
            ("DELETE", "/api/appointments/appointment-b", None),
        ]
        for token in (token for token in IDENTITIES if token != "super-admin-token"):
            for method, path, data in routes:
                with self.subTest(token=token, method=method, path=path):
                    response, calls = self.call(token, method, path, data)
                    self.assertEqual(response.status_code, 403, response.get_json())
                    self.assertEqual(response.get_json()["code"], "super_admin_required")
                    self.assertEqual(len(calls), 1)

    def test_cross_doctor_ids_are_hidden_before_data_access(self):
        routes = [
            ("GET", "/api/patients/patient-{other}", None),
            ("PATCH", "/api/patients/patient-{other}", {"full_name": "Synthetic Patient"}),
            ("POST", "/api/patients/patient-{other}/encounters", {}),
            ("POST", "/api/patients/patient-{other}/documents", {
                "title": "Synthetic", "file_url": "https://example.invalid/synthetic.pdf",
            }),
            ("PATCH", "/api/encounters/encounter-{other}", {"diagnosis": "Synthetic"}),
            ("POST", "/api/encounters/encounter-{other}/amendments", {"reason": "Correction", "amendment": "Synthetic"}),
            ("POST", "/api/encounters/encounter-{other}/archive", {}),
            ("POST", "/api/encounters/encounter-{other}/restore", {}),
            ("PATCH", "/api/documents/document-{other}", {"title": "Synthetic"}),
            ("POST", "/api/documents/document-{other}/archive", {}),
            ("POST", "/api/documents/document-{other}/restore", {}),
            ("POST", "/api/appointments/appointment-{other}/archive", {}),
            ("POST", "/api/appointments/appointment-{other}/restore", {}),
            ("PATCH", "/api/appointments/appointment-{other}", {"status": "approved"}),
            ("GET", "/api/clinic-messages?appointment_id=appointment-{other}", None),
            ("POST", "/api/clinic-messages", {"sender": "clinic", "appointment_id": "appointment-{other}", "message": "Synthetic"}),
            ("GET", "/api/appointment-documents?appointment_id=appointment-{other}", None),
        ]
        for doctor, other in (("a", "b"), ("b", "a")):
            for method, path, body in routes:
                path = path.replace("{other}", other)
                data = {key: value.replace("{other}", other) if isinstance(value, str) else value
                        for key, value in (body or {}).items()} if body is not None else None
                with self.subTest(doctor=doctor, method=method, path=path):
                    response, calls = self.call(f"doctor-{doctor}-token", method, path, data)
                    self.assertEqual(response.status_code, 404, response.get_json())
                    self.assertEqual(len(calls), 2, calls)
                    self.assertIn(f"doctor-{doctor}", calls[1][1])
                    self.assertTrue(calls[1][0].startswith("select 1"), calls[1][0])

    def test_cross_doctor_private_upload_is_hidden_before_storage_access(self):
        for doctor, other in (("a", "b"), ("b", "a")):
            with self.subTest(doctor=doctor):
                response, calls = self.call(
                    f"doctor-{doctor}-token",
                    "POST",
                    f"/api/appointments/appointment-{other}/documents",
                    {
                        "document_type": "doctor_referral",
                        "file": (io.BytesIO(b"synthetic-image"), "synthetic.png"),
                    },
                    multipart=True,
                )
                self.assertEqual(response.status_code, 404, response.get_json())
                self.assertEqual(len(calls), 2, calls)
                self.assertIn(f"doctor-{doctor}", calls[1][1])
                self.assertTrue(calls[1][0].startswith("select 1 from appointments"))

    def test_secretary_can_register_demographics_but_not_clinical_notes(self):
        denied, calls = self.call("doctor-a-token", "POST", "/api/patients", {})
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(len(calls), 1)

        allowed, calls = self.call("secretary-token", "POST", "/api/patients", {})
        self.assertEqual(allowed.status_code, 400, allowed.get_json())
        self.assertEqual(len(calls), 1)

        blocked, calls = self.call("secretary-token", "POST", "/api/patients", {"clinical_notes": "Synthetic"})
        self.assertEqual(blocked.status_code, 403, blocked.get_json())
        self.assertEqual(blocked.get_json()["code"], "clinical_write_forbidden")
        self.assertEqual(len(calls), 1)

    def test_clinic_admin_can_enter_manager_routes(self):
        response, calls = self.call("clinic-admin-token", "GET", "/api/doctors/candidates")
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(response.get_json(), {"candidates": []})
        self.assertEqual(len(calls), 2)

        response, calls = self.call("clinic-admin-token", "POST", "/api/schedules", {})
        self.assertEqual(response.status_code, 400, response.get_json())
        self.assertEqual(len(calls), 1)

    def test_super_admin_can_page_each_archived_collection(self):
        for path, key in (
            ("/api/staff?archived=true&page=2", "staff"),
            ("/api/doctors?archived=true&page=2", "doctors"),
            ("/api/schedules?archived=true&page=2", "schedules"),
            ("/api/appointments?archived=true&page=2", "appointments"),
            ("/api/patients?archived=true&page=2", "patients"),
        ):
            with self.subTest(path=path):
                response, calls = self.call("super-admin-token", "GET", path, allow_lists=True)
                self.assertEqual(response.status_code, 200, response.get_json())
                self.assertIn(key, response.get_json())
                self.assertGreaterEqual(len(calls), 2)

    def test_bulk_views_bind_doctor_id_to_every_data_query(self):
        routes = [
            ("/api/appointments", "a.doctor_id = %s"),
            ("/api/appointments?month=2026-09&page=2", "a.doctor_id = %s"),
            ("/api/appointments?archived=true", "a.doctor_id = %s"),
            ("/api/appointments?archived=true&page=2", "a.doctor_id = %s"),
            ("/api/appointments?view=requests&page=2", "a.doctor_id = %s"),
            ("/api/appointments?view=appointments&page=2", "a.doctor_id = %s"),
            ("/api/schedules?month=2026-09&page=2", "s.doctor_id = %s"),
            ("/api/schedules?month=2026-09&doctor_id=doctor-b&page=2", "s.doctor_id = %s"),
            ("/api/patients?search=synthetic", "owned.doctor_id = %s"),
            ("/api/patients?archived=true&page=2", "owned.doctor_id = %s"),
            ("/api/clinic-messages", "a.doctor_id = %s"),
            ("/api/appointment-documents", "a.doctor_id = %s"),
        ]
        for doctor in ("a", "b"):
            for path, filter_sql in routes:
                with self.subTest(doctor=doctor, path=path):
                    response, calls = self.call(f"doctor-{doctor}-token", "GET", path, allow_lists=True)
                    self.assertEqual(response.status_code, 200, response.get_json())
                    for sql, params in calls[1:]:
                        self.assertIn(filter_sql, sql)
                        self.assertIn(f"doctor-{doctor}", params)

    def test_doctor_cannot_replace_own_calendar_scope_with_query_filter(self):
        response, calls = self.call(
            "doctor-a-token", "GET",
            "/api/schedules?month=2026-09&doctor_id=doctor-b&page=2",
            allow_lists=True,
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        sql, params = calls[1]
        self.assertEqual(sql.count("s.doctor_id = %s"), 2)
        self.assertIn(" and s.doctor_id = %s", sql)
        self.assertEqual(params.count("doctor-a"), 1)
        self.assertEqual(params.count("doctor-b"), 1)


if __name__ == "__main__":
    unittest.main()
