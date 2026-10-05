"""Staff-bound reply receipts; never persist raw keys or message text."""
import hashlib
import hmac
import json
import os
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from uuid import UUID


def enabled():
    return os.getenv("CLINIC_REPLY_IDEMPOTENCY_ENABLED", "").lower() == "true"


class ReplyRetryError(Exception):
    def __init__(self, message, code, status=409):
        super().__init__(message)
        self.code = code
        self.status = status


@dataclass(frozen=True)
class ReplyReceipt:
    key_hash: str
    actor_id: str
    expires_at: datetime
    payload_hash: str | None = field(default=None, repr=False)


def prepare_receipt(key, actor_id, payload=None, pepper="", now=None):
    if not isinstance(key, str) or not re.fullmatch(
        r"v1\.[1-9]\d{9}\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", key
    ):
        raise ReplyRetryError("Invalid clinic reply request key", "clinic_reply_key_invalid", 400)
    try:
        actor_id = str(UUID(actor_id))
    except (ValueError, TypeError, AttributeError):
        raise ReplyRetryError("Clinic reply identity is unavailable", "clinic_reply_retry_unavailable", 503) from None
    now = now or datetime.now(timezone.utc)
    issued = datetime.fromtimestamp(int(key.split(".")[1]), timezone.utc)
    expires_at = issued + timedelta(hours=24)
    if issued > now + timedelta(minutes=2) or expires_at <= now:
        raise ReplyRetryError("This reply key has expired or its clock is incorrect. Verify the conversation with the clinic before sending again.", "clinic_reply_key_expired")
    key_hash = hashlib.sha256(b"clinic-reply-key-v1\0" + actor_id.encode("ascii") + b"\0" + key.encode("ascii")).hexdigest()
    payload_hash = None
    if payload is not None:
        if not pepper:
            raise ReplyRetryError("Clinic reply retry protection is not configured", "clinic_reply_retry_unavailable", 503)
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
        payload_hash = hmac.new(pepper.encode("utf-8"), b"clinic-reply-payload-v1\0" + canonical, hashlib.sha256).hexdigest()
    return ReplyReceipt(key_hash, actor_id, expires_at, payload_hash)


def lock_and_find_receipt(cursor, receipt):
    lock_key = int.from_bytes(bytes.fromhex(receipt.key_hash[:16]), "big", signed=True)
    cursor.execute("select pg_try_advisory_xact_lock(%s) as acquired, clock_timestamp() < %s as unexpired", (lock_key, receipt.expires_at))
    lock = cursor.fetchone()
    if not lock["unexpired"]:
        raise ReplyRetryError("This reply key has expired. Verify the conversation with the clinic before sending again.", "clinic_reply_key_expired")
    if not lock["acquired"]:
        raise ReplyRetryError("This reply is still processing. Do not send another reply yet.", "clinic_reply_in_progress")
    cursor.execute("""select payload_hash, appointment_id, message_id from clinic_reply_receipts
        where key_hash=%s and actor_id=%s and expires_at > clock_timestamp()""", (receipt.key_hash, receipt.actor_id))
    row = cursor.fetchone()
    if row and receipt.payload_hash is not None and not hmac.compare_digest(row["payload_hash"], receipt.payload_hash):
        raise ReplyRetryError("This reply key was already used with different details. Verify the conversation before sending again.", "clinic_reply_key_conflict")
    if row and (not row["appointment_id"] or not row["message_id"]):
        raise ReplyRetryError("The original reply is no longer available. Verify its outcome with the clinic before sending again.", "clinic_reply_gone", 410)
    return row


def save_receipt(cursor, receipt, appointment_id, message_id):
    # Bounded maintenance on writes only; receipt lookup never deletes records.
    cursor.execute("""delete from clinic_reply_receipts where key_hash in
        (select key_hash from clinic_reply_receipts where expires_at <= clock_timestamp()
         order by expires_at limit 100 for update skip locked)""")
    cursor.execute("""insert into clinic_reply_receipts
        (key_hash, payload_hash, actor_id, appointment_id, message_id, expires_at)
        values (%s,%s,%s,%s,%s,%s)""", (
        receipt.key_hash, receipt.payload_hash, receipt.actor_id, appointment_id, message_id, receipt.expires_at,
    ))
