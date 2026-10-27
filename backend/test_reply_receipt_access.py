"""Receipt isolation through real endpoint/auth gates with synthetic dependencies.

Auth HTTP and SQL transport are local fakes. Role resolution, key hashing,
receipt lookup and current appointment checks are the application functions.
No hosted requests, accounts or database writes are used.
"""
import unittest
from contextlib import contextmanager
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from unittest.mock import Mock, patch
from uuid import uuid4

import app as api
import clinic_reply_receipts as receipts
from auth_test_support import synthetic_access_token, verified_totp


class ReceiptAccessCursor:
    def __init__(self, state, calls):
        self.state = state
        self.calls = calls
        self.result = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def execute(self, sql, params=()):
        query = " ".join(sql.lower().split())
        self.calls.append((query, params))
        if "from clinic_staff where user_id = %s" in query:
            self.result = self.state["staff"].get(params[0])
        elif "from clinic_staff_requests where user_id = %s" in query:
            self.result = None
        elif query.startswith("select pg_try_advisory_xact_lock"):
            self.result = {"acquired": True, "unexpired": True}
        elif "from clinic_reply_receipts" in query:
            if "where key_hash=%s and actor_id=%s and expires_at > clock_timestamp()" not in query:
                raise AssertionError("Receipt query lost actor/hash/expiry scope")
            self.result = self.state["receipts"].get(params)
        elif query.startswith("select 1 from appointments"):
            if "archived_at is null" not in query or "for share" not in query:
                raise AssertionError("Appointment query lost current access guard")
            appointment = self.state["appointment"]
            self.result = {"exists": 1} if (
                appointment and params[0] == appointment["id"] and not appointment["archived"]
                and (len(params) == 1 or params[1] == appointment["doctor_id"])
            ) else None
        elif query.startswith("select id from clinic_messages"):
            if "sender='clinic'" not in query or "for share" not in query:
                raise AssertionError("Message query lost sender/link guard")
            message = self.state["message"]
            self.result = {"id": message["id"]} if (
                message and params == (message["id"], message["appointment_id"])
                and message["sender"] == "clinic"
            ) else None
        else:
            raise AssertionError("Unexpected SQL in read-only receipt test")

    def fetchone(self):
        return self.result


class ReceiptAccessTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()
        self.key = f"v1.{int(datetime.now(timezone.utc).timestamp())}.{uuid4()}"
        self.appointment_id, self.message_id = str(uuid4()), str(uuid4())
        self.doctor_a, self.doctor_b = str(uuid4()), str(uuid4())
        self.identities = {
            "doctor-a": str(uuid4()), "doctor-b": str(uuid4()),
            "secretary": str(uuid4()), "clinic-admin": str(uuid4()),
            "super-admin": str(uuid4()), "unregistered": str(uuid4()),
        }
        self.state = {
            "staff": {}, "receipts": {},
            "appointment": {"id": self.appointment_id, "doctor_id": self.doctor_a, "archived": False},
            "message": {"id": self.message_id, "appointment_id": self.appointment_id,
                        "sender": "clinic", "message": "Synthetic sensitive message never returned"},
        }
        for label, actor in self.identities.items():
            if label == "unregistered":
                continue
            self.state["staff"][actor] = {
                "user_id": actor, "email": f"{label}@example.invalid", "full_name": "Synthetic Staff",
                "role": "doctor" if label.startswith("doctor-") else label.replace("-", "_"),
                "doctor_id": self.doctor_a if label == "doctor-a" else self.doctor_b if label == "doctor-b" else None,
                "is_active": True,
            }
        self.seed_receipt("doctor-a")

    def seed_receipt(self, label):
        receipt = receipts.prepare_receipt(self.key, self.identities[label])
        self.state["receipts"][(receipt.key_hash, receipt.actor_id)] = {
            "appointment_id": self.appointment_id, "message_id": self.message_id,
            "payload_hash": "synthetic-private-fingerprint",
        }

    def call(self, label, key=None, path="/api/clinic-messages/receipt"):
        calls = []
        cursor = ReceiptAccessCursor(self.state, calls)

        class Connection:
            def cursor(self):
                return cursor

        @contextmanager
        def connection():
            yield Connection()

        def auth_response(url, headers, timeout):
            self.assertEqual(url, "https://auth.example.invalid/auth/v1/user")
            self.assertEqual(timeout, 8)
            token = headers["Authorization"].removeprefix("Bearer ")
            name = next((label for label, actor in self.identities.items() if synthetic_access_token(actor) == token), None)
            if name not in self.identities:
                return Mock(status_code=401)
            # Every provider identity deliberately forges a privileged metadata role.
            return Mock(status_code=200, json=lambda: {
                "id": self.identities[name], "email": f"{name}@example.invalid",
                "app_metadata": {"role": "super_admin"},
                "factors": [verified_totp()],
            })

        headers = {"Idempotency-Key": self.key if key is None else key}
        if label:
            token = synthetic_access_token(self.identities[label]) if label in self.identities else f"invalid-{label}"
            headers["Authorization"] = f"Bearer {token}"
        before = deepcopy(self.state)
        with patch.object(api, "supabase_auth_config", return_value=("https://auth.example.invalid", "synthetic-publishable")), \
             patch.object(api.requests, "get", side_effect=auth_response), \
             patch.object(api, "admin_email_allowlist", return_value=set()), \
             patch.object(api, "clinic_reply_idempotency_enabled", return_value=True), \
             patch.object(api, "enforce_rate_limit", return_value=None), \
             patch.object(api, "get_connection", connection):
            response = self.client.get(path, headers=headers)
        self.assertEqual(self.state, before, "Receipt lookup must not mutate synthetic state")
        self.assertTrue(all(sql.startswith("select ") for sql, _ in calls))
        self.assertEqual(response.headers.get("Cache-Control"), "no-store")
        self.assertNotIn("Synthetic sensitive message", response.get_data(as_text=True))
        self.assertNotIn(self.key, response.get_data(as_text=True))
        self.assertNotIn("synthetic-private-fingerprint", response.get_data(as_text=True))
        return response, calls

    def assert_saved(self, response):
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"reply_receipt": {
            "status": "saved", "appointment_id": self.appointment_id, "message_id": self.message_id,
        }})

    def test_sender_doctor_can_read_own_receipt_with_current_assignment(self):
        response, calls = self.call("doctor-a")
        self.assert_saved(response)
        assignment = next(params for sql, params in calls if "doctor_id = %s" in sql)
        self.assertEqual(assignment, (self.appointment_id, self.doctor_a))

    def test_same_raw_key_never_reveals_another_staff_members_receipt(self):
        for label in ("doctor-b", "secretary", "clinic-admin", "super-admin"):
            with self.subTest(role=label):
                response, calls = self.call(label)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.get_json(), {"reply_receipt": {"status": "not_confirmed"}})
                self.assertFalse(any("from appointments" in sql or "from clinic_messages" in sql for sql, _ in calls))
                lookup = next(params for sql, params in calls if "from clinic_reply_receipts" in sql)
                expected = receipts.prepare_receipt(self.key, self.identities[label])
                self.assertEqual(lookup, (expected.key_hash, self.identities[label]))

    def test_same_raw_key_can_have_distinct_owners_without_cross_staff_lookup(self):
        for label in ("secretary", "clinic-admin", "super-admin"):
            with self.subTest(role=label):
                self.seed_receipt(label)
                response, _ = self.call(label)
                self.assert_saved(response)
        self.assertEqual(len(self.state["receipts"]), 4)

    def test_other_doctors_own_receipt_does_not_override_current_assignment(self):
        self.seed_receipt("doctor-b")
        response, calls = self.call("doctor-b")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.get_json(), {"error": "Appointment not found"})
        self.assertFalse(any("from clinic_messages" in sql for sql, _ in calls))

    def test_reassignment_revokes_original_doctor_even_with_original_key(self):
        self.state["appointment"]["doctor_id"] = self.doctor_b
        response, calls = self.call("doctor-a")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(any("from clinic_messages" in sql for sql, _ in calls))
        new_doctor, _ = self.call("doctor-b")
        self.assertEqual(new_doctor.get_json(), {"reply_receipt": {"status": "not_confirmed"}})

    def test_unlinked_sender_cannot_read_saved_receipt(self):
        self.state["staff"][self.identities["doctor-a"]]["doctor_id"] = None
        response, calls = self.call("doctor-a")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["code"], "doctor_profile_required")
        self.assertFalse(any("from appointments" in sql or "from clinic_messages" in sql for sql, _ in calls))

    def test_deactivated_sender_is_rejected_before_any_receipt_query(self):
        self.state["staff"][self.identities["doctor-a"]]["is_active"] = False
        response, calls = self.call("doctor-a")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(any("clinic_reply_receipts" in sql for sql, _ in calls))

    def test_role_change_rechecks_doctor_assignment_despite_forged_provider_role(self):
        self.seed_receipt("secretary")
        staff = self.state["staff"][self.identities["secretary"]]
        staff.update(role="doctor", doctor_id=self.doctor_b)
        response, _ = self.call("secretary")
        self.assertEqual(response.status_code, 404)

    def test_missing_invalid_and_unregistered_accounts_never_query_receipts(self):
        for label, expected in ((None, 401), ("invalid", 401), ("unregistered", 403)):
            with self.subTest(identity=label):
                response, calls = self.call(label)
                self.assertEqual(response.status_code, expected)
                self.assertFalse(any("clinic_reply_receipts" in sql for sql, _ in calls))

    def test_archived_appointment_is_hidden_from_each_receipt_owner(self):
        self.state["appointment"]["archived"] = True
        for label in ("doctor-a", "secretary", "clinic-admin", "super-admin"):
            with self.subTest(role=label):
                self.seed_receipt(label)
                response, calls = self.call(label)
                self.assertEqual(response.status_code, 404)
                self.assertFalse(any("from clinic_messages" in sql for sql, _ in calls))

    def test_missing_appointment_or_clinic_message_never_exposes_links(self):
        self.seed_receipt("secretary")
        self.state["appointment"] = None
        response, _ = self.call("secretary")
        self.assertEqual(response.status_code, 404)
        self.setUp()
        self.state["message"] = None
        response, _ = self.call("doctor-a")
        self.assertEqual(response.status_code, 410)
        self.assertEqual(response.get_json()["code"], "clinic_reply_gone")
        self.assertNotIn("reply_receipt", response.get_json())

    def test_patient_message_cannot_satisfy_clinic_reply_receipt(self):
        self.state["message"]["sender"] = "user"
        response, _ = self.call("doctor-a")
        self.assertEqual(response.status_code, 410)

    def test_malformed_expired_and_unknown_keys_fail_without_disclosing_links(self):
        expired = f"v1.{int((datetime.now(timezone.utc) - timedelta(days=2)).timestamp())}.{uuid4()}"
        unknown = f"v1.{int(datetime.now(timezone.utc).timestamp())}.{uuid4()}"
        for key, expected in (("", 400), ("invalid", 400), (expired, 409), (unknown, 200)):
            with self.subTest(key_type=expected):
                response, calls = self.call("doctor-a", key=key)
                self.assertEqual(response.status_code, expected)
                self.assertFalse(any("from appointments" in sql or "from clinic_messages" in sql for sql, _ in calls))
                self.assertNotIn(self.appointment_id, response.get_data(as_text=True))
                self.assertNotIn(self.message_id, response.get_data(as_text=True))

    def test_query_parameters_cannot_replace_receipt_actor_or_appointment(self):
        path = f"/api/clinic-messages/receipt?actor_id={self.identities['doctor-a']}&appointment_id={self.appointment_id}&doctor_id={self.doctor_a}"
        response, _ = self.call("doctor-b", path=path)
        self.assertEqual(response.get_json(), {"reply_receipt": {"status": "not_confirmed"}})


if __name__ == "__main__":
    unittest.main()
