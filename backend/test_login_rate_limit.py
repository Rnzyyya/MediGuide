import unittest
from unittest.mock import Mock, patch

import app as api


def provider_response(status_code, payload, headers=None):
    response = Mock()
    response.status_code = status_code
    response.headers = headers or {}
    response.json.return_value = payload
    return response


class AdminLoginRateLimitTests(unittest.TestCase):
    def setUp(self):
        api.login_failure_limiter.clear()
        self.client = api.app.test_client()
        self.config = patch.dict(api.os.environ, {
            "SUPABASE_URL": "https://project.supabase.co",
            "SUPABASE_PUBLISHABLE_KEY": "publishable-key",
            "TRUST_PROXY_HEADERS": "false",
        })
        self.config.start()

    def tearDown(self):
        self.config.stop()
        api.login_failure_limiter.clear()

    def post_login(self, email="staff@example.com", password="wrong-password", address="203.0.113.10"):
        return self.client.post(
            "/api/admin/login",
            json={"email": email, "password": password},
            environ_base={"REMOTE_ADDR": address},
        )

    @patch.object(api.requests, "post")
    def test_sixth_failed_attempt_is_blocked_before_supabase(self, post):
        post.return_value = provider_response(400, {"message": "Invalid login credentials"})

        for _ in range(api.ADMIN_LOGIN_ACCOUNT_LIMIT):
            response = self.post_login(email=" Staff@Example.com ")
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.get_json()["code"], "invalid_login_credentials")

        blocked = self.post_login()

        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.get_json()["code"], "login_rate_limit_exceeded")
        self.assertGreaterEqual(int(blocked.headers["Retry-After"]), 1)
        self.assertEqual(post.call_count, api.ADMIN_LOGIN_ACCOUNT_LIMIT)

    @patch.object(api.requests, "post")
    def test_success_clears_account_failure_bucket(self, post):
        invalid = provider_response(400, {"message": "Invalid login credentials"})
        success = provider_response(200, {
            "access_token": "access-token",
            "refresh_token": "refresh-token",
            "expires_in": 3600,
            "user": {"email": "staff@example.com"},
        })
        post.side_effect = [invalid, invalid, success] + [invalid] * api.ADMIN_LOGIN_ACCOUNT_LIMIT

        self.assertEqual(self.post_login().status_code, 401)
        self.assertEqual(self.post_login().status_code, 401)
        self.assertEqual(self.post_login(password="correct-password").status_code, 200)
        for _ in range(api.ADMIN_LOGIN_ACCOUNT_LIMIT):
            self.assertEqual(self.post_login().status_code, 401)

        blocked = self.post_login()
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(post.call_count, 3 + api.ADMIN_LOGIN_ACCOUNT_LIMIT)

    @patch.object(api.requests, "post")
    def test_ip_limit_blocks_email_rotation(self, post):
        post.return_value = provider_response(400, {"message": "Invalid login credentials"})

        for index in range(api.ADMIN_LOGIN_IP_LIMIT):
            response = self.post_login(email=f"staff-{index}@example.com")
            self.assertEqual(response.status_code, 401)

        blocked = self.post_login(email="another-account@example.com")
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(post.call_count, api.ADMIN_LOGIN_IP_LIMIT)

    @patch.object(api.requests, "post")
    def test_provider_failure_does_not_consume_password_attempts(self, post):
        post.side_effect = api.requests.RequestException("provider offline")

        for _ in range(api.ADMIN_LOGIN_ACCOUNT_LIMIT + 1):
            response = self.post_login()
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.get_json()["code"], "admin_auth_unavailable")

    @patch.object(api.requests, "post")
    def test_invalid_credentials_do_not_echo_provider_details(self, post):
        post.return_value = provider_response(400, {
            "message": "User staff@example.com failed with internal provider detail",
        })

        response = self.post_login()

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.get_json(), {
            "error": "The email or password is incorrect.",
            "code": "invalid_login_credentials",
        })

    @patch.object(api.requests, "post")
    def test_malformed_and_oversized_requests_do_not_reach_provider(self, post):
        malformed = self.client.post(
            "/api/admin/login",
            json=["not", "an", "object"],
        )
        oversized = self.client.post(
            "/api/admin/login",
            data="x" * 4097,
            content_type="application/json",
        )

        self.assertEqual(malformed.status_code, 400)
        self.assertEqual(malformed.get_json()["code"], "invalid_login_request")
        self.assertEqual(oversized.status_code, 413)
        self.assertEqual(oversized.get_json()["code"], "login_request_too_large")
        post.assert_not_called()


if __name__ == "__main__":
    unittest.main()
