"""Real booking, reply and retention transactions in a disposable PostgreSQL cluster.

No external DSN is accepted. Run explicitly; ordinary unit discovery does not
start a database. Supabase Auth/Storage and hosted deployment are not tested.
"""
import argparse
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from threading import Event
from unittest.mock import Mock, patch
from uuid import uuid4

import psycopg2
from psycopg2.extras import RealDictCursor


BACKEND = Path(__file__).resolve().parent
MIGRATIONS = (
    "supabase_schema.sql", "patient_records_migration.sql",
    "clinical_amendments_migration.sql", "appointment_documents_migration.sql",
    "booking_idempotency_migration.sql",
    "clinic_reply_receipts_migration.sql",
    "doctor_capacity_migration.sql",
)


def run_binary(binary, *arguments):
    # A Windows background server can inherit pipes and keep communicate() open.
    with tempfile.TemporaryFile(mode="w+", encoding="utf-8") as output:
        result = subprocess.run(
            [str(binary), *map(str, arguments)], stdout=output, stderr=subprocess.STDOUT,
            timeout=90, creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        )
        if result.returncode:
            output.seek(0)
            raise RuntimeError(f"{binary.name} failed: {output.read().strip()}")


def local_parameters(port, password):
    if type(port) is not int or not 1024 <= port <= 65535 or not password:
        raise ValueError("A valid local test port and password are required")
    return {
        "host": "127.0.0.1", "hostaddr": "127.0.0.1", "port": port, "user": "booking_test_owner",
        "password": password, "dbname": "postgres", "sslmode": "disable",
        "connect_timeout": 5, "options": "-c statement_timeout=8000 -c lock_timeout=6000",
    }


@contextmanager
def disposable_cluster(binary_directory):
    binaries = Path(binary_directory).resolve()
    suffix = ".exe" if os.name == "nt" else ""
    initdb, pg_ctl, postgres = [binaries / (name + suffix) for name in ("initdb", "pg_ctl", "postgres")]
    if not all(binary.is_file() for binary in (initdb, pg_ctl, postgres)):
        raise ValueError("Pass a local directory containing initdb, pg_ctl, and postgres")
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]
    temporary_parent = Path(tempfile.gettempdir()).resolve()
    root = Path(tempfile.mkdtemp(prefix="orthoguide-booking-pg-", dir=temporary_parent)).resolve()
    data = root / "data"
    password_file = root / "password.txt"
    password = secrets.token_urlsafe(32)
    started = False
    stopped = True
    try:
        password_file.write_text(password + "\n", encoding="ascii")
        if os.name != "nt":
            password_file.chmod(0o600)
        run_binary(initdb, "-D", data, "-U", "booking_test_owner", "--encoding=UTF8",
                   "--locale=C", "--auth=scram-sha-256", "--pwfile", password_file)
        password_file.unlink()
        # Only loopback TCP; no Unix socket, system service, or production configuration.
        stopped = False
        run_binary(pg_ctl, "-D", data, "-l", root / "server.log", "-w", "-t", "30",
                   "-o", f'-h 127.0.0.1 -p {port} -k ""', "start")
        started = True
        stopped = False
        parameters = local_parameters(port, password)
        with closing(psycopg2.connect(**parameters)) as connection:
            with connection.cursor() as cursor:
                cursor.execute("show listen_addresses")
                if cursor.fetchone()[0] != "127.0.0.1":
                    raise RuntimeError("Test server is not restricted to loopback")
                cursor.execute("show server_version")
                print(f"Local PostgreSQL {cursor.fetchone()[0]}; synthetic disposable cluster.", flush=True)
        yield parameters
    finally:
        try:
            # A failed start can still leave a server running; inspect its own PID file.
            if started or (data / "postmaster.pid").exists():
                run_binary(pg_ctl, "-D", data, "-m", "fast", "-w", "-t", "30", "stop")
                stopped = True
        finally:
            if stopped:
                if root.parent != temporary_parent or not root.name.startswith("orthoguide-booking-pg-"):
                    raise RuntimeError("Unexpected synthetic cluster cleanup path")
                shutil.rmtree(root)
                print("Disposable PostgreSQL stopped; synthetic cluster removed.", flush=True)
            else:
                # Never recursively remove the data directory of a possibly running server.
                print(f"STOP FAILED: retained isolated test directory {root}", flush=True)


class LocalRunnerSafetyChecks(unittest.TestCase):
    def test_parameters_do_not_use_external_database_environment(self):
        with patch.dict(os.environ, {
            "SUPABASE_DB_URL": "postgresql://example.invalid/live",
            "PGHOST": "example.invalid", "PGHOSTADDR": "203.0.113.1",
        }):
            parameters = local_parameters(15432, "synthetic-secret")
        self.assertEqual(parameters["host"], "127.0.0.1")
        self.assertEqual(parameters["hostaddr"], "127.0.0.1")
        self.assertEqual(parameters["dbname"], "postgres")
        self.assertEqual(parameters["user"], "booking_test_owner")
        self.assertEqual(parameters["port"], 15432)

    def test_invalid_ports_and_missing_password_are_rejected(self):
        for port, password in ((True, "synthetic"), (543, "synthetic"), (65536, "synthetic"), ("5432", "synthetic"), (15432, "")):
            with self.assertRaises(ValueError):
                local_parameters(port, password)

    def test_missing_binaries_fail_before_starting_any_process(self):
        with tempfile.TemporaryDirectory() as missing, patch(__name__ + ".run_binary") as execute:
            with self.assertRaises(ValueError), disposable_cluster(missing):
                self.fail("A database must not start without its binaries")
            execute.assert_not_called()


