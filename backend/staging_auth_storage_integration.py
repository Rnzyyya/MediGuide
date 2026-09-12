"""Real Auth/Storage tests on the fixed staging project, with temporary fixtures.

Application SQL rolls back. Only Auth users and Storage objects created by this
run are removed afterward. Never logs keys, passwords, tokens or signed URLs.
"""
import base64
import io
import logging
import secrets
from contextlib import contextmanager
from unittest.mock import patch
from urllib.parse import urlparse
from uuid import uuid4

import requests
from dotenv import dotenv_values
from psycopg2.extras import RealDictCursor

import app as api
from staging_preflight import CONFIG_PATH, PROJECT_REF, staging_connection


def run():
    values = dotenv_values(CONFIG_PATH, interpolate=False)
    url = f"https://{PROJECT_REF}.supabase.co"
    public = values.get("STAGING_SUPABASE_PUBLISHABLE_KEY")
    secret = values.get("STAGING_SUPABASE_SECRET_KEY")
    if not public or not secret:
        raise ValueError("Staging API keys are missing")
    connection = staging_connection()
    users, checks, paths = [], [], []
    appointment = str(uuid4())
    admin_headers = api.storage_headers(secret)

    def expect(label, condition):
        if not condition:
            raise AssertionError(label)
        checks.append(label)
        print(f"PASS: {label}", flush=True)

    def query(statement, params=()):
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(statement, params)
            return cursor.fetchall() if cursor.description else []

    @contextmanager
    def request_connection():
        class Connection:
            def cursor(self):
                return connection.cursor(cursor_factory=RealDictCursor)
        yield Connection()

    def create_user(label):
        email = f"orthoguide-e2e-{uuid4().hex}@example.com"
        password = secrets.token_urlsafe(36) + "aA1!"
        response = requests.post(f"{url}/auth/v1/admin/users", headers=admin_headers,
                                 json={"email": email, "password": password, "email_confirm": True}, timeout=25)
        expect(f"create temporary {label} Auth account", response.status_code in {200, 201})
        user = response.json()
        users.append(user["id"])
        response = requests.post(f"{url}/auth/v1/token?grant_type=password", headers={"apikey": public},
                                 json={"email": email, "password": password}, timeout=25)
        expect(f"real password sign-in for {label}", response.status_code == 200)
        return user, response.json()["access_token"]

    client = api.app.test_client()

    def call(method, path, token, status=200, **kwargs):
        response = client.open(path, method=method, headers={"Authorization": f"Bearer {token}"}, **kwargs)
        expect(f"{method} {path.split('?')[0]} returns {status}", response.status_code == status)
        return response.get_json()

    try:
        query("set local statement_timeout = '15s'")
        admin, admin_token = create_user("super admin")
        a, token_a = create_user("doctor A")
        b, token_b = create_user("doctor B")
        query("insert into clinic_staff(user_id,email,full_name,role,is_active) values(%s,%s,'Synthetic Admin','super_admin',true)", (admin["id"], admin["email"]))
        doctor_a, doctor_b, patient = (str(uuid4()) for _ in range(3))
        for doctor, label in [(doctor_a, "A"), (doctor_b, "B")]:
            query("insert into doctors(id,name) values(%s,%s)", (doctor, f"Synthetic Doctor {label}"))
        query("insert into patient_profiles(id,full_name,contact_number) values(%s,'Synthetic Patient','09170000001')", (patient,))
        query("""insert into appointments(id,patient_id,doctor_id,patient_name,contact_number,concern,preferred_date,preferred_time,status)
              values(%s,%s,%s,'Synthetic Patient','09170000001','Test only','2099-01-05','09:00','approved')""", (appointment, patient, doctor_a))
        with patch.object(api, "get_connection", request_connection), \
             patch.object(api, "supabase_auth_config", return_value=(url, public)), \
             patch.object(api, "supabase_storage_config", return_value=(url, secret)), \
             patch.object(api, "admin_email_allowlist", return_value=set()):
            for user, token, doctor in [(a, token_a, doctor_a), (b, token_b, doctor_b)]:
                call("GET", "/api/patients", token, 403)
                result = call("POST", "/api/staff/onboarding", token, 201, json={"full_name": "Synthetic Doctor"})
                expect("onboarding stays pending", result["request"]["status"] == "pending")
                call("GET", "/api/patients", token, 403)
                call("POST", f"/api/staff/requests/{user['id']}/approve", token, 403, json={"role": "super_admin"})
                call("POST", f"/api/staff/requests/{user['id']}/approve", admin_token, json={"role": "doctor", "doctor_id": doctor})
                call("GET", "/api/patients", token)
            endpoint = f"/api/appointment-documents?appointment_id={appointment}"
            call("GET", endpoint, token_b, 404)
            png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=")
            def upload(token, status):
                return call("POST", f"/api/appointments/{appointment}/documents", token, status,
                            data={"document_type": "doctor_referral", "file": (io.BytesIO(png), "synthetic.png", "image/png")})
            upload(token_b, 404)
            upload(token_a, 201)
            paths.extend(row["storage_path"] for row in query("select storage_path from appointment_documents where appointment_id=%s", (appointment,)))
            result = call("GET", endpoint, token_a)
            expect("assigned doctor receives one private file", len(result["documents"]) == 1)
            signed = result["documents"][0]["signed_url"]
            expect("signed URL belongs to staging", urlparse(signed).netloc == urlparse(url).netloc)
            response = requests.get(signed, timeout=20)
            expect("signed download contains uploaded bytes", response.status_code == 200 and response.content == png)
            object_path = f"appointment-documents/{paths[0]}"
            response = requests.get(f"{url}/storage/v1/object/public/{object_path}", timeout=20)
            expect("anonymous public download denied", response.status_code >= 400)
            response = requests.get(f"{url}/storage/v1/object/authenticated/{object_path}",
                                    headers={"apikey": public, "Authorization": f"Bearer {token_b}"}, timeout=20)
            expect("other doctor cannot bypass API using Storage", response.status_code >= 400)
            call("GET", endpoint, token_b, 404)
            query("update clinic_staff set is_active=false where user_id=%s", (a["id"],))
            call("GET", endpoint, token_a, 403)
            expect("issued link remains a bearer link until expiry", requests.get(signed, timeout=20).status_code == 200)
            query("update clinic_staff set is_active=true where user_id=%s", (a["id"],))
            query("update appointments set doctor_id=%s where id=%s", (doctor_b, appointment))
            call("GET", endpoint, token_a, 404)
            expect("new assigned doctor receives file", len(call("GET", endpoint, token_b)["documents"]) == 1)
    finally:
        # List this run's unique prefix too, covering uploads that failed after Storage accepted them.
        cleanup_failed = False
        try:
            response = requests.post(f"{url}/storage/v1/object/list/appointment-documents", headers=admin_headers,
                                     json={"prefix": appointment, "limit": 100}, timeout=20)
            if response.status_code == 200:
                paths.extend(f"{appointment}/{obj['name']}" for obj in response.json() if obj.get("id"))
            else:
                cleanup_failed = True
            if paths:
                response = requests.delete(f"{url}/storage/v1/object/appointment-documents", headers=admin_headers,
                                           json={"prefixes": sorted(set(paths))}, timeout=20)
                cleanup_failed |= response.status_code not in {200, 204}
        except requests.RequestException:
            cleanup_failed = True
        connection.rollback()
        connection.close()
        for user_id in users:
            try:
                response = requests.delete(f"{url}/auth/v1/admin/users/{user_id}", headers=admin_headers, timeout=20)
                cleanup_failed |= response.status_code not in {200, 204}
            except requests.RequestException:
                cleanup_failed = True
        if cleanup_failed:
            raise RuntimeError(f"Temporary fixture cleanup incomplete; inspect staging prefix {appointment}")
        print("Cleanup complete: application SQL rolled back; temporary Auth accounts and files removed.", flush=True)
    print(f"PASS: {len(checks)} real Auth/Storage checks on {PROJECT_REF}")


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    try:
        run()
    except (AssertionError, ValueError, RuntimeError) as exc:
        print(f"FAIL: {exc}")
        raise SystemExit(1)
    except Exception as exc:
        print(f"FAIL: {type(exc).__name__}; sensitive exception details suppressed")
        raise SystemExit(1)
