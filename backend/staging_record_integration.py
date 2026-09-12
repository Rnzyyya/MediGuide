"""Real staging SQL/API authorization tests; all schema and fixture changes roll back.

Only the external Auth user-verification response is substituted. Staff-role
lookup, application handlers, SQL, and Postgres role enforcement run for real.
Never uses backend/.env database credentials or commits changes.
"""
import json
import logging
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import Mock, patch
from uuid import uuid4

import psycopg2
from psycopg2 import sql
from psycopg2.extras import RealDictCursor

import app as api
from staging_preflight import PROJECT_REF, staging_connection


def run():
    connection = staging_connection()
    checks = []
    root = Path(__file__).parent

    def expect(label, condition):
        if not condition:
            raise AssertionError(label)
        checks.append(label)

    def query(statement, params=(), one=False):
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(statement, params)
            if cursor.description:
                return cursor.fetchone() if one else cursor.fetchall()

    def insert(table, **values):
        values.setdefault("id", str(uuid4()))
        query(sql.SQL("insert into {} ({}) values ({})").format(
            sql.Identifier(table), sql.SQL(",").join(map(sql.Identifier, values)),
            sql.SQL(",").join(sql.Placeholder() for _ in values)), tuple(values.values()))
        return values["id"]

    @contextmanager
    def request_connection():
        class Connection:
            def cursor(self):
                return connection.cursor(cursor_factory=RealDictCursor)
        yield Connection()

    try:
        query("set local statement_timeout = '15s'")
        expect("staging is empty before schema test", not query("select tablename from pg_tables where schemaname='public'"))
        expect("no existing auth accounts are migrated", query("select count(*) as n from auth.users", one=True)["n"] == 0)
        # Synthetic Auth rows have no password or identity credentials and roll back.
        for index, (app_meta, user_meta) in enumerate([
            ({}, {}), ({"role": "doctor"}, {}), ({"role": "admin"}, {}),
            ({}, {"role": "super_admin"}),
        ]):
            query("""insert into auth.users(id,aud,role,email,raw_app_meta_data,raw_user_meta_data)
                values (%s,'authenticated','authenticated',%s,%s::jsonb,%s::jsonb)""",
                (str(uuid4()), f"migration-{index}@example.invalid", json.dumps(app_meta), json.dumps(user_meta)))
        for name in ["supabase_schema.sql", "patient_records_migration.sql", "staff_onboarding_migration.sql", "aic_booking_access_migration.sql", "appointment_documents_migration.sql", "clinical_amendments_migration.sql"]:
            query((root / name).read_text(encoding="utf-8"))
        expect("Auth accounts and metadata do not auto-enroll as staff", query("select count(*) as n from clinic_staff", one=True)["n"] == 0)
        expect("migration does not invent pending approvals", query("select count(*) as n from clinic_staff_requests", one=True)["n"] == 0)
        tables = query("select tablename, rowsecurity from pg_tables where schemaname='public'")
        expect("all application tables have RLS", bool(tables) and all(row["rowsecurity"] for row in tables))
        bucket = query("select public, file_size_limit from storage.buckets where id='appointment-documents'", one=True)
        expect("attachment bucket private and size limited", bucket and not bucket["public"] and bucket["file_size_limit"] == 10485760)

        doctor_a = insert("doctors", name="Synthetic Doctor A")
        doctor_b = insert("doctors", name="Synthetic Doctor B")
        staff_a, staff_b = str(uuid4()), str(uuid4())
        for staff_id, doctor_id, email in [(staff_a, doctor_a, "doctor-a@example.invalid"), (staff_b, doctor_b, "doctor-b@example.invalid")]:
            query("insert into clinic_staff (user_id,email,full_name,doctor_id,role,is_active) values (%s,%s,'Synthetic Doctor',%s,'doctor',true)", (staff_id, email, doctor_id))
        query((root / "patient_records_migration.sql").read_text(encoding="utf-8"))
        query((root / "staff_access_defaults_migration.sql").read_text(encoding="utf-8"))
        staff_rows = query("select user_id,role,is_active,doctor_id from clinic_staff order by user_id")
        expect("rerun preserves explicit staff approval and never promotes first doctor", len(staff_rows) == 2 and all(r["role"] == "doctor" and r["is_active"] for r in staff_rows))
        query("savepoint omitted_role")
        try:
            query("insert into clinic_staff(user_id,email) values (%s,'omitted-role@example.invalid')", (str(uuid4()),))
            expect("omitted staff role rejected", False)
        except psycopg2.errors.NotNullViolation:
            checks.append("omitted staff role rejected")
        finally:
            query("rollback to savepoint omitted_role")
            query("release savepoint omitted_role")
        query("savepoint inactive_default")
        query("insert into clinic_staff(user_id,email,role) values (%s,'inactive-default@example.invalid','secretary')", (str(uuid4()),))
        expect("explicit role alone does not activate staff", not query("select is_active from clinic_staff where email='inactive-default@example.invalid'", one=True)["is_active"])
        query("rollback to savepoint inactive_default")
        query("release savepoint inactive_default")
        patient_a = insert("patient_profiles", full_name="Synthetic Patient A", contact_number="09170000001", clinical_notes="Legacy staff-only note")
        patient_b = insert("patient_profiles", full_name="Synthetic Patient B", contact_number="09170000002")

        def appointment(patient, doctor, time):
            return insert("appointments", patient_id=patient, doctor_id=doctor,
                          patient_name="Synthetic Patient", contact_number="09170000001",
                          concern="Synthetic test", preferred_date="2099-01-05", preferred_time=time, status="completed")

        appt_a = appointment(patient_a, doctor_a, "09:00")
        appt_b = appointment(patient_b, doctor_b, "09:30")
        shared_b = appointment(patient_a, doctor_b, "10:00")
        encounter_a = insert("patient_encounters", patient_id=patient_a, doctor_id=doctor_a, appointment_id=appt_a, clinical_notes="A private note")
        encounter_b = insert("patient_encounters", patient_id=patient_a, doctor_id=doctor_b, appointment_id=shared_b, clinical_notes="B private note")
        document_a = insert("patient_documents", patient_id=patient_a, encounter_id=encounter_a, title="A document", file_url="https://example.invalid/a.pdf")
        document_b = insert("patient_documents", patient_id=patient_a, encounter_id=encounter_b, title="B document", file_url="https://example.invalid/b.pdf")
        insert("patient_documents", patient_id=patient_a, title="Unlinked staff document", file_url="https://example.invalid/legacy.pdf")
        insert("clinic_messages", appointment_id=appt_a, sender="clinic", message="A test message")
        insert("clinic_messages", appointment_id=shared_b, sender="clinic", message="B test message")

        current_user = {"id": staff_a, "email": "doctor-a@example.invalid", "app_metadata": {"role": "doctor"}}

        def verified_user(url, **_kwargs):
            if url != f"https://{PROJECT_REF}.supabase.co/auth/v1/user":
                raise AssertionError("Unexpected external request")
            return Mock(status_code=200, json=lambda: dict(current_user))

        client = api.app.test_client()

        def call(method, path, status=200, data=None):
            response = client.open(path, method=method, json=data or {}, headers={"Authorization": "Bearer synthetic-test-identity"})
            expect(f"{method} {path.split('?')[0]} returns {status}", response.status_code == status)
            return response.get_json()

        with patch.object(api, "get_connection", request_connection), \
             patch.object(api, "supabase_auth_config", return_value=(f"https://{PROJECT_REF}.supabase.co", "synthetic-unused-key")), \
             patch.object(api, "admin_email_allowlist", return_value=set()), \
             patch.object(api.requests, "get", side_effect=verified_user):
            rows = call("GET", "/api/patients")["patients"]
            expect("doctor A directory excludes B-only patient", {p["id"] for p in rows} == {patient_a})
            expect("visit metadata excludes other doctor", rows[0]["appointment_count"] == 1)
            expect("directory strips legacy notes", "clinical_notes" not in rows[0])
            expect("search totals do not reveal B-only patient", call("GET", "/api/patients?search=Synthetic%20Patient%20B")["pagination"]["total"] == 0)
            details = call("GET", f"/api/patients/{patient_a}")
            expect("shared patient appointments scoped", {a["id"] for a in details["appointments"]} == {appt_a})
            expect("shared patient encounters scoped", {e["id"] for e in details["encounters"]} == {encounter_a})
            expect("shared patient documents scoped", {d["id"] for d in details["documents"]} == {document_a})
            expect("detail strips legacy notes", "clinical_notes" not in details["patient"])
            call("GET", f"/api/patients/{patient_b}", 404)
            call("PATCH", f"/api/patients/{patient_b}", 404, {"full_name": "Denied overwrite"})
            call("PATCH", f"/api/encounters/{encounter_b}", 404, {"clinical_notes": "Denied overwrite"})
            call("PATCH", f"/api/documents/{document_b}", 404, {"title": "Denied overwrite"})
            for kind, target in [("appointments", appt_b), ("encounters", encounter_b), ("documents", document_b)]:
                call("POST", f"/api/{kind}/{target}/archive", 404)
                call("POST", f"/api/{kind}/{target}/restore", 404)
            call("GET", f"/api/clinic-messages?appointment_id={shared_b}", 404)
            call("POST", "/api/clinic-messages", 404, {"sender": "clinic", "appointment_id": shared_b, "message": "Denied message"})
            call("GET", f"/api/appointment-documents?appointment_id={appt_b}", 404)
            expect("bulk conversations scoped", len(call("GET", "/api/clinic-messages")["messages"]) == 1)
            call("PATCH", f"/api/encounters/{encounter_a}", 403, {"doctor_id": doctor_b})
            call("PATCH", f"/api/encounters/{encounter_a}", 404, {"appointment_id": appt_b})
            call("PATCH", f"/api/documents/{document_a}", 404, {"encounter_id": encounter_b})
            call("PATCH", f"/api/encounters/{encounter_a}", 200, {"clinical_notes": "Permitted A note"})
            call("POST", f"/api/encounters/{encounter_a}/archive")
            details = call("GET", f"/api/patients/{patient_a}")
            expect("own archived encounter visible", [e["id"] for e in details["archived_encounters"]] == [encounter_a])
            call("POST", f"/api/encounters/{encounter_a}/restore")
            query("update clinic_staff set is_active=false where user_id=%s", (staff_a,))
            call("GET", "/api/patients", 403)
            query("update clinic_staff set is_active=true where user_id=%s", (staff_a,))
            query("savepoint missing_staff")
            query("delete from clinic_staff where user_id=%s", (staff_a,))
            call("GET", "/api/patients", 403)
            query("rollback to savepoint missing_staff")
            query("release savepoint missing_staff")
            query("update appointments set doctor_id=%s where id=%s", (doctor_b, appt_a))
            call("GET", f"/api/patients/{patient_a}", 404)
            call("GET", f"/api/clinic-messages?appointment_id={appt_a}", 404)
            current_user.update(id=staff_b, email="doctor-b@example.invalid")
            expect("doctor B receives reassigned appointment", len(call("GET", f"/api/clinic-messages?appointment_id={appt_a}")["messages"]) == 1)
            details = call("GET", f"/api/patients/{patient_a}")
            expect("reassignment does not expose previous doctor notes", {e["id"] for e in details["encounters"]} == {encounter_b})

        # Direct database clients must not bypass the API with anon/authenticated roles.
        for role in ["anon", "authenticated"]:
            for table in [row["tablename"] for row in tables]:
                query("savepoint role_probe")
                try:
                    query(sql.SQL("set local role {}").format(sql.Identifier(role)))
                    query("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": staff_a, "role": role}),))
                    visible = query(sql.SQL("select * from {} limit 1").format(sql.Identifier(table)))
                    expect(f"{role} cannot directly read {table}", not visible)
                except psycopg2.errors.InsufficientPrivilege:
                    checks.append(f"{role} lacks direct read privilege on {table}")
                finally:
                    query("rollback to savepoint role_probe")
                    query("release savepoint role_probe")
            for command in [
                "insert into patient_profiles(full_name,contact_number) values ('Denied','09170000003')",
                "update patient_profiles set full_name='Denied' returning id",
                "delete from patient_profiles returning id",
            ]:
                query("savepoint write_probe")
                try:
                    query(sql.SQL("set local role {}").format(sql.Identifier(role)))
                    rows = query(command)
                    expect(f"{role} cannot directly {command.split()[0]} patient data", command.startswith(("update", "delete")) and not rows)
                except psycopg2.errors.InsufficientPrivilege:
                    checks.append(f"{role} direct {command.split()[0]} denied")
                finally:
                    query("rollback to savepoint write_probe")
                    query("release savepoint write_probe")
        return {"project": PROJECT_REF, "passed_checks": len(checks), "checks": checks,
                "auth_boundary": "External user verification substituted; real staff lookup and SQL executed.",
                "storage_boundary": "Bucket metadata checked; no Storage API upload/download or signed URL tested.",
                "cleanup": "All schema, bucket metadata, and synthetic records rolled back."}
    finally:
        connection.rollback()
        connection.close()


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    try:
        print(json.dumps(run(), indent=2))
    except AssertionError as exc:
        print(f"FAIL: {exc}. Transaction rolled back.")
        raise SystemExit(1)
    except Exception as exc:
        print(f"FAIL: {type(exc).__name__}; credentials and database detail suppressed. Transaction rolled back.")
        raise SystemExit(1)