class BookingPostgresChecks(unittest.TestCase):
    parameters = None
    api = None

    @classmethod
    def setUpClass(cls):
        with cls.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    create role anon nologin;
                    create role authenticated nologin;
                    create role service_role nologin bypassrls;
                    create schema storage;
                    create table storage.buckets (
                        id text primary key, name text, public boolean,
                        file_size_limit bigint, allowed_mime_types text[]
                    );
                """)
                for migration in MIGRATIONS:
                    cursor.execute((BACKEND / migration).read_text(encoding="utf-8"))
                cursor.execute("grant usage on schema public to anon, authenticated, service_role")
                # Existing backend table grants; receipt privileges come ONLY from its migration.
                cursor.execute("""
                    grant select, insert, update, delete on doctors, clinic_schedules,
                    patient_profiles, appointments, appointment_documents, audit_logs,
                    chatbot_feedback, clinic_messages, clinic_staff, clinic_staff_requests,
                    patient_documents, patient_encounter_amendments, patient_encounters
                    to service_role;
                    delete from doctors;
                """)

    @classmethod
    @contextmanager
    def connect(cls):
        if cls.parameters is None or any(cls.parameters.get(field) != "127.0.0.1" for field in ("host", "hostaddr")):
            raise RuntimeError("Only the runner-owned loopback cluster may be used")
        connection = psycopg2.connect(**cls.parameters, cursor_factory=RealDictCursor)
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    @contextmanager
    def backend_connection(self):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("set role service_role")
            connection.commit()
            yield connection

    def setUp(self):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("truncate clinic_reply_receipts, booking_request_receipts, appointments, patient_profiles, doctors, chatbot_feedback, audit_logs cascade")
                cursor.execute("insert into doctors(name) values('Synthetic Concurrency Doctor') returning id")
                self.doctor = str(cursor.fetchone()["id"])
                cursor.execute("""
                    insert into clinic_schedules(doctor_id,schedule_date,start_time,end_time)
                    values(%s,%s,'09:00','12:00') returning id
                """, (self.doctor, self.api.clinic_today() + timedelta(days=1)))
                self.schedule = str(cursor.fetchone()["id"])
        self.payload = {
            "schedule_id": self.schedule, "preferred_time": "09:00",
            "patient_name": "Synthetic Concurrency Patient", "contact_number": "09170000001",
            "concern": "Synthetic booking check", "date_of_birth": "2000-01-02",
            "consultation_mode": "face_to_face", "appointment_type": "new",
            "consent_to_data_processing": True,
        }
        self.key = self.new_key()
        for mock in (
            patch.object(self.api, "get_connection", self.backend_connection),
            # Limiter has its own regressions; these tests exercise DB transactions.
            patch.object(self.api, "enforce_rate_limit", return_value=None),
        ):
            mock.start()
            self.addCleanup(mock.stop)

    @staticmethod
    def new_key():
        return f"v1.{int(datetime.now(timezone.utc).timestamp())}.{uuid4()}"

    def post(self, key=None, payload=None):
        # One independent Flask context and DB connection for each worker/request.
        with self.api.app.test_client() as client:
            response = client.post("/api/appointments", json=payload or self.payload,
                                   headers={"Idempotency-Key": key or self.key})
            return response.status_code, response.get_json(), response.headers.get("Cache-Control")

    def counts(self):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""select (select count(*) from appointments) as appointments,
                    (select count(*) from patient_profiles) as patients,
                    (select count(*) from booking_request_receipts) as receipts""")
                return dict(cursor.fetchone())

    def seed_daily_capacity(self, count, *, status='pending', doctor=None, day=None):
        doctor = doctor or self.doctor
        day = day or self.api.clinic_today() + timedelta(days=1)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""insert into appointments
                    (doctor_id,patient_name,contact_number,concern,preferred_date,preferred_time,status)
                    select %s,'Synthetic Capacity Patient','09170000009','Synthetic only',%s,
                           (time '00:00' + n * interval '30 minutes')::time,%s
                    from generate_series(0,%s) n returning id""", (doctor, day, status, count - 1))
                return [str(row['id']) for row in cursor.fetchall()]

    def capacity_shift(self, *, doctor=None, day=None, start='15:00', end='16:00'):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""insert into clinic_schedules(doctor_id,schedule_date,start_time,end_time)
                    values(%s,%s,%s,%s) returning id""", (doctor or self.doctor,
                    day or self.api.clinic_today() + timedelta(days=1), start, end))
                return str(cursor.fetchone()['id'])

    def test_daily_thirtieth_booking_succeeds_replay_does_not_consume_another_place(self):
        self.seed_daily_capacity(29)
        self.payload.update(schedule_id=self.capacity_shift(), preferred_time='15:00')
        saved = self.post()
        self.assertEqual(saved[0], 201, saved[1])
        self.assertEqual(self.post()[0], 200)
        before = self.counts()
        rejected = self.post(self.new_key(), {**self.payload, 'preferred_time': '15:30'})
        self.assertEqual(rejected[0], 409, rejected[1])
        self.assertEqual(rejected[1]['code'], 'doctor_daily_limit_reached')
        self.assertEqual(self.counts(), before)
        self.assertEqual(before, {'appointments': 30, 'patients': 1, 'receipts': 1})

    def test_daily_last_place_is_serialized_across_different_shifts(self):
        self.seed_daily_capacity(29)
        self.payload.update(schedule_id=self.capacity_shift(), preferred_time='15:00')
        other_shift = self.capacity_shift(start='17:00', end='18:00')
        with self.held_first_commit() as (workers, first, release):
            competing = workers.submit(self.post, self.new_key(), {
                **self.payload, 'schedule_id': other_shift, 'preferred_time': '17:00',
                'patient_name': 'Synthetic Other Capacity Patient', 'contact_number': '09170000002',
            })
            blocked = False
            deadline = time.monotonic() + 4
            while time.monotonic() < deadline:
                with self.connect() as connection:
                    with connection.cursor() as cursor:
                        cursor.execute("""select count(*) as blocked from pg_stat_activity
                            where pid <> pg_backend_pid() and wait_event_type='Lock'
                              and query like '%%insert into appointments%%'""")
                        blocked = cursor.fetchone()['blocked'] > 0
                if blocked:
                    break
                time.sleep(0.02)
            self.assertTrue(blocked, 'Cross-shift booking did not wait on the daily gate')
            release.set()
            self.assertEqual(first.result(timeout=10)[0], 201)
            loser = competing.result(timeout=10)
        self.assertEqual(loser[0], 409, loser[1])
        self.assertEqual(loser[1]['code'], 'doctor_daily_limit_reached')
        self.assertEqual(self.counts(), {'appointments': 30, 'patients': 1, 'receipts': 1})

    def test_daily_lower_limit_cancellation_decline_and_archived_completion(self):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute('update doctors set daily_patient_limit=2 where id=%s', (self.doctor,))
        completed = self.seed_daily_capacity(1, status='completed')[0]
        pending = self.seed_daily_capacity(1)[0]
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute('update appointments set archived_at=now() where id=%s', (completed,))
        self.payload.update(schedule_id=self.capacity_shift(), preferred_time='15:00')
        self.assertEqual(self.post()[1]['code'], 'doctor_daily_limit_reached')
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("update appointments set status='cancelled' where id=%s", (pending,))
        saved = self.post()
        self.assertEqual(saved[0], 201, saved[1])
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("update appointments set status='declined' where id=%s", (saved[1]['appointment']['id'],))
        self.assertEqual(self.post(self.new_key(), {**self.payload, 'preferred_time': '15:30'})[0], 201)

    def wait_for_capacity_query_lock(self, marker):
        deadline = time.monotonic() + 4
        while time.monotonic() < deadline:
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("""select count(*) as blocked from pg_stat_activity
                        where pid <> pg_backend_pid() and wait_event_type='Lock'
                          and query like %s""", (f'%{marker}%',))
                    if cursor.fetchone()['blocked']:
                        return
            time.sleep(0.02)
        self.fail('Capacity operation did not wait on the real doctor gate')

    def test_daily_stale_repeatable_read_snapshot_cannot_overbook(self):
        self.seed_daily_capacity(29)
        self.payload.update(schedule_id=self.capacity_shift(), preferred_time='15:00')

        def stale_insert():
            try:
                with self.connect() as connection:
                    connection.set_session(isolation_level='REPEATABLE READ')
                    with connection.cursor() as cursor:
                        cursor.execute('select count(*) as total from appointments')
                        self.assertEqual(cursor.fetchone()['total'], 29)
                        cursor.execute("""/* capacity-repeatable */ insert into appointments
                            (doctor_id,patient_name,contact_number,concern,preferred_date,preferred_time)
                            values(%s,'Synthetic Stale Snapshot','09170000003','Synthetic only',%s,'23:00')""",
                            (self.doctor, self.api.clinic_today() + timedelta(days=1)))
                return 'inserted'
            except psycopg2.Error as exc:
                return exc.pgcode

        with self.held_first_commit() as (workers, first, release):
            competing = workers.submit(stale_insert)
            self.wait_for_capacity_query_lock('capacity-repeatable')
            release.set()
            self.assertEqual(first.result(timeout=10)[0], 201)
            self.assertEqual(competing.result(timeout=10), '40001')
        self.assertEqual(self.counts()['appointments'], 30)

    def test_daily_concurrent_limit_reduction_rechecks_committed_bookings(self):
        self.seed_daily_capacity(29)
        self.payload.update(schedule_id=self.capacity_shift(), preferred_time='15:00')

        def lower_limit():
            with self.api.app.test_client() as client:
                response = client.patch('/api/doctors/' + self.doctor, json={'daily_patient_limit': 29})
                return response.status_code, response.json

        manager = {**self.reply_actor(), 'clinic_role': 'clinic_admin'}
        with patch.object(self.api, 'authenticate_admin_request', return_value=(manager, None)):
            with self.held_first_commit() as (workers, first, release):
                competing = workers.submit(lower_limit)
                self.wait_for_capacity_query_lock('update doctors')
                release.set()
                self.assertEqual(first.result(timeout=10)[0], 201)
                refused = competing.result(timeout=10)
        self.assertEqual(refused[0], 409, refused[1])
        self.assertEqual(refused[1]['code'], 'doctor_daily_limit_below_bookings')

    def test_daily_same_day_reschedule_does_not_require_an_extra_place(self):
        self.seed_daily_capacity(29)
        self.payload.update(schedule_id=self.capacity_shift(), preferred_time='15:00')
        saved = self.post()
        self.assertEqual(saved[0], 201)
        other_shift = self.capacity_shift(start='17:00', end='18:00')
        with self.api.app.test_client() as client:
            response = client.patch('/api/appointments/' + saved[1]['appointment']['id'],
                json={'schedule_id': other_shift, 'preferred_time': '17:00'},
                headers={'X-Appointment-Access-Code': saved[1]['access_code']})
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(response.json['appointment']['schedule_id'], other_shift)
        self.assertEqual(self.counts()['appointments'], 30)

    def test_daily_full_date_rejects_reschedule_without_losing_original_booking(self):
        self.seed_daily_capacity(30)
        later = self.api.clinic_today() + timedelta(days=2)
        later_shift = self.capacity_shift(day=later)
        saved = self.post(payload={**self.payload, 'schedule_id': later_shift, 'preferred_time': '15:00'})
        self.assertEqual(saved[0], 201)
        full_shift = self.capacity_shift()
        with self.api.app.test_client() as client:
            response = client.patch('/api/appointments/' + saved[1]['appointment']['id'],
                json={'schedule_id': full_shift, 'preferred_time': '15:00'},
                headers={'X-Appointment-Access-Code': saved[1]['access_code']})
        self.assertEqual(response.status_code, 409, response.json)
        self.assertEqual(response.json['code'], 'doctor_daily_limit_reached')
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute('select schedule_id from appointments where id=%s', (saved[1]['appointment']['id'],))
                self.assertEqual(str(cursor.fetchone()['schedule_id']), later_shift)

    def test_daily_other_doctor_and_next_date_keep_independent_capacity(self):
        self.seed_daily_capacity(30)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("insert into doctors(name) values('Synthetic Other Doctor') returning id")
                other = str(cursor.fetchone()['id'])
        for shift in (self.capacity_shift(doctor=other),
                      self.capacity_shift(day=self.api.clinic_today() + timedelta(days=2))):
            saved = self.post(self.new_key(), {**self.payload, 'schedule_id': shift, 'preferred_time': '15:00'})
            self.assertEqual(saved[0], 201, saved[1])

    def test_daily_limit_cannot_drop_below_bookings_and_direct_sql_cannot_exceed_thirty(self):
        self.seed_daily_capacity(3)
        manager = {**self.reply_actor(), 'clinic_role': 'clinic_admin'}
        with patch.object(self.api, 'authenticate_admin_request', return_value=(manager, None)):
            with self.api.app.test_client() as client:
                rejected = client.patch('/api/doctors/' + self.doctor, json={'daily_patient_limit': 2})
                self.assertEqual(rejected.status_code, 409, rejected.json)
                self.assertEqual(rejected.json['code'], 'doctor_daily_limit_below_bookings')
                saved = client.patch('/api/doctors/' + self.doctor, json={'daily_patient_limit': 3})
                self.assertEqual(saved.status_code, 200, saved.json)
                self.assertEqual(saved.json['doctor']['daily_patient_limit'], 3)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                with self.assertRaises(psycopg2.errors.CheckViolation):
                    cursor.execute('update doctors set daily_patient_limit=31 where id=%s', (self.doctor,))
            connection.rollback()

    def test_daily_public_schedule_counts_all_shifts_and_completed_records_without_identity(self):
        self.seed_daily_capacity(2)
        self.seed_daily_capacity(1, status='completed')
        self.capacity_shift()
        with self.api.app.test_client() as client:
            response = client.get('/api/schedules?available=true')
        self.assertEqual(response.status_code, 200, response.json)
        for shift in response.json['schedules']:
            self.assertEqual(shift['daily_patient_limit'], 30)
            self.assertEqual(shift['daily_booked_count'], 3)
            self.assertNotIn('patient_name', shift)
            self.assertNotIn('contact_number', shift)

    def test_daily_capacity_migration_can_be_reapplied_without_losing_records(self):
        self.seed_daily_capacity(2)
        before = self.counts()
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute((BACKEND / 'doctor_capacity_migration.sql').read_text(encoding='utf-8'))
        self.assertEqual(self.counts(), before)

    def clinic_reply(self, appointment_id, message="Synthetic clinic reply", key=None, token=None):
        headers = {"Idempotency-Key": key} if key else {}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        with self.api.app.test_client() as client:
            response = client.post("/api/clinic-messages", json={
                "appointment_id": appointment_id, "sender": "clinic", "message": message,
            }, headers=headers)
            return response.status_code, response.get_json()

    def reply_state(self, appointment_id):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select clinic_reply from appointments where id=%s", (appointment_id,))
                summary = cursor.fetchone()["clinic_reply"]
                cursor.execute("""select id, message, created_at from clinic_messages
                    where appointment_id=%s order by created_at, id""", (appointment_id,))
                messages = list(cursor.fetchall())
                cursor.execute("""select actor_id, details from audit_logs
                    where entity_id=%s and action='reply'""", (appointment_id,))
                return summary, messages, list(cursor.fetchall())

    def reply_actor(self, doctor_id=None):
        return {"id": str(uuid4()), "email": "synthetic@example.invalid",
                "clinic_role": "doctor" if doctor_id else "secretary",
                "clinic_staff_doctor_id": doctor_id}

    def reply_receipt(self, key, token=None):
        headers = {"Idempotency-Key": key}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        with self.api.app.test_client() as client:
            response = client.get("/api/clinic-messages/receipt", headers=headers)
            self.assertEqual(response.headers.get("Cache-Control"), "no-store")
            return response.status_code, response.get_json()

    def reply_receipt_count(self):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select count(*) as total from clinic_reply_receipts")
                return cursor.fetchone()["total"]

    def test_real_staff_directory_receipt_isolation_and_revocation(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        actors = {name: str(uuid4()) for name in ("doctor-a", "doctor-b")}
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("insert into doctors(name) values('Synthetic Receipt Access Doctor B') returning id")
                doctor_b = str(cursor.fetchone()["id"])
                for name, doctor in (("doctor-a", self.doctor), ("doctor-b", doctor_b)):
                    cursor.execute("""insert into clinic_staff(user_id,email,full_name,doctor_id,role,is_active)
                        values(%s,%s,'Synthetic Receipt Access Staff',%s,'doctor',true)""",
                        (actors[name], f"{actors[name]}@example.invalid", doctor))

        def provider(url, headers, timeout):
            self.assertEqual(url, "https://auth.example.invalid/auth/v1/user")
            self.assertEqual(timeout, 8)
            name = headers["Authorization"].removeprefix("Bearer synthetic-")
            self.assertIn(name, actors)
            response = Mock(status_code=200)
            response.json.return_value = {
                "id": actors[name], "email": f"{actors[name]}@example.invalid",
                "app_metadata": {"role": "super_admin"},
            }
            return response

        key = self.new_key()
        with patch.object(self.api, "supabase_auth_config", return_value=("https://auth.example.invalid", "synthetic-key")), \
             patch.object(self.api.requests, "get", side_effect=provider), \
             patch.object(self.api, "admin_email_allowlist", return_value=set()):
            saved = self.clinic_reply(appointment_id, key=key, token="synthetic-doctor-a")
            self.assertEqual(saved[0], 201)
            before = self.reply_state(appointment_id)
            expected = {"reply_receipt": {"status": "saved", "appointment_id": appointment_id,
                                          "message_id": saved[1]["message"]["id"]}}
            self.assertEqual(self.reply_receipt(key, "synthetic-doctor-a"), (200, expected))
            self.assertEqual(self.reply_receipt(key, "synthetic-doctor-b"),
                             (200, {"reply_receipt": {"status": "not_confirmed"}}))
            self.assertEqual(self.reply_state(appointment_id), before)

            with self.api.app.test_client() as client:
                cross_doctor = client.get(f"/api/clinic-messages?appointment_id={appointment_id}",
                                         headers={"Authorization": "Bearer synthetic-doctor-b"})
                self.assertEqual(cross_doctor.status_code, 404)
                self.assertEqual(cross_doctor.headers.get("Cache-Control"), "no-store")

            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("update clinic_staff set is_active=false where user_id=%s", (actors["doctor-a"],))
            self.assertEqual(self.reply_receipt(key, "synthetic-doctor-a")[0], 403)

            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("update clinic_staff set is_active=true,doctor_id=null where user_id=%s", (actors["doctor-a"],))
            unlinked = self.reply_receipt(key, "synthetic-doctor-a")
            self.assertEqual(unlinked[0], 403)
            self.assertEqual(unlinked[1]["code"], "doctor_profile_required")

            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("update clinic_staff set doctor_id=%s where user_id=%s", (self.doctor, actors["doctor-a"]))
                    cursor.execute("update appointments set doctor_id=%s where id=%s", (doctor_b, appointment_id))
            self.assertEqual(self.reply_receipt(key, "synthetic-doctor-a")[0], 404)
            self.assertEqual(self.reply_receipt(key, "synthetic-doctor-b"),
                             (200, {"reply_receipt": {"status": "not_confirmed"}}))
        self.assertEqual(self.reply_receipt_count(), 1)
        self.assertEqual(self.reply_state(appointment_id), before)

    def test_keyed_reply_replay_and_lookup_never_rewrite_later_summary(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        key = self.new_key()
        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)):
            saved = self.clinic_reply(appointment_id, key=key)
            self.assertEqual(saved[0], 201, saved[1])
            self.assertTrue(saved[1]["retry_protected"])
            before = self.reply_state(appointment_id)
            lookup = self.reply_receipt(key)
            self.assertEqual(lookup, (200, {"reply_receipt": {"status": "saved", "appointment_id": appointment_id, "message_id": saved[1]["message"]["id"]}}))
            self.assertEqual(self.reply_state(appointment_id), before)
            self.assertNotIn("Synthetic clinic reply", str(lookup))
            later = self.clinic_reply(appointment_id, "Later synthetic reply", self.new_key())
            self.assertEqual(later[0], 201)
            replay = self.clinic_reply(appointment_id, key=key)
            self.assertEqual(replay[0], 200, replay[1])
            self.assertTrue(replay[1]["replayed"])
            self.assertEqual(replay[1]["message"], saved[1]["message"])
            conflict = self.clinic_reply(appointment_id, "Changed synthetic reply", key)
            self.assertEqual(conflict[0], 409)
            self.assertEqual(conflict[1]["code"], "clinic_reply_key_conflict")
        summary, messages, audits = self.reply_state(appointment_id)
        self.assertEqual(summary, "Later synthetic reply")
        self.assertEqual(len(messages), 2)
        self.assertEqual(len(audits), 2)
        self.assertEqual(self.reply_receipt_count(), 2)

    def test_overlapping_keyed_replies_and_lookup_do_not_duplicate_processing_write(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        key = self.new_key()
        inserted, release = Event(), Event()
        original = self.api.save_reply_receipt

        def hold(*args):
            original(*args)
            inserted.set()
            if not release.wait(5):
                raise RuntimeError("Synthetic receipt hold timed out")

        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(self.doctor), None)), \
             patch.object(self.api, "save_reply_receipt", side_effect=hold), ThreadPoolExecutor(max_workers=1) as workers:
            first = workers.submit(self.clinic_reply, appointment_id, "Synthetic clinic reply", key)
            try:
                self.assertTrue(inserted.wait(5))
                for result in (self.clinic_reply(appointment_id, key=key), self.reply_receipt(key)):
                    self.assertEqual(result[0], 409, result[1])
                    self.assertEqual(result[1]["code"], "clinic_reply_in_progress")
                self.assertEqual(self.reply_receipt_count(), 0)
            finally:
                release.set()
            saved = first.result(timeout=10)
            self.assertEqual(saved[0], 201, saved[1])
            self.assertEqual(self.reply_receipt(key)[1]["reply_receipt"]["status"], "saved")
            self.assertEqual(self.clinic_reply(appointment_id, key=key)[0], 200)
        self.assertEqual(self.reply_receipt_count(), 1)
        self.assertEqual(len(self.reply_state(appointment_id)[1]), 1)
        self.assertEqual(len(self.reply_state(appointment_id)[2]), 1)

    def test_real_receipt_insert_failure_rolls_back_reply_message_summary_and_audit(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""create function synthetic_reply_receipt_failure() returns trigger language plpgsql
                    as $$ begin raise exception 'Synthetic receipt failure'; end $$;
                    create trigger synthetic_reply_receipt_failure before insert on clinic_reply_receipts
                    for each row execute function synthetic_reply_receipt_failure();""")
        try:
            with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)), self.assertLogs(level="ERROR"):
                failure = self.clinic_reply(appointment_id, key=self.new_key())
            self.assertEqual(failure[0], 500, failure[1])
            self.assertEqual(self.reply_state(appointment_id), (None, [], []))
            self.assertEqual(self.reply_receipt_count(), 0)
        finally:
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("drop trigger synthetic_reply_receipt_failure on clinic_reply_receipts; drop function synthetic_reply_receipt_failure();")

    def test_receipt_lookup_is_bound_to_actor_and_absence_does_not_confirm_failure(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        key = self.new_key()
        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)):
            self.assertEqual(self.clinic_reply(appointment_id, key=key)[0], 201)
        before = self.reply_state(appointment_id)
        for role in ("doctor", "secretary", "clinic_admin", "super_admin"):
            actor = {**self.reply_actor(self.doctor), "clinic_role": role}
            with patch.object(self.api, "authenticate_admin_request", return_value=(actor, None)):
                self.assertEqual(self.reply_receipt(key), (200, {"reply_receipt": {"status": "not_confirmed"}}))
        self.assertEqual(self.reply_state(appointment_id), before)
        self.assertEqual(self.reply_receipt_count(), 1)

    def test_existing_receipt_does_not_bypass_current_doctor_link_assignment_or_archive(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        key = self.new_key()
        actor = self.reply_actor(self.doctor)
        with patch.object(self.api, "authenticate_admin_request", return_value=(actor, None)):
            self.assertEqual(self.clinic_reply(appointment_id, key=key)[0], 201)
        before = self.reply_state(appointment_id)
        for mutation in ("unlink", "reassign", "archive"):
            with self.subTest(mutation=mutation):
                with self.connect() as connection:
                    with connection.cursor() as cursor:
                        cursor.execute("update appointments set archived_at=null, doctor_id=%s where id=%s", (self.doctor, appointment_id))
                        if mutation == "reassign":
                            cursor.execute("insert into doctors(name) values('Other Synthetic Receipt Doctor') returning id")
                            cursor.execute("update appointments set doctor_id=%s where id=%s", (cursor.fetchone()["id"], appointment_id))
                        elif mutation == "archive":
                            cursor.execute("update appointments set archived_at=now() where id=%s", (appointment_id,))
                user = {**actor, "clinic_staff_doctor_id": None} if mutation == "unlink" else actor
                with patch.object(self.api, "authenticate_admin_request", return_value=(user, None)):
                    self.assertEqual(self.reply_receipt(key)[0], 403 if mutation == "unlink" else 404)
                    self.assertEqual(self.clinic_reply(appointment_id, key=key)[0], 403 if mutation == "unlink" else 404)
                self.assertEqual(self.reply_state(appointment_id), before)
        self.assertEqual(self.reply_receipt_count(), 1)

    def test_deleted_message_leaves_receipt_tombstone_and_never_recreates_reply(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        key = self.new_key()
        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)):
            saved = self.clinic_reply(appointment_id, key=key)
            self.assertEqual(saved[0], 201)
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("delete from clinic_messages where id=%s", (saved[1]["message"]["id"],))
                    cursor.execute("select message_id from clinic_reply_receipts")
                    self.assertIsNone(cursor.fetchone()["message_id"])
            for result in (self.reply_receipt(key), self.clinic_reply(appointment_id, key=key)):
                self.assertEqual(result[0], 410, result[1])
                self.assertEqual(result[1]["code"], "clinic_reply_gone")
        self.assertEqual(len(self.reply_state(appointment_id)[1]), 0)
        self.assertEqual(len(self.reply_state(appointment_id)[2]), 1)
        self.assertEqual(self.reply_receipt_count(), 1)

    def test_reply_receipt_preflight_and_browser_grants_fail_closed(self):
        from schema_preflight import inspect_schema
        self.assertEqual(inspect_schema(self.backend_connection), [])
        for role in ("anon", "authenticated"):
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(f"set role {role}")
                    with self.assertRaises(psycopg2.errors.InsufficientPrivilege):
                        cursor.execute("select * from clinic_reply_receipts")
                connection.rollback()
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("grant select on clinic_reply_receipts to authenticated")
        try:
            self.assertIn("unsafe clinic reply receipt privileges: public.clinic_reply_receipts", inspect_schema(self.backend_connection))
        finally:
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("revoke select on clinic_reply_receipts from authenticated")

    def test_reply_activation_rollback_preserves_receipts_and_later_legacy_reply(self):
        from schema_preflight import inspect_schema
        appointment_id = self.post()[1]["appointment"]["id"]
        key = self.new_key()
        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)):
            saved = self.clinic_reply(appointment_id, key=key)
            self.assertEqual(saved[0], 201, saved[1])
            before = self.reply_state(appointment_id)
            with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": "false"}):
                self.assertEqual(inspect_schema(self.backend_connection, require_reply_receipts=True), [])
                self.assertEqual(os.environ["CLINIC_REPLY_IDEMPOTENCY_ENABLED"], "false")
                self.assertEqual(self.reply_receipt(key)[0], 503)
                self.assertEqual(self.clinic_reply(appointment_id, key=key)[0], 503)
                self.assertEqual(self.reply_state(appointment_id), before)
                self.assertEqual(self.reply_receipt_count(), 1)
                legacy = self.clinic_reply(appointment_id, "Legacy reply after rollback")
                self.assertEqual(legacy[0], 201, legacy[1])
                self.assertEqual(self.reply_receipt_count(), 1)
                rolled_back_state = self.reply_state(appointment_id)
            lookup = self.reply_receipt(key)
            self.assertEqual(lookup, (200, {"reply_receipt": {
                "status": "saved", "appointment_id": appointment_id,
                "message_id": saved[1]["message"]["id"],
            }}))
            replay = self.clinic_reply(appointment_id, key=key)
            self.assertEqual(replay[0], 200, replay[1])
            self.assertTrue(replay[1]["replayed"])
            self.assertEqual(replay[1]["message"], saved[1]["message"])
            self.assertEqual(self.reply_state(appointment_id), rolled_back_state)
            self.assertEqual(rolled_back_state[0], "Legacy reply after rollback")
            self.assertEqual(len(rolled_back_state[1]), 2)
            self.assertEqual(len(rolled_back_state[2]), 2)
            self.assertEqual(self.reply_receipt_count(), 1)

    def test_deleted_appointment_receipt_cannot_recreate_reply_or_recover_links(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        key = self.new_key()
        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)):
            saved = self.clinic_reply(appointment_id, key=key)
            self.assertEqual(saved[0], 201, saved[1])
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("delete from appointments where id=%s", (appointment_id,))
                    cursor.execute("select appointment_id, message_id from clinic_reply_receipts")
                    tombstone = cursor.fetchone()
                    self.assertIsNone(tombstone["appointment_id"])
                    # The existing schema retains orphaned messages on appointment deletion.
                    self.assertEqual(str(tombstone["message_id"]), saved[1]["message"]["id"])
            for result in (self.reply_receipt(key), self.clinic_reply(appointment_id, key=key)):
                self.assertEqual(result[0], 410, result[1])
                self.assertEqual(result[1]["code"], "clinic_reply_gone")
                self.assertNotIn("reply_receipt", result[1])
            self.assertEqual(self.reply_receipt_count(), 1)
            self.assertEqual(self.counts()["appointments"], 0)

    def test_expired_receipt_metadata_cleanup_runs_only_on_protected_writes(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        old_key = self.new_key()
        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)):
            self.assertEqual(self.clinic_reply(appointment_id, key=old_key)[0], 201)
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("update clinic_reply_receipts set expires_at=now()-interval '1 day'")
            self.assertEqual(self.reply_receipt(old_key), (200, {"reply_receipt": {"status": "not_confirmed"}}))
            self.assertEqual(self.reply_receipt_count(), 1)
            self.assertEqual(self.clinic_reply(appointment_id, "New synthetic reply", self.new_key())[0], 201)
            self.assertEqual(self.reply_receipt_count(), 1)

    def test_disabled_reply_recovery_needs_no_migration_and_preserves_legacy_send(self):
        from schema_preflight import inspect_schema
        appointment_id = self.post()[1]["appointment"]["id"]
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("alter table clinic_reply_receipts rename to synthetic_hidden_reply_receipts")
        try:
            with patch.dict(os.environ, {"CLINIC_REPLY_IDEMPOTENCY_ENABLED": "false"}), \
                 patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)):
                self.assertEqual(inspect_schema(self.backend_connection), [])
                self.assertEqual(self.clinic_reply(appointment_id)[0], 201)
                self.assertEqual(self.clinic_reply(appointment_id, key=self.new_key())[0], 503)
                self.assertEqual(self.reply_receipt(self.new_key())[0], 503)
        finally:
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("alter table synthetic_hidden_reply_receipts rename to clinic_reply_receipts")
        self.assertEqual(self.reply_receipt_count(), 0)
        self.assertEqual(len(self.reply_state(appointment_id)[1]), 1)

    def wait_for_reply_lock(self):
        deadline = time.monotonic() + 4
        while time.monotonic() < deadline:
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("""select count(*) as blocked from pg_stat_activity
                        where pid <> pg_backend_pid() and wait_event_type='Lock'
                          and query like '%%from appointments%%'""")
                    if cursor.fetchone()["blocked"]:
                        return
            time.sleep(0.02)
        self.fail("Reply never waited on the real appointment lock")

    def test_clinic_reply_commits_message_summary_and_private_audit(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        actor = self.reply_actor()
        with patch.object(self.api, "authenticate_admin_request", return_value=(actor, None)):
            saved = self.clinic_reply(appointment_id, "  Synthetic clinic reply  ")
        self.assertEqual(saved[0], 201, saved[1])
        summary, messages, audits = self.reply_state(appointment_id)
        self.assertEqual(summary, "Synthetic clinic reply")
        self.assertEqual(len(messages), 1)
        self.assertEqual(str(messages[0]["id"]), saved[1]["message"]["id"])
        self.assertEqual(saved[1]["message"]["message"], summary)
        self.assertEqual(len(audits), 1)
        self.assertEqual(str(audits[0]["actor_id"]), actor["id"])
        self.assertEqual(audits[0]["details"], {"message_id": saved[1]["message"]["id"]})

    def test_real_reply_summary_audit_and_commit_failures_roll_back_every_component(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("update appointments set clinic_reply='Earlier confirmed reply' where id=%s", (appointment_id,))
        for stage, table in (("summary", "appointments"), ("audit", "audit_logs"), ("commit", "audit_logs")):
            with self.subTest(stage=stage):
                with self.connect() as connection:
                    with connection.cursor() as cursor:
                        cursor.execute("""create function synthetic_reply_failure() returns trigger
                            language plpgsql as $$ begin raise exception 'Synthetic reply failure'; end $$""")
                        trigger = (
                            "create constraint trigger synthetic_reply_failure after insert on audit_logs "
                            "deferrable initially deferred"
                            if stage == "commit" else
                            f"create trigger synthetic_reply_failure before {'update' if stage == 'summary' else 'insert'} on {table}"
                        )
                        cursor.execute(trigger + " for each row execute function synthetic_reply_failure()")
                try:
                    with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(), None)), self.assertLogs(level="ERROR"):
                        failure = self.clinic_reply(appointment_id)
                    self.assertEqual(failure[0], 500, failure[1])
                    self.assertEqual(self.reply_state(appointment_id), ("Earlier confirmed reply", [], []))
                finally:
                    with self.connect() as connection:
                        with connection.cursor() as cursor:
                            cursor.execute(f"drop trigger synthetic_reply_failure on {table}")
                            cursor.execute("drop function synthetic_reply_failure()")

    def test_cross_doctor_reply_cannot_write_with_forged_appointment_id(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(str(uuid4())), None)):
            denied = self.clinic_reply(appointment_id)
        self.assertEqual(denied[0], 404, denied[1])
        self.assertEqual(self.reply_state(appointment_id), (None, [], []))

    def test_overlapping_doctor_replies_serialize_without_lock_upgrade_deadlock(self):
        appointment_id = self.post()[1]["appointment"]["id"]
        inserted, release = Event(), Event()
        original = self.api.write_audit_log

        def hold(cursor, *args, **kwargs):
            original(cursor, *args, **kwargs)
            if not inserted.is_set():
                inserted.set()
                if not release.wait(5):
                    raise RuntimeError("Synthetic reply hold timed out")

        with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(self.doctor), None)), \
             patch.object(self.api, "write_audit_log", side_effect=hold), ThreadPoolExecutor(max_workers=2) as workers:
            first = workers.submit(self.clinic_reply, appointment_id, "First synthetic reply")
            try:
                self.assertTrue(inserted.wait(5))
                second = workers.submit(self.clinic_reply, appointment_id, "Second synthetic reply")
                self.wait_for_reply_lock()
            finally:
                release.set()
            self.assertEqual(first.result(timeout=10)[0], 201)
            self.assertEqual(second.result(timeout=10)[0], 201)
        summary, messages, audits = self.reply_state(appointment_id)
        self.assertEqual(summary, "Second synthetic reply")
        self.assertEqual([row["message"] for row in messages], ["First synthetic reply", summary])
        self.assertLess(messages[0]["created_at"], messages[1]["created_at"])
        self.assertEqual(len(audits), 2)

    def test_reply_rechecks_assignment_and_archive_after_waiting_for_lock(self):
        for mutation in ("archive", "reassign"):
            with self.subTest(mutation=mutation):
                booked = self.post(self.new_key(), {**self.payload, "preferred_time": "10:00" if mutation == "archive" else "11:00"})
                self.assertEqual(booked[0], 201, booked[1])
                appointment_id = booked[1]["appointment"]["id"]
                with patch.object(self.api, "authenticate_admin_request", return_value=(self.reply_actor(self.doctor), None)), ThreadPoolExecutor(max_workers=1) as workers:
                    with self.connect() as connection:
                        with connection.cursor() as cursor:
                            if mutation == "archive":
                                cursor.execute("update appointments set archived_at=now() where id=%s", (appointment_id,))
                            else:
                                cursor.execute("insert into doctors(name) values('Other Synthetic Doctor') returning id")
                                other = cursor.fetchone()["id"]
                                cursor.execute("update appointments set doctor_id=%s where id=%s", (other, appointment_id))
                            waiting = workers.submit(self.clinic_reply, appointment_id)
                            self.wait_for_reply_lock()
                    denied = waiting.result(timeout=10)
                self.assertEqual(denied[0], 404, denied[1])
                self.assertEqual(self.reply_state(appointment_id), (None, [], []))

    def assert_single_booking(self):
        self.assertEqual(self.counts(), {"appointments": 1, "patients": 1, "receipts": 1})

    @contextmanager
    def held_first_commit(self):
        inserted, release = Event(), Event()
        original = self.api.save_receipt

        def hold(cursor, receipt, appointment_id):
            original(cursor, receipt, appointment_id)
            inserted.set()
            if not release.wait(5):
                raise RuntimeError("Synthetic commit hold timed out")

        with patch.object(self.api, "save_receipt", side_effect=hold), ThreadPoolExecutor(max_workers=2) as workers:
            first = workers.submit(self.post)
            try:
                self.assertTrue(inserted.wait(5), "First transaction did not reach receipt insert")
                yield workers, first, release
            finally:
                release.set()
                first.result(timeout=10)

    def test_same_key_overlap_then_lost_response_replay(self):
        with self.held_first_commit() as (_workers, first, release):
            overlapping = self.post()
            self.assertEqual(overlapping[0], 409, overlapping[1])
            self.assertEqual(overlapping[1]["code"], "booking_in_progress")
            self.assertNotIn("access_code", overlapping[1])
            self.assertEqual(self.counts(), {"appointments": 0, "patients": 0, "receipts": 0})
            release.set()
            saved = first.result(timeout=10)
        self.assertEqual(saved[0], 201, saved[1])
        replay = self.post()
        self.assertEqual(replay[0], 200, replay[1])
        self.assertEqual(replay[1], saved[1])
        self.assertEqual(replay[2], "no-store")
        self.assert_single_booking()

    def test_different_keys_compete_for_same_slot_without_orphan_patient(self):
        with self.held_first_commit() as (workers, first, release):
            competing = workers.submit(self.post, self.new_key(), {
                **self.payload, "patient_name": "Synthetic Competing Patient", "contact_number": "09170000002",
            })
            deadline = time.monotonic() + 4
            blocked = False
            while time.monotonic() < deadline:
                with self.connect() as connection:
                    with connection.cursor() as cursor:
                        cursor.execute("""select count(*) as blocked from pg_stat_activity
                            where pid <> pg_backend_pid() and wait_event_type='Lock'
                              and query like '%%from clinic_schedules%%'""")
                        blocked = cursor.fetchone()["blocked"] > 0
                if blocked:
                    break
                time.sleep(0.02)
            self.assertTrue(blocked, "Competing booking never waited on the real shift lock")
            release.set()
            self.assertEqual(first.result(timeout=10)[0], 201)
            loser = competing.result(timeout=10)
            self.assertEqual(loser[0], 409, loser[1])
            self.assertEqual(loser[1]["code"], "slot_unavailable")
        self.assert_single_booking()

    def test_changed_payload_fails_without_disclosing_or_writing(self):
        self.assertEqual(self.post()[0], 201)
        conflict = self.post(payload={**self.payload, "concern": "Changed synthetic concern"})
        self.assertEqual(conflict[0], 409)
        self.assertEqual(conflict[1]["code"], "booking_key_conflict")
        self.assertNotIn("appointment", conflict[1])
        self.assertNotIn("access_code", conflict[1])
        self.assert_single_booking()

    def test_normalized_replay_ignores_later_shift_availability(self):
        saved = self.post()
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("update clinic_schedules set is_available=false where id=%s", (self.schedule,))
                cursor.execute("update appointments set status='cancelled'")
        replay = self.post(payload={**self.payload, "preferred_time": "09:00:00", "contact_number": "+63 917 000 0001"})
        self.assertEqual(replay[0], 200, replay[1])
        self.assertEqual(replay[1]["access_code"], saved[1]["access_code"])
        self.assertEqual(replay[1]["appointment"]["status"], "cancelled")
        self.assert_single_booking()

    def test_deleted_appointment_leaves_non_recreatable_tombstone(self):
        self.assertEqual(self.post()[0], 201)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("delete from appointments")
                cursor.execute("select appointment_id from booking_request_receipts")
                self.assertIsNone(cursor.fetchone()["appointment_id"])
        replay = self.post()
        self.assertEqual(replay[0], 410, replay[1])
        self.assertEqual(replay[1]["code"], "booking_request_gone")
        self.assertNotIn("access_code", replay[1])
        self.assertEqual(self.counts(), {"appointments": 0, "patients": 1, "receipts": 1})

    def test_archived_and_anonymized_appointments_cannot_recover_code(self):
        self.assertEqual(self.post()[0], 201)
        for mutation in ("archived_at=now()", "archived_at=null, access_code_hash=null"):
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(f"update appointments set {mutation}")
            replay = self.post()
            self.assertEqual(replay[0], 410, replay[1])
            self.assertNotIn("access_code", replay[1])
        self.assert_single_booking()

    def test_real_receipt_insert_failure_rolls_back_every_write(self):
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    create function synthetic_receipt_failure() returns trigger language plpgsql
                    as $$ begin raise exception 'Synthetic receipt failure'; end $$;
                    create trigger synthetic_receipt_failure before insert on booking_request_receipts
                    for each row execute function synthetic_receipt_failure();
                """)
        try:
            with self.assertLogs(level="ERROR"):
                failure = self.post()
            self.assertEqual(failure[0], 500)
            self.assertEqual(self.counts(), {"appointments": 0, "patients": 0, "receipts": 0})
        finally:
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("drop trigger synthetic_receipt_failure on booking_request_receipts")
                    cursor.execute("drop function synthetic_receipt_failure()")
        self.assertEqual(self.post()[0], 201)
        self.assert_single_booking()

    def test_database_clock_expiry_and_expired_metadata_cleanup(self):
        from booking_idempotency import BookingRetryError, lock_and_find_receipt, prepare_receipt
        receipt = prepare_receipt(self.key, {}, "synthetic-pepper", self.api.ACCESS_CODE_ALPHABET)
        expired = replace(receipt, expires_at=datetime.now(timezone.utc) - timedelta(seconds=1))
        with self.backend_connection() as connection:
            with connection.cursor() as cursor:
                with self.assertRaises(BookingRetryError) as failure:
                    lock_and_find_receipt(cursor, expired)
                self.assertEqual(failure.exception.code, "booking_key_expired")
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""insert into booking_request_receipts(key_hash,payload_hash,expires_at)
                    values(%s,%s,now()-interval '1 second')""", ("a" * 64, "b" * 64))
        self.assertEqual(self.post()[0], 201)
        self.assert_single_booking()

    def test_schema_preflight_and_browser_role_denial(self):
        from schema_preflight import inspect_schema
        self.assertEqual(inspect_schema(self.backend_connection), [])
        for role in ("anon", "authenticated"):
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    for privilege in ("SELECT", "INSERT", "UPDATE", "DELETE"):
                        cursor.execute("select has_table_privilege(%s,'public.booking_request_receipts',%s) as allowed", (role, privilege))
                        self.assertFalse(cursor.fetchone()["allowed"])
            with self.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(f"set role {role}")
                    with self.assertRaises(psycopg2.errors.InsufficientPrivilege):
                        cursor.execute("select * from public.booking_request_receipts")
                connection.rollback()

    def retention_request(self, method="GET", token=None):
        user = {"id": str(uuid4()), "clinic_role": "super_admin", "email": "synthetic@example.invalid"}
        with patch.object(self.api, "authenticate_admin_request", return_value=(user, None)), self.api.app.test_client() as client:
            return client.open("/api/privacy/retention-cleanup", method=method,
                               json={"confirm": True, "preview_token": token} if token else None)

    def seed_retention_records(self):
        status, booking, _ = self.post()
        self.assertEqual(status, 201)
        appointment_id = booking["appointment"]["id"]
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""update appointments set status='completed',
                    retention_until=current_date-1, previous_doctor_name='Synthetic Previous Doctor',
                    archive_reason='Synthetic private reason', clinic_reply='Synthetic private reply'
                    where id=%s returning patient_id""", (appointment_id,))
                patient_id = str(cursor.fetchone()["patient_id"])
                cursor.execute("insert into clinic_messages(appointment_id,sender,message) values(%s,'clinic','Synthetic private message')", (appointment_id,))
                cursor.execute("""insert into appointment_documents(appointment_id,document_type,
                    original_name,storage_path,mime_type,file_size)
                    values(%s,'doctor_referral','synthetic.pdf','synthetic/private.pdf','application/pdf',10)""", (appointment_id,))
                cursor.execute("""insert into patient_encounters(patient_id,appointment_id,doctor_id,clinical_notes)
                    values(%s,%s,%s,'Synthetic retained clinical note')""", (patient_id, appointment_id, self.doctor))
                cursor.execute("""insert into chatbot_feedback(rating,language,response_source,retention_until)
                    values('helpful','english','flask',current_date-1),
                          ('helpful','english','flask',current_date+1)""")
                cursor.execute("select * from patient_profiles where id=%s", (patient_id,))
                profile = dict(cursor.fetchone())
        return appointment_id, profile

    def test_retention_redacts_booking_but_preserves_clinical_profile_and_links(self):
        appointment_id, profile = self.seed_retention_records()
        preview = self.retention_request()
        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview.json["appointments"], 1)
        self.assertEqual(preview.json["chatbot_feedback"], 1)
        with patch.object(self.api, "delete_stored_appointment_documents") as storage:
            response = self.retention_request("POST", preview.json["preview_token"])
        self.assertEqual(response.status_code, 200, response.json)
        storage.assert_called_once_with(["synthetic/private.pdf"])
        self.assertEqual(response.json["redacted_appointments"], 1)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select * from appointments where id=%s", (appointment_id,))
                row = cursor.fetchone()
                self.assertEqual(row["patient_name"], "Deleted record")
                self.assertEqual(str(row["patient_id"]), str(profile["id"]))
                for field in ("email", "previous_doctor_name", "archive_reason", "clinic_reply", "access_code_hash", "retention_until"):
                    self.assertIsNone(row[field], field)
                cursor.execute("select * from patient_profiles where id=%s", (profile["id"],))
                self.assertEqual(dict(cursor.fetchone()), profile)
                cursor.execute("select clinical_notes, appointment_id from patient_encounters where patient_id=%s", (profile["id"],))
                encounter = cursor.fetchone()
                self.assertEqual(encounter["clinical_notes"], "Synthetic retained clinical note")
                self.assertEqual(str(encounter["appointment_id"]), appointment_id)
                for table in ("clinic_messages", "appointment_documents"):
                    cursor.execute(f"select count(*) as total from {table}")
                    self.assertEqual(cursor.fetchone()["total"], 0)
                cursor.execute("select count(*) as total from chatbot_feedback where retention_until > current_date")
                self.assertEqual(cursor.fetchone()["total"], 1)
                cursor.execute("select details from audit_logs where action='retention_cleanup'")
                audit = cursor.fetchall()
                self.assertEqual(len(audit), 1)
                self.assertEqual(audit[0]["details"]["deleted_messages"], 1)
        self.assertEqual(self.retention_request().json["appointments"], 0)
        with patch.object(self.api, "delete_stored_appointment_documents") as storage:
            empty = self.retention_request()
            self.assertEqual(self.retention_request("POST", empty.json["preview_token"]).status_code, 200)
            storage.assert_not_called()

    def test_retention_changed_message_rejects_stale_preview(self):
        appointment_id, _ = self.seed_retention_records()
        preview = self.retention_request().json
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("insert into clinic_messages(appointment_id,sender,message) values(%s,'clinic','Synthetic additional message')", (appointment_id,))
        with patch.object(self.api, "delete_stored_appointment_documents") as storage:
            response = self.retention_request("POST", preview["preview_token"])
        self.assertEqual(response.status_code, 409)
        storage.assert_not_called()
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select patient_name from appointments where id=%s", (appointment_id,))
                self.assertEqual(cursor.fetchone()["patient_name"], self.payload["patient_name"])

    def test_retention_provider_failure_rolls_back_database_and_feedback(self):
        appointment_id, _ = self.seed_retention_records()
        preview = self.retention_request().json
        with patch.object(self.api, "delete_stored_appointment_documents", side_effect=RuntimeError("Synthetic storage failure")):
            response = self.retention_request("POST", preview["preview_token"])
        self.assertEqual(response.status_code, 500)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select patient_name from appointments where id=%s", (appointment_id,))
                self.assertEqual(cursor.fetchone()["patient_name"], self.payload["patient_name"])
                for table, expected in (("chatbot_feedback", 2), ("clinic_messages", 1), ("appointment_documents", 1)):
                    cursor.execute(f"select count(*) as total from {table}")
                    self.assertEqual(cursor.fetchone()["total"], expected)

    def test_retention_excludes_open_and_unexpired_closed_bookings(self):
        appointment_id, _ = self.seed_retention_records()
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("update appointments set status='pending' where id=%s", (appointment_id,))
        self.assertEqual(self.retention_request().json["appointments"], 0)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("update appointments set status='completed',retention_until=current_date+1 where id=%s", (appointment_id,))
        preview = self.retention_request().json
        self.assertEqual(preview["appointments"], 0)
        with patch.object(self.api, "delete_stored_appointment_documents") as storage:
            self.assertEqual(self.retention_request("POST", preview["preview_token"]).status_code, 200)
            storage.assert_not_called()
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select patient_name from appointments where id=%s", (appointment_id,))
                self.assertEqual(cursor.fetchone()["patient_name"], self.payload["patient_name"])

    def test_retention_audit_failure_rolls_back_sql_after_storage_request(self):
        appointment_id, _ = self.seed_retention_records()
        preview = self.retention_request().json
        with patch.object(self.api, "delete_stored_appointment_documents") as storage, \
             patch.object(self.api, "write_audit_log", side_effect=RuntimeError("Synthetic audit failure")):
            response = self.retention_request("POST", preview["preview_token"])
        self.assertEqual(response.status_code, 500)
        # SQL rollback cannot undo a provider deletion; the confirmation discloses this.
        storage.assert_called_once_with(["synthetic/private.pdf"])
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select patient_name from appointments where id=%s", (appointment_id,))
                self.assertEqual(cursor.fetchone()["patient_name"], self.payload["patient_name"])
                cursor.execute("select count(*) as total from appointment_documents")
                self.assertEqual(cursor.fetchone()["total"], 1)


