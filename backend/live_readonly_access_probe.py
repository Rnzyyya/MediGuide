"""Interactive, read-only production authorization probe.

The probe asks for each test account's credentials at runtime, signs in through
the deployed application, and keeps access tokens only in process memory. It
prints status/check labels, never response records, credentials, or tokens.
It does not call application mutation endpoints.
"""

import argparse
import base64
import binascii
import getpass
import json
import os
import sys
from datetime import date
from pathlib import Path

import requests
from dotenv import load_dotenv


DEFAULT_API_URL = "https://orthoguide-api.onrender.com"
ROLE_PROMPTS = (
    ("doctor-a", "doctor"),
    ("doctor-b", "doctor"),
    ("secretary", "secretary"),
    ("clinic-admin", "clinic_admin"),
    ("super-admin", "super_admin"),
)
DIRECT_TABLES = (
    "clinic_staff",
    "clinic_staff_requests",
    "doctors",
    "clinic_schedules",
    "appointments",
    "clinic_messages",
    "appointment_documents",
    "patient_profiles",
    "patient_encounters",
    "patient_encounter_amendments",
    "patient_documents",
    "audit_logs",
    "chatbot_feedback",
)


class ProbeFailure(RuntimeError):
    pass


def request_json(session, method, url, **kwargs):
    response = session.request(method, url, timeout=20, **kwargs)
    try:
        payload = response.json()
    except ValueError:
        payload = None
    return response, payload


def expect_status(checks, label, response, expected):
    if response.status_code != expected:
        raise ProbeFailure(f"{label}: expected {expected}, received {response.status_code}")
    checks.append(label)


def sign_in(session, api_url, label, expected_role):
    print(f"\n{label}: leave email blank to skip this role.")
    email = input("Email: ").strip()
    if not email:
        return None
    password = getpass.getpass("Password (hidden, one attempt only): ")
    response, payload = request_json(
        session,
        "POST",
        f"{api_url}/api/admin/login",
        json={"email": email, "password": password},
    )
    password = ""
    if response.status_code != 200 or not isinstance(payload, dict) or not payload.get("access_token"):
        code = payload.get("code") if isinstance(payload, dict) else "unreadable_response"
        raise ProbeFailure(f"{label} sign-in failed with {response.status_code} ({code})")
    token = payload["access_token"]
    identity_response, identity = request_json(
        session,
        "GET",
        f"{api_url}/api/admin/session",
        headers={"Authorization": f"Bearer {token}"},
    )
    if identity_response.status_code != 200:
        raise ProbeFailure(f"{label} session verification returned {identity_response.status_code}")
    actual_role = ((identity or {}).get("user") or {}).get("role")
    if actual_role != expected_role:
        raise ProbeFailure(f"{label} expected role {expected_role}, received {actual_role or 'unknown'}")
    print(f"PASS {label}: authoritative role is {actual_role}")
    return token


def api_get(session, api_url, token, path):
    return request_json(
        session,
        "GET",
        f"{api_url}{path}",
        headers={"Authorization": f"Bearer {token}"},
    )


def role_api_checks(session, api_url, label, expected_role, token, checks):
    month = date.today().strftime("%Y-%m")
    allowed_reads = (
        "/api/admin/session",
        "/api/appointments?view=requests&page=1",
        "/api/appointments?view=appointments&page=1",
        "/api/patients?page=1",
        "/api/clinic-messages",
        "/api/appointment-documents",
        f"/api/schedules?month={month}&page=1",
    )
    for path in allowed_reads:
        response, _ = api_get(session, api_url, token, path)
        expect_status(checks, f"{label} GET {path.split('?')[0]}", response, 200)

    manager_reads = (
        "/api/doctors/candidates",
        "/api/doctors?archived=true&page=1",
        "/api/schedules?archived=true&page=1",
    )
    manager_status = 200 if expected_role in {"clinic_admin", "super_admin"} else 403
    for path in manager_reads:
        response, _ = api_get(session, api_url, token, path)
        expect_status(checks, f"{label} manager boundary {path.split('?')[0]}", response, manager_status)

    super_admin_reads = (
        "/api/staff?page=1",
        "/api/staff/requests",
        "/api/audit-logs",
        "/api/chat-feedback/summary",
    )
    super_status = 200 if expected_role == "super_admin" else 403
    for path in super_admin_reads:
        response, _ = api_get(session, api_url, token, path)
        expect_status(checks, f"{label} super-admin boundary {path.split('?')[0]}", response, super_status)


def appointment_scope(session, api_url, token):
    appointments = {}
    for view in ("requests", "appointments"):
        response, payload = api_get(
            session,
            api_url,
            token,
            f"/api/appointments?view={view}&page=1",
        )
        if response.status_code != 200 or not isinstance(payload, dict):
            continue
        for appointment in payload.get("appointments") or []:
            appointment_id = appointment.get("id")
            if appointment_id:
                appointments[str(appointment_id)] = appointment
    return appointments


