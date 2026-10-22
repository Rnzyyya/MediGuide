"""Fail startup safely when the production database schema is incomplete."""
import argparse
import re
from pathlib import Path

from dotenv import load_dotenv

from db import get_connection
from booking_idempotency import enabled as booking_idempotency_enabled
from clinic_reply_receipts import enabled as clinic_reply_idempotency_enabled


load_dotenv(Path(__file__).with_name(".env"))


REQUIRED_COLUMNS = {
    "appointments": {
        "id", "schedule_id", "doctor_id", "patient_id", "patient_name",
        "contact_number", "consultation_mode", "appointment_type",
        "payment_type", "concern", "preferred_date", "preferred_time",
        "status", "access_code_hash", "privacy_consent_at",
        "retention_until", "archived_at",
    },
    "appointment_documents": {
        "id", "appointment_id", "document_type", "storage_path",
        "mime_type", "file_size", "created_at",
    },
    "audit_logs": {
        "id", "actor_id", "actor_email", "action", "entity_type",
        "entity_id", "details", "created_at",
    },
    "chatbot_feedback": {
        "id", "rating", "reason", "language", "care_category",
        "affected_body_parts", "severity", "duration", "response_source",
        "assessment_schema_version", "created_at", "retention_until",
    },
    "clinic_messages": {
        "id", "appointment_id", "sender", "message", "created_at",
    },
    "clinic_schedules": {
        "id", "doctor_id", "schedule_date", "start_time", "end_time",
        "is_available", "archived_at",
    },
    "clinic_staff": {
        "user_id", "email", "full_name", "doctor_id", "role",
        "is_active", "archived_at",
    },
    "clinic_staff_requests": {
        "user_id", "email", "full_name", "status", "requested_at",
        "reviewed_at", "reviewed_by",
    },
    "doctors": {
        "id", "name", "specialty", "phone", "is_active", "archived_at",
        "daily_patient_limit",
    },
    "patient_documents": {
        "id", "patient_id", "encounter_id", "title", "document_type",
        "file_url", "archived_at",
    },
    "patient_encounter_amendments": {
        "id", "encounter_id", "author_id", "author_email", "reason",
        "amendment", "created_at",
    },
    "patient_encounters": {
        "id", "patient_id", "appointment_id", "doctor_id", "visit_date",
        "chief_complaint", "diagnosis", "treatment_plan", "clinical_notes",
        "status", "archived_at",
    },
    "patient_profiles": {
        "id", "full_name", "date_of_birth", "contact_number", "email",
        "clinical_notes", "archived_at",
    },
}


SCHEMA_QUERY = """
    select columns.table_name,
           columns.column_name,
           classes.relrowsecurity as rls_enabled
    from information_schema.columns
    join pg_catalog.pg_namespace namespaces
      on namespaces.nspname = columns.table_schema
    join pg_catalog.pg_class classes
      on classes.relnamespace = namespaces.oid
     and classes.relname = columns.table_name
     and classes.relkind in ('r', 'p')
    where columns.table_schema = 'public'
      and columns.table_name = any(%s)
    order by columns.table_name, columns.ordinal_position
"""

ACTIVE_SLOT_INDEX = "uq_active_appointment_slot"
ACTIVE_SLOT_COLUMNS = ["doctor_id", "preferred_date", "preferred_time"]
ACTIVE_SLOT_STATUSES = ("pending", "approved", "confirmed")
DAILY_CAPACITY_QUERY = """
    select triggers.tgname as name, triggers.tgenabled as enabled,
           functions.prosecdef as security_definer,
           has_function_privilege('anon', functions.oid, 'EXECUTE') as anon_execute,
           has_function_privilege('authenticated', functions.oid, 'EXECUTE') as authenticated_execute
    from pg_catalog.pg_trigger triggers
    join pg_catalog.pg_class tables on tables.oid = triggers.tgrelid
    join pg_catalog.pg_namespace namespaces on namespaces.oid = tables.relnamespace
    join pg_catalog.pg_proc functions on functions.oid = triggers.tgfoid
    join pg_catalog.pg_namespace fn_namespace on fn_namespace.oid = functions.pronamespace
    where namespaces.nspname = 'public' and fn_namespace.nspname = 'public'
      and functions.proname = triggers.tgname and not triggers.tgisinternal
      and ((tables.relname = 'appointments' and triggers.tgname = 'enforce_doctor_daily_capacity'
            and triggers.tgtype = 23)
        or (tables.relname = 'doctors' and triggers.tgname = 'guard_doctor_daily_limit'
            and triggers.tgtype = 19))
"""