def run(binary_directory):
    with disposable_cluster(binary_directory) as parameters:
        # Overrides precede importing app/.env so production preflight and DSNs cannot run.
        with patch.dict(os.environ, {
            "FLASK_ENV": "development", "BOOKING_IDEMPOTENCY_ENABLED": "true",
            "CLINIC_REPLY_IDEMPOTENCY_ENABLED": "true",
            "PATIENT_ACCESS_PEPPER": "synthetic-local-booking-pepper",
            "SUPABASE_DB_URL": "", "DATABASE_URL": "",
        }):
            import app as api
            BookingPostgresChecks.parameters = parameters
            BookingPostgresChecks.api = api
            try:
                suite = unittest.TestSuite(
                    unittest.defaultTestLoader.loadTestsFromTestCase(checks)
                    for checks in (LocalRunnerSafetyChecks, BookingPostgresChecks)
                )
                result = unittest.TextTestRunner(verbosity=2).run(suite)
                return 0 if result.wasSuccessful() else 1
            finally:
                BookingPostgresChecks.parameters = None
                BookingPostgresChecks.api = None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bin-dir", required=True, type=Path, help="Official local PostgreSQL bin directory")
    args = parser.parse_args()
    try:
        raise SystemExit(run(args.bin_dir))
    except (ValueError, RuntimeError, OSError, psycopg2.Error) as exc:
        print(f"Local test runner failed: {type(exc).__name__}: {exc}")
        raise SystemExit(1)
