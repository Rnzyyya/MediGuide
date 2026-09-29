import inspect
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
        responses = [response(200, [])] * len(probe.DIRECT_TABLES) + [response(403, {})]
        session = FakeSession(responses)
        checks = []

        with patch.dict(probe.os.environ, {
            "SUPABASE_URL": "https://project.supabase.co",
            "SUPABASE_PUBLISHABLE_KEY": "publishable-key",
            "SUPABASE_SERVICE_ROLE_KEY": "service-role-key",
        }, clear=False):
            probe.direct_supabase_checks(session, {"doctor-a": "access-token"}, checks)

        table_calls = session.calls[:-1]
        storage_call = session.calls[-1]
        self.assertEqual(len(table_calls), len(probe.DIRECT_TABLES))
        self.assertTrue(all(method == "GET" for method, _, _ in table_calls))
        self.assertTrue(all("?select=*&limit=1" in url for _, url, _ in table_calls))
        self.assertEqual(storage_call[0], "POST")
        self.assertIn("/storage/v1/object/list/", storage_call[1])
        self.assertEqual(storage_call[2]["json"], {"prefix": "", "limit": 1})
        self.assertEqual(len(checks), len(probe.DIRECT_TABLES) + 1)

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
