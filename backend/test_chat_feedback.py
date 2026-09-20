import unittest
from contextlib import contextmanager
from datetime import datetime, timezone
from unittest.mock import patch

import app as app_module


class FeedbackCursor:
    def __init__(self):
        self.query = ""
        self.params = None

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, query, params=None):
        self.query = query
        self.params = params

    def fetchone(self):
        return {
            "id": "00000000-0000-0000-0000-000000000001",
            "created_at": datetime(2026, 9, 14, tzinfo=timezone.utc),
        }


class FeedbackConnection:
    def __init__(self, cursor):
        self.feedback_cursor = cursor

    def cursor(self):
        return self.feedback_cursor


class SummaryCursor(FeedbackCursor):
    def __init__(self):
        super().__init__()
        self.current_query = ""
        self.queries = []
        self.calls = []

    def execute(self, query, params=None):
        self.current_query = " ".join(query.split())
        self.queries.append(self.current_query)
        self.calls.append((self.current_query, params))
        self.params = params

    def fetchone(self):
        return {"total": 4, "helpful": 3, "needs_improvement": 1}

    def fetchall(self):
        if "group by reason" in self.current_query:
            return [{"value": "misunderstood_symptoms", "count": 1}]
        return [{"value": "joint", "count": 4}]


class ChatFeedbackTests(unittest.TestCase):
    def setUp(self):
        app_module.rate_limiter.clear()
        self.client = app_module.app.test_client()

    def valid_payload(self):
        return {
            "rating": "needs_improvement",
            "reason": "misunderstood_symptoms",
            "language": "filipino",
            "care_category": "joint",
            "affected_body_parts": ["knee"],
            "severity": "moderate",
            "duration": "days",
            "response_source": "fallback",
        }

    def test_validation_returns_only_allowlisted_structured_fields(self):
        validated = app_module.validate_chat_feedback(self.valid_payload())
        self.assertEqual(validated, self.valid_payload())
        self.assertNotIn("message", validated)
        self.assertNotIn("email", validated)

    def test_rejects_transcript_or_identity_fields(self):
        for field in ("message", "transcript", "email", "comment"):
            payload = {**self.valid_payload(), field: "must not be collected"}
            with self.assertRaisesRegex(ValueError, "unsupported fields"):
                app_module.validate_chat_feedback(payload)

    def test_needs_improvement_requires_an_enumerated_reason(self):
        for reason in (None, "", "free text reason"):
            payload = {**self.valid_payload(), "reason": reason}
            with self.assertRaisesRegex(ValueError, "Choose what needs improvement"):
                app_module.validate_chat_feedback(payload)

    def test_helpful_feedback_cannot_include_a_reason(self):
        payload = {
            **self.valid_payload(),
            "rating": "helpful",
            "reason": "other",
        }
        with self.assertRaisesRegex(ValueError, "cannot include"):
            app_module.validate_chat_feedback(payload)

    def test_endpoint_saves_structured_feedback_without_identity(self):
        cursor = FeedbackCursor()

        @contextmanager
        def feedback_connection():
            yield FeedbackConnection(cursor)

        with patch.object(app_module, "get_connection", feedback_connection):
            response = self.client.post("/api/chat-feedback", json=self.valid_payload())

        self.assertEqual(response.status_code, 201)
        self.assertIn("insert into chatbot_feedback", cursor.query)
        self.assertEqual(cursor.params, (
            "needs_improvement",
            "misunderstood_symptoms",
            "filipino",
            "joint",
            ["knee"],
            "moderate",
            "days",
            "fallback",
        ))
        self.assertEqual(set(response.get_json()["feedback"]), {"id", "created_at"})

    def test_invalid_payload_is_rejected_before_database_access(self):
        with patch.object(app_module, "get_connection", side_effect=AssertionError("Database should not run")):
            response = self.client.post("/api/chat-feedback", json={
                **self.valid_payload(),
                "affected_body_parts": ["brain"],
            })
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["code"], "invalid_feedback")

    def test_summary_requires_super_admin_authentication(self):
        response = self.client.get("/api/chat-feedback/summary")
        self.assertEqual(response.status_code, 401)

    def test_summary_rejects_other_clinic_roles(self):
        with patch.object(
            app_module,
            "authenticate_admin_request",
            return_value=({"clinic_role": "doctor"}, None),
        ), patch.object(app_module, "get_connection", side_effect=AssertionError("Database should not run")):
            response = self.client.get("/api/chat-feedback/summary")

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["code"], "super_admin_required")

    def test_summary_rejects_invalid_period_before_database_access(self):
        with patch.object(
            app_module,
            "authenticate_admin_request",
            return_value=({"clinic_role": "super_admin"}, None),
        ), patch.object(app_module, "get_connection", side_effect=AssertionError("Database should not run")):
            response = self.client.get("/api/chat-feedback/summary?period=1d")

        self.assertEqual(response.status_code, 400)

    def test_summary_reports_database_failure_as_temporary_unavailability(self):
        with patch.object(
            app_module,
            "authenticate_admin_request",
            return_value=({"clinic_role": "super_admin"}, None),
        ), patch.object(app_module, "get_connection", side_effect=RuntimeError("database unavailable")):
            response = self.client.get("/api/chat-feedback/summary")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.get_json(), {
            "error": "Chatbot feedback insights are temporarily unavailable.",
            "code": "feedback_summary_unavailable",
        })

    def test_summary_filters_every_aggregate_with_parameterized_cutoff(self):
        for period, expected_days in (("30d", 30), ("90d", 90)):
            with self.subTest(period=period):
                cursor = SummaryCursor()

                @contextmanager
                def summary_connection():
                    yield FeedbackConnection(cursor)

                before = datetime.now(timezone.utc)
                with patch.object(
                    app_module,
                    "authenticate_admin_request",
                    return_value=({"clinic_role": "super_admin"}, None),
                ), patch.object(app_module, "get_connection", summary_connection):
                    response = self.client.get(f"/api/chat-feedback/summary?period={period}")
                after = datetime.now(timezone.utc)

                self.assertEqual(response.status_code, 200)
                self.assertEqual(len(cursor.calls), 5)
                for query, params in cursor.calls:
                    self.assertIn("created_at >= %s", query)
                    self.assertEqual(len(params), 1)
                    self.assertLessEqual(before - app_module.timedelta(days=expected_days), params[0])
                    self.assertLessEqual(params[0], after - app_module.timedelta(days=expected_days))
                    self.assertNotIn(str(params[0]), query)

    def test_summary_returns_aggregates_without_individual_rows(self):
        cursor = SummaryCursor()

        @contextmanager
        def summary_connection():
            yield FeedbackConnection(cursor)

        with patch.object(
            app_module,
            "authenticate_admin_request",
            return_value=({"clinic_role": "super_admin"}, None),
        ), patch.object(app_module, "get_connection", summary_connection):
            response = self.client.get("/api/chat-feedback/summary")

        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["totals"]["helpful_rate"], 75.0)
        self.assertEqual(data["breakdowns"]["reason"], [{"value": "misunderstood_symptoms", "count": 1}])
        self.assertEqual(set(data), {"totals", "breakdowns"})
        self.assertNotIn("feedback", data)
        reason_query = next(query for query in cursor.queries if "group by reason" in query)
        self.assertIn("where rating = 'needs_improvement'", reason_query)


if __name__ == "__main__":
    unittest.main()
