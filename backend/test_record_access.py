"""Synthetic API authorization tests. No database or Supabase network calls."""
import unittest
from contextlib import contextmanager
from unittest.mock import Mock, patch

import app as api


DOCTOR = {"id": "staff-a", "clinic_role": "doctor", "clinic_staff_doctor_id": "doctor-a"}
SECRETARY = {"id": "staff-s", "clinic_role": "secretary"}


class Cursor:
    def __init__(self, results=(), lists=()):
        self.results = list(results)
        self.lists = list(lists)
        self.calls = []

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def execute(self, sql, params=()):
        self.calls.append((" ".join(sql.split()), params))

    def fetchone(self):
        if not self.results:
            raise AssertionError("Unexpected query result requested")
        return self.results.pop(0)

    def fetchall(self):
        return self.lists.pop(0) if self.lists else []


class RecordAccessTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()

    def call(self, method, path, cursor=None, user=None, data=None):
        cursor = cursor or Cursor()

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        with patch.object(api, "authenticate_admin_request", return_value=(user or DOCTOR, None)), \
             patch.object(api, "get_connection", connection):
            return self.client.open(path, method=method, json=data or {}, headers={"Authorization": "Bearer synthetic"})

    def test_cross_doctor_record_routes_stop_before_read_or_write(self):
        routes = [
            ("GET", "/api/patients/patient-b", {}),
            ("PATCH", "/api/patients/patient-b", {"full_name": "Synthetic Patient"}),
            ("POST", "/api/patients/patient-b/encounters", {}),
            ("PATCH", "/api/encounters/encounter-b", {"diagnosis": "Synthetic"}),
            ("POST", "/api/encounters/encounter-b/amendments", {"reason": "Correction", "amendment": "Synthetic amendment"}),
            ("POST", "/api/encounters/encounter-b/archive", {}),
            ("POST", "/api/encounters/encounter-b/restore", {}),
            ("POST", "/api/patients/patient-b/documents", {"title": "Synthetic", "file_url": "https://example.com/test.pdf"}),
            ("PATCH", "/api/documents/document-b", {"title": "Synthetic"}),
            ("POST", "/api/documents/document-b/archive", {}),
            ("POST", "/api/documents/document-b/restore", {}),
            ("POST", "/api/appointments/appointment-b/archive", {}),
            ("POST", "/api/appointments/appointment-b/restore", {}),
            ("GET", "/api/clinic-messages?appointment_id=appointment-b", {}),
            ("POST", "/api/clinic-messages", {"sender": "clinic", "appointment_id": "appointment-b", "message": "Synthetic"}),
            ("PATCH", "/api/appointments/appointment-b", {"status": "approved"}),
            ("GET", "/api/appointment-documents?appointment_id=appointment-b", {}),
        ]
        for method, path, data in routes:
            with self.subTest(path=path, method=method):
                cursor = Cursor([None])
                result = self.call(method, path, cursor, data=data)
                self.assertEqual(result.status_code, 404, result.get_json())
                self.assertEqual(len(cursor.calls), 1)
                self.assertIn("doctor-a", cursor.calls[0][1])
                self.assertTrue(cursor.calls[0][0].startswith("select 1"))

    def test_unlinked_doctor_denied_before_query(self):
        for path in ["/api/patients", "/api/patients/patient-a", "/api/clinic-messages"]:
            with self.subTest(path=path):
                cursor = Cursor()
                response = self.call("GET", path, cursor, {"clinic_role": "doctor"})
                self.assertEqual(response.status_code, 403)
                self.assertEqual(cursor.calls, [])

    def test_doctor_cannot_register_or_archive_shared_profile(self):
        for path in ["/api/patients", "/api/patients/patient-a/archive", "/api/patients/patient-a/restore"]:
            with self.subTest(path=path):
                cursor = Cursor()
                response = self.call("POST", path, cursor)
                self.assertEqual(response.status_code, 403)
                self.assertEqual(cursor.calls, [])

    def test_doctor_cannot_reassign_encounter(self):
        for method, path in [("POST", "/api/patients/patient-a/encounters"), ("PATCH", "/api/encounters/encounter-a")]:
            for doctor_id in ["doctor-b", None, ""]:
                with self.subTest(path=path, doctor_id=doctor_id):
                    cursor = Cursor()
                    response = self.call(method, path, cursor, data={"doctor_id": doctor_id})
                    self.assertEqual(response.status_code, 403)
                    self.assertEqual(cursor.calls, [])

    def test_directory_filters_count_search_and_visit_metadata(self):
        for query in ["", "?search=Synthetic", "?archived=true"]:
            cursor = Cursor([{"total": 0}])
            response = self.call("GET", "/api/patients" + query, cursor)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.get_json()["pagination"]["total"], 0)
            for sql, params in cursor.calls:
                self.assertIn("owned.doctor_id = %s", sql)
                self.assertIn("doctor-a", params)
            self.assertIn("a.doctor_id = %s::uuid", cursor.calls[1][0])

    def test_assigned_patient_detail_scopes_every_child_collection(self):
        cursor = Cursor([{"exists": 1}, {"id": "patient-a", "full_name": "Synthetic"}])
        response = self.call("GET", "/api/patients/patient-a", cursor)
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(len(cursor.calls), 8)
        for sql, params in cursor.calls[2:]:
            self.assertIn("doctor_id = %s::uuid", sql)
            self.assertEqual(params, ("patient-a", "doctor-a", "doctor-a"))

    def test_clinic_roles_keep_patient_directory_access(self):
        for role in ["secretary", "clinic_admin", "super_admin"]:
            cursor = Cursor([{"total": 0}])
            response = self.call("GET", "/api/patients", cursor, {"clinic_role": role})
            self.assertEqual(response.status_code, 200)
            self.assertNotIn("owned.doctor_id", cursor.calls[0][0])

    def test_cross_patient_appointment_link_rejected_even_for_admin(self):
        for role in ["doctor", "clinic_admin"]:
            with api.app.test_request_context():
                api.g.admin_user = {**DOCTOR, "clinic_role": role}
                cursor = Cursor([None])
                response = api.validate_record_links(cursor, {"appointment_id": "appointment-b"}, "patient-a", encounter=True)
                self.assertEqual(response[1], 404)
                self.assertEqual(cursor.calls[0][1], ("appointment-b", "patient-a"))

    def test_doctor_document_requires_own_same_patient_encounter(self):
        with api.app.test_request_context():
            api.g.admin_user = DOCTOR
            self.assertEqual(api.validate_record_links(Cursor(), {}, "patient-a")[1], 400)
            for match in [None, {"doctor_id": "doctor-b"}]:
                cursor = Cursor([match])
                response = api.validate_record_links(cursor, {"encounter_id": "encounter-b"}, "patient-a")
                self.assertEqual(response[1], 404)
                self.assertEqual(cursor.calls[0][1], ("encounter-b", "patient-a"))
            self.assertIsNone(api.validate_record_links(Cursor([{"doctor_id": "doctor-a"}]), {"encounter_id": "encounter-a"}, "patient-a"))

    def test_create_encounter_binds_authenticated_doctor(self):
        cursor = Cursor([{"exists": 1}, {"exists": 1}, {"id": "encounter-a"}])
        response = self.call("POST", "/api/patients/patient-a/encounters", cursor)
        self.assertEqual(response.status_code, 201, response.get_json())
        insert = next(params for sql, params in cursor.calls if sql.startswith("insert into patient_encounters"))
        self.assertEqual(insert[:3], ("patient-a", None, "doctor-a"))

    def test_document_relink_api_rejects_cross_patient_target(self):
        cursor = Cursor([{"exists": 1}, {"patient_id": "patient-a", "status": "draft"}, None])
        response = self.call("PATCH", "/api/documents/document-a", cursor, data={"encounter_id": "encounter-b"})
        self.assertEqual(response.status_code, 404)
        self.assertFalse(any(sql.startswith("update") for sql, _ in cursor.calls))

    def test_encounter_relink_api_rejects_cross_patient_target(self):
        cursor = Cursor([{"exists": 1}, {"patient_id": "patient-a", "status": "draft"}, None])
        response = self.call("PATCH", "/api/encounters/encounter-a", cursor, data={"appointment_id": "appointment-b"})
        self.assertEqual(response.status_code, 404)
        self.assertFalse(any(sql.startswith("update") for sql, _ in cursor.calls))

    def test_unauthenticated_record_children_denied(self):
        for path in ["/api/encounters/id/restore", "/api/documents/id/archive", "/api/documents/id/restore"]:
            self.assertEqual(self.client.post(path, json={}).status_code, 401)

    def test_shared_profile_notes_are_hidden_from_doctors(self):
        patient = {"id": "patient-a", "full_name": "Synthetic", "clinical_notes": "Staff-only legacy notes"}
        cursor = Cursor([{"exists": 1}, patient])
        response = self.call("GET", "/api/patients/patient-a", cursor)
        self.assertNotIn("clinical_notes", response.get_json()["patient"])
        cursor = Cursor([{"total": 1}], [[patient]])
        response = self.call("GET", "/api/patients", cursor)
        self.assertNotIn("clinical_notes", response.get_json()["patients"][0])
        response = self.call("PATCH", "/api/patients/patient-a", data={"clinical_notes": "Overwrite"})
        self.assertEqual(response.status_code, 403)

    def test_secretary_cannot_read_clinical_note_fields(self):
        patient = {"id": "patient-a", "clinical_notes": "Private clinical note"}
        encounter = {
            "id": "encounter-a", "chief_complaint": "Knee pain",
            "diagnosis": "Synthetic diagnosis", "treatment_plan": "Synthetic plan",
            "clinical_notes": "Synthetic clinical note",
        }
        with api.app.test_request_context():
            api.g.admin_user = SECRETARY
            self.assertNotIn("clinical_notes", api.visible_patient_profile(patient))
            visible = api.visible_patient_encounter(encounter)
            self.assertEqual(visible["chief_complaint"], "Knee pain")
            self.assertNotIn("diagnosis", visible)
            self.assertNotIn("treatment_plan", visible)
            self.assertNotIn("clinical_notes", visible)

    def test_secretary_patient_response_redacts_clinical_content(self):
        patient = {"id": "patient-a", "full_name": "Synthetic", "clinical_notes": "Private"}
        encounter = {
            "id": "encounter-a", "chief_complaint": "Knee pain",
            "diagnosis": "Synthetic diagnosis", "treatment_plan": "Synthetic plan",
            "clinical_notes": "Synthetic clinical note",
        }
        document = {"id": "document-a", "title": "Synthetic diagnostic result", "file_url": "https://example.invalid/private"}
        cursor = Cursor([patient], [[], [encounter], [document], [encounter], [document]])
        response = self.call("GET", "/api/patients/patient-a", cursor, SECRETARY)
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertNotIn("clinical_notes", payload["patient"])
        self.assertNotIn("diagnosis", payload["encounters"][0])
        self.assertNotIn("treatment_plan", payload["encounters"][0])
        self.assertNotIn("clinical_notes", payload["encounters"][0])
        self.assertEqual(payload["documents"], [])
        self.assertEqual(payload["archived_documents"], [])

    def test_secretary_clinical_mutations_stop_before_database_access(self):
        routes = [
            ("POST", "/api/patients/patient-a/encounters"),
            ("PATCH", "/api/encounters/encounter-a"),
            ("POST", "/api/encounters/encounter-a/amendments"),
            ("POST", "/api/encounters/encounter-a/archive"),
            ("POST", "/api/encounters/encounter-a/restore"),
            ("POST", "/api/patients/patient-a/documents"),
            ("PATCH", "/api/documents/document-a"),
            ("POST", "/api/documents/document-a/archive"),
            ("POST", "/api/documents/document-a/restore"),
        ]
        for method, path in routes:
            with self.subTest(method=method, path=path):
                cursor = Cursor()
                response = self.call(method, path, cursor, SECRETARY)
                self.assertEqual(response.status_code, 403)
                self.assertEqual(response.get_json()["code"], "clinical_write_forbidden")
                self.assertEqual(cursor.calls, [])

    def test_secretary_cannot_set_shared_clinical_notes(self):
        for method, path in [("POST", "/api/patients"), ("PATCH", "/api/patients/patient-a")]:
            with self.subTest(method=method):
                cursor = Cursor()
                response = self.call(method, path, cursor, SECRETARY, {"clinical_notes": "Synthetic"})
                self.assertEqual(response.status_code, 403)
                self.assertEqual(response.get_json()["code"], "clinical_write_forbidden")
                self.assertEqual(cursor.calls, [])

    def test_secretary_can_still_register_demographic_profile(self):
        cursor = Cursor([{"id": "patient-a", "full_name": "Synthetic Patient", "contact_number": "09170000000"}])
        response = self.call("POST", "/api/patients", cursor, SECRETARY, {
            "full_name": "Synthetic Patient", "contact_number": "09170000000",
        })
        self.assertEqual(response.status_code, 201, response.get_json())
        self.assertTrue(any(sql.startswith("insert into patient_profiles") for sql, _ in cursor.calls))

    def test_doctor_can_update_own_encounter(self):
        cursor = Cursor([
            {"exists": 1},
            {"patient_id": "patient-a", "status": "draft"},
            {"id": "encounter-a", "doctor_id": "doctor-a"},
        ])
        response = self.call("PATCH", "/api/encounters/encounter-a", cursor, data={"clinical_notes": "Synthetic note"})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(any(sql.startswith("update patient_encounters") for sql, _ in cursor.calls))

    def test_completed_encounter_is_locked_against_overwrite(self):
        cursor = Cursor([{"exists": 1}, {"patient_id": "patient-a", "status": "completed"}])
        response = self.call("PATCH", "/api/encounters/encounter-a", cursor, data={"diagnosis": "Replacement"})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.get_json()["code"], "encounter_completed_locked")
        self.assertFalse(any(sql.startswith("update patient_encounters") for sql, _ in cursor.calls))

    def test_doctor_can_append_attributed_amendment_to_completed_encounter(self):
        doctor = {**DOCTOR, "email": "doctor@example.invalid"}
        cursor = Cursor([{"exists": 1}, {"status": "completed"}, {"id": "amendment-a"}])
        response = self.call("POST", "/api/encounters/encounter-a/amendments", cursor, doctor, {
            "reason": "Correct transcription", "amendment": "The documented side should read left.",
        })
        self.assertEqual(response.status_code, 201, response.get_json())
        insert = next(params for sql, params in cursor.calls if sql.startswith("insert into patient_encounter_amendments"))
        self.assertEqual(insert[:3], ("encounter-a", "staff-a", "doctor@example.invalid"))

    def test_draft_encounter_rejects_amendment(self):
        cursor = Cursor([{"exists": 1}, {"status": "draft"}])
        response = self.call("POST", "/api/encounters/encounter-a/amendments", cursor, data={
            "reason": "Correction", "amendment": "Edit the draft directly instead.",
        })
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.get_json()["code"], "encounter_not_completed")
        self.assertFalse(any(sql.startswith("insert into patient_encounter_amendments") for sql, _ in cursor.calls))

    def test_unreadable_staff_directory_does_not_trust_old_metadata(self):
        verified = Mock(status_code=200, json=lambda: {"id": "staff-a", "email": "test@example.invalid", "app_metadata": {"role": "super_admin"}})
        with patch.object(api, "supabase_auth_config", return_value=("https://example.supabase.co", "synthetic")), \
             patch.object(api.requests, "get", return_value=verified), \
             patch.object(api, "get_connection", side_effect=RuntimeError("Synthetic database outage")):
            response = self.client.get("/api/patients", headers={"Authorization": "Bearer synthetic"})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.get_json()["code"], "staff_access_unavailable")


if __name__ == "__main__":
    unittest.main()
