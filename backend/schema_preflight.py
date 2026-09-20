"""Fail startup safely when the production database schema is incomplete."""
from pathlib import Path

from dotenv import load_dotenv

from db import get_connection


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


def schema_issues(rows):
    observed_columns = {}
    rls_status = {}
    for row in rows:
        table = row["table_name"]
        observed_columns.setdefault(table, set()).add(row["column_name"])
        rls_status[table] = bool(row["rls_enabled"])

    issues = []
    for table, required in sorted(REQUIRED_COLUMNS.items()):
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


def inspect_schema(connection_factory=get_connection):
    with connection_factory() as connection:
        connection.set_session(readonly=True)
        with connection.cursor() as cursor:
            cursor.execute(SCHEMA_QUERY, (sorted(REQUIRED_COLUMNS),))
            return schema_issues(cursor.fetchall())


def main():
    try:
        issues = inspect_schema()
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
        f"{len(REQUIRED_COLUMNS)} required tables are ready with RLS enabled."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
