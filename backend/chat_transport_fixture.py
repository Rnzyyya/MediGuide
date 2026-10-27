"""Opt-in, loopback-only synthetic chat failure fixture; never run as a deployment."""
import argparse
import re
import threading
import time
from collections import deque
from datetime import datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from flask import Flask, g, jsonify, redirect, request
import app as api


def create_fixture(*, booking_readonly=False, first_healthy_delay_ms=0):
    if type(first_healthy_delay_ms) is not int or not 0 <= first_healthy_delay_ms <= 5000:
        raise ValueError('Synthetic first healthy delay must be an integer from 0 to 5000 ms')
    fixture = Flask(__name__)
    fixture.config["MAX_CONTENT_LENGTH"] = 10000
    state = {"mode": "healthy", "chat_requests": 0, "backend_responses": 0, "injected_failures": 0}
    if booking_readonly:
        state.update(booking_reads=0, blocked_booking_requests=0)
    lock = threading.Lock()
    diagnostics = deque(maxlen=30)
    healthy_delay_used = False
    modes = {"healthy", "unavailable", "malformed", "timeout"}

    @fixture.before_request
    def local_only():
        if request.remote_addr != "127.0.0.1" or request.host.split(":")[0] not in {"127.0.0.1", "localhost"}:
            return jsonify(error="Loopback fixture only"), 403
        origin = request.headers.get("Origin")
        if origin and not re.fullmatch(r"http://(?:127\.0\.0\.1|localhost):\d+", origin):
            return jsonify(error="Local origin required"), 403
        if request.headers.get("Authorization") or request.headers.get("Cookie"):
            return jsonify(error="No credentials accepted"), 403
        if booking_readonly and request.path.startswith("/api/") and request.path not in {"/api/chat", "/api/health"}:
            if request.path not in {"/api/doctors", "/api/schedules"} or request.method not in {"GET", "OPTIONS"}:
                with lock:
                    state["blocked_booking_requests"] += 1
                return jsonify(error="Booking reads only; no appointment or clinic operations"), 405

    @fixture.after_request
    def local_headers(response):
        event = getattr(g, 'synthetic_chat_event', None)
        if event is not None:
            with lock:
                event.update(phase='completed', status=response.status_code,
                             elapsed_ms=round((time.perf_counter() - g.synthetic_chat_start) * 1000, 3))
            response.headers['X-Synthetic-Chat-Request'] = str(event['request'])
        origin = request.headers.get("Origin")
        if origin and re.fullmatch(r"http://(?:127\.0\.0\.1|localhost):\d+", origin):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Cache-Control"] = "no-store"
        response.headers["Content-Security-Policy"] = "default-src 'none'; form-action 'self'; frame-ancestors 'none'"
        return response

    @fixture.route("/_fixture", methods=["GET", "POST"])
    def controls():
        if request.method == "POST":
            mode = request.form.get("mode")
            if mode not in modes:
                return jsonify(error="Unknown fixture mode"), 400
            with lock:
                state["mode"] = mode
            return redirect("/_fixture", code=303)
        with lock:
            snapshot = dict(state)
        buttons = "".join(f'<button type="submit" name="mode" value="{mode}">{mode.title()}</button> ' for mode in sorted(modes))
        return (
            '<!doctype html><html lang="en"><meta charset="utf-8"><title>Synthetic chat transport</title>'
            '<h1>Synthetic Chat Transport</h1>'
            f'<p>Mode: <strong>{snapshot["mode"]}</strong></p>'
            f'<p>Chat requests: {snapshot["chat_requests"]}; backend responses: {snapshot["backend_responses"]}; '
            f'injected failures: {snapshot["injected_failures"]}</p>'
            f'<form method="post">{buttons}</form></html>'
        )

    @fixture.get("/_fixture/status")
    def status():
        with lock:
            return jsonify(dict(state))

    @fixture.get('/_fixture/diagnostics')
    def diagnostic_status():
        # No messages, states, replies, credentials or identifying headers.
        with lock:
            return jsonify(version=1, requests=[dict(event) for event in diagnostics])

    @fixture.get("/api/health")
    def health():
        return jsonify(status="synthetic-local-fixture")

    if booking_readonly:
        @fixture.get("/api/doctors")
        def doctors():
            with lock:
                state["booking_reads"] += 1
            return jsonify(doctors=[{"id": "fixture-doctor", "name": "Synthetic UI Doctor", "specialty": "Orthopedic Specialist"}])

        @fixture.get("/api/schedules")
        def schedules():
            with lock:
                state["booking_reads"] += 1
            today = datetime.now(ZoneInfo("Asia/Manila")).date().isoformat()
            return jsonify(schedules=[{
                "id": "fixture-shift", "doctor_id": "fixture-doctor", "doctor_name": "Synthetic UI Doctor",
                "specialty": "Orthopedic Specialist", "schedule_date": today, "start_time": "09:00:00", "end_time": "23:59:00",
                "is_available": True, "booked_times": [], "label": "Synthetic handoff verification only",
            }])

    @fixture.route("/api/chat", methods=["POST", "OPTIONS"])
    def chat():
        nonlocal healthy_delay_used
        if request.method == "OPTIONS":
            return "", 204
        with lock:
            if state["chat_requests"] >= 30:
                return jsonify(error="Synthetic fixture request cap reached"), 429
            state["chat_requests"] += 1
            mode = state["mode"]
            state["backend_responses" if mode == "healthy" else "injected_failures"] += 1
            delay_ms = first_healthy_delay_ms if mode == 'healthy' and not healthy_delay_used else 0
            if mode == 'healthy':
                healthy_delay_used = True
            event = {'request': state['chat_requests'], 'mode': mode, 'phase': 'processing',
                     'status': None, 'elapsed_ms': None, 'injected_delay_ms': delay_ms}
            diagnostics.append(event)
            g.synthetic_chat_event = event
            g.synthetic_chat_start = time.perf_counter()
        if mode == "unavailable":
            return jsonify(error="Synthetic API outage"), 503
        if mode == "malformed":
            return jsonify(reply="Synthetic invalid response", state=None, is_emergency=False)
        if mode == "timeout":
            time.sleep(5)
            return jsonify(error="Synthetic delayed API outage"), 503
        if delay_ms:
            time.sleep(delay_ms / 1000)
        with patch.object(api, "get_connection", side_effect=AssertionError("Fixture database access forbidden")), \
                patch.object(api.requests.sessions.Session, "request", side_effect=AssertionError("Fixture external HTTP forbidden")):
            result = api.app.test_client().post("/api/chat", json=request.get_json(silent=True))
        return fixture.response_class(result.get_data(), status=result.status_code, content_type="application/json")

    return fixture


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--synthetic-only", action="store_true", required=True)
    parser.add_argument("--port", type=int, default=5202)
    parser.add_argument("--booking-readonly", action="store_true", help="Allow synthetic doctor/shift GETs only; all booking operations remain blocked")
    args = parser.parse_args()
    if not 1024 <= args.port <= 65535:
        parser.error("Use a nonprivileged fixed local port")
    create_fixture(booking_readonly=args.booking_readonly).run(host="127.0.0.1", port=args.port, debug=False, use_reloader=False)


if __name__ == "__main__":
    main()
