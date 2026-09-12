"""Install reviewed schema into the approved EMPTY staging project only."""
from pathlib import Path

from staging_preflight import PROJECT_REF, staging_connection


def main():
    connection = staging_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("set local statement_timeout = '30s'")
            cursor.execute("select count(*) from pg_tables where schemaname='public'")
            if cursor.fetchone()[0]:
                raise ValueError("Refusing to provision a nonempty public schema.")
            cursor.execute("select count(*) from auth.users")
            if cursor.fetchone()[0]:
                raise ValueError("Refusing to provision a project with existing Auth accounts.")
            for name in [
                "supabase_schema.sql", "patient_records_migration.sql",
                "staff_access_defaults_migration.sql", "staff_onboarding_migration.sql",
                "aic_booking_access_migration.sql", "appointment_documents_migration.sql",
                "clinical_amendments_migration.sql",
            ]:
                cursor.execute(Path(__file__).with_name(name).read_text(encoding="utf-8"))
            cursor.execute("select count(*), bool_and(rowsecurity) from pg_tables where schemaname='public'")
            count, protected = cursor.fetchone()
            if count != 12 or not protected:
                raise ValueError("Schema/RLS verification failed.")
            cursor.execute("select public from storage.buckets where id='appointment-documents'")
            if cursor.fetchone() != (False,):
                raise ValueError("Private bucket verification failed.")
            cursor.execute("select count(*) from clinic_staff")
            if cursor.fetchone()[0]:
                raise ValueError("Unexpected staff grants during provisioning.")
        connection.commit()
        print(f"Provisioned {PROJECT_REF}: 12 RLS-enabled tables, private attachment bucket, no staff accounts.")
        return 0
    except Exception as exc:
        connection.rollback()
        print(f"Provisioning rolled back ({type(exc).__name__}); credentials suppressed.")
        return 1
    finally:
        connection.close()


if __name__ == "__main__":
    raise SystemExit(main())
