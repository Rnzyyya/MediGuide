import unittest
from unittest.mock import patch

import app as api


class RateLimitTests(unittest.TestCase):
    def setUp(self):
        api.rate_limiter.clear()
        self.client = api.app.test_client()

    def tearDown(self):
        api.rate_limiter.clear()

    def test_sliding_window_blocks_and_recovers(self):
        limiter = api.SlidingWindowRateLimiter()
        self.assertEqual(limiter.check("client", 2, 10, now=0), (True, 1, 0))
        self.assertEqual(limiter.check("client", 2, 10, now=1), (True, 0, 0))
        self.assertEqual(limiter.check("client", 2, 10, now=2), (False, 0, 8))
        self.assertEqual(limiter.check("client", 2, 10, now=10), (True, 0, 0))

    def test_identity_uses_hashed_rightmost_forwarded_address(self):
        with patch.dict(api.os.environ, {"TRUST_PROXY_HEADERS": "true"}):
            with api.app.test_request_context(headers={"X-Forwarded-For": "spoofed, 203.0.113.8"}):
                first = api.rate_limit_identity()
            with api.app.test_request_context(headers={"X-Forwarded-For": "different, 203.0.113.8"}):
                second = api.rate_limit_identity()
        self.assertEqual(first, second)
        self.assertNotIn("203.0.113.8", first)
        self.assertEqual(len(first), 64)

    def test_identity_prefers_render_cloudflare_address(self):
        headers = {
            "CF-Connecting-IP": "203.0.113.20",
            "X-Forwarded-For": "spoofed, 198.51.100.4",
        }
        with patch.dict(api.os.environ, {"TRUST_PROXY_HEADERS": "true"}):
            with api.app.test_request_context(headers=headers):
                actual = api.rate_limit_identity()
            with api.app.test_request_context(environ_base={"REMOTE_ADDR": "203.0.113.20"}):
                expected = api.rate_limit_identity()
        self.assertEqual(actual, expected)

    def test_authorization_header_cannot_rotate_public_bucket(self):
        with api.app.test_request_context(headers={"Authorization": "Bearer token-a"}, environ_base={"REMOTE_ADDR": "203.0.113.10"}):
            first = api.rate_limit_identity()
        with api.app.test_request_context(headers={"Authorization": "Bearer token-b"}, environ_base={"REMOTE_ADDR": "203.0.113.10"}):
            second = api.rate_limit_identity()
        self.assertEqual(first, second)
        self.assertNotIn("token-a", first)

    def test_password_endpoint_returns_retry_headers(self):
        headers = {"X-Forwarded-For": "203.0.113.9"}
        for _ in range(10):
            response = self.client.post("/api/security/password-exposure", json={"password": "short"}, headers=headers)
            self.assertEqual(response.status_code, 400)
        blocked = self.client.post("/api/security/password-exposure", json={"password": "short"}, headers=headers)
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.get_json()["code"], "rate_limit_exceeded")
        self.assertEqual(blocked.headers["X-RateLimit-Remaining"], "0")
        self.assertGreaterEqual(int(blocked.headers["Retry-After"]), 1)


if __name__ == "__main__":
    unittest.main()
