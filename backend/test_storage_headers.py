import unittest

from app import storage_headers


class StorageHeadersTests(unittest.TestCase):
    def test_modern_secret_is_not_a_bearer_jwt(self):
        headers = storage_headers("sb_secret_test", "image/png")
        self.assertEqual(headers["apikey"], "sb_secret_test")
        self.assertEqual(headers["Content-Type"], "image/png")
        self.assertNotIn("Authorization", headers)

    def test_legacy_service_role_keeps_bearer_header(self):
        self.assertEqual(storage_headers("legacy-jwt")["Authorization"], "Bearer legacy-jwt")