def cross_doctor_read_checks(session, api_url, tokens, checks):
    if not tokens.get("doctor-a") or not tokens.get("doctor-b"):
        print("SKIP cross-doctor IDOR checks: both doctor accounts are required.")
        return
    scopes = {
        label: appointment_scope(session, api_url, tokens[label])
        for label in ("doctor-a", "doctor-b")
    }
    tested = 0
    for source, target in (("doctor-a", "doctor-b"), ("doctor-b", "doctor-a")):
        source_ids = set(scopes[source])
        target_only = next(
            (item for key, item in scopes[target].items() if key not in source_ids),
            None,
        )
        if not target_only:
            print(f"SKIP {source} cross-doctor IDOR: no target-only appointment is available.")
            continue
        appointment_id = str(target_only["id"])
        for path in (
            f"/api/clinic-messages?appointment_id={appointment_id}",
            f"/api/appointment-documents?appointment_id={appointment_id}",
        ):
            response, _ = api_get(session, api_url, tokens[source], path)
            expect_status(checks, f"{source} cross-doctor {path.split('?')[0]}", response, 404)
        source_patient_ids = {
            str(item.get("patient_id"))
            for item in scopes[source].values()
            if item.get("patient_id")
        }
        patient_id = target_only.get("patient_id")
        if patient_id and str(patient_id) not in source_patient_ids:
            response, _ = api_get(session, api_url, tokens[source], f"/api/patients/{patient_id}")
            expect_status(checks, f"{source} cross-doctor patient detail", response, 404)
        tested += 1
    if not tested:
        print("SKIP cross-doctor IDOR result: production data has no safe target-only pair.")


def direct_supabase_checks(session, tokens, checks):
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    publishable_key = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY", "")
    if not supabase_url or not publishable_key:
        print("SKIP direct Supabase RLS checks: public project configuration is unavailable.")
        return
    if publishable_key.startswith("sb_secret_") or publishable_key == os.getenv("SUPABASE_SERVICE_ROLE_KEY"):
        raise ProbeFailure("Refusing to run direct RLS checks with a service-role key")
    if not publishable_key.startswith("sb_publishable_"):
        try:
            _, encoded_claims, _ = publishable_key.split(".")
            claims = json.loads(base64.urlsafe_b64decode(encoded_claims + "=" * (-len(encoded_claims) % 4)))
        except (ValueError, binascii.Error, UnicodeDecodeError):
            raise ProbeFailure("Direct RLS checks require a publishable key or legacy anon key") from None
        # This rejects privileged legacy keys; Supabase still verifies the signature.
        if not isinstance(claims, dict) or claims.get("role") != "anon":
            raise ProbeFailure("Refusing to run direct RLS checks with a non-anon legacy key")

    for label, token in tokens.items():
        if not token:
            continue
        headers = {"apikey": publishable_key, "Authorization": f"Bearer {token}"}
        auth_response, user = request_json(
            session,
            "GET",
            f"{supabase_url}/auth/v1/user",
            headers=headers,
        )
        if (
            auth_response.status_code != 200
            or not isinstance(user, dict)
            or not isinstance(user.get("id"), str)
            or not user["id"]
        ):
            raise ProbeFailure(
                f"{label} Supabase session could not be verified "
                f"(status {auth_response.status_code}); direct RLS checks did not run"
            )
        checks.append(f"{label} Supabase Auth verifies the session")
        for table in DIRECT_TABLES:
            response, payload = request_json(
                session,
                "GET",
                f"{supabase_url}/rest/v1/{table}?select=*&limit=1",
                headers=headers,
            )
            if response.status_code == 200 and payload == []:
                checks.append(f"{label} direct RLS hides {table}")
            elif response.status_code == 403 and isinstance(payload, dict) and payload.get("code") == "42501":
                checks.append(f"{label} direct RLS denies {table}")
            else:
                raise ProbeFailure(
                    f"{label} direct RLS exposed or could not safely verify {table} "
                    f"(status {response.status_code})"
                )

        response, payload = request_json(
            session,
            "POST",
            f"{supabase_url}/storage/v1/object/list/appointment-documents",
            headers={**headers, "Content-Type": "application/json"},
            json={"prefix": "", "limit": 1},
        )
        if response.status_code == 200 and payload == []:
            checks.append(f"{label} direct Storage listing is empty")
        elif (
            response.status_code == 403
            and isinstance(payload, dict)
            and str(payload.get("code") or payload.get("error") or "").lower() in {"accessdenied", "unauthorized"}
        ):
            checks.append(f"{label} direct Storage listing denied")
        else:
            raise ProbeFailure(
                f"{label} direct Storage listing exposed data or failed ambiguously "
                f"(status {response.status_code})"
            )


def main():
    parser = argparse.ArgumentParser(description="Read-only live role and IDOR checks")
    parser.add_argument("--api-url", default=DEFAULT_API_URL)
    args = parser.parse_args()
    api_url = args.api_url.rstrip("/")
    if not api_url.startswith("https://"):
        raise ProbeFailure("The live API URL must use HTTPS")

    load_dotenv(Path(__file__).with_name(".env"))
    session = requests.Session()
    tokens = {}
    checks = []
    for label, role in ROLE_PROMPTS:
        token = sign_in(session, api_url, label, role)
        tokens[label] = token
        if token:
            role_api_checks(session, api_url, label, role, token, checks)

    if not any(tokens.values()):
        raise ProbeFailure("No account was supplied; no live checks ran")
    cross_doctor_read_checks(session, api_url, tokens, checks)
    direct_supabase_checks(session, tokens, checks)
    print(f"\nPASS: {len(checks)} read-only authorization checks. No records were changed.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (KeyboardInterrupt, EOFError):
        print("\nCancelled; no records were changed.", file=sys.stderr)
        raise SystemExit(130)
    except (ProbeFailure, requests.RequestException) as exc:
        print(f"\nFAIL: {exc}. No records were changed.", file=sys.stderr)
        raise SystemExit(1)
