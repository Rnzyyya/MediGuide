"""Short-lived booking receipts; raw request keys and payloads are never stored."""
import hashlib
import hmac
import json
import os
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone


def enabled():
    return os.getenv("BOOKING_IDEMPOTENCY_ENABLED", "").lower() == "true"


class BookingRetryError(Exception):
    def __init__(self, message, code, status=409):
        super().__init__(message)
        self.code = code
        self.status = status


@dataclass(frozen=True)
class BookingReceipt:
    key_hash: str
    payload_hash: str
    expires_at: datetime
    access_code: str = field(repr=False)


def prepare_receipt(key, payload, pepper, alphabet, now=None):
    if not re.fullmatch(r"v1\.[1-9]\d{9}\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", key):
        raise BookingRetryError("Invalid booking request key", "booking_key_invalid", 400)
    now = now or datetime.now(timezone.utc)
    issued = datetime.fromtimestamp(int(key.split(".")[1]), timezone.utc)
    expires_at = issued + timedelta(hours=24)
    if issued > now + timedelta(minutes=2) or expires_at <= now:
        raise BookingRetryError("This booking request key has expired or its clock is incorrect. Contact the clinic before sending again.", "booking_key_expired", 409)
    if not pepper:
        raise BookingRetryError("Booking retry protection is not configured", "booking_retry_unavailable", 503)
    secret = pepper.encode("utf-8")
    key_hash = hashlib.sha256(b"booking-key-v1\0" + key.encode("ascii")).hexdigest()
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
    payload_hash = hmac.new(secret, b"booking-payload-v1\0" + canonical, hashlib.sha256).hexdigest()
    code_bytes = hmac.new(secret, b"booking-code-v1\0" + key.encode("ascii"), hashlib.sha256).digest()
    if len(alphabet) != 32:
        raise RuntimeError("Booking access-code alphabet must contain 32 characters")
    code = "".join(alphabet[byte & 31] for byte in code_bytes[:12])
    return BookingReceipt(key_hash, payload_hash, expires_at, code)


def lock_and_find_receipt(cursor, receipt):
    # A transaction-scoped lock also serializes first attempts with no receipt row.
    lock_key = int.from_bytes(bytes.fromhex(receipt.key_hash[:16]), "big", signed=True)
    cursor.execute("select pg_try_advisory_xact_lock(%s) as acquired, clock_timestamp() < %s as unexpired", (lock_key, receipt.expires_at))
    lock = cursor.fetchone()
    if not lock["unexpired"]:
        raise BookingRetryError("This booking request key has expired. Contact the clinic before sending again.", "booking_key_expired")
    if not lock["acquired"]:
        raise BookingRetryError("This booking request is still processing. Do not start another request.", "booking_in_progress")
    cursor.execute("delete from booking_request_receipts where expires_at <= now()")
    cursor.execute("select payload_hash, appointment_id from booking_request_receipts where key_hash = %s", (receipt.key_hash,))
    row = cursor.fetchone()
    if row and not hmac.compare_digest(row["payload_hash"], receipt.payload_hash):
        raise BookingRetryError("This request key was already used with different details. Contact the clinic before sending again.", "booking_key_conflict")
    if row and not row["appointment_id"]:
        raise BookingRetryError("The original booking is no longer available. Contact the clinic before sending again.", "booking_request_gone", 410)
    return row


def save_receipt(cursor, receipt, appointment_id):
    cursor.execute("""
        insert into booking_request_receipts (key_hash, payload_hash, appointment_id, expires_at)
        values (%s, %s, %s, %s)
    """, (receipt.key_hash, receipt.payload_hash, appointment_id, receipt.expires_at))
