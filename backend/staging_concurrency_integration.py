"""Two independent staging transactions exercise real authorization locks.

Only uniquely identified synthetic fixtures are committed and then removed.
No Auth accounts, production connections or external file requests are used.
"""
import psycopg2
from psycopg2.extras import RealDictCursor
from uuid import uuid4

import app as api
from staging_preflight import staging_connection


def run():
    setup = staging_connection()
    reader = staging_connection()
    writer = staging_connection()
    doctor_a, doctor_b, patient, appointment, encounter, document = [str(uuid4()) for _ in range(6)]
    checks = 0

    def query(connection, statement, params=()):
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(statement, params)

    def guard(kind):
        with api.app.test_request_context():
            api.g.admin_user = {"clinic_role": "doctor", "clinic_staff_doctor_id": doctor_a}
            with reader.cursor(cursor_factory=RealDictCursor) as cursor:
                if kind == "appointment":
                    return api.require_assigned_doctor_appointment(cursor, api.g.admin_user, appointment)
                return api.require_doctor_record_access(cursor, **{
                    "patient": {"patient_id": patient}, "encounter": {"encounter_id": encounter},
                    "document": {"document_id": document},
                }[kind])

    try:
        for connection in (setup, reader, writer):
            query(connection, "set statement_timeout = '5s'")
            connection.commit()
        query(writer, "set lock_timeout = '500ms'")
        writer.commit()
        query(setup, "insert into doctors(id,name) values(%s,'Concurrency Doctor A'),(%s,'Concurrency Doctor B')", (doctor_a, doctor_b))
        query(setup, "insert into patient_profiles(id,full_name,contact_number) values(%s,'Concurrency Patient','09170000009')", (patient,))
        query(setup, """insert into appointments(id,patient_id,doctor_id,patient_name,contact_number,concern,preferred_date,preferred_time,status)
              values(%s,%s,%s,'Concurrency Patient','09170000009','Synthetic','2099-01-06','09:00','approved')""", (appointment, patient, doctor_a))
        query(setup, "insert into patient_encounters(id,patient_id,doctor_id,appointment_id) values(%s,%s,%s,%s)", (encounter, patient, doctor_a, appointment))
        query(setup, "insert into patient_documents(id,patient_id,encounter_id,title,file_url) values(%s,%s,%s,'Synthetic','https://example.invalid/test')", (document, patient, encounter))
        setup.commit()
        for kind in ("appointment", "patient", "encounter", "document"):
            assert guard(kind) is None, f"{kind}: original doctor denied"
            checks += 1
            try:
                query(writer, "update appointments set doctor_id=%s where id=%s", (doctor_b, appointment))
            except psycopg2.errors.LockNotAvailable:
                checks += 1
                print(f"PASS: {kind} access holds assignment stable during its transaction", flush=True)
            else:
                raise AssertionError(f"{kind}: reassignment bypassed in-flight authorization lock")
            finally:
                writer.rollback()
                reader.rollback()
            query(writer, "update appointments set doctor_id=%s where id=%s", (doctor_b, appointment))
            writer.commit()
            result = guard(kind)
            assert result is not None and result[1] == 404, f"{kind}: old doctor retained access"
            checks += 1
            reader.rollback()
            query(writer, "update appointments set doctor_id=%s where id=%s", (doctor_a, appointment))
            writer.commit()
        print(f"PASS: {checks} independent-transaction checks", flush=True)
    finally:
        reader.rollback()
        writer.rollback()
        reader.close()
        writer.close()
        setup.rollback()
        try:
            for table, identifier in [("patient_documents", document), ("patient_encounters", encounter),
                                      ("appointments", appointment), ("patient_profiles", patient),
                                      ("doctors", doctor_a), ("doctors", doctor_b)]:
                query(setup, f"delete from {table} where id=%s", (identifier,))
            setup.commit()
            print("Synthetic concurrency fixtures removed.", flush=True)
        finally:
            setup.close()


if __name__ == "__main__":
    try:
        run()
    except AssertionError as exc:
        print(f"FAIL: {exc}")
        raise SystemExit(1)
    except Exception as exc:
        print(f"FAIL: {type(exc).__name__}; inspect staging fixture cleanup before retrying")
        raise SystemExit(1)