def daily_capacity_issues(rows):
    safe = {
        row['name'] for row in rows
        if row['enabled'] == 'O' and row['security_definer']
        and not row['anon_execute'] and not row['authenticated_execute']
    }
    return [f"missing or unsafe daily capacity trigger: public.{name}"
            for name in sorted({'enforce_doctor_daily_capacity', 'guard_doctor_daily_limit'} - safe)]


ACTIVE_SLOT_INDEX_QUERY = """
    select indexes.indisunique as is_unique,
           indexes.indisvalid as is_valid,
           indexes.indisready as is_ready,
           array(
               select pg_get_indexdef(indexes.indexrelid, key_number, true)
               from generate_series(1, indexes.indnkeyatts) key_number
               order by key_number
           ) as key_columns,
           pg_get_expr(indexes.indpred, indexes.indrelid) as predicate
    from pg_catalog.pg_index indexes
    join pg_catalog.pg_class index_class on index_class.oid = indexes.indexrelid
    join pg_catalog.pg_class table_class on table_class.oid = indexes.indrelid
    join pg_catalog.pg_namespace namespaces on namespaces.oid = table_class.relnamespace
    where namespaces.nspname = 'public'
      and table_class.relname = 'appointments'
      and index_class.relname = %s
"""


def required_columns(require_reply_receipts=False):
    required = dict(REQUIRED_COLUMNS)
    if booking_idempotency_enabled():
        required['booking_request_receipts'] = {'key_hash', 'payload_hash', 'appointment_id', 'expires_at', 'created_at'}
    if require_reply_receipts or clinic_reply_idempotency_enabled():
        required['clinic_reply_receipts'] = {'key_hash', 'payload_hash', 'actor_id', 'appointment_id', 'message_id', 'expires_at', 'created_at'}
    return required


BOOKING_RECEIPT_PK_QUERY = """
    select indexes.indisprimary as is_primary, indexes.indisvalid as is_valid,
           indexes.indisready as is_ready,
           array(select pg_get_indexdef(indexes.indexrelid, n, true)
                 from generate_series(1, indexes.indnkeyatts) n order by n) as key_columns
    from pg_catalog.pg_index indexes
    join pg_catalog.pg_class tables on tables.oid = indexes.indrelid
    join pg_catalog.pg_namespace namespaces on namespaces.oid = tables.relnamespace
    where namespaces.nspname = 'public' and tables.relname = 'booking_request_receipts'
      and indexes.indisprimary
"""


def booking_receipt_pk_issues(row):
    if not row or not row['is_primary'] or not row['is_valid'] or not row['is_ready'] or list(row['key_columns']) != ['key_hash']:
        return ['missing or invalid booking receipt primary key: public.booking_request_receipts']
    return []


REPLY_RECEIPT_PK_QUERY = BOOKING_RECEIPT_PK_QUERY.replace("'booking_request_receipts'", "'clinic_reply_receipts'")
REPLY_RECEIPT_ACCESS_QUERY = """
    select exists(select 1 from pg_policies where schemaname='public'
                  and tablename='clinic_reply_receipts') as has_policies,
           has_table_privilege('anon', 'public.clinic_reply_receipts', 'SELECT,INSERT,UPDATE,DELETE') as anon_access,
           has_table_privilege('authenticated', 'public.clinic_reply_receipts', 'SELECT,INSERT,UPDATE,DELETE') as authenticated_access,
           has_table_privilege('service_role', 'public.clinic_reply_receipts', 'SELECT')
             and has_table_privilege('service_role', 'public.clinic_reply_receipts', 'INSERT')
             and has_table_privilege('service_role', 'public.clinic_reply_receipts', 'DELETE') as backend_access
"""


