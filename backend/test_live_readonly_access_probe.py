import inspect
import base64
import json
import unittest
from unittest.mock import Mock, patch

import live_readonly_access_probe as probe


class FakeSession:
    def __init__(self, responses):
        self.responses = iter(responses)
        self.calls = []

    def request(self, method, url, **kwargs):
        self.calls.append((method, url, kwargs))
        return next(self.responses)


def response(status, payload):
    item = Mock(status_code=status)
    item.json.return_value = payload
    return item


PUBLIC_CONFIG = {
    "SUPABASE_URL": "https://project.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_synthetic_key",
    "SUPABASE_SERVICE_ROLE_KEY": "sb_secret_synthetic_key",
}


def verified_user():
    return response(200, {"id": "synthetic-user", "role": "authenticated"})


class LiveReadonlyProbeTests(unittest.TestCase):
    def test_api_role_checks_only_issue_get_requests(self):
        checks = []
        session = FakeSession(
            [response(200, {})] * 7
            + [response(403, {})] * 3
            + [response(403, {})] * 4
        )

        probe.role_api_checks(
            session,
            "https://api.example.invalid",
            "doctor-a",
            "doctor",
            "token",
            checks,
        )

        self.assertTrue(checks)
        self.assertTrue(all(method == "GET" for method, _, _ in session.calls))
        self.assertFalse(any("token" in url for _, url, _ in session.calls))

    def test_cross_doctor_checks_do_not_print_or_mutate_records(self):
        doctor_a = {
            "appointments": [{"id": "appointment-a", "patient_id": "patient-a"}],
        }
        doctor_b = {
            "appointments": [{"id": "appointment-b", "patient_id": "patient-b"}],
        }
        responses = [
            response(200, doctor_a), response(200, {"appointments": []}),
            response(200, doctor_b), response(200, {"appointments": []}),
            response(404, {}), response(404, {}), response(404, {}),
            response(404, {}), response(404, {}), response(404, {}),
        ]
        session = FakeSession(responses)
        checks = []

        probe.cross_doctor_read_checks(
            session,
            "https://api.example.invalid",
            {"doctor-a": "token-a", "doctor-b": "token-b"},
            checks,
        )

        self.assertEqual(len(checks), 6)
        self.assertTrue(all(method == "GET" for method, _, _ in session.calls))

    def test_probe_source_has_no_application_mutation_methods(self):
        source = inspect.getsource(probe)

        self.assertNotIn('"PATCH"', source)
        self.assertNotIn('"PUT"', source)
        self.assertNotIn('"DELETE"', source)
        self.assertNotIn("requests.patch", source)
        self.assertNotIn("requests.put", source)
        self.assertNotIn("requests.delete", source)

    def test_direct_rls_probe_reads_tables_and_only_lists_storage(self):
        responses = [verified_user()] + [response(200, [])] * len(probe.DIRECT_TABLES) + [response(200, [])]
        session = FakeSession(responses)
        checks = []

        with patch.dict(probe.os.environ, PUBLIC_CONFIG, clear=False):
            probe.direct_supabase_checks(session, {"doctor-a": "access-token"}, checks)

        auth_call = session.calls[0]
        table_calls = session.calls[1:-1]
        storage_call = session.calls[-1]
        self.assertEqual(auth_call[0], "GET")
        self.assertTrue(auth_call[1].endswith("/auth/v1/user"))
        self.assertEqual(len(table_calls), len(probe.DIRECT_TABLES))
        self.assertTrue(all(method == "GET" for method, _, _ in table_calls))
        self.assertTrue(all("?select=*&limit=1" in url for _, url, _ in table_calls))
        self.assertEqual(storage_call[0], "POST")
        self.assertIn("/storage/v1/object/list/", storage_call[1])
        self.assertEqual(storage_call[2]["json"], {"prefix": "", "limit": 1})
        self.assertEqual(len(checks), len(probe.DIRECT_TABLES) + 2)

    def test_rejected_or_malformed_session_stops_before_direct_data_reads(self):
        for status, payload in ((401, {"code": "bad_jwt"}), (200, {}), (200, {"id": ""}), (200, [])):
            with self.subTest(status=status, payload=payload):
                session = FakeSession([response(status, payload)])
                checks = []
                with patch.dict(probe.os.environ, PUBLIC_CONFIG, clear=False):
                    with self.assertRaises(probe.ProbeFailure):
                        probe.direct_supabase_checks(session, {"doctor-a": "access-token"}, checks)
                self.assertEqual(len(session.calls), 1)
                self.assertEqual(checks, [])

    def test_direct_table_probe_rejects_auth_schema_and_ambiguous_errors(self):
        for status, payload in (
            (400, {"code": "42703"}),
            (401, {"code": "PGRST301"}),
            (403, {}),
            (403, {"code": "PGRST301"}),
            (404, {"code": "PGRST205"}),
            (500, {"code": "database_unavailable"}),
        ):
            with self.subTest(status=status, payload=payload):
                session = FakeSession([verified_user(), response(status, payload)])
                checks = []
                with patch.dict(probe.os.environ, PUBLIC_CONFIG, clear=False):
                    with self.assertRaises(probe.ProbeFailure):
                        probe.direct_supabase_checks(session, {"doctor-a": "access-token"}, checks)
                self.assertEqual(len(session.calls), 2)
                self.assertEqual(len(checks), 1)

    def test_known_permission_denials_pass_after_session_validation(self):
        for storage_payload in ({"code": "AccessDenied"}, {"error": "Unauthorized", "statusCode": "403"}):
            with self.subTest(storage_payload=storage_payload):
                responses = (
                    [verified_user(), response(403, {"code": "42501"})]
                    + [response(200, [])] * (len(probe.DIRECT_TABLES) - 1)
                    + [response(403, storage_payload)]
                )
                checks = []
                with patch.dict(probe.os.environ, PUBLIC_CONFIG, clear=False):
                    probe.direct_supabase_checks(FakeSession(responses), {"doctor-a": "access-token"}, checks)
                self.assertEqual(len(checks), len(probe.DIRECT_TABLES) + 2)

    def test_storage_probe_rejects_invalid_jwt_missing_bucket_and_bad_request(self):
        for status, payload in (
            (400, {"code": "InvalidRequest"}),
            (401, {"code": "InvalidJWT"}),
            (403, {"code": "InvalidSignature"}),
            (403, {}),
            (404, {"code": "NoSuchBucket"}),
        ):
            with self.subTest(status=status, payload=payload):
                responses = [verified_user()] + [response(200, [])] * len(probe.DIRECT_TABLES) + [response(status, payload)]
                checks = []
                with patch.dict(probe.os.environ, PUBLIC_CONFIG, clear=False):
                    with self.assertRaises(probe.ProbeFailure):
                        probe.direct_supabase_checks(FakeSession(responses), {"doctor-a": "access-token"}, checks)
                self.assertEqual(len(checks), len(probe.DIRECT_TABLES) + 1)

    def test_exposed_table_or_storage_record_fails_without_echoing_it(self):
        record = [{"id": "synthetic-sensitive-record"}]
        for target in ("table", "storage"):
            with self.subTest(target=target):
                responses = [verified_user()]
                if target == "storage":
                    responses += [response(200, [])] * len(probe.DIRECT_TABLES)
                responses.append(response(200, record))
                with patch.dict(probe.os.environ, PUBLIC_CONFIG, clear=False):
                    with self.assertRaises(probe.ProbeFailure) as failure:
                        probe.direct_supabase_checks(FakeSession(responses), {"doctor-a": "access-token"}, [])
                self.assertNotIn("synthetic-sensitive-record", str(failure.exception))

    def test_legacy_anon_key_is_accepted(self):
        encoded = base64.urlsafe_b64encode(json.dumps({"role": "anon"}).encode()).decode().rstrip("=")
        responses = [verified_user()] + [response(200, [])] * (len(probe.DIRECT_TABLES) + 1)
        config = {**PUBLIC_CONFIG, "SUPABASE_PUBLISHABLE_KEY": f"header.{encoded}.signature"}
        with patch.dict(probe.os.environ, config, clear=False):
            checks = []
            probe.direct_supabase_checks(FakeSession(responses), {"doctor-a": "access-token"}, checks)
        self.assertEqual(len(checks), len(probe.DIRECT_TABLES) + 2)

    def test_privileged_or_malformed_legacy_key_stops_before_any_request(self):
        encoded = base64.urlsafe_b64encode(json.dumps({"role": "service_role"}).encode()).decode().rstrip("=")
        for key in (f"header.{encoded}.signature", "sb_secret_other_key", "not-a-key", "a.b.c"):
            with self.subTest(key=key):
                session = FakeSession([])
                config = {**PUBLIC_CONFIG, "SUPABASE_PUBLISHABLE_KEY": key}
                with patch.dict(probe.os.environ, config, clear=False):
                    with self.assertRaises(probe.ProbeFailure):
                        probe.direct_supabase_checks(session, {"doctor-a": "access-token"}, [])
                self.assertEqual(session.calls, [])

    def test_direct_rls_probe_refuses_service_role_key(self):
        with patch.dict(probe.os.environ, {
            "SUPABASE_URL": "https://project.supabase.co",
            "SUPABASE_PUBLISHABLE_KEY": "same-secret",
            "SUPABASE_SERVICE_ROLE_KEY": "same-secret",
        }, clear=False):
            with self.assertRaises(probe.ProbeFailure):
                probe.direct_supabase_checks(FakeSession([]), {"doctor-a": "access-token"}, [])


if __name__ == "__main__":
    unittest.main()
