"""Synthetic clinic reply transaction/authorization checks; no external services."""
import json
import unittest
from contextlib import contextmanager
from copy import deepcopy
from unittest.mock import patch

import app as api


class ReplyCursor:
    def __init__(self, state, fail_at=None):
        self.state = state
        self.fail_at = fail_at
        self.calls = []
        self.result = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def execute(self, sql, params=()):
        query = " ".join(sql.split())
        self.calls.append((query, params))
        if query.startswith("select 1 from appointments"):
            self.result = {"exists": 1} if (
                params[0] == "appointment-a" and not self.state["archived"]
                and (len(params) == 1 or params[1] == "doctor-a")
            ) else None
        elif query.startswith("insert into clinic_messages"):
            if self.fail_at == "message":
                raise RuntimeError("Synthetic insert failure")
            self.result = {"id": "message-a", "appointment_id": params[0], "sender": params[1], "message": params[2], "created_at": "2026-10-05T12:00:00Z"}
            self.state["messages"].append(self.result)
        elif query.startswith("update appointments"):
            if self.fail_at == "summary":
                raise RuntimeError("Synthetic summary failure")
            self.state["summary"] = params[0]
        elif query.startswith("insert into audit_logs"):
            if self.fail_at == "audit":
                raise RuntimeError("Synthetic audit failure")
            self.state["audit"].append(params)
        else:
            raise AssertionError(f"Unexpected query: {query}")

    def fetchone(self):
        return self.result


class ClinicReplyTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()
        self.state = {"summary": "Earlier confirmed reply", "messages": [], "audit": [], "archived": False}

    def send(self, role="secretary", fail_at=None, payload=None, patient=False):
        cursor = ReplyCursor(self.state, fail_at)
        user = {"id": "synthetic-staff", "email": "synthetic@example.invalid", "clinic_role": role, "clinic_staff_doctor_id": "doctor-a" if role == "doctor" else None}

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def transaction():
            before = deepcopy(self.state)
            try:
                yield Connection()
                if fail_at == "commit":
                    raise RuntimeError("Synthetic commit failure")
            except Exception:
                self.state = before
                raise

        body = payload if payload is not None else {
            "sender": "user" if patient else "clinic", "appointment_id": "appointment-a", "message": "  Synthetic reply  ",
        }
        with patch.object(api, "authenticate_admin_request", return_value=(user, None)), \
             patch.object(api, "get_connection", transaction), \
             patch.object(api, "verify_patient_access", return_value=({"id": "appointment-a"}, None)), \
             patch.object(api.logging, "exception"):
            response = self.client.post("/api/clinic-messages", json=body)
        return response, cursor

    def test_each_staff_role_saves_message_summary_and_private_audit_together(self):
        for role in ("doctor", "secretary", "clinic_admin", "super_admin"):
            with self.subTest(role=role):
                self.setUp()
                response, cursor = self.send(role)
                self.assertEqual(response.status_code, 201, response.get_json())
                self.assertEqual(response.get_json()["message"]["message"], "Synthetic reply")
                self.assertEqual(self.state["summary"], "Synthetic reply")
                self.assertEqual(len(self.state["messages"]), 1)
                self.assertEqual(len(self.state["audit"]), 1)
                self.assertTrue(all("for update" in sql for sql, _ in cursor.calls if sql.startswith("select")))
                audit = self.state["audit"][0]
                self.assertEqual(audit[0], "synthetic-staff")
                self.assertEqual(audit[2:5], ("reply", "appointment", "appointment-a"))
                self.assertEqual(json.loads(audit[5]), {"message_id": "message-a"})
                self.assertNotIn("Synthetic reply", audit[5])

    def test_each_failure_rolls_back_both_reply_components_and_audit(self):
        for stage in ("message", "summary", "audit", "commit"):
            with self.subTest(stage=stage):
                response, _ = self.send(fail_at=stage)
                self.assertEqual(response.status_code, 500)
                self.assertEqual(self.state["summary"], "Earlier confirmed reply")
                self.assertEqual(self.state["messages"], [])
                self.assertEqual(self.state["audit"], [])

    def test_cross_doctor_request_is_hidden_before_writes(self):
        response, cursor = self.send("doctor", payload={"sender": "clinic", "appointment_id": "appointment-b", "message": "Synthetic"})
        self.assertEqual(response.status_code, 404)
        self.assertEqual(len(cursor.calls), 1)
        self.assertIn("doctor-a", cursor.calls[0][1])
        self.assertEqual(self.state["messages"], [])
        self.assertEqual(self.state["summary"], "Earlier confirmed reply")

    def test_unlinked_doctor_is_denied_before_database_queries(self):
        with patch.object(api, "assigned_doctor_id", return_value=None):
            response, cursor = self.send("doctor")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(cursor.calls, [])

    def test_archived_appointment_never_accepts_a_clinic_reply(self):
        self.state["archived"] = True
        response, cursor = self.send()
        self.assertEqual(response.status_code, 404)
        self.assertEqual(len(cursor.calls), 1)
        self.assertEqual(self.state["messages"], [])

    def test_missing_or_invalid_message_data_never_writes(self):
        for body in (["bad"], {"message": ["bad"]}, {"message": ""}, {"message": "x" * 2001, "appointment_id": "a", "sender": "clinic"},
                     {"message": "Synthetic"}, {"message": "Synthetic", "appointment_id": {}}, {"message": "Synthetic", "appointment_id": " ", "sender": "clinic"}):
            with self.subTest(body_type=type(body).__name__):
                response, cursor = self.send(payload=body)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(cursor.calls, [])

    def test_patient_message_never_changes_clinic_summary_or_clinic_audit(self):
        response, cursor = self.send(patient=True)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.state["summary"], "Earlier confirmed reply")
        self.assertEqual(self.state["audit"], [])
        self.assertEqual(len(cursor.calls), 1)
        self.assertEqual(self.state["messages"][0]["sender"], "user")

    def test_forged_sender_without_staff_authentication_is_denied(self):
        with patch.object(api, "get_connection", side_effect=AssertionError("No database access allowed")):
            response = self.client.post("/api/clinic-messages", json={"sender": "clinic", "appointment_id": "appointment-a", "message": "Synthetic"})
        self.assertEqual(response.status_code, 401)

    def test_unknown_identity_fields_are_not_saved_as_message_metadata(self):
        response, _ = self.send(payload={"sender": "clinic", "appointment_id": "appointment-a", "message": "Synthetic", "patient_name": "Forged", "contact_number": "Forged", "doctor_id": "doctor-b"})
        self.assertEqual(response.status_code, 201)
        self.assertNotIn("patient_name", response.get_json()["message"])
        self.assertNotIn("contact_number", response.get_json()["message"])

    def test_health_reports_atomic_reply_contract(self):
        self.assertIs(self.client.get("/api/health").get_json()["clinic_reply_atomic"], True)


if __name__ == "__main__":
    unittest.main()
