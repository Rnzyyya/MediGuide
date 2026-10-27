"""Synthetic fixture boundaries and real-backend handoff, with no external services."""
import unittest
from unittest.mock import patch

from chat_transport_fixture import create_fixture


class ChatTransportFixtureTests(unittest.TestCase):
    def setUp(self):
        self.client = create_fixture().test_client()
        self.local = {"REMOTE_ADDR": "127.0.0.1"}

    def call(self, path, method="get", **kwargs):
        return getattr(self.client, method)(path, environ_overrides=self.local, **kwargs)

    def test_actual_backend_contract_in_english_and_filipino(self):
        for message, language in [("My left knee hurts 5/10 for five days.", "english"), ("Masakit kaliwang tuhod ko 5/10 limang araw na.", "filipino")]:
            result = self.call("/api/chat", "post", json={"message": message}).get_json()
            self.assertIsInstance(result["reply"], str)
            self.assertEqual(result["state"]["language"], language)
            self.assertEqual(result["state"]["schema_version"], 1)
            self.assertEqual(result["state"]["stage"], "GUIDANCE")
            self.assertFalse(result["is_emergency"])
        self.assertEqual(self.call("/_fixture/status").get_json()["backend_responses"], 2)

    def test_mode_controls_inject_failures_without_clinic_routes(self):
        self.assertEqual(self.call("/_fixture", "post", data={"mode": "unavailable"}).status_code, 303)
        self.assertEqual(self.call("/api/chat", "post", json={"message": "synthetic"}).status_code, 503)
        self.call("/_fixture", "post", data={"mode": "malformed"})
        self.assertIsNone(self.call("/api/chat", "post", json={"message": "synthetic"}).get_json()["state"])
        self.assertEqual(self.call("/api/appointments", "post", json={}).status_code, 404)
        self.assertEqual(self.call("/api/clinic-messages", "post", json={}).status_code, 404)
        self.assertEqual(self.call("/_fixture/status").get_json()["injected_failures"], 2)

    def test_remote_hosts_origins_and_credentials_are_rejected(self):
        for kwargs in [
            {"headers": {"Host": "example.invalid"}},
            {"headers": {"Origin": "https://example.invalid"}},
            {"headers": {"Authorization": "synthetic-token"}},
            {"environ_overrides": {"REMOTE_ADDR": "203.0.113.1"}},
        ]:
            env = kwargs.pop("environ_overrides", self.local)
            response = self.client.get("/_fixture/status", environ_overrides=env, **kwargs)
            self.assertEqual(response.status_code, 403)

    def test_request_cap_is_not_reset_by_changing_modes(self):
        self.call("/_fixture", "post", data={"mode": "unavailable"})
        for _ in range(30):
            self.assertEqual(self.call("/api/chat", "post", json={"message": "synthetic"}).status_code, 503)
        self.call("/_fixture", "post", data={"mode": "healthy"})
        self.assertEqual(self.call("/api/chat", "post", json={"message": "synthetic"}).status_code, 429)

    def test_optional_booking_fixture_only_serves_synthetic_public_reads(self):
        self.client = create_fixture(booking_readonly=True).test_client()
        doctor = self.call("/api/doctors").get_json()["doctors"][0]
        shift = self.call("/api/schedules").get_json()["schedules"][0]
        self.assertEqual(doctor["id"], shift["doctor_id"])
        self.assertEqual(shift["booked_times"], [])
        self.assertEqual(self.call("/api/schedules", "options").status_code, 200)
        for path, method in [("/api/appointments", "post"), ("/api/appointments", "get"), ("/api/doctors", "post"), ("/api/schedules", "patch"), ("/api/clinic-messages", "post"), ("/api/appointments/synthetic/documents", "post")]:
            self.assertEqual(self.call(path, method).status_code, 405)
        status = self.call("/_fixture/status").get_json()
        self.assertEqual(status["booking_reads"], 2)
        self.assertEqual(status["blocked_booking_requests"], 6)
        self.assertEqual(status["chat_requests"], 0)

    def test_diagnostics_contain_only_bounded_non_content_metadata(self):
        self.call('/_fixture', 'post', data={'mode': 'unavailable'})
        response = self.call('/api/chat', 'post', json={'message': 'synthetic-private-marker', 'state': {'private': 'synthetic-private-marker'}})
        self.assertEqual(response.headers['X-Synthetic-Chat-Request'], '1')
        data = self.call('/_fixture/diagnostics').get_json()
        self.assertEqual(set(data), {'version', 'requests'})
        self.assertEqual(data['version'], 1)
        event = data['requests'][0]
        self.assertEqual(set(event), {'request', 'mode', 'phase', 'status', 'elapsed_ms', 'injected_delay_ms'})
        self.assertEqual(event['status'], 503)
        self.assertEqual(event['phase'], 'completed')
        self.assertGreaterEqual(event['elapsed_ms'], 0)
        self.assertNotIn('synthetic-private-marker', str(data))
        self.assertEqual(self.call('/_fixture/diagnostics', headers={'Authorization': 'synthetic'}).status_code, 403)

    def test_first_healthy_delay_is_opt_in_bounded_and_applied_only_once(self):
        for delay in (-1, 5001, True, '100'):
            with self.assertRaises(ValueError):
                create_fixture(first_healthy_delay_ms=delay)
        self.client = create_fixture(first_healthy_delay_ms=3800).test_client()
        with patch('chat_transport_fixture.time.sleep') as sleep:
            for _ in range(2):
                self.assertEqual(self.call('/api/chat', 'post', json={'message': 'hello'}).status_code, 200)
        sleep.assert_called_once_with(3.8)
        events = self.call('/_fixture/diagnostics').get_json()['requests']
        self.assertEqual([event['injected_delay_ms'] for event in events], [3800, 0])


if __name__ == "__main__":
    unittest.main()
