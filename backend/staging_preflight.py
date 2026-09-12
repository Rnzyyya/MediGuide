"""Read-only staging connectivity check; never falls back to production config."""
from pathlib import Path

import psycopg2
from dotenv import dotenv_values


PROJECT_REF = "vgbekaotdlxndmupujyd"
HOST = "aws-0-ap-southeast-1.pooler.supabase.com"
CONFIG_PATH = Path(__file__).with_name(".env.staging.local")


def staging_connection():
    values = dotenv_values(CONFIG_PATH, interpolate=False)
    expected = {
        "STAGING_PROJECT_REF": PROJECT_REF,
        "STAGING_DB_HOST": HOST,
        "STAGING_DB_USER": f"postgres.{PROJECT_REF}",
    }
    if any(values.get(key) != value for key, value in expected.items()):
        raise ValueError("Staging configuration does not match the approved project.")
    password = values.get("STAGING_DB_PASSWORD")
    if not password:
        raise ValueError("Enter the staging database password in backend/.env.staging.local first.")
    return psycopg2.connect(
        host=HOST, port=5432, dbname="postgres", user=expected["STAGING_DB_USER"],
        password=password, sslmode="require", connect_timeout=10,
        application_name="orthoguide_staging_preflight",
    )


def main():
    try:
        connection = staging_connection()
        try:
            connection.set_session(readonly=True)
            with connection.cursor() as cursor:
                cursor.execute("""
                    select tablename, rowsecurity from pg_tables
                    where schemaname = 'public' order by tablename
                """)
                tables = cursor.fetchall()
            print(f"Connected to approved staging project: {PROJECT_REF}")
            print(f"Public tables: {len(tables)}")
            for name, rls in tables:
                print(f"{name}: RLS {'enabled' if rls else 'DISABLED'}")
        finally:
            connection.rollback()
            connection.close()
    except ValueError as exc:
        print(str(exc))
        return 1
    except psycopg2.Error:
        # Connection errors can include credential-bearing DSNs; do not print them.
        print("Staging connection failed. Check password and network access; no credentials were logged.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
