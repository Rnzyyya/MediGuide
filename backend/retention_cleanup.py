"""Bounded booking-data cleanup; longitudinal clinical records are not erased."""
import hashlib
import hmac
import json


APPOINTMENT_BATCH_SIZE = 100
FEEDBACK_BATCH_SIZE = 1000
ELIGIBLE_APPOINTMENTS = """
    retention_until is not null and retention_until <= current_date
    and status in ('cancelled', 'declined', 'completed')
"""


def read_batch(cursor, *, lock=False):
    suffix = " for update" if lock else ""
    cursor.execute(f"""
        select id, patient_id, updated_at from appointments
        where {ELIGIBLE_APPOINTMENTS}
        order by retention_until, id limit %s{suffix}
    """, (APPOINTMENT_BATCH_SIZE + 1,))
    appointments = cursor.fetchall()
    cursor.execute(f"""
        select id from chatbot_feedback where retention_until <= current_date
        order by retention_until, id limit %s{suffix}
    """, (FEEDBACK_BATCH_SIZE + 1,))
    feedback = cursor.fetchall()
    batch = {
        "appointments": appointments[:APPOINTMENT_BATCH_SIZE],
        "feedback": feedback[:FEEDBACK_BATCH_SIZE],
        "more_appointments": len(appointments) > APPOINTMENT_BATCH_SIZE,
        "more_feedback": len(feedback) > FEEDBACK_BATCH_SIZE,
        "documents": [], "messages": [],
    }
    ids = [str(row["id"]) for row in batch["appointments"]]
    if ids:
        cursor.execute(f"""
            select id, storage_path from appointment_documents
            where appointment_id = any(%s::uuid[]) order by id{suffix}
        """, (ids,))
        batch["documents"] = cursor.fetchall()
        cursor.execute(f"""
            select id from clinic_messages
            where appointment_id = any(%s::uuid[]) order by id{suffix}
        """, (ids,))
        batch["messages"] = cursor.fetchall()
    return batch


def preview_token(batch, secret):
    if not secret:
        raise ValueError("Retention preview signing is unavailable")
    payload = json.dumps(batch, sort_keys=True, default=str, separators=(",", ":"))
    return hmac.new(secret.encode(), f"retention-v1:{payload}".encode(), hashlib.sha256).hexdigest()


def preview_result(batch, secret):
    return {
        "appointments": len(batch["appointments"]),
        "messages": len(batch["messages"]),
        "documents": len(batch["documents"]),
        "chatbot_feedback": len(batch["feedback"]),
        "linked_patient_profiles_retained": len({str(row["patient_id"]) for row in batch["appointments"] if row["patient_id"]}),
        "more_appointments": batch["more_appointments"],
        "more_feedback": batch["more_feedback"],
        "preview_token": preview_token(batch, secret),
        "scope": "booking_details_only",
    }


def clean_batch(cursor, batch, remove_storage):
    # Storage is not transactional with PostgreSQL. Keep metadata if deletion fails.
    paths = [row["storage_path"] for row in batch["documents"]]
    if paths:
        remove_storage(paths)
    ids = [str(row["id"]) for row in batch["appointments"]]
    result = {"redacted_appointments": 0, "deleted_documents": 0, "deleted_messages": 0, "deleted_chatbot_feedback": 0}
    if ids:
        for table, rows, count in (
            ("appointment_documents", batch["documents"], "deleted_documents"),
            ("clinic_messages", batch["messages"], "deleted_messages"),
        ):
            if rows:
                cursor.execute(f"delete from {table} where id = any(%s::uuid[])", ([str(row["id"]) for row in rows],))
                result[count] = cursor.rowcount
        cursor.execute(f"""
            update appointments set patient_name = 'Deleted record',
                contact_number = 'Deleted', email = null,
                concern = 'Deleted per retention policy', symptom_description = null,
                attachment_url = null, clinic_reply = null, previous_doctor_name = null,
                archive_reason = null, access_code_hash = null,
                retention_until = null, updated_at = now()
            where id = any(%s::uuid[]) and {ELIGIBLE_APPOINTMENTS}
        """, (ids,))
        result["redacted_appointments"] = cursor.rowcount
    feedback_ids = [str(row["id"]) for row in batch["feedback"]]
    if feedback_ids:
        cursor.execute("delete from chatbot_feedback where id = any(%s::uuid[]) and retention_until <= current_date", (feedback_ids,))
        result["deleted_chatbot_feedback"] = cursor.rowcount
    return result