def reply_receipt_pk_issues(row):
    if not row or not row['is_primary'] or not row['is_valid'] or not row['is_ready'] or list(row['key_columns']) != ['key_hash']:
        return ['missing or invalid clinic reply receipt primary key: public.clinic_reply_receipts']
    return []


def reply_receipt_access_issues(row):
    if not row or row['has_policies'] or row['anon_access'] or row['authenticated_access'] or not row['backend_access']:
        return ['unsafe clinic reply receipt privileges: public.clinic_reply_receipts']
    return []


def schema_issues(rows, require_reply_receipts=False):
    observed_columns = {}
    rls_status = {}
    for row in rows:
        table = row["table_name"]
        observed_columns.setdefault(table, set()).add(row["column_name"])
        rls_status[table] = bool(row["rls_enabled"])

    issues = []
    for table, required in sorted(required_columns(require_reply_receipts).items()):
        if table not in observed_columns:
            issues.append(f"missing table: public.{table}")
            continue

        missing_columns = sorted(required - observed_columns[table])
        if missing_columns:
            issues.append(
                f"missing columns in public.{table}: {', '.join(missing_columns)}"
            )
        if not rls_status.get(table):
            issues.append(f"RLS is disabled: public.{table}")
    return issues


def active_slot_index_issues(row):
    label = f"public.{ACTIVE_SLOT_INDEX}"
    if row is None:
        return [f"missing active appointment slot index: {label}"]
    if (
        not row["is_unique"]
        or not row["is_valid"]
        or not row["is_ready"]
        or list(row["key_columns"]) != ACTIVE_SLOT_COLUMNS
    ):
        return [f"invalid active appointment slot index: {label}"]
    predicate = (row["predicate"] or "").lower()
    predicate_statuses = set(re.findall(r"'([^']+)'", predicate))
    if (
        not re.search(r'\b"?status"?\s*=\s*any\s*\(', predicate)
        or predicate_statuses != set(ACTIVE_SLOT_STATUSES)
        or re.search(r"\b(and|or|not)\b", predicate)
    ):
        return [f"invalid active appointment slot predicate: {label}"]
    return []


def inspect_schema(connection_factory=get_connection, *, require_reply_receipts=False):
    with connection_factory() as connection:
        connection.set_session(readonly=True)
        with connection.cursor() as cursor:
            cursor.execute(SCHEMA_QUERY, (sorted(required_columns(require_reply_receipts)),))
            issues = schema_issues(cursor.fetchall(), require_reply_receipts)
            cursor.execute(ACTIVE_SLOT_INDEX_QUERY, (ACTIVE_SLOT_INDEX,))
            issues.extend(active_slot_index_issues(cursor.fetchone()))
            if booking_idempotency_enabled():
                cursor.execute(BOOKING_RECEIPT_PK_QUERY)
                issues.extend(booking_receipt_pk_issues(cursor.fetchone()))
            if require_reply_receipts or clinic_reply_idempotency_enabled():
                cursor.execute(REPLY_RECEIPT_PK_QUERY)
                issues.extend(reply_receipt_pk_issues(cursor.fetchone()))
                if not any('public.clinic_reply_receipts' in issue for issue in issues):
                    cursor.execute(REPLY_RECEIPT_ACCESS_QUERY)
                    issues.extend(reply_receipt_access_issues(cursor.fetchone()))
            cursor.execute(DAILY_CAPACITY_QUERY)
            issues.extend(daily_capacity_issues(cursor.fetchall()))
            return issues


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--require-clinic-reply-receipts", action="store_true",
        help="Check reply recovery readiness read-only without enabling the feature",
    )
    args = parser.parse_args(argv)
    try:
        issues = inspect_schema(require_reply_receipts=args.require_clinic_reply_receipts)
    except Exception:
        # Database exceptions can contain credential-bearing connection data.
        print(
            "Database schema preflight could not connect. "
            "Check the database configuration and service availability."
        )
        return 1

    if issues:
        print("Database schema preflight failed:")
        for issue in issues:
            print(f"- {issue}")
        print("Apply the pending SQL migrations before deploying this release.")
        return 1

    print(
        "Database schema preflight passed: "
        f"{len(required_columns(args.require_clinic_reply_receipts))} required tables have RLS and required booking indexes are ready."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
