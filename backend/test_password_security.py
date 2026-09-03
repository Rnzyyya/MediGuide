import hashlib
import unittest
from unittest.mock import Mock, patch

import requests

import app as app_module


class PasswordSecurityTests(unittest.TestCase):
    def setUp(self):
        self.client = app_module.app.test_client()

    def hibp_response(self, password, count):
        digest = hashlib.sha1(
            password.encode("utf-8"),
            usedforsecurity=False,
        ).hexdigest().upper()
        response = Mock()
        response.text = f"{digest[5:]}:{count}\r\n{'A' * 35}:0\r\n"
        response.raise_for_status.return_value = None
        return response

    def test_rejects_invalid_password_without_contacting_hibp(self):
        with patch.object(app_module.requests, "get") as get:
            response = self.client.post(
                "/api/security/password-exposure",
                json={"password": "short"},
            )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["code"], "invalid_password")
        get.assert_not_called()

    def test_reports_compromised_password_using_k_anonymity(self):
        password = "Known-compromised-test-password"
        digest = hashlib.sha1(
            password.encode("utf-8"),
            usedforsecurity=False,
        ).hexdigest().upper()
        with patch.object(
            app_module.requests,
            "get",
            return_value=self.hibp_response(password, 42),
        ) as get:
            response = self.client.post(
                "/api/security/password-exposure",
                json={"password": password},
            )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["compromised"])
        url = get.call_args.args[0]
        self.assertEqual(url, f"https://api.pwnedpasswords.com/range/{digest[:5]}")
        self.assertNotIn(password, str(get.call_args))
        self.assertNotIn(digest, str(get.call_args))
        self.assertEqual(get.call_args.kwargs["headers"]["Add-Padding"], "true")

    def test_allows_password_missing_from_breach_results(self):
        password = "Unique-test-password-2026"
        with patch.object(
            app_module.requests,
            "get",
            return_value=self.hibp_response(password, 0),
        ):
            response = self.client.post(
                "/api/security/password-exposure",
                json={"password": password},
            )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.get_json()["compromised"])
        self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_fails_closed_when_hibp_is_unavailable(self):
        with patch.object(
            app_module.requests,
            "get",
            side_effect=requests.Timeout,
        ):
            response = self.client.post(
                "/api/security/password-exposure",
                json={"password": "Safe-test-password-2026"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.get_json()["code"],
            "password_check_unavailable",
        )


if __name__ == "__main__":
    unittest.main()
