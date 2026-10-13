"""Deployment identity checks with no external network or database access."""
import unittest
from unittest.mock import patch

import app as api
from release_metadata import backend_release


class ReleaseMetadataTests(unittest.TestCase):
    def test_allowlisted_public_provider_commit_only(self):
        result = backend_release({"RENDER_GIT_COMMIT": "A" * 40, "SECRET": "never-public", "DATABASE_URL": "private"})
        self.assertEqual(result, {
            "schema_version": 1, "component": "backend", "commit_sha": "a" * 40,
            "source": "render", "dirty": None,
        })
        self.assertNotIn("never-public", str(result))
        self.assertNotIn("private", str(result))

    def test_unknown_and_malformed_are_not_guessed(self):
        for sha in [None, "", "a" * 7, "a" * 40 + "\n", " " + "a" * 40, "z" * 40, 123]:
            with self.subTest(sha=sha):
                self.assertEqual(backend_release({"RENDER_GIT_COMMIT": sha, "GIT_COMMIT": "a" * 40}), {
                    "schema_version": 1, "component": "backend", "commit_sha": None,
                    "source": "unknown", "dirty": None,
                })

    def test_health_retains_existing_contract_with_uncached_metadata(self):
        with patch.dict("os.environ", {"RENDER_GIT_COMMIT": "b" * 40}), patch.object(api, "get_connection", side_effect=AssertionError("No DB calls")), patch.object(api.requests, "get", side_effect=AssertionError("No HTTP calls")):
            response = api.app.test_client().get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        data = response.get_json()
        self.assertEqual(data["status"], "ok")
        self.assertTrue(data["clinic_reply_atomic"])
        self.assertIsInstance(data["clinic_reply_retry_enabled"], bool)
        self.assertIn("nlp_trained", data)
        self.assertIn("training", data)
        self.assertEqual(data["release"]["commit_sha"], "b" * 40)

    def test_unknown_identity_does_not_break_health(self):
        with patch.dict("os.environ", {"RENDER_GIT_COMMIT": "invalid"}):
            response = api.app.test_client().get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.get_json()["release"]["commit_sha"])


if __name__ == "__main__":
    unittest.main()
