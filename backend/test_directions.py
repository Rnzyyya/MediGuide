import os
import unittest
from unittest.mock import Mock, patch

import requests

import app as app_module


class DirectionsTests(unittest.TestCase):
    def setUp(self):
        self.client = app_module.app.test_client()

    def route_response(self):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.return_value = {
            "features": [{
                "geometry": {
                    "coordinates": [
                        [121.31, 14.05],
                        [121.3279795, 14.0685491],
                    ],
                },
                "properties": {
                    "summary": {"distance": 2500.5, "duration": 480.0},
                    "segments": [{
                        "steps": [{
                            "instruction": "Head northeast",
                            "distance": 300.0,
                            "duration": 60.0,
                        }],
                    }],
                },
            }],
        }
        return response

    def test_requires_provider_configuration(self):
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("OPENROUTESERVICE_API_KEY", None)
            response = self.client.post(
                "/api/directions",
                json={"origin": {"lat": 14.05, "lon": 121.31}},
            )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.get_json()["code"], "directions_not_configured")

    def test_rejects_invalid_coordinates_before_provider_request(self):
        with patch.dict(os.environ, {"OPENROUTESERVICE_API_KEY": "test-key"}):
            with patch.object(app_module.requests, "post") as post:
                response = self.client.post(
                    "/api/directions",
                    json={"origin": {"lat": 200, "lon": 121.31}},
                )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["code"], "invalid_origin")
        post.assert_not_called()

    def test_returns_sanitized_driving_route(self):
        with patch.dict(os.environ, {"OPENROUTESERVICE_API_KEY": "test-key"}):
            with patch.object(
                app_module.requests,
                "post",
                return_value=self.route_response(),
            ) as post:
                response = self.client.post(
                    "/api/directions",
                    json={
                        "origin": {"lat": 14.05, "lon": 121.31},
                        "mode": "driving",
                    },
                )

        self.assertEqual(response.status_code, 200)
        route = response.get_json()["route"]
        self.assertEqual(route["mode"], "driving")
        self.assertEqual(route["distance_m"], 2500.5)
        self.assertEqual(route["steps"][0]["instruction"], "Head northeast")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertIn("api.heigit.org/openrouteservice", post.call_args.args[0])
        self.assertEqual(post.call_args.kwargs["headers"]["Authorization"], "test-key")
        self.assertNotIn("test-key", str(response.get_json()))

    def test_fails_cleanly_when_provider_is_unavailable(self):
        with patch.dict(os.environ, {"OPENROUTESERVICE_API_KEY": "test-key"}):
            with patch.object(
                app_module.requests,
                "post",
                side_effect=requests.Timeout,
            ):
                response = self.client.post(
                    "/api/directions",
                    json={"origin": {"lat": 14.05, "lon": 121.31}},
                )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.get_json()["code"], "directions_unavailable")


if __name__ == "__main__":
    unittest.main()
