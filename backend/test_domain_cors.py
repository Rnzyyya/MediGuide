"""Exact custom-domain CORS checks; no authentication or record writes."""
import unittest

import app as api


class DomainCorsTests(unittest.TestCase):
    def setUp(self):
        self.client = api.app.test_client()

    def test_custom_domain_get_has_exact_allow_origin_without_credentials(self):
        result = self.client.get("/api/health", headers={"Origin": "https://orthoguide.tech"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers.get("Access-Control-Allow-Origin"), "https://orthoguide.tech")
        self.assertNotIn("Access-Control-Allow-Credentials", result.headers)

    def test_custom_domain_preflight_keeps_existing_booking_and_staff_headers(self):
        result = self.client.options("/api/appointments", headers={
            "Origin": "https://orthoguide.tech", "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type,Authorization,X-Appointment-Access-Code,Idempotency-Key",
        })
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers.get("Access-Control-Allow-Origin"), "https://orthoguide.tech")
        allowed = result.headers.get("Access-Control-Allow-Headers", "").lower()
        for header in ["content-type", "authorization", "x-appointment-access-code", "idempotency-key"]:
            self.assertIn(header, allowed)

    def test_unrelated_domains_http_and_suffix_spoofs_are_not_trusted(self):
        for origin in ["https://example.invalid", "http://orthoguide.tech", "https://orthoguide.tech.attacker.invalid", "https://fakeorthoguide.tech", "https://other.orthoguide.tech", "https://orthoguide.tech:8443"]:
            with self.subTest(origin=origin):
                result = self.client.get("/api/health", headers={"Origin": origin})
                self.assertNotIn("Access-Control-Allow-Origin", result.headers)

    def test_existing_configured_origins_are_preserved(self):
        for origin in api.allowed_frontend_origins:
            result = self.client.get("/api/health", headers={"Origin": origin})
            self.assertEqual(result.headers.get("Access-Control-Allow-Origin"), origin)


if __name__ == "__main__":
    unittest.main()
