"""Synthetic reply receipt validation and endpoint gates; no external services."""
import os
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import Mock, patch
from uuid import uuid4

import app as api
import clinic_reply_receipts as receipts
import schema_preflight as schema


class ReplyReceiptTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime.now(timezone.utc)
        self.key = f"v1.{int(self.now.timestamp())}.{uuid4()}"
        self.actor = str(uuid4())
        self.payload = {"appointment_id": str(uuid4()), "message": "Synthetic private reply"}

    def prepare(self, **kwargs):
        return receipts.prepare_receipt(self.key, self.actor, self.payload, "synthetic-only-pepper", **kwargs)

    def test_actor_bound_key_hash_and_domain_separated_fingerprint(self):
        receipt = self.prepare()
        self.assertEqual(len(receipt.key_hash), 64)
        self.assertEqual(len(receipt.payload_hash), 64)
        self.assertEqual(receipt, self.prepare())
        other = receipts.prepare_receipt(self.key, str(uuid4()), self.payload, "synthetic-only-pepper")
        self.assertNotEqual(receipt.key_hash, other.key_hash)
        changed = receipts.prepare_receipt(self.key, self.actor, {**self.payload, "message": "Changed"}, "synthetic-only-pepper")
        self.assertEqual(receipt.key_hash, changed.key_hash)
        self.assertNotEqual(receipt.payload_hash, changed.payload_hash)
        self.assertNotIn(self.key, repr(receipt))
        self.assertNotIn(self.payload["message"], repr(receipt))
        self.assertNotIn(receipt.payload_hash, repr(receipt))

    def test_lookup_key_needs_no_message_or_pepper(self):
        lookup = receipts.prepare_receipt(self.key, self.actor)
        self.assertIsNone(lookup.payload_hash)
        self.assertEqual(lookup.key_hash, self.prepare().key_hash)
        self.assertLessEqual(lookup.expires_at - self.now, timedelta(hours=24))

    def test_invalid_keys_identity_and_missing_pepper_fail_closed(self):
        for key in (None, "", "invalid", self.key.upper(), self.key + "\n"):
            with self.subTest(key=key), self.assertRaises(receipts.ReplyRetryError):
                receipts.prepare_receipt(key, self.actor)
        for actor in (None, "invalid", 5):
            with self.subTest(actor=actor), self.assertRaises(receipts.ReplyRetryError):
                receipts.prepare_receipt(self.key, actor)
        with self.assertRaises(receipts.ReplyRetryError) as failure:
            receipts.prepare_receipt(self.key, self.actor, self.payload)
        self.assertEqual(failure.exception.status, 503)

    def test_clock_skew_and_expired_keys_never_start_another_attempt(self):
        for now in (self.now - timedelta(minutes=3), self.now + timedelta(hours=25)):
            with self.subTest(now=now), self.assertRaises(receipts.ReplyRetryError) as failure:
                self.prepare(now=now)
            self.assertEqual(failure.exception.code, "clinic_reply_key_expired")

    def cursor(self, row=None, acquired=True, unexpired=True):
        cursor = Mock()
        cursor.fetchone.side_effect = [{"acquired": acquired, "unexpired": unexpired}, row]
        return cursor

    def test_lookup_is_read_only_and_actor_scoped(self):
        receipt = receipts.prepare_receipt(self.key, self.actor)
        cursor = self.cursor()
        self.assertIsNone(receipts.lock_and_find_receipt(cursor, receipt))
        self.assertEqual(len(cursor.execute.call_args_list), 2)
        query, params = cursor.execute.call_args_list[-1].args
        self.assertEqual(params, (receipt.key_hash, self.actor))
        self.assertIn("actor_id=%s", query)
        self.assertIn("expires_at > clock_timestamp()", query)
        self.assertFalse(any("delete" in call.args[0].lower() for call in cursor.execute.call_args_list))

    def test_database_clock_and_processing_lock_are_checked_before_receipt(self):
        for args, code in (({"acquired": False}, "clinic_reply_in_progress"), ({"unexpired": False}, "clinic_reply_key_expired")):
            cursor = self.cursor(**args)
            with self.subTest(code=code), self.assertRaises(receipts.ReplyRetryError) as failure:
                receipts.lock_and_find_receipt(cursor, self.prepare())
            self.assertEqual(failure.exception.code, code)
            self.assertEqual(cursor.execute.call_count, 1)

    def test_conflict_and_deleted_message_tombstone_never_authorize_insert(self):
        receipt = self.prepare()
        for row, code in (({"payload_hash": "0" * 64, "appointment_id": "a", "message_id": "m"}, "clinic_reply_key_conflict"),
                          ({"payload_hash": receipt.payload_hash, "appointment_id": "a", "message_id": None}, "clinic_reply_gone")):
            with self.subTest(code=code), self.assertRaises(receipts.ReplyRetryError) as failure:
                receipts.lock_and_find_receipt(self.cursor(row), receipt)
            self.assertEqual(failure.exception.code, code)

    def test_saved_receipt_contains_hashes_and_links_but_no_raw_key_or_message(self):
        receipt = self.prepare()
        cursor = Mock()
        receipts.save_receipt(cursor, receipt, self.payload["appointment_id"], "message-id")
        cleanup = cursor.execute.call_args_list[0].args[0]
        self.assertIn("limit 100", cleanup)
        _, params = cursor.execute.call_args_list[1].args
        self.assertEqual(params[:3], (receipt.key_hash, receipt.payload_hash, self.actor))
        self.assertNotIn(self.key, params)
        self.assertNotIn(self.payload["message"], params)

    def test_feature_default_disabled_and_health_reports_gate(self):
        with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": ""}):
            self.assertFalse(receipts.enabled())
            self.assertFalse(api.app.test_client().get("/api/health").get_json()["clinic_reply_retry_enabled"])

    def test_disabled_feature_rejects_keyed_reply_and_lookup_without_database(self):
        actor = {"id": self.actor, "clinic_role": "secretary"}
        with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": "false"}), \
             patch.object(api, "authenticate_admin_request", return_value=(actor, None)), patch.object(api, "get_connection") as database:
            client = api.app.test_client()
            headers = {"Idempotency-Key": self.key}
            self.assertEqual(client.post("/api/clinic-messages", json={**self.payload, "sender": "clinic"}, headers=headers).status_code, 503)
            self.assertEqual(client.get("/api/clinic-messages/receipt", headers=headers).status_code, 503)
            database.assert_not_called()

    def test_receipt_lookup_requires_authenticated_staff_even_when_disabled(self):
        with patch.object(api, "get_connection") as database:
            response = api.app.test_client().get("/api/clinic-messages/receipt", headers={"Idempotency-Key": self.key})
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            database.assert_not_called()

    def test_lookup_rate_limit_rejects_without_accessing_receipts(self):
        actor = {"id": self.actor, "clinic_role": "secretary"}
        with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": "true"}), \
             patch.object(api, "authenticate_admin_request", return_value=(actor, None)), \
             patch.object(api, "enforce_rate_limit", return_value=({"error": "Synthetic rate limit"}, 429)) as limiter, \
             patch.object(api, "get_connection") as database:
            response = api.app.test_client().get("/api/clinic-messages/receipt", headers={"Idempotency-Key": self.key})
            self.assertEqual(response.status_code, 429)
            self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            limiter.assert_called_once_with("clinic_reply_receipt", 60, 60)
            database.assert_not_called()

    def test_unavailable_lookup_does_not_expose_exception_key_or_payload(self):
        actor = {"id": self.actor, "clinic_role": "secretary"}
        with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": "true"}), \
             patch.object(api, "authenticate_admin_request", return_value=(actor, None)), \
             patch.object(api, "enforce_rate_limit", return_value=None), \
             patch.object(api, "get_connection", side_effect=RuntimeError("Synthetic private connection details")), self.assertLogs(level="ERROR") as logs:
            response = api.app.test_client().get("/api/clinic-messages/receipt", headers={"Idempotency-Key": self.key})
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            self.assertIn("Do not resend", response.get_json()["error"])
            self.assertNotIn(self.key, str(logs.output))
            self.assertNotIn("Synthetic private connection details", str(logs.output) + response.get_data(as_text=True))

    def test_enabled_schema_requires_receipt_table_rls_primary_key_and_private_grants(self):
        with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": "false"}):
            self.assertNotIn("clinic_reply_receipts", schema.required_columns())
        with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": "true"}):
            self.assertIn("clinic_reply_receipts", schema.required_columns())
            self.assertIn("missing table: public.clinic_reply_receipts", schema.schema_issues([]))
        good = {"is_primary": True, "is_valid": True, "is_ready": True, "key_columns": ["key_hash"]}
        self.assertEqual(schema.reply_receipt_pk_issues(good), [])
        self.assertTrue(schema.reply_receipt_pk_issues({**good, "key_columns": ["message_id"]}))
        access = {"has_policies": False, "anon_access": False, "authenticated_access": False, "backend_access": True}
        self.assertEqual(schema.reply_receipt_access_issues(access), [])
        for key in access:
            self.assertTrue(schema.reply_receipt_access_issues({**access, key: not access[key]}))


if __name__ == "__main__":
    unittest.main()
