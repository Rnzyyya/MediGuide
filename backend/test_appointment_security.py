import os
from io import BytesIO
import unittest
from contextlib import contextmanager
from datetime import datetime, time, timedelta
from unittest.mock import patch

import app as app_module


class EmptyCursor:
    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, *_args):
        raise AssertionError("Database query should not run without an access code")


class EmptyConnection:
    def cursor(self):
        return EmptyCursor()


@contextmanager
def empty_connection():
    yield EmptyConnection()


class AppointmentSecurityTests(unittest.TestCase):
    def setUp(self):
        self.client = app_module.app.test_client()

    def test_normalizes_philippine_mobile_numbers(self):
        self.assertEqual(
            app_module.normalize_contact_number("+63 917 123 4567"),
            "09171234567",
        )
        self.assertEqual(
            app_module.normalize_contact_number("639171234567"),
            "09171234567",
        )

    def test_rejects_invalid_mobile_number(self):
        with self.assertRaisesRegex(ValueError, "valid Philippine mobile number"):
            app_module.normalize_contact_number("12345")

    def test_preferred_time_must_be_inside_shift(self):
        schedule = {
            "schedule_date": app_module.clinic_today() + timedelta(days=1),
            "start_time": time(9, 0),
            "end_time": time(12, 0),
        }
        self.assertEqual(
            app_module.validate_shift_preferred_time(schedule, "10:30"),
            time(10, 30),
        )
        with self.assertRaisesRegex(ValueError, "within the doctor's shift"):
            app_module.validate_shift_preferred_time(schedule, "12:00")

    def test_preferred_time_accepts_manual_minutes(self):
        schedule = {
            "schedule_date": app_module.clinic_today() + timedelta(days=1),
            "start_time": time(9, 0),
            "end_time": time(12, 0),
        }
        self.assertEqual(app_module.validate_shift_preferred_time(schedule, "09:15"), time(9, 15))
        self.assertEqual(app_module.validate_shift_preferred_time(schedule, "10:17:00"), time(10, 17))

    def test_manual_time_preserves_shift_and_final_start_cutoff(self):
        schedule = {
            "schedule_date": app_module.clinic_today() + timedelta(days=1),
            "start_time": time(16), "end_time": time(23),
        }
        self.assertEqual(app_module.validate_shift_preferred_time(schedule, "16:15"), time(16, 15))
        self.assertEqual(app_module.validate_shift_preferred_time(schedule, "22:30"), time(22, 30))
        for value in ("15:59", "22:31", "23:00"):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "within the doctor's shift"):
                app_module.validate_shift_preferred_time(schedule, value)

    def test_manual_time_rejects_seconds_and_malformed_values_without_rounding(self):
        for value in ("16:15:01", "16:15:59", "16:15xyz", "16:15:000", "16:99", "24:00", "4:15 PM", [], {}):
            with self.subTest(value=value), self.assertRaises(ValueError):
                app_module.parse_preferred_appointment_time(value)
        self.assertEqual(app_module.parse_preferred_appointment_time(time(16, 17)), time(16, 17))

    def test_manual_time_still_must_be_in_the_future_in_manila(self):
        now = datetime(2026, 10, 28, 16, 15, tzinfo=app_module.CLINIC_TIMEZONE)
        schedule = {"schedule_date": now.date(), "start_time": time(16), "end_time": time(23)}
        with patch.object(app_module, "clinic_now", return_value=now):
            for value in ("16:00", "16:15"):
                with self.subTest(value=value), self.assertRaisesRegex(ValueError, "future"):
                    app_module.validate_shift_preferred_time(schedule, value)
            self.assertEqual(app_module.validate_shift_preferred_time(schedule, "16:16"), time(16, 16))

    def test_access_code_hash_is_case_insensitive_and_peppered(self):
        with patch.dict(os.environ, {"PATIENT_ACCESS_PEPPER": "test-only-pepper"}):
            first = app_module.hash_access_code("ABCD2345EFGH")
            second = app_module.hash_access_code("abcd2345efgh")
        self.assertEqual(first, second)
        self.assertNotEqual(first, "ABCD2345EFGH")

    def test_booking_requires_explicit_consent(self):
        response = self.client.post("/api/appointments", json={})
        self.assertEqual(response.status_code, 400)
        self.assertIn("Consent", response.get_json()["error"])

    def test_booking_rejects_invalid_contact_before_database_access(self):
        with patch.dict(os.environ, {"PATIENT_ACCESS_PEPPER": "test-only-pepper"}):
            response = self.client.post("/api/appointments", json={
                "schedule_id": "schedule-id",
                "preferred_time": "09:00:00",
                "patient_name": "Test Patient",
                "contact_number": "not-a-number",
                "concern": "Knee pain",
                "consent_to_data_processing": True,
            })
        self.assertEqual(response.status_code, 400)
        self.assertIn("Philippine mobile number", response.get_json()["error"])

    def test_booking_requires_first_and_last_name(self):
        with patch.dict(os.environ, {"PATIENT_ACCESS_PEPPER": "test-only-pepper"}):
            response = self.client.post("/api/appointments", json={
                "schedule_id": "schedule-id",
                "preferred_time": "09:00:00",
                "patient_name": "Renz",
                "contact_number": "09171234567",
                "concern": "Elbow pain",
                "consent_to_data_processing": True,
            })
        self.assertEqual(response.status_code, 400)
        self.assertIn("full name", response.get_json()["error"])

    def test_booking_requires_date_of_birth(self):
        with patch.dict(os.environ, {"PATIENT_ACCESS_PEPPER": "test-only-pepper"}):
            response = self.client.post("/api/appointments", json={
                "schedule_id": "schedule-id",
                "preferred_time": "09:00:00",
                "patient_name": "Test Patient",
                "contact_number": "09171234567",
                "concern": "Knee pain",
                "consultation_mode": "face_to_face",
                "appointment_type": "new",
                "consent_to_data_processing": True,
            })
        self.assertEqual(response.status_code, 400)
        self.assertIn("date of birth", response.get_json()["error"].lower())

    def test_doctor_appointment_access_requires_matching_assignment(self):
        class AssignmentCursor:
            def __init__(self, match):
                self.match = match
                self.params = None

            def execute(self, _query, params):
                self.params = params

            def fetchone(self):
                return {"exists": 1} if self.match else None

        doctor = {
            "clinic_role": "doctor",
            "clinic_staff_doctor_id": "doctor-123",
        }
        with app_module.app.app_context():
            matching_cursor = AssignmentCursor(True)
            self.assertIsNone(app_module.require_assigned_doctor_appointment(
                matching_cursor, doctor, "appointment-456"
            ))
            self.assertEqual(
                matching_cursor.params,
                ("appointment-456", "doctor-123"),
            )

            denied = app_module.require_assigned_doctor_appointment(
                AssignmentCursor(False), doctor, "appointment-789"
            )
            self.assertEqual(denied[1], 404)

    def test_doctor_appointment_access_requires_linked_profile(self):
        with app_module.app.app_context():
            denied = app_module.require_assigned_doctor_appointment(
                None,
                {"clinic_role": "doctor"},
                "appointment-789",
            )
        self.assertEqual(denied[1], 403)
        self.assertEqual(denied[0].get_json()["code"], "doctor_profile_required")

    def test_patient_lookup_requires_access_code(self):
        with patch.object(app_module, "get_connection", empty_connection):
            response = self.client.get(
                "/api/appointments?contact_number=09171234567"
            )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["code"], "patient_access_required")

    def test_patient_messages_require_access_code(self):
        with patch.object(app_module, "get_connection", empty_connection):
            response = self.client.get(
                "/api/clinic-messages?appointment_id=appointment-id"
            )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["code"], "patient_access_required")

    def test_patient_documents_require_access_code(self):
        with patch.object(app_module, "get_connection", empty_connection):
            response = self.client.get(
                "/api/appointment-documents?appointment_id=appointment-id"
            )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["code"], "patient_access_required")

    def test_document_upload_rejects_unsupported_file_type(self):
        response = self.client.post(
            "/api/appointments/appointment-id/documents",
            data={
                "document_type": "company_id",
                "file": (BytesIO(b"plain text"), "company.txt", "text/plain"),
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("JPG", response.get_json()["error"])

    def test_document_upload_requires_private_storage_configuration(self):
        with patch.dict(os.environ, {
            "SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_SERVICE_ROLE_KEY": "",
        }, clear=False):
            response = self.client.post(
                "/api/appointments/appointment-id/documents",
                data={
                    "document_type": "company_id",
                    "file": (BytesIO(b"not-a-real-image"), "company.jpg", "image/jpeg"),
                },
                content_type="multipart/form-data",
            )
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.get_json()["code"], "document_storage_unavailable")

    def test_self_pay_appointment_rejects_hmo_card_upload(self):
        class PaymentCursor:
            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return False

            def execute(self, query, _params):
                self.query = query

            def fetchone(self):
                return {"payment_type": "self_pay"}

        class PaymentConnection:
            def cursor(self):
                return PaymentCursor()

        @contextmanager
        def payment_connection():
            yield PaymentConnection()

        with patch.dict(os.environ, {
            "SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_SERVICE_ROLE_KEY": "test-only-key",
        }), patch.object(app_module, "get_connection", payment_connection), patch.object(
            app_module, "authorize_appointment_document_access",
            return_value=(None, None),
        ), patch.object(app_module.requests, "post") as storage_post:
            response = self.client.post(
                "/api/appointments/appointment-id/documents",
                data={
                    "document_type": "hmo_card_front",
                    "file": (BytesIO(b"not-a-real-image"), "front.jpg", "image/jpeg"),
                },
                content_type="multipart/form-data",
            )

        self.assertEqual(response.status_code, 400)
        self.assertIn("HMO appointment", response.get_json()["error"])
        storage_post.assert_not_called()

    def test_retention_cleanup_requires_admin_authentication(self):
        response = self.client.post("/api/privacy/retention-cleanup", json={})
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_retention_cleanup_requires_super_admin_role(self):
        for role in ["doctor", "secretary", "clinic_admin"]:
            with self.subTest(role=role):
                authenticated_user = ({"clinic_role": role}, None)
                with patch.object(
                    app_module,
                    "authenticate_admin_request",
                    return_value=authenticated_user,
                ):
                    response = self.client.post("/api/privacy/retention-cleanup", json={})
                self.assertEqual(response.status_code, 403)
                self.assertEqual(response.get_json()["code"], "super_admin_required")

    def test_non_managers_cannot_manage_doctors_or_availability(self):
        protected_requests = [
            ("get", "/api/doctors/candidates", None),
            ("post", "/api/doctors", {}),
            ("patch", "/api/doctors/test-id", {}),
            ("post", "/api/doctors/test-id/archive", {}),
            ("post", "/api/doctors/test-id/restore", {}),
            ("post", "/api/schedules", {}),
            ("patch", "/api/schedules/test-id", {}),
            ("post", "/api/schedules/test-id/archive", {}),
            ("post", "/api/schedules/test-id/restore", {}),
        ]
        for role in ["doctor", "secretary"]:
            for method, path, payload in protected_requests:
                with self.subTest(role=role, method=method, path=path):
                    authenticated_user = ({"clinic_role": role}, None)
                    with patch.object(
                        app_module,
                        "authenticate_admin_request",
                        return_value=authenticated_user,
                    ):
                        response = getattr(self.client, method)(path, json=payload)
                    self.assertEqual(response.status_code, 403)
                    self.assertEqual(response.get_json()["code"], "clinic_manager_required")

    def test_non_managers_cannot_read_archived_doctors_or_availability(self):
        for role in ["doctor", "secretary"]:
            for path in [
                "/api/doctors?archived=true",
                "/api/schedules?archived=true",
            ]:
                with self.subTest(role=role, path=path):
                    authenticated_user = ({"clinic_role": role}, None)
                    with patch.object(
                        app_module,
                        "authenticate_admin_request",
                        return_value=authenticated_user,
                    ):
                        response = self.client.get(path)
                    self.assertEqual(response.status_code, 403)
                    self.assertEqual(response.get_json()["code"], "clinic_manager_required")

    def test_clinic_admin_reaches_management_input_validation(self):
        authenticated_user = ({"clinic_role": "clinic_admin"}, None)
        with patch.object(
            app_module,
            "authenticate_admin_request",
            return_value=authenticated_user,
        ):
            doctor_response = self.client.post("/api/doctors", json={})
            schedule_response = self.client.post("/api/schedules", json={})
        self.assertEqual(doctor_response.status_code, 400)
        self.assertIn("approved doctor account", doctor_response.get_json()["error"])
        self.assertEqual(schedule_response.status_code, 400)
        self.assertIn("Missing required fields", schedule_response.get_json()["error"])

    def test_archive_operations_require_admin_authentication(self):
        protected_paths = [
            "/api/appointments/test-id/archive",
            "/api/appointments/test-id/restore",
            "/api/doctors/test-id/archive",
            "/api/doctors/test-id/restore",
            "/api/schedules/test-id/archive",
            "/api/schedules/test-id/restore",
        ]
        for path in protected_paths:
            with self.subTest(path=path):
                response = self.client.post(path, json={})
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_archived_collections_require_admin_authentication(self):
        for path in [
            "/api/appointments?archived=true",
            "/api/doctors?archived=true",
            "/api/schedules?archived=true",
        ]:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_permanent_delete_requires_super_admin_authentication(self):
        for path in [
            "/api/patients/test-id",
            "/api/appointments/test-id",
            "/api/doctors/test-id",
            "/api/schedules/test-id",
        ]:
            with self.subTest(path=path):
                response = self.client.delete(path)
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_clinic_admin_cannot_permanently_delete_archived_data(self):
        clinic_admin = ({"clinic_role": "clinic_admin"}, None)
        with patch.object(app_module, "authenticate_admin_request", return_value=clinic_admin):
            response = self.client.delete("/api/appointments/test-id")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["code"], "super_admin_required")

    def test_audit_logs_require_admin_authentication(self):
        response = self.client.get("/api/audit-logs")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_audit_logs_require_super_admin_role(self):
        clinic_admin = ({"clinic_role": "clinic_admin"}, None)
        with patch.object(app_module, "authenticate_admin_request", return_value=clinic_admin):
            response = self.client.get("/api/audit-logs")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["code"], "super_admin_required")

    def test_sensitive_api_responses_include_security_headers(self):
        response = self.client.get("/api/admin/session")
        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(response.headers["X-Frame-Options"], "DENY")
        self.assertEqual(response.headers["Strict-Transport-Security"], "max-age=31536000")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertIn("frame-ancestors 'none'", response.headers["Content-Security-Policy"])
        self.assertIn("form-action 'none'", response.headers["Content-Security-Policy"])

    def test_chat_preflight_includes_security_headers(self):
        response = self.client.options("/api/chat")
        self.assertEqual(response.headers["Strict-Transport-Security"], "max-age=31536000")
        self.assertIn("form-action 'none'", response.headers["Content-Security-Policy"])

    def test_protected_api_does_not_allow_arbitrary_cross_origin_reads(self):
        response = self.client.get(
            "/api/admin/session",
            headers={"Origin": "https://attacker.example"},
        )
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("Access-Control-Allow-Origin", response.headers)

    def test_chat_rejects_malformed_or_oversized_input(self):
        cases = [
            ({"message": ["knee pain"]}, "'message' must be text"),
            ({"message": "knee pain", "state": []}, "'state' must be an object"),
            ({"message": "x" * 1001}, "1000 characters or fewer"),
        ]
        for payload, expected_error in cases:
            with self.subTest(payload_type=type(payload["message"]).__name__):
                response = self.client.post("/api/chat", json=payload)
                self.assertEqual(response.status_code, 400)
                self.assertIn(expected_error, response.get_json()["error"])

    def test_patient_records_require_admin_authentication(self):
        protected_requests = [
            ("get", "/api/patients"),
            ("get", "/api/patients/test-id"),
            ("post", "/api/patients"),
            ("patch", "/api/patients/test-id"),
            ("post", "/api/patients/test-id/archive"),
            ("post", "/api/patients/test-id/encounters"),
            ("patch", "/api/encounters/test-id"),
            ("post", "/api/patients/test-id/documents"),
            ("patch", "/api/documents/test-id"),
        ]
        for method, path in protected_requests:
            with self.subTest(method=method, path=path):
                response = getattr(self.client, method)(path, json={})
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_staff_management_requires_admin_authentication(self):
        for method, path in [
            ("get", "/api/staff"),
            ("patch", "/api/staff/test-id"),
            ("post", "/api/staff/test-id/archive"),
            ("get", "/api/staff/requests"),
            ("post", "/api/staff/requests/test-id/approve"),
            ("post", "/api/staff/requests/test-id/decline"),
        ]:
            with self.subTest(method=method, path=path):
                response = getattr(self.client, method)(path, json={})
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_doctor_candidates_require_admin_authentication(self):
        response = self.client.get("/api/doctors/candidates")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["code"], "admin_auth_required")

    def test_direct_staff_creation_is_disabled(self):
        response = self.client.post("/api/staff", json={})
        self.assertEqual(response.status_code, 405)

    def test_staff_onboarding_requires_invitation_authentication(self):
        response = self.client.post("/api/staff/onboarding", json={"full_name": "Test Staff"})
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json()["code"], "auth_required")

    def test_staff_onboarding_reuses_existing_email_request(self):
        class StaffRequestCursor:
            def __init__(self):
                self.calls = []
                self.results = [
                    None,
                    {"user_id": "old-user-id"},
                    {
                        "user_id": "new-user-id",
                        "email": "doctor@example.com",
                        "full_name": "Test Doctor",
                        "status": "pending",
                        "requested_at": None,
                    },
                ]

            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return False

            def execute(self, query, params=()):
                self.calls.append((query, params))

            def fetchone(self):
                return self.results.pop(0)

        class StaffRequestConnection:
            def __init__(self):
                self.cursor_instance = StaffRequestCursor()

            def cursor(self):
                return self.cursor_instance

        connection = StaffRequestConnection()

        @contextmanager
        def staff_request_connection():
            yield connection

        user = {"id": "new-user-id", "email": "doctor@example.com"}
        with patch.object(app_module, "authenticate_supabase_user_request", return_value=(user, None)):
            with patch.object(app_module, "get_connection", staff_request_connection):
                response = self.client.post("/api/staff/onboarding", json={"full_name": "Test Doctor"})

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["request"]["user_id"], "new-user-id")
        update_call = connection.cursor_instance.calls[2]
        self.assertIn("update clinic_staff_requests", update_call[0])
        self.assertEqual(update_call[1][3], "old-user-id")

    def test_cors_allows_patient_access_code_header(self):
        response = self.client.options(
            "/api/appointments",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "X-Appointment-Access-Code",
            },
        )
        allowed_headers = response.headers.get("Access-Control-Allow-Headers", "")
        self.assertIn("X-Appointment-Access-Code", allowed_headers)


if __name__ == "__main__":
    unittest.main()
