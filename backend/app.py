import html
import hashlib
import hmac
import json
import logging
import math
import os
import re
import secrets
import threading
import time
from collections import OrderedDict, deque
from datetime import date, datetime, timedelta, timezone
from functools import wraps
from pathlib import Path
from urllib.parse import quote, urlparse

import requests
from dotenv import load_dotenv
from flask import Flask, g, jsonify, request
from flask_cors import CORS

from db import get_connection, row_to_json, rows_to_json
from nlp_engine import mediguide_nlp
from release_metadata import backend_release
from chat_text import (
    affirmed_text,
    assessment_text,
    denied_onset,
    detail_conflicts,
    general_emergency,
    has_separate_details,
    laterality,
    requested_language,
    retract_symptoms,
    saddle_emergency,
    injury_context,
)
from chat_conversation import UNCERTAIN_ANSWER, prepare_state
from chat_short_score import short_pain_score
from chat_score_ambiguity import score_ambiguity, COPY as SCORE_AMBIGUITY_COPY
from chat_score_statement import score_statement
from chat_duration_reply import duration_reply
from chat_followup_uncertainty import followup_uncertainty
from chat_concern_transition import concern_transition
from chat_location_reference import location_reference_turn, location_reference_question, location_reference_unable, location_reference_reports
from chat_anatomy import anatomy_options, anatomy_question
from chat_multi_area import multi_area_turn, keep_area_flow
from chat_area_reports import capture_area_reports, area_report_turn, keep_area_reports, CHOICE as AREA_REPORT_CHOICE
from chat_followup import followup_intent, followup_reply, followup_request, reference_mismatch_reply, with_guidance_question
from chat_region_care import region_care
from chat_leg_warning import leg_warning, POLICY as LEG_WARNING_COPY
from chat_breathing_warning import breathing_warning, POLICY as BREATHING_WARNING_COPY
from chat_resolution import resolution_intent, partial_resolution, resolution_reply, qualified_resolution, remaining_statement, historical_resolution, historical_reply
from chat_trend import trend_request, current_trend_details
from chat_recurrence import recurrence_request
from chat_compound_recurrence import compound_recurrence_request
from chat_symptom_summary import reported_symptoms
from chat_report import report_scope, REPORT_COPY, REPORT_CONDITIONAL
from chat_education import educational_request, educational_reply
from chat_boundaries import boundary_request, boundary_reply
from chat_scope import scoped_concern, SCOPE_COPY
from chat_reference import partial_reference, reference_hints, REFERENCE_COPY, REFERENCE_UNABLE
from chat_display_copy import (
    FILIPINO_BODY_PART_LABELS, FILIPINO_CONCERN_HEADING,
    localized_concern_label, localized_symptom_label,
)
from booking_idempotency import (
    BookingRetryError, enabled as booking_idempotency_enabled,
    prepare_receipt, lock_and_find_receipt, save_receipt,
)
from retention_cleanup import read_batch, preview_result, preview_token, clean_batch
from clinic_reply_receipts import (
    ReplyRetryError, enabled as clinic_reply_idempotency_enabled,
    prepare_receipt as prepare_reply_receipt,
    lock_and_find_receipt as find_reply_receipt,
    save_receipt as save_reply_receipt,
)


load_dotenv()

CHAT_PRIORITY_COPY = json.loads(
    (Path(__file__).resolve().parent / "data" / "chat_priority_copy.json").read_text(encoding="utf-8")
)
CHAT_EMERGENCY_COPY = json.loads(
    (Path(__file__).resolve().parent / "data" / "chat_emergency_copy.json").read_text(encoding="utf-8")
)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 11 * 1024 * 1024

allowed_frontend_origins = [
    "https://orthoguide.tech",
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
if os.getenv("FRONTEND_URL"):
    allowed_frontend_origins.append(os.getenv("FRONTEND_URL"))

CORS(app, resources={
    r"/api/*": {
        "origins": allowed_frontend_origins,
        "allow_headers": [
            "Content-Type",
            "Authorization",
            "X-Appointment-Access-Code",
            "Idempotency-Key",
        ],
    }
})

logging.basicConfig(level=logging.INFO)


def enforce_production_schema_preflight():
    if os.getenv("FLASK_ENV") != "production":
        return

    from schema_preflight import required_columns, inspect_schema

    try:
        issues = inspect_schema()
    except Exception:
        logging.critical(
            "Database schema preflight could not connect; application startup stopped."
        )
        raise RuntimeError("Production database schema preflight failed.") from None

    if issues:
        logging.critical("Database schema preflight failed: %s", "; ".join(issues))
        raise RuntimeError("Production database schema preflight failed.")

    logging.info(
        "Database schema preflight passed: %s required tables have RLS and required booking indexes are ready.",
        len(required_columns()),
    )


enforce_production_schema_preflight()

RATE_LIMIT_KEY = (
    os.getenv("RATE_LIMIT_SECRET") or os.getenv("PATIENT_ACCESS_PEPPER") or ""
).encode("utf-8") or secrets.token_bytes(32)


class SlidingWindowRateLimiter:
    """Thread-safe, bounded limiter for a single API process."""

    def __init__(self, max_keys=4096):
        self.max_keys = max_keys
        self._buckets = OrderedDict()
        self._lock = threading.Lock()

    def check(self, key, limit, window_seconds, now=None):
        current = time.monotonic() if now is None else now
        cutoff = current - window_seconds
        with self._lock:
            timestamps = self._buckets.pop(key, deque())
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            if len(timestamps) >= limit:
                retry_after = max(1, math.ceil(window_seconds - (current - timestamps[0])))
                self._buckets[key] = timestamps
                return False, 0, retry_after
            timestamps.append(current)
            self._buckets[key] = timestamps
            while len(self._buckets) > self.max_keys:
                self._buckets.popitem(last=False)
            return True, limit - len(timestamps), 0

    def status(self, key, limit, window_seconds, now=None):
        """Inspect a bucket without counting a new attempt."""
        current = time.monotonic() if now is None else now
        cutoff = current - window_seconds
        with self._lock:
            timestamps = self._buckets.pop(key, deque())
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            if timestamps:
                self._buckets[key] = timestamps
            if len(timestamps) >= limit:
                retry_after = max(1, math.ceil(window_seconds - (current - timestamps[0])))
                return False, 0, retry_after
            return True, limit - len(timestamps), 0

    def clear_key(self, key):
        with self._lock:
            self._buckets.pop(key, None)

    def clear(self):
        with self._lock:
            self._buckets.clear()


rate_limiter = SlidingWindowRateLimiter()
login_failure_limiter = SlidingWindowRateLimiter()

ADMIN_LOGIN_ACCOUNT_LIMIT = 5
ADMIN_LOGIN_IP_LIMIT = 20
ADMIN_LOGIN_WINDOW_SECONDS = 10 * 60


def rate_limit_identity():
    trust_proxy = os.getenv("TRUST_PROXY_HEADERS", "false").strip().lower() in {"1", "true", "yes"}
    cloudflare_address = request.headers.get("CF-Connecting-IP", "").strip() if trust_proxy else ""
    forwarded = request.headers.get("X-Forwarded-For", "") if trust_proxy and not cloudflare_address else ""
    client_address = cloudflare_address or (
        forwarded.rsplit(",", 1)[-1].strip() if forwarded else (request.remote_addr or "unknown")
    )
    source = f"ip:{client_address}"
    return hmac.new(RATE_LIMIT_KEY, source.encode("utf-8"), hashlib.sha256).hexdigest()


def enforce_rate_limit(scope, limit, window_seconds):
    key = f"{scope}:{rate_limit_identity()}"
    allowed, remaining, retry_after = rate_limiter.check(key, limit, window_seconds)
    g.rate_limit = {"limit": limit, "remaining": remaining, "window": window_seconds}
    if allowed:
        return None
    response = jsonify({
        "error": "Too many requests. Please wait before trying again.",
        "code": "rate_limit_exceeded",
        "retry_after_seconds": retry_after,
    })
    response.status_code = 429
    response.headers["Retry-After"] = str(retry_after)
    return response


def rate_limited(scope, limit, window_seconds):
    def decorator(handler):
        @wraps(handler)
        def protected(*args, **kwargs):
            limited = enforce_rate_limit(scope, limit, window_seconds)
            return limited if limited is not None else handler(*args, **kwargs)
        return protected
    return decorator


@app.after_request
def add_security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
    response.headers.setdefault(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
    )
    response.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    )
    if request.path.startswith((
        "/api/admin",
        "/api/staff",
        "/api/audit-logs",
        "/api/chat-feedback",
        "/api/directions",
        "/api/security",
        "/api/appointments",
        "/api/clinic-messages",
    )):
        response.headers["Cache-Control"] = "no-store"
    limit_info = getattr(g, "rate_limit", None)
    if limit_info:
        response.headers["X-RateLimit-Limit"] = str(limit_info["limit"])
        response.headers["X-RateLimit-Remaining"] = str(limit_info["remaining"])
        response.headers["X-RateLimit-Window"] = str(limit_info["window"])
    return response


def supabase_auth_config():
    return (
        os.getenv("SUPABASE_URL", "").rstrip("/"),
        os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY", ""),
    )


def login_rate_limit_keys(email):
    client_identity = rate_limit_identity()
    email_identity = hmac.new(
        RATE_LIMIT_KEY,
        f"admin-login:{email}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return (
        f"admin_login_account:{client_identity}:{email_identity}",
        f"admin_login_ip:{client_identity}",
    )


def login_rate_limit_response(retry_after):
    response = jsonify({
        "error": "Too many unsuccessful sign-in attempts. Please wait before trying again.",
        "code": "login_rate_limit_exceeded",
        "retry_after_seconds": retry_after,
    })
    response.status_code = 429
    response.headers["Retry-After"] = str(retry_after)
    return response


def supabase_storage_config():
    return (
        os.getenv("SUPABASE_URL", "").rstrip("/"),
        os.getenv("SUPABASE_SERVICE_ROLE_KEY", ""),
    )


def admin_email_allowlist():
    return {
        email.strip().lower()
        for email in os.getenv("ADMIN_EMAILS", "").split(",")
        if email.strip()
    }


def authenticate_supabase_user_request():
    authorization = request.headers.get("Authorization", "")
    if not authorization.startswith("Bearer "):
        return None, (
            jsonify({"error": "Authentication required", "code": "auth_required"}),
            401,
        )

    supabase_url, publishable_key = supabase_auth_config()
    if not supabase_url or not publishable_key:
        return None, (
            jsonify({"error": "Authentication is not configured", "code": "auth_unavailable"}),
            503,
        )

    access_token = authorization.removeprefix("Bearer ").strip()
    try:
        response = requests.get(
            f"{supabase_url}/auth/v1/user",
            headers={
                "apikey": publishable_key,
                "Authorization": f"Bearer {access_token}",
            },
            timeout=8,
        )
    except requests.RequestException as exc:
        logging.warning("Supabase user verification failed: %s", exc)
        return None, (
            jsonify({"error": "Unable to verify account", "code": "auth_unavailable"}),
            503,
        )
    if response.status_code != 200:
        return None, (
            jsonify({"error": "Account session is invalid or expired", "code": "auth_invalid"}),
            401,
        )
    try:
        payload = response.json()
    except ValueError:
        return None, (
            jsonify({"error": "Unable to read the account", "code": "auth_invalid"}),
            401,
        )
    return payload.get("user", payload), None


def authenticate_admin_request():
    authorization = request.headers.get("Authorization", "")
    if not authorization.startswith("Bearer "):
        return None, (
            jsonify({
                "error": "Clinic admin authentication required",
                "code": "admin_auth_required",
            }),
            401,
        )

    supabase_url, publishable_key = supabase_auth_config()
    if not supabase_url or not publishable_key:
        return None, (
            jsonify({
                "error": "Clinic admin authentication is not configured",
                "code": "admin_auth_unavailable",
            }),
            503,
        )

    access_token = authorization.removeprefix("Bearer ").strip()
    if not access_token:
        return None, (
            jsonify({
                "error": "Clinic admin authentication required",
                "code": "admin_auth_required",
            }),
            401,
        )

    try:
        response = requests.get(
            f"{supabase_url}/auth/v1/user",
            headers={
                "apikey": publishable_key,
                "Authorization": f"Bearer {access_token}",
            },
            timeout=8,
        )
    except requests.RequestException as exc:
        logging.warning("Supabase Auth verification failed: %s", exc)
        return None, (
            jsonify({
                "error": "Unable to verify clinic admin session",
                "code": "admin_auth_unavailable",
            }),
            503,
        )

    if response.status_code != 200:
        return None, (
            jsonify({
                "error": "Clinic admin session is invalid or expired",
                "code": "admin_auth_invalid",
            }),
            401,
        )

    try:
        payload = response.json()
    except ValueError:
        return None, (
            jsonify({
                "error": "Clinic admin session could not be verified",
                "code": "admin_auth_invalid",
            }),
            401,
        )
    user = payload.get("user", payload)
    email = str(user.get("email", "")).strip().lower()
    app_metadata = user.get("app_metadata") or {}
    metadata_role = app_metadata.get("role") or app_metadata.get("user_role")
    role = "super_admin" if metadata_role == "admin" else metadata_role
    staff_record = None
    staff_request = None
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select user_id, email, full_name, doctor_id, role, is_active
                    from clinic_staff
                    where user_id = %s
                """, (user.get("id"),))
                staff_record = cursor.fetchone()
                if not staff_record:
                    cursor.execute("""
                        select full_name, status
                        from clinic_staff_requests
                        where user_id = %s
                    """, (user.get("id"),))
                    staff_request = cursor.fetchone()
    except Exception:
        logging.warning("Clinic staff role lookup unavailable")
        return None, (jsonify({
            "error": "Unable to verify clinic staff access",
            "code": "staff_access_unavailable",
        }), 503)

    if staff_record:
        if not staff_record["is_active"]:
            return None, (
                jsonify({
                    "error": "This clinic staff account has been deactivated",
                    "code": "admin_forbidden",
                }),
                403,
            )
        role = staff_record["role"]
        user = {
            **user,
            "clinic_role": role,
            "clinic_staff_name": staff_record.get("full_name"),
            "clinic_staff_doctor_id": staff_record.get("doctor_id"),
        }

    if not staff_record and staff_request:
        request_status = staff_request["status"]
        if request_status == "pending":
            return None, (
                jsonify({
                    "error": "Your clinic access request is awaiting super-admin approval",
                    "code": "staff_approval_pending",
                    "user": {
                        "email": email,
                        "full_name": staff_request.get("full_name"),
                    },
                }),
                403,
            )
        if request_status == "declined":
            return None, (
                jsonify({
                    "error": "Your clinic access request was not approved",
                    "code": "staff_approval_declined",
                }),
                403,
            )

    if not staff_record and email not in admin_email_allowlist():
        return None, (jsonify({
            "error": "An active clinic staff record is required",
            "code": "admin_forbidden",
        }), 403)

    allowed_roles = {"super_admin", "clinic_admin", "doctor", "secretary"}
    is_allowed = role in allowed_roles or email in admin_email_allowlist()
    if email in admin_email_allowlist() and role not in allowed_roles:
        role = "super_admin"
        user = {**user, "clinic_role": role}

    if not is_allowed:
        return None, (
            jsonify({
                "error": "This account is not authorized for clinic administration",
                "code": "admin_forbidden",
            }),
            403,
        )

    from staff_mfa import staff_mfa_error
    mfa_error = staff_mfa_error(access_token, user)
    if mfa_error:
        response = jsonify(mfa_error)
        response.headers["Cache-Control"] = "no-store"
        return None, (response, 403)

    return user, None


def require_admin(handler):
    @wraps(handler)
    def protected_handler(*args, **kwargs):
        user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        g.admin_user = user
        return handler(*args, **kwargs)

    return protected_handler


def clinic_manager_error_response(user):
    role = (user or {}).get("clinic_role") or (
        ((user or {}).get("app_metadata") or {}).get("role")
    )
    if role not in {"super_admin", "clinic_admin", "admin"}:
        return jsonify({
            "error": "Clinic-management access is required",
            "code": "clinic_manager_required",
        }), 403
    return None


def require_clinic_manager(handler):
    @wraps(handler)
    def protected_handler(*args, **kwargs):
        error_response = clinic_manager_error_response(g.admin_user)
        if error_response:
            return error_response
        return handler(*args, **kwargs)

    return protected_handler


def require_super_admin(handler):
    @wraps(handler)
    def protected_handler(*args, **kwargs):
        user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        role = user.get("clinic_role") or (
            (user.get("app_metadata") or {}).get("role")
        )
        if role not in {"super_admin", "admin"}:
            return jsonify({
                "error": "Super-admin access is required",
                "code": "super_admin_required",
            }), 403
        g.admin_user = user
        return handler(*args, **kwargs)

    return protected_handler


def assigned_doctor_id(user):
    if (user or {}).get("clinic_role") != "doctor":
        return None
    return (user or {}).get("clinic_staff_doctor_id")


def require_assigned_doctor_appointment(cursor, user, appointment_id, archived=False, lock=False):
    """Limit doctor accounts to appointments assigned to their linked profile."""
    doctor_id = assigned_doctor_id(user)
    if (user or {}).get("clinic_role") != "doctor":
        return None
    if not doctor_id:
        return jsonify({
            "error": "Your staff account is not linked to a doctor profile",
            "code": "doctor_profile_required",
        }), 403

    archive_filter = "is not null" if archived else "is null"
    lock_clause = "for update" if lock else "for share"
    cursor.execute(f"""
        select 1 from appointments
        where id = %s and doctor_id = %s and archived_at {archive_filter}
        {lock_clause}
    """, (appointment_id, doctor_id))
    if not cursor.fetchone():
        return jsonify({"error": "Appointment not found"}), 404
    return None


def require_doctor_record_access(cursor, patient_id=None, encounter_id=None, document_id=None):
    """Check record ownership inside the endpoint's transaction; never trust form IDs."""
    user = g.admin_user
    if user.get("clinic_role") != "doctor":
        return None
    doctor_id = assigned_doctor_id(user)
    if not doctor_id:
        return jsonify({"error": "Doctor profile required", "code": "doctor_profile_required"}), 403
    if patient_id:
        cursor.execute("""
            select 1 from appointments
            where patient_id = %s and doctor_id = %s and archived_at is null
              and status in ('pending', 'approved', 'confirmed', 'completed')
            limit 1 for share
        """, (patient_id, doctor_id))
    elif encounter_id:
        cursor.execute("""
            select 1 from patient_encounters e
            join appointments a on a.patient_id = e.patient_id and a.doctor_id = e.doctor_id
            where e.id = %s and e.doctor_id = %s
              and a.archived_at is null
              and a.status in ('pending', 'approved', 'confirmed', 'completed')
            limit 1 for share of e, a
        """, (encounter_id, doctor_id))
    elif document_id:
        cursor.execute("""
            select 1 from patient_documents d
            join patient_encounters e on e.id = d.encounter_id and e.patient_id = d.patient_id
            join appointments a on a.patient_id = d.patient_id and a.doctor_id = e.doctor_id
            where d.id = %s and e.doctor_id = %s
              and a.archived_at is null
              and a.status in ('pending', 'approved', 'confirmed', 'completed')
            limit 1 for share of d, e, a
        """, (document_id, doctor_id))
    else:
        return jsonify({"error": "Record access denied"}), 403
    if not cursor.fetchone():
        return jsonify({"error": "Record not found"}), 404
    return None


def validate_record_links(cursor, data, patient_id, encounter=False):
    """Related IDs must belong to this patient, even for administrators."""
    doctor_id = assigned_doctor_id(g.admin_user)
    if encounter:
        if doctor_id and "doctor_id" in data and clean_field(data, "doctor_id") != doctor_id:
            return jsonify({"error": "Doctors cannot reassign clinical encounters"}), 403
        appointment_id = clean_field(data, "appointment_id")
        if appointment_id:
            cursor.execute("""
                select doctor_id from appointments
                where id = %s and patient_id = %s and archived_at is null for share
            """, (appointment_id, patient_id))
            appointment = cursor.fetchone()
            if not appointment or (doctor_id and appointment["doctor_id"] != doctor_id):
                return jsonify({"error": "Appointment not found"}), 404
    else:
        encounter_id = clean_field(data, "encounter_id")
        if doctor_id and not encounter_id:
            return jsonify({"error": "A linked clinical encounter is required"}), 400
        if encounter_id:
            cursor.execute("""
                select doctor_id from patient_encounters
                where id = %s and patient_id = %s and archived_at is null for share
            """, (encounter_id, patient_id))
            linked = cursor.fetchone()
            if not linked or (doctor_id and linked["doctor_id"] != doctor_id):
                return jsonify({"error": "Encounter not found"}), 404
    return None


def require_record_manager(handler):
    @wraps(handler)
    def protected(*args, **kwargs):
        if g.admin_user.get("clinic_role") == "doctor":
            return jsonify({"error": "Patient registration and archival require clinic management"}), 403
        return handler(*args, **kwargs)
    return protected


def require_clinical_writer(handler):
    @wraps(handler)
    def protected(*args, **kwargs):
        if g.admin_user.get("clinic_role") not in {"doctor", "clinic_admin", "super_admin"}:
            return jsonify({
                "error": "Clinical records can only be changed by authorized clinical staff",
                "code": "clinical_write_forbidden",
            }), 403
        return handler(*args, **kwargs)
    return protected


def write_audit_log(cursor, action, entity_type, entity_id, details=None):
    actor = getattr(g, "admin_user", None) or {}
    cursor.execute("""
        insert into audit_logs (
            actor_id, actor_email, action, entity_type, entity_id, details
        )
        values (%s, %s, %s, %s, %s, %s::jsonb)
    """, (
        actor.get("id"),
        actor.get("email"),
        action,
        entity_type,
        entity_id,
        json.dumps(details or {}),
    ))


def requested_archive_reason(data):
    return limited_field(data, "reason", 500) or "Archived by clinic staff"

GREETING_WORDS = [
    "hello",
    "hi",
    "hey",
    "good morning",
    "good afternoon",
    "good evening",
    "kumusta",
    "kamusta",
    "musta",
    "magandang umaga",
    "magandang hapon",
    "magandang gabi",
]

GOODBYE_WORDS = [
    "bye",
    "goodbye",
    "see you",
    "thanks",
    "thank you",
    "salamat",
    "paalam",
]

RESET_WORDS = [
    "start over",
    "reset",
    "new conversation",
    "new symptoms",
    "describe new symptoms",
    "restart",
    "clear",
    "simula ulit",
    "bagong usapan",
    "bagong sintomas",
    "panibagong sintomas",
]

NAVIGATION_PHRASES = [
    "go to map",
    "open map",
    "show map",
    "map page",
    "clinic info",
    "partner clinic",
    "doctor schedule",
    "doctor availability",
    "directions",
    "navigate",
    "open clinic",
    "show clinic",
    "klinika",
    "iskedyul",
    "doktor",
    "direksyon",
    "lokasyon",
]

APPOINTMENT_PHRASES = [
    "book appointment",
    "appointment",
    "schedule visit",
    "book visit",
    "consultation",
    "see doctor",
    "clinic booking",
    "magpa appointment",
    "magpa-appointment",
    "magpa schedule",
    "konsultasyon",
]


def language_for(message, state=None):
    if state and state.get("preferred_language") in {"english", "filipino"}:
        return state["preferred_language"]
    if mediguide_nlp.detect_language(message) == "filipino":
        return "filipino"
    if state and state.get("language") in {"english", "filipino"}:
        return state["language"]
    return mediguide_nlp.detect_language(message)


def pick(language, english, filipino):
    return filipino if language == "filipino" else english


def reset_conversation_state(language, state):
    context = {"schema_version": 1, "stage": "ASK_SYMPTOMS", "language": language}
    if state.get("preferred_language") in {"english", "filipino"}:
        context["preferred_language"] = state["preferred_language"]
    return context


def contains_any(text, phrases):
    lower = text.lower().strip()
    return any(
        re.search(rf"(?<!\w){re.escape(phrase)}(?!\w)", lower)
        for phrase in phrases
    )


def is_reset(text):
    return contains_any(text, RESET_WORDS) or bool(re.fullmatch(r"ulit[.!?]*", text.strip(), re.IGNORECASE))


def is_greeting(text):
    return contains_any(text, GREETING_WORDS)


def is_goodbye(text):
    return contains_any(text, GOODBYE_WORDS)


def is_navigation(text):
    return contains_any(text, NAVIGATION_PHRASES)


def is_appointment_request(text):
    return contains_any(text, APPOINTMENT_PHRASES)


def detect_severity(text):
    lower = assessment_text(text)
    candidates = []

    def score_label(score):
        if score >= 7:
            return "severe"
        if score >= 4:
            return "moderate"
        return "mild"

    for match in re.finditer(r"\b(10|[0-9])\s*(?:/|out of)\s*10\b", lower):
        candidates.append((match.start(), score_label(int(match.group(1)))))

    number_words = {
        "zero": 0,
        "one": 1,
        "two": 2,
        "three": 3,
        "four": 4,
        "five": 5,
        "six": 6,
        "seven": 7,
        "eight": 8,
        "nine": 9,
        "ten": 10,
    }
    for match in re.finditer(
        r"\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\s+out of\s+(?:ten|10)\b",
        lower,
    ):
        candidates.append((match.start(), score_label(number_words[match.group(1)])))

    severe = [
        "severe",
        "extreme",
        "unbearable",
        "worst",
        "very bad",
        "intense",
        "terrible",
        "awful",
        "excruciating",
        "malubha",
        "matindi",
        "sobrang sakit",
        "grabe",
        "sobra",
        "cannot bear weight",
        "unable to bear weight",
        "cannot sleep",
        "can't sleep",
        "unable to sleep",
        "cannot do daily",
        "unable to do daily",
        "hindi makatapak",
        "di makatapak",
        "hindi makatulog",
        "di makatulog",
        "hindi magawa ang pang araw araw",
    ]
    moderate = [
        "moderate",
        "medium",
        "somewhat",
        "quite",
        "fairly",
        "katamtaman",
        "medyo",
        "hindi gaanong",
        "getting worse",
        "worsening",
        "limits my activity",
        "limits my daily activity",
        "hirap kumilos",
        "lumalala",
        "palala nang palala",
        "sakto lang",
    ]
    mild = [
        "mild",
        "slight",
        "a little",
        "banayad",
        "kaunti",
        "konti",
        "tolerable",
        "hindi masyado",
        "kaya pa naman",
    ]

    for label, phrases in (("severe", severe), ("moderate", moderate), ("mild", mild)):
        for phrase in phrases:
            candidates.extend(
                (match.start(), label)
                for match in re.finditer(re.escape(phrase), lower)
            )
    return max(candidates, default=(-1, None), key=lambda item: item[0])[1]


def detect_duration(text):
    lower = assessment_text(text)
    patterns = (
        ("chronic", r"\b(?:\d+\s*)?(?:weeks?|months?|years?)\b|\b(?:chronic|long time|matagal|linggo|buwan|taon|paulit ulit|paulit-ulit)\b"),
        ("days", r"\b(?:\d+\s*days?|(?:a|one|two|three|four|five|six|seven|eight|nine|ten|several)\s+days?|few days|couple days|ilang araw|mga araw|araw)\b"),
        ("acute", r"\b(?:today|yesterday|just now|this morning|hours?|kanina(?:ng)?|ngayon(?:g)?|kahapon|oras)\b"),
    )
    candidates = [
        (match.start(), label)
        for label, pattern in patterns
        for match in re.finditer(pattern, lower)
    ]
    return max(candidates, default=(-1, "unknown"), key=lambda item: item[0])[1]


def severity_label(severity, language):
    labels = {
        "english": {
            "mild": "Mild",
            "moderate": "Moderate",
            "severe": "Severe",
        },
        "filipino": {
            "mild": "Banayad",
            "moderate": "Katamtaman",
            "severe": "Malubha",
        },
    }
    return labels[language].get(severity, severity.capitalize())


def duration_label(duration, language):
    labels = {
        "english": {
            "acute": "Today or recent",
            "days": "A few days",
            "chronic": "A week or longer, or recurring",
            "unknown": "Not specified",
        },
        "filipino": {
            "acute": "Ngayon o kamakailan",
            "days": "Ilang araw",
            "chronic": "Isang linggo o higit pa, o paulit-ulit",
            "unknown": "Hindi nabanggit",
        },
    }
    return labels[language].get(duration, duration.capitalize())


def severity_chips(language):
    return pick(
        language,
        ["Mild", "Moderate", "Severe", "I don't know"],
        ["Banayad", "Katamtaman", "Malubha", "Hindi ko alam"],
    )


def duration_chips(language):
    return pick(
        language,
        ["Just today", "A few days", "A week or longer", "I don't know"],
        ["Ngayon lang", "Ilang araw", "Isang linggo o higit pa", "Hindi ko alam"],
    )


def starter_chips(language):
    return pick(
        language,
        ["Knee pain", "Back pain", "Twisted ankle", "Shoulder pain"],
        ["Masakit ang tuhod", "Masakit ang likod", "Napilay", "Masakit ang balikat"],
    )


def next_step_chips(language, state=None, answered_topics=()):
    return with_guidance_question(pick(
        language,
        ["Book appointment", "Describe new symptoms", "Clinic info", "Start over"],
        ["Magpa-appointment", "Bagong sintomas", "Impormasyon ng klinika", "Ulit"],
    ), state, language, answered_topics)


def known_detail_summary(state, language):
    details = []
    if state.get("severity") in ("mild", "moderate", "severe") and not state.get("severity_uncertain"):
        details.append(f"{pick(language, 'Severity', 'Tindi')}: {severity_label(state['severity'], language)}")
    if state.get("duration") in ("acute", "days", "chronic") and not state.get("duration_uncertain"):
        details.append(f"{pick(language, 'Duration', 'Tagal')}: {duration_label(state['duration'], language)}")
    return (
        f"<strong>{pick(language, 'What I understood', 'Naintindihan ko')}:</strong> "
        f"{html.escape('; '.join(details))}. "
    ) if details else ""


SAFETY_SCREEN_COPY = {
    "breathing": (BREATHING_WARNING_COPY['urgent']['english'], BREATHING_WARNING_COPY['urgent']['filipino']),
    "leg_swelling": (LEG_WARNING_COPY['question']['english'], LEG_WARNING_COPY['question']['filipino']),
    "injury": (
        "Before general guidance: after the injury, is the area misshapen, numb or tingling, cold or blue, or impossible to move?",
        "Bago ang pangkalahatang payo: pagkatapos ng injury, tabingi ba ang bahagi, manhid o nangingilig, malamig o nangingitim, o hindi maigalaw?",
    ),
    "spine": (
        "Before general guidance: do you have new bladder or bowel control trouble, numbness around the groin or bottom, or rapidly worsening weakness in either leg?",
        "Bago ang pangkalahatang payo: may bago ka bang problema sa pagkontrol ng ihi o dumi, pamamanhid sa singit o puwitan, o mabilis na lumalalang panghihina ng binti?",
    ),
    "nerve": (
        "Before general guidance: did the numbness or weakness start suddenly, become rapidly worse, or cause loss of movement or feeling?",
        "Bago ang pangkalahatang payo: biglaan ba o mabilis lumalala ang pamamanhid o panghihina, o nawalan ka ba ng galaw o pakiramdam?",
    ),
    "joint_infection": (
        "Before general guidance: is the joint hot or red, and do you have fever, chills, or feel unwell?",
        "Bago ang pangkalahatang payo: mainit o mapula ba ang kasukasuan, at may lagnat, giniginaw, o masama ang pakiramdam mo?",
    ),
}


def safety_answer(text):
    value = re.sub(r"[^a-z0-9\s'-]", " ", text.casefold()).strip()
    value = re.sub(r"\s+", " ", value)
    if contains_any(value, [
        "not sure", "unsure", "i don't know", "i do not know", "hindi ko alam",
        "di ko alam", "hindi sigurado", "di sigurado",
    ]):
        return "uncertain"
    if re.fullmatch(r"(?:yes|yeah|yep|yes i do|yes naman|oo|opo|oo naman|oo meron|meron|mayroon)(?: po)?", value):
        return "yes"
    if re.fullmatch(r"(?:no|nope|none|wala|wala naman|hindi|di)(?: po)?", value):
        return "no"
    return None


def safety_screen_for(state):
    normalized = mediguide_nlp.normalize_assessment(state.get("original_message", ""))
    category = state.get("care_category")
    if category == "injury":
        screen = "injury"
    elif category == "spine":
        screen = "spine"
    elif category == "nerve":
        screen = "nerve"
    elif category == "joint" and (
        re.search(r"\b(swelling|swollen|hot|red|inflamed)\b", normalized)
        or (state.get("severity") == "severe" and state.get("duration") == "acute")
    ):
        screen = "joint_infection"
    else:
        return None
    return None if state.get("safety_screened") == screen else screen


def safety_question(screen, language, state, prefix=""):
    if screen == 'breathing':
        return safety_screen_result(screen, language, state)
    return {
        "reply": prefix + pick(language, *SAFETY_SCREEN_COPY[screen]),
        "state": {**state, "stage": "ASK_SAFETY", "safety_screen": screen},
        "chips": pick(language, ["Yes", "No", "I'm not sure"], ["Oo", "Wala", "Hindi ko alam"]),
    }


def safety_screen_result(screen, language, state, uncertain=False):
    next_state = {
        **state,
        "stage": "GUIDANCE",
        "safety_screened": screen,
    }
    next_state.pop("safety_screen", None)
    next_state.pop("safety_clarifications", None)
    if screen == 'breathing':
        next_state['safety_outcome'] = 'urgent'
        return {'reply': BREATHING_WARNING_COPY['urgent'][language], 'state': next_state,
                'chips': pick(language, ['Describe new symptoms', 'Clinic info', 'Start over'],
                              ['Bagong sintomas', 'Impormasyon ng klinika', 'Ulit']),
                'is_emergency': False, 'is_urgent': True}
    if screen == 'leg_swelling':
        next_state['safety_outcome'] = 'uncertain' if uncertain else 'urgent'
        prefix = LEG_WARNING_COPY['uncertain_prefix'][language] if uncertain else ''
        return {'reply': prefix + LEG_WARNING_COPY['urgent'][language], 'state': next_state,
                'chips': pick(language, ['Describe new symptoms', 'Clinic info', 'Start over'],
                              ['Bagong sintomas', 'Impormasyon ng klinika', 'Ulit']),
                'is_emergency': False, 'is_urgent': True}
    if uncertain:
        next_state["safety_outcome"] = "uncertain"
        return {
            "reply": pick(
                language,
                "Because the warning signs are uncertain, please arrange prompt in-person assessment today. Go to an emergency room now if any listed warning sign is present or symptoms rapidly worsen. This is not a diagnosis.",
                "Dahil hindi tiyak ang mga babalang palatandaan, magpasuri nang personal ngayong araw. Pumunta agad sa emergency room kung mayroon sa mga nabanggit o mabilis lumalala ang sintomas. Hindi ito diagnosis.",
            ),
            "state": next_state,
            "chips": next_step_chips(language),
            "is_emergency": False, "is_urgent": True,
        }
    if screen == "joint_infection":
        next_state["safety_outcome"] = "urgent"
        return {
            "reply": pick(
                language,
                "A hot or red swollen joint with fever or chills needs urgent in-person assessment today. Contact the clinic or go to an urgent-care or emergency facility, especially if symptoms worsen. This is not a diagnosis.",
                "Ang mainit o mapulang namamagang kasukasuan na may lagnat o panginginig ay kailangang masuri nang personal ngayong araw. Makipag-ugnayan sa clinic o pumunta sa urgent-care o emergency facility, lalo na kung lumalala. Hindi ito diagnosis.",
            ),
            "state": next_state,
            "chips": next_step_chips(language),
            "is_emergency": False, "is_urgent": True,
        }
    return {
        "reply": pick(
            language,
            "Your answer indicates a warning sign that needs emergency assessment. Go to the nearest emergency room or call 911 now. Do not drive yourself; ask someone nearby to help. This is not a diagnosis.",
            "May babalang palatandaan sa sagot mo na kailangang masuri agad. Pumunta sa pinakamalapit na emergency room o tumawag sa 911 ngayon. Huwag magmaneho; humingi ng tulong sa taong malapit sa iyo. Hindi ito diagnosis.",
        ),
        "state": reset_conversation_state(language, state),
        "chips": [],
        "is_emergency": True,
    }


def list_items(items):
    return "".join(f"<li>{html.escape(item)}</li>" for item in items)


def build_guidance_response(state):
    language = state.get("language", "english")
    care_category = state.get("care_category", "joint")
    severity = state.get("severity", "mild")
    duration = state.get("duration", "unknown")
    symptoms = state.get("symptoms", [])
    display_symptoms = reported_symptoms(symptoms, state.get("original_message", ""))

    label = state.get("display_label", "Orthopedic concern")
    doctor = "Orthopedic Specialist"
    self_care = mediguide_nlp.guidance_for(
        state.get("care_category", "joint"),
        language,
        state.get("affected_body_parts", []),
        state.get("original_message", ""),
    )
    conservative = region_care(care_category, state.get('affected_body_parts', []), language)
    safety_note = ''
    if conservative:
        heading = pick(language, 'When to seek medical help:', 'Kailan magpapasuri:')
        safety_note = f'<p><strong>{heading}</strong></p><ul class="chat-assessment-safety"><li>{html.escape(conservative[-1])}</li></ul>'
        self_care = self_care[:-1]

    urgency = mediguide_nlp.determine_urgency(
        care_category,
        f"{' '.join(symptoms)} {state.get('original_message', '')}",
        severity,
    )

    priority_copy = CHAT_PRIORITY_COPY["backend"][urgency][language]
    urgency_text = (
        f"<strong>{html.escape(priority_copy['priority'])}:</strong> "
        f"{html.escape(priority_copy['message'])}"
    )

    if language == "filipino":
        label = localized_concern_label(label, language)
        symptoms_text = ", ".join(localized_symptom_label(item, language) for item in display_symptoms) if display_symptoms else "Hindi nabanggit"
        affected_parts = state.get("affected_body_parts", [])
        specific_parts = [
            part for part in affected_parts if part not in {"joint", "muscle", "bone"}
        ]
        guidance_parts = specific_parts or affected_parts
        guidance_subject = ", ".join(
            FILIPINO_BODY_PART_LABELS.get(part, part)
            for part in guidance_parts
        )
        guidance_heading = (
            f"Pangkalahatang payo para sa {html.escape(guidance_subject)}"
            if guidance_subject else "Pangkalahatang payo"
        )
        return f"""
<p class="chat-assessment-priority">{urgency_text}</p>
<dl class="chat-assessment-summary">
<div><dt>{html.escape(FILIPINO_CONCERN_HEADING)}</dt><dd>{html.escape(label)}</dd></div>
<div><dt>Mga sintomas</dt><dd>{html.escape(symptoms_text)}</dd></div>
<div><dt>Tindi at tagal</dt><dd>{severity_label(severity, language)} | {duration_label(duration, language)}</dd></div>
<div><dt>Inirerekomendang doktor</dt><dd>{html.escape(doctor)}</dd></div>
</dl>
{safety_note}
<details class="chat-guidance-details">
<summary>{guidance_heading}</summary>
<ul>{list_items(self_care[:4])}</ul>
</details>
<p class="chat-assessment-next"><strong>Susunod na hakbang:</strong> Tingnan ang partner clinic page para sa schedule, serbisyo, lokasyon, at GPS directions.</p>
<p class="chat-assessment-disclaimer"><em>Hindi ito diagnosis at hindi kapalit ng konsultasyon sa lisensyadong healthcare professional.</em></p>
""".strip()

    symptoms_text = ", ".join(display_symptoms) if display_symptoms else "Not specified"
    affected_parts = state.get("affected_body_parts", [])
    specific_parts = [
        part for part in affected_parts if part not in {"joint", "muscle", "bone"}
    ]
    guidance_subject = ", ".join(specific_parts or affected_parts)
    guidance_heading = (
        f"General self-care guidance for your {html.escape(guidance_subject)}"
        if guidance_subject else "General self-care guidance"
    )

    return f"""
<p class="chat-assessment-priority">{urgency_text}</p>
<dl class="chat-assessment-summary">
<div><dt>Orthopedic concern</dt><dd>{html.escape(label)}</dd></div>
<div><dt>Your symptoms</dt><dd>{html.escape(symptoms_text)}</dd></div>
<div><dt>Symptom severity</dt><dd>{severity_label(severity, language)}</dd></div>
<div><dt>Duration</dt><dd>{duration_label(duration, language)}</dd></div>
<div><dt>Recommended doctor</dt><dd>{html.escape(doctor)}</dd></div>
</dl>
{safety_note}
<details class="chat-guidance-details">
<summary>{guidance_heading}</summary>
<ul>{list_items(self_care[:4])}</ul>
</details>
<p class="chat-assessment-next"><strong>Next step:</strong> Check the partner clinic page for availability, services, location, and GPS directions.</p>
<p class="chat-assessment-disclaimer"><em>This is not a medical diagnosis and is not a substitute for consultation with a licensed healthcare professional.</em></p>
""".strip()


@app.route("/api/health", methods=["GET"])
def health():
    response = jsonify({
        "status": "ok",
        "message": "OrthoGuide API running",
        "nlp_trained": mediguide_nlp.is_trained,
        "document_storage_configured": all(supabase_storage_config()),
        "clinic_reply_atomic": True,
        "clinic_reply_retry_enabled": clinic_reply_idempotency_enabled(),
        "training": mediguide_nlp.training_summary(),
        "release": backend_release(),
    })
    response.headers["Cache-Control"] = "no-store"
    return response


@app.route("/api/security/password-exposure", methods=["POST"])
@rate_limited("password_exposure", 10, 300)
def check_password_exposure():
    payload = request.get_json(silent=True) or {}
    password = payload.get("password")
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        return jsonify({
            "error": "Password must contain between 8 and 128 characters",
            "code": "invalid_password",
        }), 400

    digest = hashlib.sha1(
        password.encode("utf-8"),
        usedforsecurity=False,
    ).hexdigest().upper()
    prefix, suffix = digest[:5], digest[5:]

    try:
        response = requests.get(
            f"https://api.pwnedpasswords.com/range/{prefix}",
            headers={
                "Add-Padding": "true",
                "User-Agent": "OrthoGuide-Password-Security/1.0",
            },
            timeout=5,
        )
        response.raise_for_status()
    except requests.RequestException:
        logging.warning("Password exposure service is unavailable")
        return jsonify({
            "error": "Password security check is temporarily unavailable. Please try again.",
            "code": "password_check_unavailable",
        }), 503

    compromised = any(
        hmac.compare_digest(candidate.upper(), suffix)
        and count.strip().isdigit()
        and int(count.strip()) > 0
        for line in response.text.splitlines()
        if ":" in line
        for candidate, count in [line.split(":", 1)]
    )
    return jsonify({"compromised": compromised})


@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    if request.content_length and request.content_length > 4096:
        return jsonify({
            "error": "Sign-in request is too large.",
            "code": "login_request_too_large",
        }), 413
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        payload = {}
    email = payload.get("email")
    password = payload.get("password")
    if (
        not isinstance(email, str)
        or not email.strip()
        or len(email.strip()) > 320
        or not isinstance(password, str)
        or not password
        or len(password) > 128
    ):
        return jsonify({
            "error": "Enter a valid email address and password.",
            "code": "invalid_login_request",
        }), 400

    normalized_email = email.strip().lower()
    account_key, ip_key = login_rate_limit_keys(normalized_email)
    account_status = login_failure_limiter.status(
        account_key,
        ADMIN_LOGIN_ACCOUNT_LIMIT,
        ADMIN_LOGIN_WINDOW_SECONDS,
    )
    ip_status = login_failure_limiter.status(
        ip_key,
        ADMIN_LOGIN_IP_LIMIT,
        ADMIN_LOGIN_WINDOW_SECONDS,
    )
    blocked = [status for status in (account_status, ip_status) if not status[0]]
    if blocked:
        return login_rate_limit_response(max(status[2] for status in blocked))

    supabase_url, publishable_key = supabase_auth_config()
    if not supabase_url or not publishable_key:
        return jsonify({
            "error": "Clinic staff sign-in is temporarily unavailable.",
            "code": "admin_auth_unavailable",
        }), 503

    try:
        provider_response = requests.post(
            f"{supabase_url}/auth/v1/token?grant_type=password",
            headers={
                "apikey": publishable_key,
                "Content-Type": "application/json",
            },
            json={"email": normalized_email, "password": password},
            timeout=10,
        )
    except requests.RequestException:
        logging.warning("Supabase staff sign-in is unavailable")
        return jsonify({
            "error": "Clinic staff sign-in is temporarily unavailable.",
            "code": "admin_auth_unavailable",
        }), 503

    try:
        provider_data = provider_response.json()
    except ValueError:
        provider_data = {}

    if provider_response.status_code != 200:
        if provider_response.status_code in {400, 401}:
            login_failure_limiter.check(
                account_key,
                ADMIN_LOGIN_ACCOUNT_LIMIT,
                ADMIN_LOGIN_WINDOW_SECONDS,
            )
            login_failure_limiter.check(
                ip_key,
                ADMIN_LOGIN_IP_LIMIT,
                ADMIN_LOGIN_WINDOW_SECONDS,
            )
            return jsonify({
                "error": "The email or password is incorrect.",
                "code": "invalid_login_credentials",
            }), 401
        if provider_response.status_code == 429:
            try:
                retry_after = max(
                    1,
                    int(provider_response.headers.get("Retry-After", "60") or 60),
                )
            except (TypeError, ValueError):
                retry_after = 60
            return login_rate_limit_response(retry_after)
        return jsonify({
            "error": "Clinic staff sign-in is temporarily unavailable.",
            "code": "admin_auth_unavailable",
        }), 503

    if not provider_data.get("access_token"):
        return jsonify({
            "error": "Clinic staff sign-in is temporarily unavailable.",
            "code": "admin_auth_unavailable",
        }), 503

    login_failure_limiter.clear_key(account_key)
    return jsonify(provider_data)


@app.route("/api/db/health", methods=["GET"])
def db_health():
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select now() as server_time")
                row = cursor.fetchone()
        return jsonify({
            "status": "ok",
            "message": "Supabase PostgreSQL connected",
            "server_time": row["server_time"].isoformat(),
        })
    except Exception as exc:
        logging.exception("Database health check failed: %s", exc)
        return jsonify({
            "status": "error",
            "message": "Database connection unavailable",
        }), 500


@app.route("/api/admin/session", methods=["GET"])
@require_admin
def admin_session():
    app_metadata = g.admin_user.get("app_metadata") or {}
    role = g.admin_user.get("clinic_role") or app_metadata.get("role") or app_metadata.get("user_role")
    if role == "admin":
        role = "super_admin"
    return jsonify({
        "authenticated": True,
        "user": {
            "id": g.admin_user.get("id"),
            "email": g.admin_user.get("email"),
            "name": g.admin_user.get("clinic_staff_name"),
            "role": role or "clinic_admin",
            "mfa_verified": True,
        },
    })


@app.route("/api/audit-logs", methods=["GET"])
@require_super_admin
def list_audit_logs():
    entity_type = clean_field(request.args, "entity_type")
    filters = []
    params = []
    if entity_type:
        filters.append("entity_type = %s")
        params.append(entity_type)
    where_sql = f"where {' and '.join(filters)}" if filters else ""

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(f"""
                    select id, actor_id, actor_email, action, entity_type,
                           entity_id, details, created_at
                    from audit_logs
                    {where_sql}
                    order by created_at desc
                    limit 200
                """, tuple(params))
                logs = rows_to_json(cursor.fetchall())
        return jsonify({"audit_logs": logs})
    except Exception as exc:
        logging.exception("List audit logs failed: %s", exc)
        return jsonify({"error": "Unable to load audit logs"}), 500


PATIENT_PROFILE_FIELDS = {
    "full_name": "full_name",
    "date_of_birth": "date_of_birth",
    "gender": "gender",
    "complete_address": "complete_address",
    "contact_number": "contact_number",
    "email": "email",
    "company_name": "company_name",
    "hmo_provider": "hmo_provider",
    "hmo_card_number": "hmo_card_number",
    "height_cm": "height_cm",
    "weight_kg": "weight_kg",
    "clinical_notes": "clinical_notes",
}


def visible_patient_profile(patient):
    if patient and g.admin_user.get("clinic_role") in {"doctor", "secretary"}:
        return {key: value for key, value in patient.items() if key != "clinical_notes"}
    return patient


def visible_patient_encounter(encounter):
    if not encounter or g.admin_user.get("clinic_role") != "secretary":
        return encounter
    hidden = {"diagnosis", "treatment_plan", "clinical_notes"}
    return {key: value for key, value in encounter.items() if key not in hidden}


def patient_profile_values(data, require_identity=False):
    values = {}
    for field in PATIENT_PROFILE_FIELDS:
        if field in data:
            values[field] = clean_field(data, field)
    if require_identity and (not values.get("full_name") or not values.get("contact_number")):
        raise ValueError("Patient name and contact number are required")
    if values.get("contact_number"):
        values["contact_number"] = normalize_contact_number(values["contact_number"])
    if values.get("email") and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", values["email"]):
        raise ValueError("Enter a valid email address")
    for field in ("height_cm", "weight_kg"):
        if values.get(field) is not None:
            try:
                number = float(values[field])
            except ValueError as exc:
                raise ValueError(f"{field.replace('_', ' ').title()} must be a number") from exc
            if number <= 0 or number > 999:
                raise ValueError(f"Enter a valid {field.replace('_', ' ')}")
            values[field] = number
    return values


def bounded_page_number(max_page=1000):
    page = int(request.args.get("page", "1"))
    if not 1 <= page <= max_page:
        raise ValueError("Invalid page")
    return page


@app.route("/api/patients", methods=["GET"])
@require_admin
def list_patients():
    search = (request.args.get("search") or "").strip()
    archived = request.args.get("archived", "false").lower() == "true"
    try:
        page = bounded_page_number()
        page_size = min(50, max(5, int(request.args.get("page_size", "20"))))
    except ValueError:
        return jsonify({"error": "Invalid pagination values"}), 400

    filters = ["p.archived_at is not null" if archived else "p.archived_at is null"]
    params = []
    doctor_id = assigned_doctor_id(g.admin_user)
    if g.admin_user.get("clinic_role") == "doctor":
        if not doctor_id:
            return jsonify({"error": "Doctor profile required", "code": "doctor_profile_required"}), 403
        filters.append("""exists (select 1 from appointments owned
            where owned.patient_id = p.id and owned.doctor_id = %s
              and owned.archived_at is null
              and owned.status in ('pending', 'approved', 'confirmed', 'completed'))""")
        params.append(doctor_id)
    if search:
        filters.append("(p.full_name ilike %s or p.contact_number ilike %s or coalesce(p.email, '') ilike %s)")
        term = f"%{search}%"
        params.extend([term, term, term])
    where_sql = " and ".join(filters)

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(f"select count(*) as total from patient_profiles p where {where_sql}", tuple(params))
                total = cursor.fetchone()["total"]
                cursor.execute(f"""
                    select p.*,
                           count(a.id) filter (where a.archived_at is null) as appointment_count,
                           max(a.preferred_date) filter (where a.archived_at is null) as last_visit
                    from patient_profiles p
                    left join appointments a on a.patient_id = p.id
                      and (%s::uuid is null or a.doctor_id = %s::uuid)
                    where {where_sql}
                    group by p.id
                    order by p.full_name asc, p.id asc
                    limit %s offset %s
                """, tuple([doctor_id, doctor_id] + params + [page_size, (page - 1) * page_size]))
                patients = [visible_patient_profile(patient) for patient in rows_to_json(cursor.fetchall())]
        return jsonify({
            "patients": patients,
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total": total,
                "pages": max(1, (total + page_size - 1) // page_size),
            },
        })
    except Exception as exc:
        logging.exception("List patients failed: %s", exc)
        return jsonify({"error": "Unable to load patient records"}), 500


@app.route("/api/patients/<patient_id>", methods=["GET"])
@require_admin
def get_patient(patient_id):
    doctor_id = assigned_doctor_id(g.admin_user)
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, patient_id=patient_id)
                if error:
                    return error
                cursor.execute("select * from patient_profiles where id = %s", (patient_id,))
                patient = visible_patient_profile(row_to_json(cursor.fetchone()))
                if not patient:
                    return jsonify({"error": "Patient record not found"}), 404
                cursor.execute(
                    appointment_select_sql("where a.patient_id = %s and (%s::uuid is null or a.doctor_id = %s::uuid)") +
                    " order by a.preferred_date desc, a.preferred_time desc limit 100",
                    (patient_id, doctor_id, doctor_id),
                )
                appointments = rows_to_json(cursor.fetchall())
                cursor.execute("""
                    select e.*, d.name as doctor_name
                    from patient_encounters e
                    left join doctors d on d.id = e.doctor_id
                    where e.patient_id = %s and e.archived_at is null
                      and (%s::uuid is null or e.doctor_id = %s::uuid)
                    order by e.visit_date desc, e.created_at desc
                """, (patient_id, doctor_id, doctor_id))
                encounters = [visible_patient_encounter(item) for item in rows_to_json(cursor.fetchall())]
                cursor.execute("""
                    select * from patient_documents d
                    where patient_id = %s and archived_at is null
                      and (%s::uuid is null or exists (select 1 from patient_encounters e
                        where e.id = d.encounter_id and e.patient_id = d.patient_id and e.doctor_id = %s::uuid))
                    order by created_at desc
                """, (patient_id, doctor_id, doctor_id))
                documents = rows_to_json(cursor.fetchall()) if g.admin_user.get("clinic_role") != "secretary" else []
                cursor.execute("""
                    select * from patient_encounters
                    where patient_id = %s and archived_at is not null
                      and (%s::uuid is null or doctor_id = %s::uuid)
                    order by visit_date desc
                """, (patient_id, doctor_id, doctor_id))
                archived_encounters = [visible_patient_encounter(item) for item in rows_to_json(cursor.fetchall())]
                cursor.execute("""
                    select * from patient_documents d
                    where patient_id = %s and archived_at is not null
                      and (%s::uuid is null or exists (select 1 from patient_encounters e
                        where e.id = d.encounter_id and e.patient_id = d.patient_id and e.doctor_id = %s::uuid))
                    order by created_at desc
                """, (patient_id, doctor_id, doctor_id))
                archived_documents = rows_to_json(cursor.fetchall()) if g.admin_user.get("clinic_role") != "secretary" else []
                amendments = []
                if g.admin_user.get("clinic_role") != "secretary":
                    cursor.execute("""
                        select m.*
                        from patient_encounter_amendments m
                        join patient_encounters e on e.id = m.encounter_id
                        where e.patient_id = %s
                          and (%s::uuid is null or e.doctor_id = %s::uuid)
                        order by m.created_at asc
                    """, (patient_id, doctor_id, doctor_id))
                    amendments = rows_to_json(cursor.fetchall())
        return jsonify({
            "patient": patient,
            "appointments": appointments,
            "encounters": encounters,
            "documents": documents,
            "archived_encounters": archived_encounters,
            "archived_documents": archived_documents,
            "amendments": amendments,
        })
    except Exception as exc:
        logging.exception("Get patient failed: %s", exc)
        return jsonify({"error": "Unable to load the patient record"}), 500


@app.route("/api/patients", methods=["POST"])
@require_admin
@require_record_manager
def create_patient():
    data = request.get_json() or {}
    if g.admin_user.get("clinic_role") == "secretary" and "clinical_notes" in data:
        return jsonify({
            "error": "Secretaries cannot create clinical notes",
            "code": "clinical_write_forbidden",
        }), 403
    try:
        values = patient_profile_values(data, require_identity=True)
        columns = list(values)
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    f"""insert into patient_profiles ({', '.join(columns)})
                    values ({', '.join(['%s'] * len(columns))}) returning *""",
                    tuple(values[column] for column in columns),
                )
                patient = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "create", "patient", patient["id"], {"name": patient["full_name"]})
        return jsonify({"patient": patient}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        if is_unique_violation(exc):
            return jsonify({"error": "A patient with this name and contact number already exists"}), 409
        logging.exception("Create patient failed: %s", exc)
        return jsonify({"error": "Unable to create patient record"}), 500


@app.route("/api/patients/<patient_id>", methods=["PATCH"])
@require_admin
def update_patient(patient_id):
    if g.admin_user.get("clinic_role") in {"doctor", "secretary"} and "clinical_notes" in (request.get_json() or {}):
        return jsonify({
            "error": "Shared clinical notes cannot be changed by this role",
            "code": "clinical_write_forbidden",
        }), 403
    try:
        values = patient_profile_values(request.get_json() or {})
        if not values:
            return jsonify({"error": "No patient fields to update"}), 400
        updates = [f"{PATIENT_PROFILE_FIELDS[field]} = %s" for field in values]
        params = [values[field] for field in values] + [patient_id]
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, patient_id=patient_id)
                if error:
                    return error
                cursor.execute(f"""
                    update patient_profiles
                    set {', '.join(updates)}, updated_at = now()
                    where id = %s and archived_at is null
                    returning *
                """, tuple(params))
                patient = row_to_json(cursor.fetchone())
                if not patient:
                    return jsonify({"error": "Active patient record not found"}), 404
                patient = visible_patient_profile(patient)
                write_audit_log(cursor, "update", "patient", patient_id, {"fields": sorted(values)})
        return jsonify({"patient": patient})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        logging.exception("Update patient failed: %s", exc)
        return jsonify({"error": "Unable to update patient record"}), 500


@app.route("/api/patients/<patient_id>/archive", methods=["POST"])
@require_admin
@require_record_manager
def archive_patient(patient_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select 1 from appointments
                    where patient_id = %s and archived_at is null
                      and status in ('pending', 'approved', 'confirmed') limit 1
                """, (patient_id,))
                if cursor.fetchone():
                    return jsonify({
                        "error": "Close this patient's active appointments before archiving the record",
                        "code": "patient_has_active_appointments",
                    }), 409
                cursor.execute("""
                    update patient_profiles
                    set archived_at = now(), archived_by = %s, archive_reason = %s, updated_at = now()
                    where id = %s and archived_at is null returning *
                """, (g.admin_user.get("id"), requested_archive_reason(data), patient_id))
                patient = row_to_json(cursor.fetchone())
                if not patient:
                    return jsonify({"error": "Active patient record not found"}), 404
                write_audit_log(cursor, "archive", "patient", patient_id, {"reason": patient["archive_reason"]})
        return jsonify({"patient": patient})
    except Exception as exc:
        logging.exception("Archive patient failed: %s", exc)
        return jsonify({"error": "Unable to archive patient record"}), 500


@app.route("/api/patients/<patient_id>/restore", methods=["POST"])
@require_admin
@require_record_manager
def restore_patient(patient_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    update patient_profiles
                    set archived_at = null, archived_by = null, archive_reason = null, updated_at = now()
                    where id = %s and archived_at is not null returning *
                """, (patient_id,))
                patient = row_to_json(cursor.fetchone())
                if not patient:
                    return jsonify({"error": "Archived patient record not found"}), 404
                write_audit_log(cursor, "restore", "patient", patient_id)
        return jsonify({"patient": patient})
    except Exception as exc:
        if is_unique_violation(exc):
            return jsonify({"error": "An active patient record with this identity already exists"}), 409
        logging.exception("Restore patient failed: %s", exc)
        return jsonify({"error": "Unable to restore patient record"}), 500


@app.route("/api/patients/<patient_id>", methods=["DELETE"])
@require_super_admin
def delete_patient(patient_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select id from patient_profiles
                    where id = %s and archived_at is not null
                    for update
                """, (patient_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Archived patient record not found"}), 404
                cursor.execute("delete from patient_documents where patient_id = %s", (patient_id,))
                deleted_documents = cursor.rowcount
                cursor.execute("delete from patient_encounters where patient_id = %s", (patient_id,))
                deleted_encounters = cursor.rowcount
                cursor.execute("update appointments set patient_id = null where patient_id = %s", (patient_id,))
                cursor.execute("delete from patient_profiles where id = %s", (patient_id,))
                write_audit_log(cursor, "delete", "patient", patient_id, {
                    "permanent": True,
                    "deleted_documents": deleted_documents,
                    "deleted_encounters": deleted_encounters,
                })
        return jsonify({"deleted": True, "id": patient_id})
    except Exception as exc:
        logging.exception("Delete patient failed: %s", exc)
        return jsonify({"error": "Unable to permanently delete patient record"}), 500


@app.route("/api/patients/<patient_id>/encounters", methods=["POST"])
@require_admin
@require_clinical_writer
def create_patient_encounter(patient_id):
    data = request.get_json() or {}
    if assigned_doctor_id(g.admin_user):
        if "doctor_id" in data and clean_field(data, "doctor_id") != assigned_doctor_id(g.admin_user):
            return jsonify({"error": "Doctors cannot reassign clinical encounters"}), 403
        data["doctor_id"] = assigned_doctor_id(g.admin_user)
    status = clean_field(data, "status") or "draft"
    if status not in {"draft", "completed"}:
        return jsonify({"error": "Invalid encounter status"}), 400
    visit_date = clean_field(data, "visit_date") or date.today().isoformat()
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, patient_id=patient_id)
                if error:
                    return error
                cursor.execute("select 1 from patient_profiles where id = %s and archived_at is null", (patient_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Active patient record not found"}), 404
                error = validate_record_links(cursor, data, patient_id, encounter=True)
                if error:
                    return error
                cursor.execute("""
                    insert into patient_encounters (
                        patient_id, appointment_id, doctor_id, visit_date,
                        chief_complaint, diagnosis, treatment_plan, clinical_notes, status
                    ) values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                    returning *
                """, (
                    patient_id,
                    clean_field(data, "appointment_id"),
                    clean_field(data, "doctor_id"),
                    visit_date,
                    limited_field(data, "chief_complaint", 1000),
                    limited_field(data, "diagnosis", 2000),
                    limited_field(data, "treatment_plan", 3000),
                    limited_field(data, "clinical_notes", 5000),
                    status,
                ))
                encounter = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "create", "encounter", encounter["id"], {"patient_id": patient_id})
        return jsonify({"encounter": encounter}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        logging.exception("Create encounter failed: %s", exc)
        return jsonify({"error": "Unable to create clinical encounter"}), 500


@app.route("/api/encounters/<encounter_id>", methods=["PATCH"])
@require_admin
@require_clinical_writer
def update_patient_encounter(encounter_id):
    data = request.get_json() or {}
    doctor_id = assigned_doctor_id(g.admin_user)
    if doctor_id and "doctor_id" in data and clean_field(data, "doctor_id") != doctor_id:
        return jsonify({"error": "Doctors cannot reassign clinical encounters"}), 403
    allowed = {
        "appointment_id", "doctor_id", "visit_date", "chief_complaint",
        "diagnosis", "treatment_plan", "clinical_notes", "status",
    }
    if data.get("status") and data["status"] not in {"draft", "completed"}:
        return jsonify({"error": "Invalid encounter status"}), 400
    fields = [field for field in allowed if field in data]
    if not fields:
        return jsonify({"error": "No encounter fields to update"}), 400
    params = [clean_field(data, field) for field in fields] + [encounter_id]
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, encounter_id=encounter_id)
                if error:
                    return error
                cursor.execute("""
                    select patient_id, status from patient_encounters
                    where id = %s and archived_at is null for update
                """, (encounter_id,))
                existing = cursor.fetchone()
                if not existing:
                    return jsonify({"error": "Active encounter not found"}), 404
                if existing["status"] == "completed":
                    return jsonify({
                        "error": "Completed encounters are locked. Add an attributed amendment instead.",
                        "code": "encounter_completed_locked",
                    }), 409
                if "appointment_id" in data:
                    error = validate_record_links(cursor, data, existing["patient_id"], encounter=True)
                    if error:
                        return error
                cursor.execute(f"""
                    update patient_encounters
                    set {', '.join(f'{field} = %s' for field in fields)}, updated_at = now()
                    where id = %s and archived_at is null returning *
                """, tuple(params))
                encounter = row_to_json(cursor.fetchone())
                if not encounter:
                    return jsonify({"error": "Active encounter not found"}), 404
                write_audit_log(cursor, "update", "encounter", encounter_id, {"fields": sorted(fields)})
        return jsonify({"encounter": encounter})
    except Exception as exc:
        logging.exception("Update encounter failed: %s", exc)
        return jsonify({"error": "Unable to update clinical encounter"}), 500


@app.route("/api/encounters/<encounter_id>/amendments", methods=["POST"])
@require_admin
@require_clinical_writer
def create_encounter_amendment(encounter_id):
    data = request.get_json() or {}
    try:
        reason = limited_field(data, "reason", 500, required=True)
        amendment = limited_field(data, "amendment", 5000, required=True)
        if len(reason) < 3 or len(amendment) < 3:
            raise ValueError("Amendment reason and text must each contain at least 3 characters")
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, encounter_id=encounter_id)
                if error:
                    return error
                cursor.execute("""
                    select status from patient_encounters
                    where id = %s and archived_at is null for update
                """, (encounter_id,))
                encounter = cursor.fetchone()
                if not encounter:
                    return jsonify({"error": "Active encounter not found"}), 404
                if encounter["status"] != "completed":
                    return jsonify({
                        "error": "Amendments are only used for completed encounters; edit this draft directly.",
                        "code": "encounter_not_completed",
                    }), 409
                cursor.execute("""
                    insert into patient_encounter_amendments (
                        encounter_id, author_id, author_email, reason, amendment
                    ) values (%s, %s, %s, %s, %s)
                    returning *
                """, (
                    encounter_id,
                    g.admin_user.get("id"),
                    g.admin_user.get("email") or "unknown",
                    reason,
                    amendment,
                ))
                created = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "amend", "encounter", encounter_id, {
                    "amendment_id": created["id"], "reason": reason,
                })
        return jsonify({"amendment": created}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        logging.exception("Create encounter amendment failed: %s", exc)
        return jsonify({"error": "Unable to add encounter amendment"}), 500


@app.route("/api/encounters/<encounter_id>/archive", methods=["POST"])
@require_admin
@require_clinical_writer
def archive_patient_encounter(encounter_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, encounter_id=encounter_id)
                if error:
                    return error
                cursor.execute("""
                    update patient_encounters
                    set archived_at = now(), archived_by = %s, archive_reason = %s, updated_at = now()
                    where id = %s and archived_at is null returning *
                """, (g.admin_user.get("id"), requested_archive_reason(data), encounter_id))
                encounter = row_to_json(cursor.fetchone())
                if not encounter:
                    return jsonify({"error": "Active encounter not found"}), 404
                write_audit_log(cursor, "archive", "encounter", encounter_id)
        return jsonify({"encounter": encounter})
    except Exception as exc:
        logging.exception("Archive encounter failed: %s", exc)
        return jsonify({"error": "Unable to archive clinical encounter"}), 500


@app.route("/api/encounters/<encounter_id>/restore", methods=["POST"])
@require_admin
@require_clinical_writer
def restore_patient_encounter(encounter_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, encounter_id=encounter_id)
                if error:
                    return error
                cursor.execute("""
                    update patient_encounters
                    set archived_at = null, archived_by = null, archive_reason = null, updated_at = now()
                    where id = %s and archived_at is not null returning *
                """, (encounter_id,))
                encounter = row_to_json(cursor.fetchone())
                if not encounter:
                    return jsonify({"error": "Archived encounter not found"}), 404
                write_audit_log(cursor, "restore", "encounter", encounter_id)
        return jsonify({"encounter": encounter})
    except Exception as exc:
        logging.exception("Restore encounter failed: %s", exc)
        return jsonify({"error": "Unable to restore clinical encounter"}), 500


@app.route("/api/patients/<patient_id>/documents", methods=["POST"])
@require_admin
@require_clinical_writer
def create_patient_document(patient_id):
    data = request.get_json() or {}
    try:
        title = limited_field(data, "title", 200, required=True)
        file_url = validate_optional_url(limited_field(data, "file_url", 1500, required=True))
        document_type = limited_field(data, "document_type", 80) or "other"
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, patient_id=patient_id)
                if error:
                    return error
                cursor.execute("select 1 from patient_profiles where id = %s and archived_at is null", (patient_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Active patient record not found"}), 404
                error = validate_record_links(cursor, data, patient_id)
                if error:
                    return error
                cursor.execute("""
                    insert into patient_documents (
                        patient_id, encounter_id, title, document_type, file_url, notes
                    ) values (%s, %s, %s, %s, %s, %s) returning *
                """, (
                    patient_id,
                    clean_field(data, "encounter_id"),
                    title,
                    document_type,
                    file_url,
                    limited_field(data, "notes", 1000),
                ))
                document = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "create", "patient_document", document["id"], {"patient_id": patient_id})
        return jsonify({"document": document}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        logging.exception("Create patient document failed: %s", exc)
        return jsonify({"error": "Unable to save patient document"}), 500


@app.route("/api/documents/<document_id>", methods=["PATCH"])
@require_admin
@require_clinical_writer
def update_patient_document(document_id):
    data = request.get_json() or {}
    allowed = {"encounter_id", "title", "document_type", "file_url", "notes"}
    fields = [field for field in allowed if field in data]
    if not fields:
        return jsonify({"error": "No document fields to update"}), 400
    try:
        values = []
        for field in fields:
            value = clean_field(data, field)
            values.append(validate_optional_url(value) if field == "file_url" else value)
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, document_id=document_id)
                if error:
                    return error
                if "encounter_id" in data:
                    cursor.execute("select patient_id from patient_documents where id = %s for update", (document_id,))
                    existing = cursor.fetchone()
                    if not existing:
                        return jsonify({"error": "Document not found"}), 404
                    error = validate_record_links(cursor, data, existing["patient_id"])
                    if error:
                        return error
                cursor.execute(f"""
                    update patient_documents
                    set {', '.join(f'{field} = %s' for field in fields)}, updated_at = now()
                    where id = %s and archived_at is null returning *
                """, tuple(values + [document_id]))
                document = row_to_json(cursor.fetchone())
                if not document:
                    return jsonify({"error": "Active document not found"}), 404
                write_audit_log(cursor, "update", "patient_document", document_id, {"fields": sorted(fields)})
        return jsonify({"document": document})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        logging.exception("Update patient document failed: %s", exc)
        return jsonify({"error": "Unable to update patient document"}), 500


@app.route("/api/documents/<document_id>/archive", methods=["POST"])
@require_admin
@require_clinical_writer
def archive_patient_document(document_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, document_id=document_id)
                if error:
                    return error
                cursor.execute("""
                    update patient_documents
                    set archived_at = now(), archived_by = %s, archive_reason = %s, updated_at = now()
                    where id = %s and archived_at is null returning *
                """, (g.admin_user.get("id"), requested_archive_reason(data), document_id))
                document = row_to_json(cursor.fetchone())
                if not document:
                    return jsonify({"error": "Active document not found"}), 404
                write_audit_log(cursor, "archive", "patient_document", document_id)
        return jsonify({"document": document})
    except Exception as exc:
        logging.exception("Archive patient document failed: %s", exc)
        return jsonify({"error": "Unable to archive patient document"}), 500


@app.route("/api/documents/<document_id>/restore", methods=["POST"])
@require_admin
@require_clinical_writer
def restore_patient_document(document_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_doctor_record_access(cursor, document_id=document_id)
                if error:
                    return error
                cursor.execute("""
                    update patient_documents
                    set archived_at = null, archived_by = null, archive_reason = null, updated_at = now()
                    where id = %s and archived_at is not null returning *
                """, (document_id,))
                document = row_to_json(cursor.fetchone())
                if not document:
                    return jsonify({"error": "Archived document not found"}), 404
                write_audit_log(cursor, "restore", "patient_document", document_id)
        return jsonify({"document": document})
    except Exception as exc:
        logging.exception("Restore patient document failed: %s", exc)
        return jsonify({"error": "Unable to restore patient document"}), 500


@app.route("/api/staff/onboarding", methods=["POST"])
def submit_staff_onboarding():
    user, error_response = authenticate_supabase_user_request()
    if error_response:
        return error_response
    data = request.get_json() or {}
    try:
        full_name = limited_field(data, "full_name", 160, required=True)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    email = str(user.get("email") or "").strip().lower()
    if not email:
        return jsonify({"error": "The account has no email address"}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select is_active, archived_at
                    from clinic_staff
                    where user_id = %s or lower(email) = lower(%s)
                    limit 1
                """, (user.get("id"), email))
                existing_staff = cursor.fetchone()
                if existing_staff:
                    message = (
                        "This account already has clinic access"
                        if existing_staff["is_active"] and not existing_staff.get("archived_at")
                        else "This clinic account has been deactivated"
                    )
                    return jsonify({"error": message, "code": "staff_account_exists"}), 409

                cursor.execute("""
                    select user_id
                    from clinic_staff_requests
                    where user_id = %s or lower(email) = lower(%s)
                    for update
                """, (user.get("id"), email))
                existing_request = cursor.fetchone()
                if existing_request:
                    cursor.execute("""
                        update clinic_staff_requests
                        set user_id = %s,
                            email = %s,
                            full_name = %s,
                            status = 'pending',
                            requested_at = now(),
                            reviewed_at = null,
                            reviewed_by = null,
                            review_notes = null,
                            updated_at = now()
                        where user_id = %s
                        returning user_id, email, full_name, status, requested_at
                    """, (user.get("id"), email, full_name, existing_request["user_id"]))
                else:
                    cursor.execute("""
                        insert into clinic_staff_requests (user_id, email, full_name, status)
                        values (%s, %s, %s, 'pending')
                        returning user_id, email, full_name, status, requested_at
                    """, (user.get("id"), email, full_name))
                staff_request = row_to_json(cursor.fetchone())
        return jsonify({"request": staff_request}), 201
    except Exception as exc:
        logging.exception("Submit staff onboarding failed: %s", exc)
        return jsonify({"error": "Unable to submit the clinic access request"}), 500


@app.route("/api/staff/requests", methods=["GET"])
@require_super_admin
def list_staff_requests():
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select user_id, email, full_name, status, requested_at,
                           reviewed_at, review_notes
                    from clinic_staff_requests
                    order by
                      case status when 'pending' then 0 else 1 end,
                      requested_at desc
                    limit 200
                """)
                staff_requests = rows_to_json(cursor.fetchall())
        return jsonify({"requests": staff_requests})
    except Exception as exc:
        logging.exception("List staff requests failed: %s", exc)
        return jsonify({"error": "Unable to load staff access requests"}), 500


@app.route("/api/staff/requests/<user_id>/approve", methods=["POST"])
@require_super_admin
def approve_staff_request(user_id):
    data = request.get_json() or {}
    role = clean_field(data, "role") or "secretary"
    doctor_id = clean_field(data, "doctor_id")
    if role not in {"super_admin", "clinic_admin", "doctor", "secretary"}:
        return jsonify({"error": "Invalid clinic staff role"}), 400
    if role != "doctor":
        doctor_id = None

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select user_id, email, full_name
                    from clinic_staff_requests
                    where user_id = %s and status = 'pending'
                    for update
                """, (user_id,))
                staff_request = cursor.fetchone()
                if not staff_request:
                    return jsonify({"error": "Pending staff request not found"}), 404
                cursor.execute("""
                    insert into clinic_staff (user_id, email, full_name, doctor_id, role, is_active)
                    values (%s, %s, %s, %s, %s, true)
                    on conflict (user_id) do update set
                      email = excluded.email,
                      full_name = excluded.full_name,
                      doctor_id = excluded.doctor_id,
                      role = excluded.role,
                      is_active = true,
                      archived_at = null,
                      updated_at = now()
                    returning *
                """, (
                    staff_request["user_id"],
                    staff_request["email"],
                    staff_request["full_name"],
                    doctor_id,
                    role,
                ))
                staff = row_to_json(cursor.fetchone())
                cursor.execute("""
                    update clinic_staff_requests
                    set status = 'approved', reviewed_at = now(), reviewed_by = %s,
                        review_notes = %s, updated_at = now()
                    where user_id = %s
                """, (
                    g.admin_user.get("id"),
                    limited_field(data, "review_notes", 500),
                    user_id,
                ))
                write_audit_log(cursor, "approve", "clinic_staff_request", user_id, {"role": role})
        return jsonify({"staff": staff})
    except Exception as exc:
        logging.exception("Approve staff request failed: %s", exc)
        return jsonify({"error": "Unable to approve staff access"}), 500


@app.route("/api/staff/requests/<user_id>/decline", methods=["POST"])
@require_super_admin
def decline_staff_request(user_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    update clinic_staff_requests
                    set status = 'declined', reviewed_at = now(), reviewed_by = %s,
                        review_notes = %s, updated_at = now()
                    where user_id = %s and status = 'pending'
                    returning user_id
                """, (
                    g.admin_user.get("id"),
                    limited_field(data, "review_notes", 500),
                    user_id,
                ))
                if not cursor.fetchone():
                    return jsonify({"error": "Pending staff request not found"}), 404
                write_audit_log(cursor, "decline", "clinic_staff_request", user_id)
        return jsonify({"status": "declined"})
    except Exception as exc:
        logging.exception("Decline staff request failed: %s", exc)
        return jsonify({"error": "Unable to decline staff access"}), 500


@app.route("/api/staff", methods=["GET"])
@require_super_admin
def list_clinic_staff():
    archived = request.args.get("archived", "false").lower() == "true"
    if archived:
        try:
            page = bounded_page_number()
        except ValueError:
            return jsonify({"error": "Choose a valid archive page"}), 400
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(f"""
                    select s.*, d.name as doctor_name
                    from clinic_staff s
                    left join doctors d on d.id = s.doctor_id
                    where (s.archived_at is not null) = %s
                    order by s.full_name nulls last, s.email, s.user_id
                    {"limit %s offset %s" if archived else ""}
                """, (archived, 21, (page - 1) * 20) if archived else (archived,))
                rows = cursor.fetchall()
                staff = rows_to_json(rows[:20] if archived else rows)
        result = {"staff": staff}
        if archived:
            result["has_more"] = len(rows) > 20
        return jsonify(result)
    except Exception as exc:
        logging.exception("List clinic staff failed: %s", exc)
        return jsonify({"error": "Unable to load clinic staff"}), 500


@app.route("/api/staff/<user_id>", methods=["PATCH"])
@require_super_admin
def update_clinic_staff(user_id):
    data = request.get_json() or {}
    allowed = {"full_name", "doctor_id", "role", "is_active"}
    fields = [field for field in allowed if field in data]
    if not fields:
        return jsonify({"error": "No staff fields to update"}), 400
    if data.get("role") and data["role"] not in {"super_admin", "clinic_admin", "doctor", "secretary"}:
        return jsonify({"error": "Invalid clinic staff role"}), 400
    values = [bool(data[field]) if field == "is_active" else clean_field(data, field) for field in fields]
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(f"""
                    update clinic_staff
                    set {', '.join(f'{field} = %s' for field in fields)}, updated_at = now()
                    where user_id = %s and archived_at is null returning *
                """, tuple(values + [user_id]))
                staff = row_to_json(cursor.fetchone())
                if not staff:
                    return jsonify({"error": "Clinic staff record not found"}), 404
                write_audit_log(cursor, "update", "clinic_staff", user_id, {"fields": sorted(fields)})
        return jsonify({"staff": staff})
    except Exception as exc:
        logging.exception("Update clinic staff failed: %s", exc)
        return jsonify({"error": "Unable to update clinic staff"}), 500


@app.route("/api/staff/<user_id>/archive", methods=["POST"])
@require_super_admin
def archive_clinic_staff(user_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select user_id, role, doctor_id
                    from clinic_staff
                    where user_id = %s and archived_at is null
                    for update
                """, (user_id,))
                staff_row = cursor.fetchone()
                if not staff_row:
                    return jsonify({"error": "Clinic staff record not found"}), 404

                doctor = None
                if staff_row["role"] == "doctor" and staff_row.get("doctor_id"):
                    doctor_id = staff_row["doctor_id"]
                    cursor.execute("""
                        select 1 from appointments
                        where doctor_id = %s
                          and archived_at is null
                          and status in ('pending', 'approved', 'confirmed')
                        limit 1
                    """, (doctor_id,))
                    if cursor.fetchone():
                        return jsonify({
                            "error": "Reassign or close this doctor's active appointments before archiving",
                            "code": "doctor_has_active_appointments",
                        }), 409

                    cursor.execute("""
                        update doctors
                        set is_active = false,
                            archived_at = now(),
                            archived_by = %s,
                            archive_reason = %s
                        where id = %s and archived_at is null
                        returning id, name, specialty, phone, is_active, created_at,
                                  archived_at, archived_by, archive_reason
                    """, (
                        g.admin_user.get("id"),
                        requested_archive_reason(data),
                        doctor_id,
                    ))
                    doctor_row = cursor.fetchone()
                    if doctor_row:
                        doctor = row_to_json(doctor_row)
                        cursor.execute("""
                            update clinic_schedules
                            set is_available = false,
                                archived_at = now(),
                                archived_by = %s,
                                archive_reason = 'Doctor record archived'
                            where doctor_id = %s
                              and archived_at is null
                        """, (g.admin_user.get("id"), doctor_id))
                        write_audit_log(cursor, "archive", "doctor", doctor_id, {
                            "reason": doctor["archive_reason"],
                            "source": "staff_access",
                        })

                cursor.execute("""
                    update clinic_staff
                    set archived_at = now(),
                        archived_by = %s,
                        is_active = false,
                        updated_at = now()
                    where user_id = %s and archived_at is null
                    returning *
                """, (g.admin_user.get("id"), user_id))
                staff = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "archive", "clinic_staff", user_id, {
                    "reason": limited_field(data, "reason", 500) or "Staff access archived",
                    "role": staff.get("role"),
                    "doctor_id": staff.get("doctor_id"),
                })
        return jsonify({"staff": staff, "doctor": doctor})
    except Exception as exc:
        logging.exception("Archive clinic staff failed: %s", exc)
        return jsonify({"error": "Unable to archive clinic staff"}), 500


@app.route("/api/staff/<user_id>/restore", methods=["POST"])
@require_super_admin
def restore_clinic_staff(user_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select s.user_id, s.email,
                           exists (select 1 from auth.users u
                                   where u.id = s.user_id
                                     and lower(u.email) = lower(s.email)) as identity_matches
                    from clinic_staff s
                    where s.user_id = %s and s.archived_at is not null
                    for update of s
                """, (user_id,))
                member = cursor.fetchone()
                if not member:
                    return jsonify({"error": "Archived staff record not found"}), 404
                if not member["identity_matches"]:
                    return jsonify({
                        "error": "This archived record no longer matches its Supabase login. An administrator must verify and repair the account identity before restoring it.",
                        "code": "staff_identity_mismatch",
                    }), 409
                # Restore visibility only; access and related doctor schedules stay disabled.
                cursor.execute("""
                    update clinic_staff
                    set archived_at = null, archived_by = null,
                        is_active = false, updated_at = now()
                    where user_id = %s and archived_at is not null
                    returning *
                """, (user_id,))
                staff = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "restore", "clinic_staff", user_id, {"is_active": False})
        return jsonify({"staff": staff})
    except Exception as exc:
        logging.exception("Restore clinic staff failed: %s", exc)
        return jsonify({"error": "Unable to restore clinic staff"}), 500


ALLOWED_APPOINTMENT_STATUSES = {
    "pending",
    "approved",
    "confirmed",
    "declined",
    "cancelled",
    "completed",
}
ACTIVE_APPOINTMENT_STATUSES = {"pending", "approved", "confirmed"}
APPOINTMENT_INTERVAL_MINUTES = 30
CLINIC_TIMEZONE = timezone(timedelta(hours=8))
PATIENT_STATUS_TRANSITIONS = {
    "approved": {"confirmed", "cancelled"},
    "pending": {"cancelled"},
    "confirmed": {"cancelled"},
}
PRIVACY_NOTICE_VERSION = "2026-10-05"
ACCESS_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
DOCTOR_SPECIALTIES = {"Physician", "Orthopedic Specialist"}


def validate_daily_patient_limit(value):
    if type(value) is not int or not 1 <= value <= 30:
        raise ValueError("Daily patient limit must be a whole number from 1 to 30")
    return value


def doctor_capacity_error(error):
    constraint = getattr(getattr(error, "diag", None), "constraint_name", None)
    if getattr(error, "pgcode", None) != "23514":
        return None
    if constraint == "doctor_daily_capacity":
        return jsonify({
            "error": "This doctor has reached the daily patient limit. Choose another date.",
            "code": "doctor_daily_limit_reached",
        }), 409
    if constraint == "doctor_daily_limit_bookings":
        return jsonify({
            "error": "The daily limit cannot be lower than existing bookings on a current or future date.",
            "code": "doctor_daily_limit_below_bookings",
        }), 409
    return None


def clean_field(data, field):
    value = data.get(field)
    if value is None:
        return None
    value = str(value).strip()
    return value or None


def limited_field(data, field, max_length, required=False):
    value = clean_field(data, field)
    if required and not value:
        raise ValueError(f"{field.replace('_', ' ').title()} is required")
    if value and len(value) > max_length:
        raise ValueError(
            f"{field.replace('_', ' ').title()} must be {max_length} characters or fewer"
        )
    return value


def normalize_contact_number(value):
    compact = re.sub(r"[\s()-]", "", str(value or "").strip())
    if compact.startswith("+63"):
        compact = f"0{compact[3:]}"
    elif compact.startswith("63") and len(compact) == 12:
        compact = f"0{compact[2:]}"
    if not re.fullmatch(r"09\d{9}", compact):
        raise ValueError("Enter a valid Philippine mobile number, such as 09171234567")
    return compact


def validate_full_name(value):
    name = " ".join(str(value or "").split())
    if len(name.split(" ")) < 2:
        raise ValueError("Enter the patient's full name, including at least a first and last name")
    return name


def clinic_now():
    return datetime.now(CLINIC_TIMEZONE)


def clinic_today():
    return clinic_now().date()


def validate_date_and_time(date_value, time_value):
    try:
        parsed_date = datetime.strptime(date_value, "%Y-%m-%d").date()
        parsed_time = datetime.strptime(time_value[:8], "%H:%M:%S").time()
    except (TypeError, ValueError):
        raise ValueError("Select a valid appointment date and time") from None
    if parsed_date < clinic_today():
        raise ValueError("Appointment date cannot be in the past")
    return parsed_date, parsed_time


def parse_preferred_appointment_time(preferred_time_value):
    if not preferred_time_value:
        raise ValueError("Choose a preferred appointment time")
    text = str(preferred_time_value)
    if not re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9](?::00)?", text):
        raise ValueError("Choose a valid preferred appointment time")
    return datetime.strptime(text[:5], "%H:%M").time()


def validate_shift_preferred_time(schedule, preferred_time_value):
    preferred_time = parse_preferred_appointment_time(preferred_time_value)

    start_time = schedule["start_time"]
    end_time = schedule["end_time"]
    shift_date = schedule["schedule_date"]
    shift_start = datetime.combine(shift_date, start_time)
    shift_end = datetime.combine(shift_date, end_time)
    preferred_at = datetime.combine(shift_date, preferred_time)

    if shift_end <= shift_start:
        raise ValueError("The clinic shift has an invalid end time")
    if preferred_at < shift_start or preferred_at + timedelta(minutes=APPOINTMENT_INTERVAL_MINUTES) > shift_end:
        raise ValueError("Choose a preferred time within the doctor's shift")
    if preferred_at.replace(tzinfo=CLINIC_TIMEZONE) <= clinic_now():
        raise ValueError("Preferred appointment time must be in the future")
    return preferred_time


def validate_shift_bounds(start_time_value, end_time_value):
    try:
        start_time = datetime.strptime(str(start_time_value)[:5], "%H:%M")
        end_time = datetime.strptime(str(end_time_value)[:5], "%H:%M")
    except (TypeError, ValueError):
        raise ValueError("Enter valid shift start and end times") from None
    if end_time - start_time < timedelta(minutes=APPOINTMENT_INTERVAL_MINUTES):
        raise ValueError("Shift end time must be at least 30 minutes after its start time")


def schedule_has_active_appointments(cursor, schedule_id):
    cursor.execute("""
        select 1 from appointments
        where schedule_id = %s
          and archived_at is null
          and status in ('pending', 'approved', 'confirmed')
        limit 1
    """, (schedule_id,))
    return cursor.fetchone() is not None


def validate_optional_url(value):
    if not value:
        return None
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Attachment link must be a valid http or https URL")
    return value


def access_code_pepper():
    return os.getenv("PATIENT_ACCESS_PEPPER", "")


def hash_access_code(access_code):
    pepper = access_code_pepper()
    if not pepper:
        raise RuntimeError("PATIENT_ACCESS_PEPPER is not configured")
    return hmac.new(
        pepper.encode("utf-8"),
        access_code.strip().upper().encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def generate_access_code():
    return "".join(secrets.choice(ACCESS_CODE_ALPHABET) for _ in range(12))


def is_unique_violation(error):
    return getattr(error, "pgcode", None) == "23505"


def patient_access_code():
    return request.headers.get("X-Appointment-Access-Code", "").strip().upper()


def verify_patient_access(cursor, appointment_id=None, contact_number=None):
    access_code = patient_access_code()
    if not access_code:
        return None, (
            jsonify({
                "error": "Appointment access code is required",
                "code": "patient_access_required",
            }),
            401,
        )

    try:
        access_hash = hash_access_code(access_code)
    except RuntimeError:
        return None, (
            jsonify({
                "error": "Patient appointment access is not configured",
                "code": "patient_access_unavailable",
            }),
            503,
        )

    filters = ["access_code_hash = %s"]
    params = [access_hash]
    if appointment_id:
        filters.append("id = %s")
        params.append(appointment_id)
    if contact_number:
        try:
            normalized_contact = normalize_contact_number(contact_number)
        except ValueError as exc:
            return None, (jsonify({"error": str(exc)}), 400)
        filters.append("contact_number = %s")
        params.append(normalized_contact)
    filters.append("archived_at is null")

    cursor.execute(
        f"""
            select id, status, schedule_id
            from appointments
            where {' and '.join(filters)}
        """,
        tuple(params),
    )
    appointment = cursor.fetchone()
    if not appointment:
        return None, (
            jsonify({
                "error": "Contact number or appointment access code is incorrect",
                "code": "patient_access_invalid",
            }),
            403,
        )
    return appointment, None


def appointment_select_sql(where_clause=""):
    return f"""
        select
            a.id,
            a.patient_id,
            a.schedule_id,
            a.doctor_id,
            d.name as doctor_name,
            d.specialty as doctor_specialty,
            a.patient_name,
            a.contact_number,
            a.email,
            a.consultation_mode,
            a.appointment_type,
            a.previous_doctor_name,
            a.payment_type,
            a.concern,
            a.symptom_description,
            a.attachment_url,
            a.preferred_date,
            a.preferred_time,
            a.status,
            a.clinic_reply,
            a.privacy_notice_version,
            a.privacy_consent_at,
            a.retention_until,
            a.archived_at,
            a.archived_by,
            a.archive_reason,
            a.created_at,
            a.updated_at
        from appointments a
        left join doctors d on d.id = a.doctor_id
        {where_clause}
    """


@app.route("/api/doctors", methods=["GET"])
def list_doctors():
    archived = request.args.get("archived", "false").lower() == "true"
    if archived:
        user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        error_response = clinic_manager_error_response(user)
        if error_response:
            return error_response
        try:
            page = bounded_page_number()
        except ValueError:
            return jsonify({"error": "Choose a valid archive page"}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                if archived:
                    cursor.execute("""
                        select distinct on (d.id)
                               d.id,
                               d.name,
                               d.specialty,
                               d.phone,
                               d.daily_patient_limit,
                               d.is_active,
                               d.created_at,
                               coalesce(d.archived_at, s.archived_at) as archived_at,
                               coalesce(d.archived_by, s.archived_by) as archived_by,
                               coalesce(d.archive_reason, 'Doctor staff access archived') as archive_reason
                        from doctors d
                        left join clinic_staff s on s.doctor_id = d.id
                        where d.archived_at is not null
                           or s.archived_at is not null
                        order by d.id, d.name asc
                        limit %s offset %s
                    """, (21, (page - 1) * 20))
                else:
                    cursor.execute("""
                        select id, name, specialty, phone, daily_patient_limit, is_active, created_at,
                               archived_at, archived_by, archive_reason
                        from doctors
                        where archived_at is null and is_active = true
                        order by name asc
                        limit 200
                    """)
                rows = cursor.fetchall()
                doctors = rows_to_json(rows[:20] if archived else rows)
        result = {"doctors": doctors}
        if archived:
            result["has_more"] = len(rows) > 20
        return jsonify(result)
    except Exception as exc:
        logging.exception("List doctors failed: %s", exc)
        return jsonify({"error": "Unable to load doctors"}), 500


@app.route("/api/doctors/candidates", methods=["GET"])
@require_admin
@require_clinic_manager
def list_doctor_candidates():
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select s.user_id, s.full_name, s.email
                    from clinic_staff s
                    where s.role = 'doctor'
                      and s.is_active = true
                      and s.archived_at is null
                      and s.doctor_id is null
                      and not exists (
                        select 1 from doctors d
                        where d.archived_at is null
                          and lower(d.name) = lower(coalesce(s.full_name, ''))
                      )
                    order by s.full_name nulls last, s.email
                    limit 200
                """)
                candidates = rows_to_json(cursor.fetchall())
        return jsonify({"candidates": candidates})
    except Exception as exc:
        logging.exception("List doctor candidates failed: %s", exc)
        return jsonify({"error": "Unable to load approved doctor accounts"}), 500


@app.route("/api/doctors", methods=["POST"])
@require_admin
@require_clinic_manager
def create_doctor():
    data = request.get_json() or {}
    staff_user_id = clean_field(data, "staff_user_id")
    specialty = clean_field(data, "specialty") or "Orthopedic Specialist"
    phone = clean_field(data, "phone")
    try:
        daily_patient_limit = validate_daily_patient_limit(data.get("daily_patient_limit", 30))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    if not staff_user_id:
        return jsonify({"error": "Choose an approved doctor account"}), 400
    if specialty not in DOCTOR_SPECIALTIES:
        return jsonify({"error": "Choose Physician or Orthopedic Specialist"}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select user_id, full_name, email
                    from clinic_staff
                    where user_id = %s
                      and role = 'doctor'
                      and is_active = true
                      and archived_at is null
                      and doctor_id is null
                    for update
                """, (staff_user_id,))
                staff = cursor.fetchone()
                if not staff:
                    return jsonify({
                        "error": "That doctor account is already linked or is not available",
                        "code": "doctor_candidate_unavailable",
                    }), 409
                name = staff["full_name"] or staff["email"].split("@", 1)[0]
                cursor.execute("""
                    select 1 from doctors
                    where lower(name) = lower(%s) and archived_at is null
                    limit 1
                """, (name,))
                if cursor.fetchone():
                    return jsonify({
                        "error": "An active doctor record already uses this name",
                        "code": "doctor_name_exists",
                    }), 409
                cursor.execute("""
                    insert into doctors (name, specialty, phone, daily_patient_limit)
                    values (%s, %s, %s, %s)
                    returning id, name, specialty, phone, daily_patient_limit, is_active, created_at,
                              archived_at, archived_by, archive_reason
                """, (name, specialty, phone, daily_patient_limit))
                doctor = row_to_json(cursor.fetchone())
                cursor.execute("""
                    update clinic_staff
                    set doctor_id = %s, updated_at = now()
                    where user_id = %s
                """, (doctor["id"], staff_user_id))
                write_audit_log(cursor, "create", "doctor", doctor["id"], {
                    "name": doctor["name"],
                    "staff_user_id": staff_user_id,
                })
        return jsonify({"doctor": doctor}), 201
    except Exception as exc:
        logging.exception("Create doctor failed: %s", exc)
        return jsonify({"error": "Unable to create doctor"}), 500


@app.route("/api/doctors/<doctor_id>", methods=["PATCH"])
@require_admin
@require_clinic_manager
def update_doctor(doctor_id):
    data = request.get_json() or {}
    allowed_fields = {"name", "specialty", "phone", "is_active", "daily_patient_limit"}
    updates = []
    params = []

    for field in allowed_fields:
        if field not in data:
            continue
        if field == "daily_patient_limit":
            try:
                value = validate_daily_patient_limit(data[field])
            except ValueError as exc:
                return jsonify({"error": str(exc)}), 400
        else:
            value = bool(data[field]) if field == "is_active" else clean_field(data, field)
        if field == "name" and not value:
            return jsonify({"error": "Doctor name is required"}), 400
        if field == "specialty" and value not in DOCTOR_SPECIALTIES:
            return jsonify({"error": "Choose Physician or Orthopedic Specialist"}), 400
        updates.append(f"{field} = %s")
        params.append(value)

    if not updates:
        return jsonify({"error": "No doctor fields to update"}), 400

    params.append(doctor_id)
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(f"""
                    update doctors
                    set {', '.join(updates)}
                    where id = %s and archived_at is null
                    returning id, name, specialty, phone, daily_patient_limit, is_active, created_at,
                              archived_at, archived_by, archive_reason
                """, tuple(params))
                row = cursor.fetchone()
                if not row:
                    return jsonify({"error": "Active doctor record not found"}), 404
                doctor = row_to_json(row)
                write_audit_log(cursor, "update", "doctor", doctor_id, {
                    "fields": sorted(set(data).intersection(allowed_fields)),
                })
        return jsonify({"doctor": doctor})
    except Exception as exc:
        capacity_error = doctor_capacity_error(exc)
        if capacity_error:
            return capacity_error
        logging.exception("Update doctor failed: %s", exc)
        return jsonify({"error": "Unable to update doctor"}), 500


@app.route("/api/doctors/<doctor_id>/archive", methods=["POST"])
@require_admin
@require_clinic_manager
def archive_doctor(doctor_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select 1 from appointments
                    where doctor_id = %s
                      and archived_at is null
                      and status in ('pending', 'approved', 'confirmed')
                    limit 1
                """, (doctor_id,))
                if cursor.fetchone():
                    return jsonify({
                        "error": "Reassign or close this doctor's active appointments before archiving",
                        "code": "doctor_has_active_appointments",
                    }), 409

                cursor.execute("""
                    update doctors
                    set is_active = false,
                        archived_at = now(),
                        archived_by = %s,
                        archive_reason = %s
                    where id = %s and archived_at is null
                    returning id, name, specialty, phone, is_active, created_at,
                              archived_at, archived_by, archive_reason
                """, (
                    g.admin_user.get("id"),
                    requested_archive_reason(data),
                    doctor_id,
                ))
                row = cursor.fetchone()
                if not row:
                    return jsonify({"error": "Active doctor record not found"}), 404
                doctor = row_to_json(row)
                cursor.execute("""
                    update clinic_schedules
                    set is_available = false,
                        archived_at = now(),
                        archived_by = %s,
                        archive_reason = 'Doctor record archived'
                    where doctor_id = %s
                      and archived_at is null
                """, (g.admin_user.get("id"), doctor_id))
                write_audit_log(cursor, "archive", "doctor", doctor_id, {
                    "reason": doctor["archive_reason"],
                })
        return jsonify({"doctor": doctor})
    except Exception as exc:
        logging.exception("Archive doctor failed: %s", exc)
        return jsonify({"error": "Unable to archive doctor"}), 500


@app.route("/api/doctors/<doctor_id>/restore", methods=["POST"])
@require_admin
@require_clinic_manager
def restore_doctor(doctor_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    update doctors
                    set is_active = true,
                        archived_at = null,
                        archived_by = null,
                        archive_reason = null
                    where id = %s and archived_at is not null
                    returning id, name, specialty, phone, is_active, created_at,
                              archived_at, archived_by, archive_reason
                """, (doctor_id,))
                row = cursor.fetchone()
                if not row:
                    cursor.execute("""
                        update clinic_staff
                        set archived_at = null,
                            archived_by = null,
                            is_active = true,
                            updated_at = now()
                        where doctor_id = %s and archived_at is not null
                        returning doctor_id
                    """, (doctor_id,))
                    if not cursor.fetchone():
                        return jsonify({"error": "Archived doctor record not found"}), 404
                    cursor.execute("""
                        select id, name, specialty, phone, is_active, created_at,
                               archived_at, archived_by, archive_reason
                        from doctors
                        where id = %s
                    """, (doctor_id,))
                    row = cursor.fetchone()
                doctor = row_to_json(row)
                cursor.execute("""
                    update clinic_staff
                    set archived_at = null,
                        archived_by = null,
                        is_active = true,
                        updated_at = now()
                    where doctor_id = %s and archived_at is not null
                """, (doctor_id,))
                write_audit_log(cursor, "restore", "doctor", doctor_id)
        return jsonify({"doctor": doctor})
    except Exception as exc:
        logging.exception("Restore doctor failed: %s", exc)
        return jsonify({"error": "Unable to restore doctor"}), 500


@app.route("/api/doctors/<doctor_id>", methods=["DELETE"])
@require_super_admin
def delete_doctor(doctor_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select d.id
                    from doctors d
                    where d.id = %s
                      and (
                        d.archived_at is not null
                        or exists (
                          select 1 from clinic_staff s
                          where s.doctor_id = d.id
                            and s.archived_at is not null
                        )
                      )
                    for update
                """, (doctor_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Archived doctor record not found"}), 404
                cursor.execute("update clinic_staff set doctor_id = null, updated_at = now() where doctor_id = %s", (doctor_id,))
                cursor.execute("update patient_encounters set doctor_id = null, updated_at = now() where doctor_id = %s", (doctor_id,))
                cursor.execute("update appointments set doctor_id = null, updated_at = now() where doctor_id = %s", (doctor_id,))
                cursor.execute("delete from clinic_schedules where doctor_id = %s", (doctor_id,))
                deleted_schedules = cursor.rowcount
                cursor.execute("delete from doctors where id = %s", (doctor_id,))
                write_audit_log(cursor, "delete", "doctor", doctor_id, {
                    "permanent": True,
                    "deleted_schedules": deleted_schedules,
                })
        return jsonify({"deleted": True, "id": doctor_id})
    except Exception as exc:
        logging.exception("Delete doctor failed: %s", exc)
        return jsonify({"error": "Unable to permanently delete doctor record"}), 500


@app.route("/api/schedules", methods=["GET"])
def list_schedules():
    doctor_id = request.args.get("doctor_id")
    only_available = request.args.get("available", "false").lower() == "true"
    archived = request.args.get("archived", "false").lower() == "true"
    calendar_month = request.args.get("month")

    if calendar_month and archived:
        return jsonify({"error": "Calendar month cannot be combined with archive"}), 400

    if archived:
        user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        error_response = clinic_manager_error_response(user)
        if error_response:
            return error_response
        try:
            page = bounded_page_number()
        except ValueError:
            return jsonify({"error": "Choose a valid archive page"}), 400
    if calendar_month:
        user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        try:
            if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", calendar_month):
                raise ValueError
            year, month = map(int, calendar_month.split("-"))
            month_start = date(year, month, 1)
            month_end = date(year + (month == 12), month % 12 + 1, 1)
            page = bounded_page_number(100)
        except ValueError:
            return jsonify({"error": "Choose a valid calendar month and page"}), 400
        if user.get("clinic_role") == "doctor":
            assigned_id = assigned_doctor_id(user)
            if not assigned_id:
                return jsonify({
                    "error": "Your staff account is not linked to a doctor profile",
                    "code": "doctor_profile_required",
                }), 403

    filters = ["s.archived_at is not null" if archived else "s.archived_at is null"]
    if not archived:
        filters.extend(["d.archived_at is null", "d.is_active = true"])
    params = []
    if doctor_id:
        filters.append("s.doctor_id = %s")
        params.append(doctor_id)
    if only_available:
        filters.append("s.is_available = true")
        filters.append("s.schedule_date >= %s")
        params.append(clinic_today())
    if calendar_month:
        filters.extend(["s.schedule_date >= %s", "s.schedule_date < %s"])
        params.extend([month_start, month_end])
        if user.get("clinic_role") == "doctor":
            filters.append("s.doctor_id = %s")
            params.append(assigned_id)

    where_sql = f"where {' and '.join(filters)}" if filters else ""
    order_sql = "s.archived_at desc, s.id desc" if archived else "s.schedule_date asc, s.start_time asc, s.id asc"
    limit_sql = "limit %s offset %s" if archived or calendar_month else "limit 120"
    if archived:
        params.extend([21, (page - 1) * 20])
    elif calendar_month:
        params.extend([101, (page - 1) * 100])

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(f"""
                    select
                        s.id,
                        s.doctor_id,
                        d.name as doctor_name,
                        d.specialty as doctor_specialty,
                        d.daily_patient_limit,
                        (select count(*) from appointments daily
                         where daily.doctor_id = s.doctor_id
                           and daily.preferred_date = s.schedule_date
                           and daily.status in ('pending', 'approved', 'confirmed', 'completed'))
                          as daily_booked_count,
                        s.schedule_date,
                        s.start_time,
                        s.end_time,
                        s.slot_label,
                        s.is_available,
                        s.created_at,
                        coalesce((
                            select json_agg(to_char(a.preferred_time, 'HH24:MI') order by a.preferred_time)
                            from appointments a
                            where a.schedule_id = s.id
                              and a.archived_at is null
                              and a.status in ('pending', 'approved', 'confirmed')
                        ), '[]'::json) as booked_times,
                        s.archived_at,
                        s.archived_by,
                        s.archive_reason
                    from clinic_schedules s
                    left join doctors d on d.id = s.doctor_id
                    {where_sql}
                    order by {order_sql}
                    {limit_sql}
                """, tuple(params))
                rows = cursor.fetchall()
                schedules = rows_to_json(rows[:20] if archived else rows[:100] if calendar_month else rows)
        result = {"schedules": schedules}
        if archived:
            result["has_more"] = len(rows) > 20
        elif calendar_month:
            result["has_more"] = len(rows) > 100
        return jsonify(result)
    except Exception as exc:
        logging.exception("List schedules failed: %s", exc)
        return jsonify({"error": "Unable to load schedules"}), 500


@app.route("/api/schedules", methods=["POST"])
@require_admin
@require_clinic_manager
def create_schedule():
    data = request.get_json() or {}
    required = ["doctor_id", "schedule_date", "start_time", "end_time"]
    missing = [field for field in required if not clean_field(data, field)]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400
    try:
        validate_shift_bounds(data.get("start_time"), data.get("end_time"))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select 1 from doctors
                    where id = %s and is_active = true and archived_at is null
                """, (clean_field(data, "doctor_id"),))
                if not cursor.fetchone():
                    return jsonify({"error": "Choose an active doctor"}), 400
                cursor.execute("""
                    insert into clinic_schedules (
                        doctor_id, schedule_date, start_time, end_time, slot_label, is_available
                    )
                    values (%s, %s, %s, %s, %s, %s)
                    on conflict (doctor_id, schedule_date, start_time) do nothing
                    returning id, doctor_id, schedule_date, start_time, end_time,
                              slot_label, is_available, created_at,
                              archived_at, archived_by, archive_reason
                """, (
                    clean_field(data, "doctor_id"),
                    clean_field(data, "schedule_date"),
                    clean_field(data, "start_time"),
                    clean_field(data, "end_time"),
                    clean_field(data, "slot_label"),
                    bool(data.get("is_available", True)),
                ))
                row = cursor.fetchone()
                created = row is not None
                if not created:
                    cursor.execute("""
                        select id, end_time from clinic_schedules
                        where doctor_id = %s and schedule_date = %s and start_time = %s
                        for update
                    """, (
                        clean_field(data, "doctor_id"),
                        clean_field(data, "schedule_date"),
                        clean_field(data, "start_time"),
                    ))
                    existing = cursor.fetchone()
                    if not existing:
                        return jsonify({"error": "Shift changed; please try again"}), 409
                    if (
                        str(existing["end_time"])[:5] != str(data["end_time"])[:5]
                        and schedule_has_active_appointments(cursor, existing["id"])
                    ):
                        return jsonify({
                            "error": "A booked shift cannot change its hours. Reassign or close its appointments first.",
                            "code": "schedule_has_active_appointment",
                        }), 409
                    cursor.execute("""
                        update clinic_schedules
                        set end_time = %s, slot_label = %s, is_available = %s,
                            archived_at = null, archived_by = null, archive_reason = null
                        where id = %s
                        returning id, doctor_id, schedule_date, start_time, end_time,
                                  slot_label, is_available, created_at,
                                  archived_at, archived_by, archive_reason
                    """, (
                        clean_field(data, "end_time"),
                        clean_field(data, "slot_label"),
                        bool(data.get("is_available", True)),
                        existing["id"],
                    ))
                    row = cursor.fetchone()
                schedule = row_to_json(row)
                write_audit_log(cursor, "create" if created else "update", "schedule", schedule["id"], {
                    "doctor_id": schedule["doctor_id"],
                    "schedule_date": schedule["schedule_date"],
                })
        return jsonify({"schedule": schedule}), 201 if created else 200
    except Exception as exc:
        logging.exception("Create schedule failed: %s", exc)
        return jsonify({"error": "Unable to save schedule"}), 500


@app.route("/api/schedules/<schedule_id>", methods=["PATCH"])
@require_admin
@require_clinic_manager
def update_schedule(schedule_id):
    data = request.get_json() or {}
    allowed_fields = {
        "doctor_id": "doctor_id",
        "schedule_date": "schedule_date",
        "start_time": "start_time",
        "end_time": "end_time",
        "slot_label": "slot_label",
        "is_available": "is_available",
    }
    updates = []
    params = []

    for field, column in allowed_fields.items():
        if field in data:
            updates.append(f"{column} = %s")
            params.append(bool(data[field]) if field == "is_available" else clean_field(data, field))

    if not updates:
        return jsonify({"error": "No schedule fields to update"}), 400

    params.append(schedule_id)

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select doctor_id, schedule_date, start_time, end_time
                    from clinic_schedules
                    where id = %s and archived_at is null
                    for update
                """, (schedule_id,))
                current_schedule = cursor.fetchone()
                if not current_schedule:
                    return jsonify({"error": "Schedule not found"}), 404
                structural_fields = {"doctor_id", "schedule_date", "start_time", "end_time"}
                changed_fields = [
                    field for field in structural_fields.intersection(data)
                    if str(current_schedule[field])[:5 if field.endswith("_time") else None]
                    != str(data[field])[:5 if field.endswith("_time") else None]
                ]
                if changed_fields and schedule_has_active_appointments(cursor, schedule_id):
                    return jsonify({
                        "error": "A booked shift cannot change doctor, date, or hours. Reassign or close its appointments first.",
                        "code": "schedule_has_active_appointment",
                    }), 409
                if "start_time" in data or "end_time" in data:
                    try:
                        validate_shift_bounds(
                            data.get("start_time", current_schedule["start_time"]),
                            data.get("end_time", current_schedule["end_time"]),
                        )
                    except ValueError as exc:
                        return jsonify({"error": str(exc)}), 400
                cursor.execute(f"""
                    update clinic_schedules
                    set {', '.join(updates)}
                    where id = %s and archived_at is null
                    returning id, doctor_id, schedule_date, start_time, end_time,
                              slot_label, is_available, created_at,
                              archived_at, archived_by, archive_reason
                """, tuple(params))
                row = cursor.fetchone()
                if not row:
                    return jsonify({"error": "Schedule not found"}), 404
                schedule = row_to_json(row)
                write_audit_log(cursor, "update", "schedule", schedule_id, {
                    "fields": sorted(set(data).intersection(allowed_fields)),
                })
        return jsonify({"schedule": schedule})
    except Exception as exc:
        logging.exception("Update schedule failed: %s", exc)
        return jsonify({"error": "Unable to update schedule"}), 500


@app.route("/api/schedules/<schedule_id>/archive", methods=["POST"])
@require_admin
@require_clinic_manager
def archive_schedule(schedule_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select id from clinic_schedules
                    where id = %s and archived_at is null
                    for update
                """, (schedule_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Active schedule not found"}), 404
                if schedule_has_active_appointments(cursor, schedule_id):
                    return jsonify({
                        "error": "A booked schedule cannot be archived until its appointment is closed",
                        "code": "schedule_has_active_appointment",
                    }), 409

                cursor.execute("""
                    update clinic_schedules
                    set is_available = false,
                        archived_at = now(),
                        archived_by = %s,
                        archive_reason = %s
                    where id = %s and archived_at is null
                    returning id, doctor_id, schedule_date, start_time, end_time,
                              slot_label, is_available, created_at,
                              archived_at, archived_by, archive_reason
                """, (
                    g.admin_user.get("id"),
                    requested_archive_reason(data),
                    schedule_id,
                ))
                row = cursor.fetchone()
                if not row:
                    return jsonify({"error": "Active schedule not found"}), 404
                schedule = row_to_json(row)
                write_audit_log(cursor, "archive", "schedule", schedule_id, {
                    "reason": schedule["archive_reason"],
                })
        return jsonify({"schedule": schedule})
    except Exception as exc:
        logging.exception("Archive schedule failed: %s", exc)
        return jsonify({"error": "Unable to archive schedule"}), 500


@app.route("/api/schedules/<schedule_id>/restore", methods=["POST"])
@require_admin
@require_clinic_manager
def restore_schedule(schedule_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select 1
                    from clinic_schedules s
                    join doctors d on d.id = s.doctor_id
                    where s.id = %s
                      and s.archived_at is not null
                      and d.archived_at is null
                      and d.is_active = true
                """, (schedule_id,))
                if not cursor.fetchone():
                    return jsonify({
                        "error": "Restore the active doctor before restoring this schedule",
                        "code": "schedule_doctor_archived",
                    }), 409
                cursor.execute("""
                    update clinic_schedules
                    set is_available = schedule_date >= current_date,
                        archived_at = null,
                        archived_by = null,
                        archive_reason = null
                    where id = %s and archived_at is not null
                    returning id, doctor_id, schedule_date, start_time, end_time,
                              slot_label, is_available, created_at,
                              archived_at, archived_by, archive_reason
                """, (schedule_id,))
                row = cursor.fetchone()
                if not row:
                    return jsonify({"error": "Archived schedule not found"}), 404
                schedule = row_to_json(row)
                write_audit_log(cursor, "restore", "schedule", schedule_id)
        return jsonify({"schedule": schedule})
    except Exception as exc:
        logging.exception("Restore schedule failed: %s", exc)
        return jsonify({"error": "Unable to restore schedule"}), 500


@app.route("/api/schedules/<schedule_id>", methods=["DELETE"])
@require_super_admin
def delete_schedule(schedule_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    delete from clinic_schedules
                    where id = %s and archived_at is not null
                    returning id
                """, (schedule_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Archived availability record not found"}), 404
                write_audit_log(cursor, "delete", "schedule", schedule_id, {"permanent": True})
        return jsonify({"deleted": True, "id": schedule_id})
    except Exception as exc:
        logging.exception("Delete schedule failed: %s", exc)
        return jsonify({"error": "Unable to permanently delete availability record"}), 500


@app.route("/api/appointments", methods=["GET"])
def list_appointments():
    status = request.args.get("status")
    contact_number = request.args.get("contact_number")
    archived = request.args.get("archived", "false").lower() == "true"
    calendar_month = request.args.get("month")
    staff_view = request.args.get("view")
    list_page = 1
    if status and status not in ALLOWED_APPOINTMENT_STATUSES:
        return jsonify({"error": "Invalid appointment status"}), 400
    if staff_view and staff_view not in {"requests", "appointments"}:
        return jsonify({"error": "Invalid appointment view"}), 400
    if staff_view and (calendar_month or archived):
        return jsonify({"error": "Appointment view cannot be combined with month or archive"}), 400
    if calendar_month:
        try:
            if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", calendar_month):
                raise ValueError
            year, month = map(int, calendar_month.split("-"))
            month_start = date(year, month, 1)
            month_end = date(year + (month == 12), month % 12 + 1, 1)
        except ValueError:
            return jsonify({"error": "Choose a valid calendar month"}), 400
    if calendar_month or staff_view or archived:
        try:
            list_page = int(request.args.get("page", "1"))
            if not 1 <= list_page <= (100 if calendar_month else 1000):
                raise ValueError
        except ValueError:
            return jsonify({"error": "Choose a valid appointment page"}), 400
    elif request.args.get("page"):
        return jsonify({"error": "Calendar page requires a month"}), 400

    is_admin = request.headers.get("Authorization", "").startswith("Bearer ")
    if not is_admin:
        limited = enforce_rate_limit("appointment_lookup", 10, 300)
        if limited is not None:
            return limited
    if archived and not is_admin:
        return jsonify({
            "error": "Clinic admin authentication required",
            "code": "admin_auth_required",
        }), 401
    if (calendar_month or staff_view) and not is_admin:
        return jsonify({"error": "Clinic staff authentication required"}), 401
    if is_admin:
        admin_user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        g.admin_user = admin_user
    elif not contact_number:
        return jsonify({"error": "Contact number and access code are required"}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                filters = ["a.archived_at is not null" if archived else "a.archived_at is null"]
                params = []
                if status:
                    filters.append("a.status = %s")
                    params.append(status)
                if calendar_month:
                    filters.extend([
                        "a.preferred_date >= %s",
                        "a.preferred_date < %s",
                        "a.status in ('approved', 'confirmed', 'completed')",
                    ])
                    params.extend([month_start, month_end])
                if staff_view == "requests":
                    filters.append("a.status in ('pending', 'declined', 'cancelled')")
                elif staff_view == "appointments":
                    filters.append("a.status in ('approved', 'confirmed', 'completed')")
                if is_admin and g.admin_user.get("clinic_role") == "doctor":
                    doctor_id = assigned_doctor_id(g.admin_user)
                    if not doctor_id:
                        return jsonify({
                            "error": "Your staff account is not linked to a doctor profile",
                            "code": "doctor_profile_required",
                        }), 403
                    filters.append("a.doctor_id = %s")
                    params.append(doctor_id)
                if not is_admin:
                    appointment, error_response = verify_patient_access(
                        cursor,
                        contact_number=contact_number,
                    )
                    if error_response:
                        return error_response
                    filters.append("a.id = %s")
                    params.append(appointment["id"])

                where_sql = f"where {' and '.join(filters)}" if filters else ""
                if calendar_month:
                    order_sql = " order by a.preferred_date asc, a.preferred_time asc, a.id asc"
                elif archived:
                    order_sql = " order by a.archived_at desc, a.id desc"
                elif staff_view == "requests":
                    order_sql = " order by a.created_at desc, a.id desc"
                elif staff_view == "appointments":
                    order_sql = """
                        order by (a.preferred_date < %s) asc,
                                 case when a.preferred_date >= %s then a.preferred_date end asc,
                                 case when a.preferred_date < %s then a.preferred_date end desc,
                                 a.preferred_time asc, a.id asc
                    """
                    params.extend([clinic_today()] * 3)
                else:
                    order_sql = " order by a.preferred_date asc, a.preferred_time asc, a.created_at desc"
                paged = bool(calendar_month or staff_view or archived)
                page_size = 100 if calendar_month or not paged else 20
                query = appointment_select_sql(where_sql) + order_sql + (
                    " limit %s offset %s" if paged else " limit 100"
                )
                if paged:
                    params.extend([page_size + 1, (list_page - 1) * page_size])
                cursor.execute(query, tuple(params))
                rows = cursor.fetchall()
                visible_rows = rows[:page_size] if paged else rows
                appointments = rows_to_json(visible_rows)
                messages = []
                documents = []
                if staff_view and visible_rows:
                    appointment_ids = [row["id"] for row in visible_rows]
                    cursor.execute("""
                        select id, appointment_id, sender, message, created_at
                        from clinic_messages
                        where appointment_id = any(%s::uuid[])
                        order by created_at asc, id asc
                    """, (appointment_ids,))
                    messages = rows_to_json(cursor.fetchall())
                    cursor.execute("""
                        select id, appointment_id, document_type, original_name,
                               mime_type, file_size, storage_path, created_at
                        from appointment_documents
                        where appointment_id = any(%s::uuid[])
                        order by created_at asc, id asc
                    """, (appointment_ids,))
                    documents = rows_to_json(cursor.fetchall())
        try:
            for document in documents:
                document["label"] = APPOINTMENT_DOCUMENT_TYPES.get(
                    document["document_type"], "Supporting document"
                )
                document["signed_url"] = signed_document_url(document.pop("storage_path"))
        except RuntimeError:
            return jsonify({
                "error": "Document storage is unavailable",
                "code": "document_storage_unavailable",
            }), 503
        result = {
            "appointments": appointments,
            "has_more": bool(paged and len(rows) > page_size),
        }
        if staff_view:
            result.update({"messages": messages, "documents": documents})
        return jsonify(result)
    except Exception as exc:
        logging.exception("List appointments failed: %s", exc)
        return jsonify({"error": "Unable to load appointments"}), 500


@app.route("/api/appointments", methods=["POST"])
@rate_limited("appointment_create", 5, 600)
def create_appointment():
    data = request.get_json() or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Appointment details must be an object"}), 400
    request_key = request.headers.get("Idempotency-Key", "")
    if request_key and not booking_idempotency_enabled():
        return jsonify({"error": "Booking retry protection is not enabled", "code": "booking_retry_unavailable"}), 503
    if data.get("consent_to_data_processing") is not True:
        return jsonify({
            "error": "Consent to the appointment privacy notice is required"
        }), 400

    try:
        schedule_id = limited_field(data, "schedule_id", 64, required=True)
        preferred_time_value = limited_field(data, "preferred_time", 8, required=True)
        patient_name = validate_full_name(
            limited_field(data, "patient_name", 120, required=True)
        )
        contact_number = normalize_contact_number(data.get("contact_number"))
        email = limited_field(data, "email", 254)
        if email and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
            raise ValueError("Enter a valid email address")
        concern = limited_field(data, "concern", 200, required=True)
        date_of_birth = limited_field(data, "date_of_birth", 10, required=True)
        try:
            parsed_birth_date = date.fromisoformat(date_of_birth)
        except ValueError as exc:
            raise ValueError("Enter a valid date of birth") from exc
        if parsed_birth_date > clinic_today():
            raise ValueError("Date of birth cannot be in the future")
        gender = limited_field(data, "gender", 40)
        if gender and gender not in {"Male", "Female", "Prefer not to say", "Other"}:
            raise ValueError("Choose a valid gender option")
        complete_address = limited_field(data, "complete_address", 500)
        company_name = limited_field(data, "company_name", 200)
        payment_type = limited_field(data, "payment_type", 20) or "self_pay"
        if payment_type not in {"self_pay", "hmo"}:
            raise ValueError("Choose a valid payment option")
        hmo_provider = limited_field(data, "hmo_provider", 120) if payment_type == "hmo" else None
        hmo_card_number = limited_field(data, "hmo_card_number", 120) if payment_type == "hmo" else None
        consultation_mode = limited_field(data, "consultation_mode", 20, required=True)
        if consultation_mode not in {"face_to_face", "online"}:
            raise ValueError("Choose a valid consultation type")
        appointment_type = limited_field(data, "appointment_type", 20, required=True)
        if appointment_type not in {"new", "follow_up"}:
            raise ValueError("Choose a valid appointment type")
        previous_doctor_name = (
            limited_field(data, "previous_doctor_name", 120)
            if appointment_type == "follow_up" else None
        )
        symptom_description = limited_field(data, "symptom_description", 2000)
        attachment_url = validate_optional_url(limited_field(data, "attachment_url", 1000))
        receipt = None
        if request_key:
            canonical_time = parse_preferred_appointment_time(preferred_time_value).isoformat()
            receipt = prepare_receipt(request_key, {
                "schedule_id": schedule_id, "preferred_time": canonical_time,
                "patient_name": patient_name, "contact_number": contact_number,
                "email": email, "concern": concern, "date_of_birth": parsed_birth_date.isoformat(),
                "gender": gender, "complete_address": complete_address, "company_name": company_name,
                "payment_type": payment_type, "hmo_provider": hmo_provider, "hmo_card_number": hmo_card_number,
                "consultation_mode": consultation_mode, "appointment_type": appointment_type,
                "previous_doctor_name": previous_doctor_name, "symptom_description": symptom_description,
                "attachment_url": attachment_url, "privacy_notice_version": PRIVACY_NOTICE_VERSION,
            }, access_code_pepper(), ACCESS_CODE_ALPHABET)
        access_code = receipt.access_code if receipt else generate_access_code()
        access_hash = hash_access_code(access_code)
    except BookingRetryError as exc:
        return jsonify({"error": str(exc), "code": exc.code}), exc.status
    except (ValueError, RuntimeError) as exc:
        status_code = 503 if isinstance(exc, RuntimeError) else 400
        return jsonify({"error": str(exc)}), status_code

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                if receipt:
                    previous = lock_and_find_receipt(cursor, receipt)
                    if previous:
                        cursor.execute("select access_code_hash, archived_at from appointments where id = %s for share", (previous["appointment_id"],))
                        saved = cursor.fetchone()
                        if not saved or saved["archived_at"] or not saved["access_code_hash"] or not hmac.compare_digest(saved["access_code_hash"], access_hash):
                            raise BookingRetryError("The original booking is no longer available. Contact the clinic before sending again.", "booking_request_gone", 410)
                        cursor.execute(appointment_select_sql("where a.id = %s"), (previous["appointment_id"],))
                        return jsonify({
                            "appointment": row_to_json(cursor.fetchone()), "access_code": access_code,
                            "privacy_notice_version": PRIVACY_NOTICE_VERSION, "retry_protected": True,
                        }), 200
                cursor.execute("""
                    select id, doctor_id, schedule_date, start_time, end_time, is_available
                    from clinic_schedules
                    where id = %s and archived_at is null
                    for update
                """, (schedule_id,))
                schedule = cursor.fetchone()
                if not schedule:
                    return jsonify({"error": "Selected clinic schedule was not found"}), 404
                if not schedule["is_available"]:
                    return jsonify({
                        "error": "That appointment slot is no longer available",
                        "code": "slot_unavailable",
                    }), 409
                if schedule["schedule_date"] < clinic_today():
                    return jsonify({"error": "Appointment date cannot be in the past"}), 400
                preferred_time = validate_shift_preferred_time(schedule, preferred_time_value)

                cursor.execute("""
                    select id from patient_profiles
                    where lower(full_name) = lower(%s)
                      and contact_number = %s
                      and archived_at is null
                    limit 1
                """, (patient_name, contact_number))
                patient_row = cursor.fetchone()
                if patient_row:
                    patient_id = patient_row["id"]
                    cursor.execute("""
                        update patient_profiles
                        set email = coalesce(%s, email),
                            date_of_birth = %s,
                            gender = coalesce(%s, gender),
                            complete_address = coalesce(%s, complete_address),
                            company_name = coalesce(%s, company_name),
                            hmo_provider = %s,
                            hmo_card_number = %s,
                            updated_at = now()
                        where id = %s
                    """, (
                        email, parsed_birth_date, gender, complete_address,
                        company_name, hmo_provider, hmo_card_number, patient_id,
                    ))
                else:
                    cursor.execute("""
                        insert into patient_profiles (
                            full_name, date_of_birth, gender, complete_address,
                            contact_number, email, company_name, hmo_provider, hmo_card_number
                        )
                        values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                        returning id
                    """, (
                        patient_name, parsed_birth_date, gender, complete_address,
                        contact_number, email, company_name, hmo_provider, hmo_card_number,
                    ))
                    patient_id = cursor.fetchone()["id"]

                cursor.execute("""
                    insert into appointments (
                        patient_id, schedule_id, doctor_id, patient_name, contact_number, email,
                        consultation_mode, appointment_type, previous_doctor_name, payment_type,
                        concern, symptom_description, attachment_url,
                        preferred_date, preferred_time, access_code_hash,
                        privacy_notice_version, privacy_consent_at
                    )
                    values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                            %s, %s, %s, %s, %s, %s, %s, now())
                    returning id
                """, (
                    patient_id,
                    schedule["id"],
                    schedule["doctor_id"],
                    patient_name,
                    contact_number,
                    email,
                    consultation_mode,
                    appointment_type,
                    previous_doctor_name,
                    payment_type,
                    concern,
                    symptom_description,
                    attachment_url,
                    schedule["schedule_date"],
                    preferred_time,
                    access_hash,
                    PRIVACY_NOTICE_VERSION,
                ))
                appointment_id = cursor.fetchone()["id"]
                cursor.execute(
                    appointment_select_sql("where a.id = %s"),
                    (appointment_id,),
                )
                appointment = row_to_json(cursor.fetchone())
                if receipt:
                    save_receipt(cursor, receipt, appointment_id)

        return jsonify({
            "appointment": appointment,
            "access_code": access_code,
            "privacy_notice_version": PRIVACY_NOTICE_VERSION,
            "retry_protected": bool(receipt),
        }), 201
    except BookingRetryError as exc:
        return jsonify({"error": str(exc), "code": exc.code}), exc.status
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        capacity_error = doctor_capacity_error(exc)
        if capacity_error:
            return capacity_error
        if is_unique_violation(exc):
            return jsonify({
                "error": "That appointment time was just booked. Please choose another time.",
                "code": "slot_unavailable",
            }), 409
        logging.exception("Create appointment failed: %s", exc)
        return jsonify({"error": "Unable to create appointment"}), 500


@app.route("/api/appointments/<appointment_id>", methods=["PATCH"])
def update_appointment(appointment_id):
    data = request.get_json() or {}
    if "status" in data and data["status"] not in ALLOWED_APPOINTMENT_STATUSES:
        return jsonify({"error": "Invalid appointment status"}), 400

    is_admin = request.headers.get("Authorization", "").startswith("Bearer ")
    if is_admin:
        admin_user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        g.admin_user = admin_user

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                if is_admin:
                    doctor_error = require_assigned_doctor_appointment(
                        cursor, admin_user, appointment_id
                    )
                    if doctor_error:
                        return doctor_error
                    cursor.execute("""
                        select id, status, schedule_id, doctor_id, preferred_time
                        from appointments
                        where id = %s and archived_at is null
                        for update
                    """, (appointment_id,))
                    current = cursor.fetchone()
                    if not current:
                        return jsonify({"error": "Appointment not found"}), 404
                else:
                    current, error_response = verify_patient_access(
                        cursor,
                        appointment_id=appointment_id,
                    )
                    if error_response:
                        return error_response
                    cursor.execute(
                        "select id, status, schedule_id, preferred_time from appointments where id = %s and archived_at is null for update",
                        (appointment_id,),
                    )
                    current = cursor.fetchone()

                requested_status = data.get("status")
                if not is_admin and requested_status:
                    allowed_next = PATIENT_STATUS_TRANSITIONS.get(current["status"], set())
                    if requested_status not in allowed_next:
                        return jsonify({
                            "error": "That appointment status change is not allowed"
                        }), 403

                schedule_fields = {
                    "schedule_id", "doctor_id", "preferred_date", "preferred_time"
                }
                wants_reschedule = bool(schedule_fields.intersection(data))
                if assigned_doctor_id(admin_user if is_admin else None) and wants_reschedule:
                    return jsonify({
                        "error": "A doctor cannot reassign or reschedule an appointment",
                        "code": "doctor_assignment_locked",
                    }), 403
                if not is_admin and wants_reschedule and not data.get("schedule_id"):
                    return jsonify({
                        "error": "Choose an available clinic schedule to reschedule"
                    }), 400
                if (
                    not is_admin
                    and wants_reschedule
                    and current["status"] not in ACTIVE_APPOINTMENT_STATUSES
                ):
                    return jsonify({
                        "error": "A closed appointment cannot be rescheduled"
                    }), 409
                if (
                    is_admin
                    and requested_status in ACTIVE_APPOINTMENT_STATUSES
                    and current["status"] not in ACTIVE_APPOINTMENT_STATUSES
                    and not wants_reschedule
                ):
                    return jsonify({
                        "error": "Choose an available clinic schedule before reopening this appointment"
                    }), 409

                updates = []
                params = []
                new_schedule = None
                if wants_reschedule:
                    schedule_id = clean_field(data, "schedule_id")
                    if schedule_id:
                        cursor.execute("""
                            select id, doctor_id, schedule_date, start_time, end_time, is_available
                            from clinic_schedules
                            where id = %s and archived_at is null
                            for update
                        """, (schedule_id,))
                    else:
                        doctor_id = clean_field(data, "doctor_id")
                        preferred_date = clean_field(data, "preferred_date")
                        preferred_time = clean_field(data, "preferred_time")
                        if not all([doctor_id, preferred_date, preferred_time]):
                            return jsonify({
                                "error": "Doctor, date, and time are required to change a schedule"
                            }), 400
                        validate_date_and_time(preferred_date, preferred_time)
                        cursor.execute("""
                            select id, doctor_id, schedule_date, start_time, end_time, is_available
                            from clinic_schedules
                            where doctor_id = %s
                              and schedule_date = %s
                              and start_time <= %s
                              and end_time > %s
                              and archived_at is null
                            for update
                        """, (doctor_id, preferred_date, preferred_time, preferred_time))
                    new_schedule = cursor.fetchone()
                    if not new_schedule:
                        return jsonify({"error": "Choose a valid clinic schedule"}), 400
                    if new_schedule["schedule_date"] < clinic_today():
                        return jsonify({"error": "Appointment date cannot be in the past"}), 400
                    requested_time = clean_field(data, "preferred_time")
                    if not requested_time and new_schedule["id"] == current["schedule_id"]:
                        requested_time = current["preferred_time"]
                    preferred_time = validate_shift_preferred_time(
                        new_schedule,
                        requested_time or new_schedule["start_time"],
                    )
                    if not new_schedule["is_available"] and (
                        new_schedule["id"] != current["schedule_id"]
                        or preferred_time != current["preferred_time"]
                        or current["status"] not in ACTIVE_APPOINTMENT_STATUSES
                    ):
                        return jsonify({
                            "error": "That appointment slot is no longer available",
                            "code": "slot_unavailable",
                        }), 409
                    updates.extend([
                        "schedule_id = %s",
                        "doctor_id = %s",
                        "preferred_date = %s",
                        "preferred_time = %s",
                    ])
                    params.extend([
                        new_schedule["id"],
                        new_schedule["doctor_id"],
                        new_schedule["schedule_date"],
                        preferred_time,
                    ])
                    if not is_admin and (
                        new_schedule["id"] != current["schedule_id"]
                        or preferred_time != current["preferred_time"]
                    ):
                        requested_status = "pending"

                if "clinic_reply" in data:
                    if not is_admin:
                        return jsonify({"error": "Clinic reply is an admin-only field"}), 403
                    updates.append("clinic_reply = %s")
                    params.append(limited_field(data, "clinic_reply", 2000))

                if requested_status:
                    updates.append("status = %s")
                    params.append(requested_status)
                    if requested_status in {"cancelled", "declined", "completed"}:
                        updates.append("retention_until = current_date + interval '12 months'")
                    else:
                        updates.append("retention_until = null")

                if not updates:
                    return jsonify({"error": "No appointment fields to update"}), 400

                updates.append("updated_at = now()")
                params.append(appointment_id)
                cursor.execute(f"""
                    update appointments
                    set {', '.join(updates)}
                    where id = %s
                    returning id
                """, tuple(params))
                row = cursor.fetchone()
                if not row:
                    return jsonify({"error": "Appointment not found"}), 404

                cursor.execute(
                    appointment_select_sql("where a.id = %s"),
                    (appointment_id,),
                )
                appointment = row_to_json(cursor.fetchone())
                if is_admin:
                    write_audit_log(cursor, "update", "appointment", appointment_id, {
                        "fields": sorted(data.keys()),
                    })
        return jsonify({"appointment": appointment})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        capacity_error = doctor_capacity_error(exc)
        if capacity_error:
            return capacity_error
        if is_unique_violation(exc):
            return jsonify({
                "error": "That appointment time is no longer available",
                "code": "slot_unavailable",
            }), 409
        logging.exception("Update appointment failed: %s", exc)
        return jsonify({"error": "Unable to update appointment"}), 500


@app.route("/api/appointments/<appointment_id>/cancel", methods=["POST"])
def cancel_appointment(appointment_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                current, error_response = verify_patient_access(
                    cursor,
                    appointment_id=appointment_id,
                )
                if error_response:
                    return error_response
                if current["status"] not in ACTIVE_APPOINTMENT_STATUSES:
                    return jsonify({"error": "This appointment can no longer be cancelled"}), 409
                cursor.execute("""
                    update appointments
                    set status = 'cancelled',
                        retention_until = current_date + interval '12 months',
                        updated_at = now()
                    where id = %s
                    returning id
                """, (appointment_id,))
                row = cursor.fetchone()
                if not row:
                    return jsonify({"error": "Appointment not found"}), 404
                cursor.execute(
                    appointment_select_sql("where a.id = %s"),
                    (appointment_id,),
                )
                appointment = row_to_json(cursor.fetchone())
        return jsonify({"appointment": appointment})
    except Exception as exc:
        logging.exception("Cancel appointment failed: %s", exc)
        return jsonify({"error": "Unable to cancel appointment"}), 500


@app.route("/api/appointments/<appointment_id>/archive", methods=["POST"])
@require_admin
def archive_appointment(appointment_id):
    data = request.get_json() or {}
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_assigned_doctor_appointment(cursor, g.admin_user, appointment_id)
                if error:
                    return error
                cursor.execute("""
                    select id, status
                    from appointments
                    where id = %s and archived_at is null
                    for update
                """, (appointment_id,))
                current = cursor.fetchone()
                if not current:
                    return jsonify({"error": "Active appointment not found"}), 404
                if current["status"] not in {"cancelled", "declined", "completed"}:
                    return jsonify({
                        "error": "Only cancelled, declined, or completed appointments can be archived",
                        "code": "appointment_not_closed",
                    }), 409

                cursor.execute("""
                    update appointments
                    set archived_at = now(),
                        archived_by = %s,
                        archive_reason = %s,
                        updated_at = now()
                    where id = %s
                    returning id
                """, (
                    g.admin_user.get("id"),
                    requested_archive_reason(data),
                    appointment_id,
                ))
                cursor.execute(
                    appointment_select_sql("where a.id = %s"),
                    (appointment_id,),
                )
                appointment = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "archive", "appointment", appointment_id, {
                    "reason": appointment["archive_reason"],
                    "status": appointment["status"],
                })
        return jsonify({"appointment": appointment})
    except Exception as exc:
        logging.exception("Archive appointment failed: %s", exc)
        return jsonify({"error": "Unable to archive appointment"}), 500


@app.route("/api/appointments/<appointment_id>/restore", methods=["POST"])
@require_admin
def restore_appointment(appointment_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                error = require_assigned_doctor_appointment(cursor, g.admin_user, appointment_id, archived=True)
                if error:
                    return error
                cursor.execute("""
                    update appointments
                    set archived_at = null,
                        archived_by = null,
                        archive_reason = null,
                        updated_at = now()
                    where id = %s and archived_at is not null
                    returning id
                """, (appointment_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Archived appointment not found"}), 404
                cursor.execute(
                    appointment_select_sql("where a.id = %s"),
                    (appointment_id,),
                )
                appointment = row_to_json(cursor.fetchone())
                write_audit_log(cursor, "restore", "appointment", appointment_id, {
                    "status": appointment["status"],
                })
        return jsonify({"appointment": appointment})
    except Exception as exc:
        logging.exception("Restore appointment failed: %s", exc)
        return jsonify({"error": "Unable to restore appointment"}), 500


@app.route("/api/appointments/<appointment_id>", methods=["DELETE"])
@require_super_admin
def delete_appointment(appointment_id):
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    select id from appointments
                    where id = %s and archived_at is not null
                    for update
                """, (appointment_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Archived appointment not found"}), 404
                cursor.execute(
                    "select storage_path from appointment_documents where appointment_id = %s",
                    (appointment_id,),
                )
                storage_paths = [row["storage_path"] for row in cursor.fetchall()]
                if storage_paths:
                    delete_stored_appointment_documents(storage_paths)
                cursor.execute(
                    "delete from appointment_documents where appointment_id = %s",
                    (appointment_id,),
                )
                cursor.execute("delete from clinic_messages where appointment_id = %s", (appointment_id,))
                deleted_messages = cursor.rowcount
                cursor.execute("update patient_encounters set appointment_id = null, updated_at = now() where appointment_id = %s", (appointment_id,))
                cursor.execute("delete from appointments where id = %s", (appointment_id,))
                write_audit_log(cursor, "delete", "appointment", appointment_id, {
                    "permanent": True,
                    "deleted_messages": deleted_messages,
                    "deleted_documents": len(storage_paths),
                })
        return jsonify({"deleted": True, "id": appointment_id})
    except Exception as exc:
        logging.exception("Delete appointment failed: %s", exc)
        return jsonify({"error": "Unable to permanently delete appointment"}), 500


@app.route("/api/privacy/retention-cleanup", methods=["GET", "POST"])
@require_super_admin
def cleanup_expired_retention_records():
    data = request.get_json(silent=True) if request.method == "POST" else None
    if request.method == "POST" and (
        not isinstance(data, dict) or data.get("confirm") is not True
        or not isinstance(data.get("preview_token"), str)
        or not re.fullmatch(r"[0-9a-f]{64}", data["preview_token"])
    ):
        return jsonify({"error": "Review the cleanup preview and explicitly confirm first.", "code": "cleanup_confirmation_required"}), 400
    secret = access_code_pepper()
    if not secret:
        return jsonify({"error": "Retention preview is unavailable", "code": "cleanup_unavailable"}), 503
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                batch = read_batch(cursor, lock=request.method == "POST")
                if request.method == "GET":
                    return jsonify(preview_result(batch, secret))
                if not hmac.compare_digest(data["preview_token"], preview_token(batch, secret)):
                    return jsonify({"error": "Eligible records changed. Review a fresh preview before cleanup.", "code": "cleanup_preview_changed"}), 409
                result = clean_batch(cursor, batch, delete_stored_appointment_documents)
                if any(result.values()):
                    write_audit_log(cursor, "retention_cleanup", "privacy", None, result)
        return jsonify({**result, "scope": "booking_details_only", "clinical_records_retained": True})
    except Exception:
        logging.exception("Retention cleanup failed")
        return jsonify({"error": "Unable to run retention cleanup"}), 500


@app.route("/api/clinic-messages", methods=["GET"])
def list_clinic_messages():
    appointment_id = request.args.get("appointment_id")
    is_admin = request.headers.get("Authorization", "").startswith("Bearer ")
    if is_admin:
        admin_user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
    elif not appointment_id:
        return jsonify({"error": "Appointment ID is required"}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                if is_admin and appointment_id:
                    doctor_error = require_assigned_doctor_appointment(
                        cursor, admin_user, appointment_id
                    )
                    if doctor_error:
                        return doctor_error
                if not is_admin:
                    _, error_response = verify_patient_access(
                        cursor,
                        appointment_id=appointment_id,
                    )
                    if error_response:
                        return error_response
                if appointment_id:
                    cursor.execute("""
                        select m.id, m.appointment_id, m.sender, m.message, m.created_at
                        from clinic_messages m
                        join appointments a on a.id = m.appointment_id
                        where m.appointment_id = %s
                          and a.archived_at is null
                        order by m.created_at asc
                    """, (appointment_id,))
                else:
                    doctor_id = assigned_doctor_id(admin_user)
                    if admin_user.get("clinic_role") == "doctor" and not doctor_id:
                        return jsonify({
                            "error": "Your staff account is not linked to a doctor profile",
                            "code": "doctor_profile_required",
                        }), 403
                    cursor.execute("""
                        select m.id, m.appointment_id, m.sender, m.message, m.created_at
                        from clinic_messages m
                        join appointments a on a.id = m.appointment_id
                        where a.archived_at is null
                          and (%s is null or a.doctor_id = %s)
                        order by m.created_at desc
                        limit 100
                    """, (doctor_id, doctor_id))
                messages = rows_to_json(cursor.fetchall())
        return jsonify({"messages": messages})
    except Exception as exc:
        logging.exception("List clinic messages failed: %s", exc)
        return jsonify({"error": "Unable to load clinic messages"}), 500


@app.route("/api/clinic-messages", methods=["POST"])
def create_clinic_message():
    data = request.get_json() or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Message details must be an object"}), 400
    if not isinstance(data.get("message", ""), str):
        return jsonify({"error": "Message must be text"}), 400
    message = data.get("message", "").strip()
    sender = str(data.get("sender", "user")).strip().lower()

    if not message:
        return jsonify({"error": "Message is required"}), 400
    if sender not in {"user", "clinic"}:
        return jsonify({"error": "Sender must be either user or clinic"}), 400
    appointment_id = data.get("appointment_id")
    if not isinstance(appointment_id, str) or not appointment_id.strip():
        return jsonify({"error": "Appointment ID is required"}), 400
    appointment_id = appointment_id.strip()
    if sender == "clinic":
        admin_user, error_response = authenticate_admin_request()
        if error_response:
            return error_response
        g.admin_user = admin_user
    if len(message) > 2000:
        return jsonify({"error": "Message must be 2000 characters or fewer"}), 400

    receipt = None
    request_key = request.headers.get("Idempotency-Key", "")
    if request_key:
        if sender != "clinic":
            return jsonify({"error": "Reply request keys are for authenticated clinic replies only"}), 400
        if not clinic_reply_idempotency_enabled():
            return jsonify({"error": "Clinic reply retry protection is not enabled", "code": "clinic_reply_retry_unavailable"}), 503
        try:
            receipt = prepare_reply_receipt(request_key, admin_user.get("id"), {
                "appointment_id": appointment_id, "message": message,
            }, access_code_pepper())
        except ReplyRetryError as exc:
            return jsonify({"error": str(exc), "code": exc.code}), exc.status
        except RuntimeError:
            return jsonify({"error": "Clinic reply retry protection is not configured", "code": "clinic_reply_retry_unavailable"}), 503

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                previous = find_reply_receipt(cursor, receipt) if receipt else None
                if sender == "user":
                    appointment, error_response = verify_patient_access(
                        cursor,
                        appointment_id=appointment_id,
                    )
                    if error_response:
                        return error_response
                else:
                    doctor_error = require_assigned_doctor_appointment(
                        cursor, admin_user, appointment_id, lock=True
                    )
                    if doctor_error:
                        return doctor_error
                    cursor.execute("""
                        select 1 from appointments
                        where id = %s and archived_at is null
                        for update
                    """, (appointment_id,))
                    if not cursor.fetchone():
                        return jsonify({"error": "Active appointment not found"}), 404
                if previous:
                    if str(previous["appointment_id"]) != appointment_id:
                        raise ReplyRetryError("The original reply does not match this appointment", "clinic_reply_key_conflict")
                    cursor.execute("""select id, appointment_id, sender, message, created_at
                        from clinic_messages where id=%s and appointment_id=%s and sender='clinic'
                        for share""", (previous["message_id"], appointment_id))
                    saved = cursor.fetchone()
                    if not saved:
                        raise ReplyRetryError("The original reply is no longer available. Verify the conversation with the clinic.", "clinic_reply_gone", 410)
                    return jsonify({"message": row_to_json(saved), "retry_protected": True, "replayed": True}), 200
                cursor.execute("""
                    insert into clinic_messages (
                        appointment_id, sender, message, created_at
                    )
                    values (%s, %s, %s, clock_timestamp())
                    returning id, appointment_id, sender, message, created_at
                """, (
                    appointment_id,
                    sender,
                    message,
                ))
                saved_message = row_to_json(cursor.fetchone())
                if sender == "clinic":
                    # Message and summary commit together under the appointment lock.
                    cursor.execute("""
                        update appointments set clinic_reply = %s, updated_at = now()
                        where id = %s and archived_at is null
                    """, (message, appointment_id))
                    write_audit_log(cursor, "reply", "appointment", appointment_id, {
                        "message_id": saved_message["id"],
                    })
                    if receipt:
                        save_reply_receipt(cursor, receipt, appointment_id, saved_message["id"])

        result = {"message": saved_message}
        if receipt:
            result.update(retry_protected=True, replayed=False)
        return jsonify(result), 201
    except ReplyRetryError as exc:
        return jsonify({"error": str(exc), "code": exc.code}), exc.status
    except Exception as exc:
        logging.exception("Create clinic message failed: %s", exc)
        return jsonify({"error": "Unable to send clinic message"}), 500


@app.route("/api/clinic-messages/receipt", methods=["GET"])
@require_admin
def clinic_message_receipt():
    """Read-only recovery: an absent receipt never authorizes a new write."""
    if not clinic_reply_idempotency_enabled():
        return jsonify({"error": "Clinic reply retry protection is not enabled", "code": "clinic_reply_retry_unavailable"}), 503
    limited = enforce_rate_limit("clinic_reply_receipt", 60, 60)
    if limited is not None:
        return limited
    try:
        receipt = prepare_reply_receipt(request.headers.get("Idempotency-Key", ""), g.admin_user.get("id"))
        with get_connection() as connection:
            with connection.cursor() as cursor:
                previous = find_reply_receipt(cursor, receipt)
                if not previous:
                    return jsonify({"reply_receipt": {"status": "not_confirmed"}})
                appointment_id = str(previous["appointment_id"])
                doctor_error = require_assigned_doctor_appointment(cursor, g.admin_user, appointment_id)
                if doctor_error:
                    return doctor_error
                cursor.execute("select 1 from appointments where id=%s and archived_at is null for share", (appointment_id,))
                if not cursor.fetchone():
                    return jsonify({"error": "Active appointment not found"}), 404
                cursor.execute("select id from clinic_messages where id=%s and appointment_id=%s and sender='clinic' for share", (previous["message_id"], appointment_id))
                if not cursor.fetchone():
                    raise ReplyRetryError("The original reply is no longer available. Verify the conversation with the clinic.", "clinic_reply_gone", 410)
                return jsonify({"reply_receipt": {
                    "status": "saved", "appointment_id": appointment_id,
                    "message_id": str(previous["message_id"]),
                }})
    except ReplyRetryError as exc:
        return jsonify({"error": str(exc), "code": exc.code}), exc.status
    except Exception:
        logging.error("Clinic reply receipt lookup unavailable")
        return jsonify({"error": "Unable to verify the earlier reply. Do not resend it yet."}), 503


APPOINTMENT_DOCUMENT_BUCKET = "appointment-documents"
APPOINTMENT_DOCUMENT_TYPES = {
    "hmo_card_front": "HMO card front",
    "hmo_card_back": "HMO card back",
    "company_id": "Company ID",
    "doctor_referral": "Doctor referral/request",
}
APPOINTMENT_DOCUMENT_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}
MAX_APPOINTMENT_DOCUMENT_SIZE = 10 * 1024 * 1024


def storage_headers(service_key, content_type="application/json"):
    headers = {
        "apikey": service_key,
        "Content-Type": content_type,
    }
    if not service_key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {service_key}"
    return headers


def delete_stored_appointment_documents(storage_paths):
    if not storage_paths:
        return
    supabase_url, service_key = supabase_storage_config()
    if not supabase_url or not service_key:
        raise RuntimeError("Private appointment document storage is not configured")
    response = requests.delete(
        f"{supabase_url}/storage/v1/object/{APPOINTMENT_DOCUMENT_BUCKET}",
        headers=storage_headers(service_key),
        json={"prefixes": storage_paths},
        timeout=20,
    )
    if response.status_code not in {200, 204}:
        raise RuntimeError("Unable to remove expired appointment documents")


def signed_document_url(storage_path):
    supabase_url, service_key = supabase_storage_config()
    if not supabase_url or not service_key:
        raise RuntimeError("Private appointment document storage is not configured")
    encoded_path = quote(storage_path, safe="/")
    response = requests.post(
        f"{supabase_url}/storage/v1/object/sign/{APPOINTMENT_DOCUMENT_BUCKET}/{encoded_path}",
        headers=storage_headers(service_key),
        json={"expiresIn": 600},
        timeout=12,
    )
    if response.status_code not in {200, 201}:
        raise RuntimeError("Unable to authorize appointment document access")
    signed_path = response.json().get("signedURL") or response.json().get("signedUrl")
    if not signed_path:
        raise RuntimeError("Unable to authorize appointment document access")
    if signed_path.startswith("http"):
        return signed_path
    return f"{supabase_url}/storage/v1{signed_path}"


def authorize_appointment_document_access(cursor, appointment_id):
    is_admin = request.headers.get("Authorization", "").startswith("Bearer ")
    if is_admin:
        admin_user, error_response = authenticate_admin_request()
        if error_response:
            return None, error_response
        doctor_error = require_assigned_doctor_appointment(
            cursor, admin_user, appointment_id
        )
        if doctor_error:
            return None, doctor_error
        return admin_user, None

    _, error_response = verify_patient_access(cursor, appointment_id=appointment_id)
    if error_response:
        return None, error_response
    return None, None


@app.route("/api/appointment-documents", methods=["GET"])
def list_appointment_documents():
    appointment_id = request.args.get("appointment_id")
    is_admin = request.headers.get("Authorization", "").startswith("Bearer ")
    if not is_admin and not appointment_id:
        return jsonify({"error": "Appointment ID is required"}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                admin_user = None
                if appointment_id:
                    admin_user, error_response = authorize_appointment_document_access(
                        cursor, appointment_id
                    )
                    if error_response:
                        return error_response
                    filters = ["ad.appointment_id = %s", "a.archived_at is null"]
                    params = [appointment_id]
                else:
                    admin_user, error_response = authenticate_admin_request()
                    if error_response:
                        return error_response
                    filters = ["a.archived_at is null"]
                    params = []
                    if admin_user.get("clinic_role") == "doctor":
                        doctor_id = assigned_doctor_id(admin_user)
                        if not doctor_id:
                            return jsonify({
                                "error": "Your staff account is not linked to a doctor profile",
                                "code": "doctor_profile_required",
                            }), 403
                        filters.append("a.doctor_id = %s")
                        params.append(doctor_id)

                cursor.execute(f"""
                    select ad.id, ad.appointment_id, ad.document_type,
                           ad.original_name, ad.mime_type, ad.file_size,
                           ad.storage_path, ad.created_at
                    from appointment_documents ad
                    join appointments a on a.id = ad.appointment_id
                    where {' and '.join(filters)}
                    order by ad.created_at asc
                    limit 200
                """, tuple(params))
                documents = rows_to_json(cursor.fetchall())

        for document in documents:
            document["label"] = APPOINTMENT_DOCUMENT_TYPES.get(
                document["document_type"], "Supporting document"
            )
            document["signed_url"] = signed_document_url(document.pop("storage_path"))
        return jsonify({"documents": documents})
    except RuntimeError as exc:
        return jsonify({"error": str(exc), "code": "document_storage_unavailable"}), 503
    except Exception as exc:
        logging.exception("List appointment documents failed: %s", exc)
        return jsonify({"error": "Unable to load appointment documents"}), 500


@app.route("/api/appointments/<appointment_id>/documents", methods=["POST"])
@rate_limited("appointment_upload", 10, 600)
def upload_appointment_document(appointment_id):
    document_type = str(request.form.get("document_type", "")).strip()
    uploaded_file = request.files.get("file")
    if document_type not in APPOINTMENT_DOCUMENT_TYPES:
        return jsonify({"error": "Choose a valid appointment document type"}), 400
    if not uploaded_file or not uploaded_file.filename:
        return jsonify({"error": "Choose a file to upload"}), 400
    mime_type = (uploaded_file.mimetype or "").lower()
    extension = APPOINTMENT_DOCUMENT_MIME_TYPES.get(mime_type)
    if not extension:
        return jsonify({
            "error": "Upload a JPG, PNG, WebP, or PDF file"
        }), 400
    file_bytes = uploaded_file.stream.read(MAX_APPOINTMENT_DOCUMENT_SIZE + 1)
    if len(file_bytes) > MAX_APPOINTMENT_DOCUMENT_SIZE:
        return jsonify({"error": "Each document must be 10 MB or smaller"}), 413
    if not file_bytes:
        return jsonify({"error": "The selected file is empty"}), 400

    supabase_url, service_key = supabase_storage_config()
    if not supabase_url or not service_key:
        return jsonify({
            "error": "Private appointment document storage is not configured",
            "code": "document_storage_unavailable",
        }), 503

    storage_path = f"{appointment_id}/{secrets.token_hex(20)}{extension}"
    encoded_path = quote(storage_path, safe="/")
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                _, error_response = authorize_appointment_document_access(
                    cursor, appointment_id
                )
                if error_response:
                    return error_response
                if document_type in {"hmo_card_front", "hmo_card_back"}:
                    cursor.execute("""
                        select payment_type from appointments
                        where id = %s and archived_at is null
                    """, (appointment_id,))
                    appointment = cursor.fetchone()
                    if not appointment:
                        return jsonify({"error": "Appointment not found"}), 404
                    if appointment["payment_type"] != "hmo":
                        return jsonify({
                            "error": "HMO card documents require an HMO appointment"
                        }), 400
                cursor.execute("""
                    select 1 from appointment_documents
                    where appointment_id = %s and document_type = %s
                """, (appointment_id, document_type))
                if cursor.fetchone():
                    return jsonify({
                        "error": "This document has already been uploaded"
                    }), 409

                storage_response = requests.post(
                    f"{supabase_url}/storage/v1/object/{APPOINTMENT_DOCUMENT_BUCKET}/{encoded_path}",
                    headers={
                        **storage_headers(service_key, mime_type),
                        "x-upsert": "false",
                    },
                    data=file_bytes,
                    timeout=30,
                )
                if storage_response.status_code not in {200, 201}:
                    logging.error("Supabase document upload failed: %s", storage_response.text)
                    return jsonify({"error": "Unable to store the appointment document"}), 502

                try:
                    cursor.execute("""
                        insert into appointment_documents (
                            appointment_id, document_type, storage_path,
                            original_name, mime_type, file_size
                        ) values (%s, %s, %s, %s, %s, %s)
                        returning id, appointment_id, document_type,
                                  original_name, mime_type, file_size, created_at
                    """, (
                        appointment_id,
                        document_type,
                        storage_path,
                        uploaded_file.filename[:255],
                        mime_type,
                        len(file_bytes),
                    ))
                    document = row_to_json(cursor.fetchone())
                except Exception:
                    requests.delete(
                        f"{supabase_url}/storage/v1/object/{APPOINTMENT_DOCUMENT_BUCKET}/{encoded_path}",
                        headers=storage_headers(service_key),
                        timeout=12,
                    )
                    raise

        document["label"] = APPOINTMENT_DOCUMENT_TYPES[document_type]
        document["signed_url"] = signed_document_url(storage_path)
        return jsonify({"document": document}), 201
    except Exception as exc:
        logging.exception("Upload appointment document failed: %s", exc)
        return jsonify({"error": "Unable to upload the appointment document"}), 500


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({"error": "Each document must be 10 MB or smaller"}), 413


def scope_invitation(language):
    return pick(language,
        "Ask me about orthopedic symptoms, such as knee pain or a muscle strain.",
        "Tanungin mo ako tungkol sa orthopedia, gaya ng masakit na tuhod o napilay na bukong-bukong.",
    )


def focus_question(language, source, parts):
    labels = [FILIPINO_BODY_PART_LABELS.get(part, part) if language == "filipino" else part
              for part in parts if part not in {"bone", "muscle", "joint"}]
    context = {**reset_conversation_state(language, source),
               "original_message": str(source.get("original_message", ""))[:2000],
               "affected_body_parts": parts, "focus_required": True}
    if type(source.get("focus_clarifications")) is int and source["focus_clarifications"] == 1:
        context["focus_clarifications"] = 1
    if source.get('scope_focus') is True:
        context['scope_focus'] = True
    return {
        "reply": SCOPE_COPY[language] if source.get('scope_focus') is True else pick(language,
            "I heard different details for more than one body part. Describe one concern first, including its body part, symptom, intensity and when it started, so I do not mix them.",
            "May magkakaibang detalye para sa higit sa isang bahagi ng katawan. Ilarawan muna ang isang concern: bahagi ng katawan, sintomas, tindi at kailan nagsimula, para hindi ko mapaghalo ang mga ito."),
        "state": context, "chips": labels,
    }


def reference_question(language, source, parts, advance=False):
    fresh = reset_conversation_state(language, source)
    if advance and type(source.get('reference_clarifications')) is int and source['reference_clarifications'] == 1:
        return {'reply': REFERENCE_UNABLE[language], 'state': fresh, 'chips': []}
    context = {**fresh, 'original_message': ' '.join(parts), 'affected_body_parts': parts, 'reference_required': True}
    if advance or (type(source.get('reference_clarifications')) is int and source['reference_clarifications'] == 1):
        context['reference_clarifications'] = 1
    chips = []
    if len(parts) == 1:
        label = FILIPINO_BODY_PART_LABELS.get(parts[0], parts[0]) if language == 'filipino' else parts[0]
        chips = [f'Kaliwang {label}', f'Kanang {label}'] if language == 'filipino' else [f'Left {label}', f'Right {label}']
    return {'reply': REFERENCE_COPY[language], 'state': context, 'chips': chips}


def completed_followup(topic, language, context, references=()):
    screen = context.get("safety_screened")
    outcome = context.get("safety_outcome")
    if screen in SAFETY_SCREEN_COPY:
        if outcome in {"urgent", "uncertain"}:
            return safety_screen_result(screen, language, context, uncertain=outcome == "uncertain")
        if outcome != "clear":
            return safety_question(screen, language, context)
    for reference in references:
        parts = mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(reference))
        side = laterality(reference)
        if (len(parts) != 1 or parts != context.get("affected_body_parts")
                or (side and side != context.get("side"))):
            return {"reply": reference_mismatch_reply(language), "state": {**context, "stage": "GUIDANCE"},
                    "chips": next_step_chips(language)}
    uncertain = (context.get("severity_uncertain") or context.get("duration_uncertain")
                 or not context.get("severity") or not context.get("duration"))
    original = context.get("original_message", "")
    care = mediguide_nlp.guidance_for(context["care_category"], language,
                                    context["affected_body_parts"], original)
    conservative = region_care(context['care_category'], context['affected_body_parts'], language)
    urgency = mediguide_nlp.determine_urgency(context["care_category"], original,
                                           context.get("severity", "severe"))
    body = ", ".join(FILIPINO_BODY_PART_LABELS.get(part, part) if language == "filipino" else part
                     for part in context["affected_body_parts"])
    summary = known_detail_summary(context, language) if not uncertain else ""
    prefix = f'<p class="chat-followup-context">{summary.strip()}</p>' if summary else ""
    return {"reply": prefix + followup_reply(topic, language, body, care,
                                    CHAT_PRIORITY_COPY["backend"][urgency][language]["message"], uncertain,
                                    conservative[-1] if conservative else None),
            "state": {**context, "stage": "GUIDANCE"},
            "chips": next_step_chips(language, {**context, "stage": "GUIDANCE"}, topic)}


def process_message(message, state):
    source = state if isinstance(state, dict) else {}
    return keep_area_reports(keep_area_flow(_process_message_turn(message, source), source), source)


def _process_message_turn(message, state):
    source = state if isinstance(state, dict) else {}
    preference = requested_language(message)
    if preference:
        source = {**source, "preferred_language": preference}
    language = language_for(message, source)
    report = report_scope(message)
    sample_warning = report and report['clarify'] and mediguide_nlp.check_emergency(affirmed_text(message)) == 'EMERGENCY'
    if report:
        message = report['text']
    education = None if report and report['clarify'] else educational_request(message)
    if education and education['facts']:
        result = process_message(education['facts'], source)
        if result.get('is_emergency') or result.get('is_urgent') or result['state']['stage'] == 'ASK_SAFETY':
            return result
        return {**result, 'reply': result['reply'] + educational_reply(education['topics'], result['state']['language'])}
    educational_warning = education and mediguide_nlp.check_emergency(affirmed_text(message)) == 'EMERGENCY'
    if education:
        message = ''
    boundary = None if (report and report['clarify']) or education else boundary_request(message)
    clean = affirmed_text(message)
    topic = followup_intent(message)
    request_parts = followup_request(message)
    resolved = resolution_intent(request_parts["facts"] if request_parts and request_parts["facts"] else message) if len(message) <= 2000 else None
    qualified = qualified_resolution(message)
    historical = historical_resolution(message)
    trend = trend_request(request_parts["facts"] if request_parts and request_parts["facts"] else message) if len(message) <= 2000 else None
    recurrence = compound_recurrence_request(message) or recurrence_request(message)
    if request_parts and not request_parts["facts"]:
        topic = request_parts["topic"]
    mixed_topic = None
    previous = source.get("original_message", source.get("originalMessage", ""))
    previous = previous[:2000] if isinstance(previous, str) else ""
    scoped = scoped_concern(message, mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(previous)))
    reference = partial_reference(message)
    combined = f"{previous} {clean}"
    retain_warning_context = (source.get("stage") not in {None, "ASK_SYMPTOMS", "GUIDANCE"}
                              or ((request_parts or resolved or qualified or historical or trend or recurrence or scoped or reference or boundary) and source.get("stage") == "GUIDANCE"))
    breathing = breathing_warning(message)
    if breathing == 'emergency':
        return {'reply': CHAT_EMERGENCY_COPY['saddle_control'][language],
                'state': reset_conversation_state(language, source), 'chips': [], 'is_emergency': True}
    warning = mediguide_nlp.check_emergency(clean)
    if not warning and retain_warning_context:
        warning = mediguide_nlp.check_emergency(combined)
    if warning:
        # Safety is evaluated before greetings, booking intents, and every follow-up.
        if general_emergency(combined):
            return {
                "reply": pick(language,
                    "This may be a medical emergency. Call 911 or seek emergency care now. Do not wait for a clinic appointment or drive yourself. Ask someone nearby to help.",
                    "Maaaring medical emergency ito. Tumawag sa 911 o humingi agad ng emergency care. Huwag maghintay ng clinic appointment o magmaneho. Humingi ng tulong sa taong malapit sa iyo."),
                "state": reset_conversation_state(language, source),
                "chips": [], "is_emergency": True,
            }
        if warning == "EMERGENCY" and (saddle_emergency(combined) or not injury_context(combined if retain_warning_context else clean)):
            return {
                "reply": CHAT_EMERGENCY_COPY["saddle_control"][language],
                "state": reset_conversation_state(language, source),
                "chips": [], "is_emergency": True,
            }
        response = _process_message_legacy(combined, {**source, "language": language}, safety_only=True)
        response["is_emergency"] = warning in {"EMERGENCY", "MENTAL_HEALTH_CRISIS"}
        response["is_urgent"] = warning == "URGENT"
        return response

    leg_warning_result = leg_warning(message, previous)
    if leg_warning_result:
        if leg_warning_result['outcome'] == 'emergency':
            return {'reply': CHAT_EMERGENCY_COPY['saddle_control'][language],
                    'state': reset_conversation_state(language, source), 'chips': [], 'is_emergency': True}
        context, _ = prepare_state(leg_warning_result['text'], {}, mediguide_nlp, detect_severity, detect_duration)
        context['language'] = language
        if source.get('preferred_language') in {'english', 'filipino'}:
            context['preferred_language'] = source['preferred_language']
        return safety_screen_result('leg_swelling', language, context, uncertain=leg_warning_result['outcome'] == 'uncertain')

    if breathing:
        return safety_screen_result('breathing', language, {
            **reset_conversation_state(language, source), 'original_message': str(message)[:2000],
        })
    if boundary and boundary['facts']:
        result = process_message(boundary['facts'], source)
        if result.get('is_emergency') or result.get('is_urgent') or result['state']['stage'] == 'ASK_SAFETY':
            return result
        return {**result, 'reply': boundary_reply(boundary['kinds'], result['state']['language']) + result['reply']}
    if (report and report['clarify']) or education or boundary:
        context, _ = prepare_state('', source, mediguide_nlp, detect_severity, detect_duration)
        context['language'] = language
        screen = context.get('safety_screen', context.get('safety_screened'))
        if screen in SAFETY_SCREEN_COPY:
            if context.get('safety_outcome') in {'urgent', 'uncertain'}:
                return safety_screen_result(screen, language, context, uncertain=context['safety_outcome'] == 'uncertain')
            if context.get('safety_screen'):
                return safety_question(screen, language, context)
        for field in ('reference_required', 'focus_required', 'scope_focus'):
            if source.get(field) is True:
                context[field] = True
        for field in ('reference_clarifications', 'focus_clarifications'):
            if type(source.get(field)) is int and 0 <= source[field] <= 1:
                context[field] = source[field]
        explanation = (boundary_reply(boundary['kinds'], language, context) if boundary else
                       educational_reply(education['topics'], language) if education else REPORT_COPY[language])
        return {'reply': explanation + (REPORT_CONDITIONAL[language] if sample_warning or educational_warning else ''), 'state': context, 'chips': []}
    if reference or (scoped and source.get('focus_required') is not True):
        context, _ = prepare_state('', source, mediguide_nlp, detect_severity, detect_duration)
        context['language'] = language
        screen = context.get('safety_screen', context.get('safety_screened'))
        if screen in SAFETY_SCREEN_COPY:
            if context.get('safety_outcome') in {'urgent', 'uncertain'}:
                return safety_screen_result(screen, language, context, uncertain=context['safety_outcome'] == 'uncertain')
            if context.get('safety_screen'):
                return safety_question(screen, language, context)
        if reference:
            current = mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(clean))
            old = mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(previous))
            return reference_question(language, source, reference_hints(current, old), source.get('reference_required') is True)
        # Locations only: separate clauses' scores, onset and symptoms must be restated.
        result = focus_question(language, {**source, 'scope_focus': True, 'original_message': ' '.join(scoped)}, scoped)
        reports = capture_area_reports(message, source)
        if reports:
            result['state']['area_reports'] = reports
            result['reply'] = AREA_REPORT_CHOICE[language]
        return result
    if source.get('reference_required') is True and (resolved or qualified or historical or trend or recurrence):
        named = mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(clean))
        specific = [part for part in named if part not in {'bone', 'muscle', 'joint'}]
        if len(specific) == 1 and laterality(message) and not has_separate_details(message):
            return process_message(message, reset_conversation_state(language, source))
        old = mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(previous))
        return reference_question(language, source, reference_hints(named, old), True)
    if resolved or qualified or historical or trend or recurrence:
        context, result = prepare_state("", source, mediguide_nlp, detect_severity, detect_duration)
        context["language"] = language
        trend_scope = False
        if trend:
            parts = context.get("affected_body_parts", [])
            references = ([trend["reference"]] if trend["reference"] else []) + list(request_parts.get("references", ()) if request_parts else ())
            trend_scope = bool(result and len(parts) == 1 and parts[0] not in {"bone", "muscle", "joint"})
            for reference in references:
                named_parts = mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(reference))
                side = laterality(reference)
                trend_scope = trend_scope and named_parts == parts and (not side or side == context.get("side"))
        screen = context.get("safety_screen", context.get("safety_screened"))
        if screen in SAFETY_SCREEN_COPY:
            outcome = context.get("safety_outcome")
            if outcome in {"urgent", "uncertain"}:
                return safety_screen_result(screen, language, context, uncertain=outcome == "uncertain")
            if context.get("safety_screen") or outcome != "clear":
                if trend_scope:
                    context = current_trend_details(context, trend["score"], detect_severity)
                return safety_question(screen, language, context)
        needed_screen = safety_screen_for(context)
        if needed_screen:
            if trend_scope:
                context = current_trend_details(context, trend["score"], detect_severity)
            return safety_question(needed_screen, language, context)
        if recurrence:
            parts = context.get('affected_body_parts', [])
            implicit = not recurrence['body'] and result and len(parts) == 1 and parts[0] not in {'bone', 'muscle', 'joint'}
            body = recurrence['body'] or (' '.join(filter(None, [context.get('side'), parts[0]])) if implicit else '')
            # Fresh episode: no previous score, onset, symptoms or negative safety screen.
            symptom = '' if recurrence.get('denied') else recurrence.get('symptom', '')
            return process_message(f"{body} pain {symptom} {recurrence['details']}".strip(), reset_conversation_state(language, source))
        if historical:
            if historical['remaining']:
                return process_message(historical['remaining'], reset_conversation_state(language, source))
            return {'reply': historical_reply(language), 'state': reset_conversation_state(language, source),
                    'chips': pick(language, ['Describe new symptoms', 'Clinic info'], ['Bagong sintomas', 'Impormasyon ng klinika'])}
        if trend:
            if not trend_scope:
                return {"reply": reference_mismatch_reply(language),
                        "state": context if result else reset_conversation_state(language, source), "chips": next_step_chips(language)}
            repeating = source.get("stage") == "ASK_SEVERITY" and not trend["score"]
            context = current_trend_details(context, trend["score"], detect_severity, repeating)
            if trend["direction"] == "worsening" and context.get("safety_outcome") == "clear":
                context.pop("safety_screened", None)
                context.pop("safety_outcome", None)
            context["stage"] = "ASK_SEVERITY" if repeating else "ASK_SYMPTOMS"
            # Reuse normal detail/safety routing without treating now/ngayon as a new onset.
            answer = trend["score"] or ""
            if request_parts:
                answer = f"{answer} {request_parts['question']}".strip()
            return process_message(answer, context)
        normalized = mediguide_nlp.normalize_assessment(affirmed_text(context.get("original_message", "")))
        if qualified:
            current = mediguide_nlp.normalize_assessment(affirmed_text(qualified["remaining"]))
            old_parts = [part for part in context.get("affected_body_parts", []) if part not in {"bone", "muscle", "joint"}]
            remaining = remaining_statement(qualified["remaining"], current, old_parts, mediguide_nlp.extract_body_parts(current))
            if not remaining:
                return {"reply": resolution_reply(language, True),
                        "state": reset_conversation_state(language, source), "chips": next_step_chips(language)}
            # Recollect current details, never reuse the resolved complaint's score or onset.
            return process_message(remaining, reset_conversation_state(language, source))
        partial = not result or partial_resolution(resolved, normalized, len(context.get("affected_body_parts", [])))
        return {"reply": resolution_reply(language, partial),
                "state": reset_conversation_state(language, source), "chips": next_step_chips(language)}

    if request_parts and request_parts["facts"]:
        facts = request_parts["facts"]
        normalized_facts = mediguide_nlp.normalize_assessment(affirmed_text(facts))
        short_answer = facts.strip().casefold()
        pending_answer = (
            short_pain_score(facts, source.get("stage")) is not None
            or score_ambiguity(facts, source.get("stage")) is not None
            or score_statement(facts, source.get("stage")) is not None
            or duration_reply(facts, source.get("stage"), detect_duration) is not None
        ) or (source.get("stage") in {"ASK_SEVERITY", "ASK_DURATION"} and UNCERTAIN_ANSWER.search(short_answer))
        has_update = bool(
            mediguide_nlp.has_orthopedic_signal(normalized_facts)
            or mediguide_nlp.extract_body_parts(normalized_facts)
            or detect_severity(facts) or detect_duration(facts) != "unknown"
            or denied_onset(facts) or laterality(facts)
            or retract_symptoms(previous, facts) != previous
            or pending_answer
            or (source.get("stage") == "ASK_SAFETY" and safety_answer(facts) is not None)
        )
        if has_update:
            # Safety used the whole input above; only facts update the assessment.
            mixed_topic = request_parts["topic"]
            message = facts
            clean = affirmed_text(facts)
            topic = None

    if (topic or preference) and source.get("stage") == "GUIDANCE":
        context, result = prepare_state("", source, mediguide_nlp, detect_severity, detect_duration)
        context["language"] = language
        if result and context.get("affected_body_parts"):
            screen = context.get("safety_screened")
            outcome = context.get("safety_outcome")
            if screen in SAFETY_SCREEN_COPY:
                if outcome in {"urgent", "uncertain"}:
                    return safety_screen_result(screen, language, context, uncertain=outcome == "uncertain")
                if outcome != "clear" and topic:
                    return safety_question(screen, language, context)
        if topic and result and context.get("affected_body_parts"):
            return completed_followup(topic, language, context, request_parts.get("references", ()))

    if request_parts and not request_parts["facts"]:
        message = ""
        clean = ""

    if is_reset(message) or is_navigation(message) or is_appointment_request(message) or is_goodbye(message):
        return _process_message_legacy(message, source)
    normalized_clean = mediguide_nlp.normalize_assessment(clean)
    if (is_greeting(message)
            and source.get("stage") in {None, "ASK_SYMPTOMS"}
            and not mediguide_nlp.has_orthopedic_signal(normalized_clean)):
        return _process_message_legacy(message, source)

    location = location_reference_turn(message, source)
    if location and location['kind'] == 'hold':
        screen = source.get('safety_screen', source.get('safety_screened'))
        if screen in SAFETY_SCREEN_COPY:
            context, _ = prepare_state('', source, mediguide_nlp, detect_severity, detect_duration)
            context['language'] = language
            if context.get('safety_outcome') in ('urgent', 'uncertain'):
                return safety_screen_result(screen, language, context, uncertain=context['safety_outcome'] == 'uncertain')
            return safety_question(screen, language, context)
    elif location:
        fresh = reset_conversation_state(language, {**source, 'preferred_language': language} if preference else source)
        preview = process_message(location['candidate'] if location['kind'] == 'clarify' else location['pending']['candidate'], fresh)
        if preview.get('is_emergency') or preview.get('is_urgent') or preview['state']['stage'] == 'ASK_SAFETY':
            return preview
        if location['kind'] == 'clarify':
            return reference_question(language, fresh, location['parts'])
        if location['kind'] == 'moved':
            return preview
        if location['kind'] == 'both':
            reports = location_reference_reports(location['pending'], preview['state'])
            return ({**preview, 'state': {**preview['state'], 'area_reports': reports}} if reports else
                    {'reply': location_reference_unable(language), 'state': fresh, 'chips': []})
        if location['kind'] == 'unable':
            return {'reply': location_reference_unable(language), 'state': fresh, 'chips': []}
        question = location_reference_question(location['pending'], language)
        return {'reply': question['text'], 'state': {**fresh, 'affected_body_parts': question['parts'], 'location_reference': location['pending']},
                'chips': question['chips']}

    report_turn = area_report_turn(message, source)
    if report_turn and report_turn['kind'] == 'hold':
        if source.get('safety_screen') in SAFETY_SCREEN_COPY:
            return safety_question(source['safety_screen'], language, source)
        report_turn = None
    if report_turn:
        fresh = reset_conversation_state(language, source)
        if report_turn['reports']:
            fresh['area_reports'] = report_turn['reports']
        return process_message(report_turn['text'], fresh)

    # A language-only request is not an answer to the pending assessment question.
    area = multi_area_turn(message, source, language)
    if area and area['kind'] == 'hold':
        if source.get('safety_screen') in SAFETY_SCREEN_COPY:
            return safety_question(source['safety_screen'], language, source)
        area = None
    if area:
        fresh = reset_conversation_state(language, source)
        if area['flow']:
            fresh['area_flow'] = area['flow']
        if area['kind'] == 'assess':
            return process_message(area['text'], fresh)
        parts = sorted(area['flow']['parts']) if area['flow'] and area['flow']['phase'] == 'choose' else []
        return {'reply': area['text'], 'state': {**fresh, 'affected_body_parts': parts}, 'chips': area['chips']}

    state_message = "" if preference else message
    current_parts = mediguide_nlp.extract_body_parts(normalized_clean)
    old_parts = mediguide_nlp.extract_body_parts(mediguide_nlp.normalize_assessment(previous))
    specific_current = [part for part in current_parts if part not in {"bone", "muscle", "joint"}]
    specific_old = [part for part in old_parts if part not in {"bone", "muscle", "joint"}]
    if source.get('reference_required') is True:
        if not preference and len(specific_current) == 1 and laterality(message) and not has_separate_details(message):
            return process_message(message, reset_conversation_state(language, source))
        return reference_question(language, source, reference_hints(current_parts, old_parts), not preference)
    if source.get("focus_required") is True and (len(specific_old) > 1 or source.get('scope_focus') is True):
        if preference:
            return focus_question(language, source, old_parts)
        if len(specific_current) == 1 and not scoped and not has_separate_details(message):
            source = reset_conversation_state(language, source)
            previous = ""
        elif type(source.get("focus_clarifications")) is int and source["focus_clarifications"] == 1:
            return {
                "reply": pick(language,
                    "I cannot reliably combine these separate details. Please describe one body part and its symptoms, or contact the clinic for assessment.",
                    "Hindi ko maaasahang pagsamahin ang magkahiwalay na detalye. Ilarawan ang isang bahagi ng katawan at mga sintomas nito, o makipag-ugnayan sa clinic para masuri."),
                "state": reset_conversation_state(language, source), "chips": [],
            }
        else:
            return focus_question(language, {**source, "focus_clarifications": 1}, old_parts)
    if len(specific_current) > 1 and has_separate_details(message):
        return focus_question(language, {**source, "original_message": clean}, current_parts)
    if source.get("stage") == "ASK_SAFETY" and source.get("safety_screen") in SAFETY_SCREEN_COPY:
        screen = source["safety_screen"]
        if preference:
            return safety_question(screen, language, {**source, "language": language})
        answer = safety_answer(clean)
        if answer == "yes":
            return safety_screen_result(screen, language, source)
        if answer == "no":
            source = {**source, "safety_screened": screen, "safety_outcome": "clear"}
            source.pop("safety_screen", None)
            source.pop("safety_clarifications", None)
            state_message = ""
        elif answer == "uncertain" or source.get("safety_clarifications") == 1:
            return safety_screen_result(screen, language, source, uncertain=True)
        elif (not mediguide_nlp.has_orthopedic_signal(normalized_clean)
              and retract_symptoms(previous, message) == previous):
            return safety_question(
                screen,
                language,
                {**source, "safety_clarifications": 1},
                pick(
                    language,
                    "I could not tell whether that means yes or no. ",
                    "Hindi ko matukoy kung oo o wala ang ibig sabihin. ",
                ),
            )

    if not preference and concern_transition(message, source, current_parts, old_parts,
                                            mediguide_nlp.has_orthopedic_signal(normalized_clean)):
        screen = source.get('safety_screen', source.get('safety_screened'))
        if screen in SAFETY_SCREEN_COPY:
            context, _ = prepare_state('', source, mediguide_nlp, detect_severity, detect_duration)
            context['language'] = language
            if context.get('safety_outcome') in ('urgent', 'uncertain'):
                return safety_screen_result(screen, language, context, uncertain=context['safety_outcome'] == 'uncertain')
            if context.get('safety_screen') or context.get('safety_outcome') != 'clear':
                return safety_question(screen, language, context)
        # A new location reuses fresh intake, without old answers or retry budgets.
        return process_message(message, reset_conversation_state(language, source))

    symptom_retracted = retract_symptoms(previous, message) != previous
    conflicts = detail_conflicts(message)
    ambiguous_score = score_ambiguity(message, source.get('stage'))
    statement = score_statement(message, source.get('stage'))
    duration_answer = duration_reply(message, source.get('stage'), detect_duration)
    if duration_answer:
        conflicts['duration'] = duration_answer['unclear']
    if ambiguous_score or (statement and statement['score'] is None):
        conflicts['severity'] = True
    uncertainty_update = followup_uncertainty(message, source, detect_duration)
    has_assessment_update = bool(
        mediguide_nlp.has_orthopedic_signal(normalized_clean)
        or mediguide_nlp.extract_body_parts(normalized_clean)
        or detect_severity(clean)
        or detect_duration(clean) != "unknown"
        or laterality(message)
        or symptom_retracted
        or any(conflicts.values())
        or denied_onset(message)
        or statement
        or duration_answer
        or uncertainty_update
    )
    if source.get("stage") == "GUIDANCE" and not has_assessment_update and not preference:
        context, _ = prepare_state("", source, mediguide_nlp, detect_severity, detect_duration)
        context["language"] = language
        if context.get('safety_screened') in SAFETY_SCREEN_COPY and context.get('safety_outcome') in {'urgent', 'uncertain'}:
            return safety_screen_result(context['safety_screened'], language, context, uncertain=context['safety_outcome'] == 'uncertain')
        return {
            "reply": scope_invitation(language) if source.get("scope_redirected") is True else pick(
                language,
                "I still have your previous assessment. What would you like to do next? You can update a symptom, start a new assessment, book an appointment, or view clinic information.",
                "Nasa usapan pa ang naunang assessment. Ano ang gusto mong gawin? Maaari kang magdagdag o magwasto ng sintomas, magsimula ng bagong assessment, magpa-appointment, o tingnan ang impormasyon ng klinika.",
            ),
            "state": {**context, "stage": "GUIDANCE", "scope_redirected": True},
            "chips": next_step_chips(language),
        }

    context, result = prepare_state(state_message, source, mediguide_nlp, detect_severity, detect_duration)
    context["language"] = language
    if context.get("safety_screened") in SAFETY_SCREEN_COPY and context.get("safety_outcome") in {"urgent", "uncertain"}:
        return safety_screen_result(context["safety_screened"], language, context,
                                    uncertain=context["safety_outcome"] == "uncertain")
    anatomy_clarification = anatomy_question(context["original_message"], language)
    if not context.get("affected_body_parts") and (anatomy_clarification or re.search(r"\b(pain|swelling|numbness|stiffness|injury|sprain)\b", mediguide_nlp.normalize_assessment(context["original_message"]))):
        return {"reply": anatomy_clarification or pick(language, "Which body part is affected? You can also tell me whether it is on the left, right, or both sides.", "Aling bahagi ng katawan ang apektado? Maaari mong sabihin kung kaliwa, kanan, o magkabilang panig."),
                "state": {**context, "stage": "ASK_SYMPTOMS"},
                "chips": anatomy_options(context["original_message"], language) if anatomy_clarification else starter_chips(language)}
    if not result:
        parts = context.get("affected_body_parts", [])
        if parts:
            label = ", ".join(FILIPINO_BODY_PART_LABELS.get(p, p) if language == "filipino" else p for p in parts)
            return {
                "reply": pick(language,
                    f"You mentioned your {html.escape(label)}. What feels different: pain, swelling, stiffness, numbness, or something else?",
                    f"Nabanggit mo ang {html.escape(label)}. Ano ang nararamdaman: sakit, pamamaga, paninigas, pamamanhid, o iba pa?"),
                "state": {**context, "stage": "ASK_SYMPTOMS"},
                "chips": pick(language, ["Pain", "Swelling", "Stiffness", "Numbness"], ["Masakit", "Namamaga", "Naninigas", "Namamanhid"]),
            }
        return _process_message_legacy(message, source)

    part_labels = [FILIPINO_BODY_PART_LABELS.get(p, p) if language == "filipino" else p for p in context["affected_body_parts"]]
    side = context.get("side", "")
    if language == "filipino":
        side = {"left": "kaliwang", "right": "kanang", "both": "magkabilang"}.get(side, "")
    body = " ".join(filter(None, [side, ", ".join(part_labels)]))
    acknowledgment = pick(language, f"<strong>Affected body part:</strong> {html.escape(body)}. ",
                          f"<strong>Apektadong bahagi:</strong> {html.escape(body)}. ") if body else ""
    severity_transition = ""
    if not context.get("severity") and not context.get("severity_uncertain"):
        if source.get("stage") == "ASK_SEVERITY" and not preference:
            if not has_assessment_update:
                context["original_message"] = previous
            if source.get("severity_clarifications") == 1:
                context["severity_uncertain"] = True
                context.pop("severity_clarifications", None)
                severity_transition = pick(
                    language,
                    "I still could not determine the intensity, so I recorded it as uncertain. ",
                    "Hindi ko pa rin matukoy ang tindi, kaya itinala ko muna itong hindi tiyak. ",
                )
            else:
                context["severity_clarifications"] = 1
                return {
                    "reply": acknowledgment + (SCORE_AMBIGUITY_COPY[language] if ambiguous_score else pick(
                        language,
                        "I could not determine the intensity from that answer. Choose Mild, Moderate, or Severe, or enter a pain score from 0 to 10. Choose I don't know if you are unsure.",
                        "Hindi ko matukoy ang tindi mula sa sagot na iyon. Piliin ang Banayad, Katamtaman, o Malubha, o magbigay ng pain score na 0 hanggang 10. Piliin ang Hindi ko alam kung hindi ka sigurado.",
                    )),
                    "state": {**context, "stage": "ASK_SEVERITY"},
                    "chips": severity_chips(language),
                }
        else:
            return {"reply": acknowledgment + pick(language,
                    "How much does this affect movement or daily activities? You can give a pain score from 0 to 10.",
                    "Gaano naaapektuhan ang paggalaw o araw-araw na gawain? Maaari kang magbigay ng pain score mula 0 hanggang 10."),
                    "state": {**context, "stage": "ASK_SEVERITY"}, "chips": severity_chips(language)}
    if not context.get("duration") and not context.get("duration_uncertain"):
        if source.get("stage") == "ASK_DURATION" and not preference:
            if not has_assessment_update:
                context["original_message"] = previous
            if source.get("duration_clarifications") == 1:
                context["duration_uncertain"] = True
                context.pop("duration_clarifications", None)
            else:
                context["duration_clarifications"] = 1
                return {
                    "reply": acknowledgment + pick(
                        language,
                        "I could not determine when it started. Choose Today or recent, A few days, or A week or longer, or recurring. Choose I don't know if you are unsure.",
                        "Hindi ko matukoy kung kailan ito nagsimula. Piliin ang Ngayon o kamakailan, Ilang araw, o Isang linggo o higit pa, o paulit-ulit. Piliin ang Hindi ko alam kung hindi ka sigurado.",
                    ),
                    "state": {**context, "stage": "ASK_DURATION"},
                    "chips": duration_chips(language),
                }
        else:
            return {"reply": acknowledgment + severity_transition + pick(
                        language, "When did this start?", "Kailan ito nagsimula?"),
                    "state": {**context, "stage": "ASK_DURATION"}, "chips": duration_chips(language)}
    screen = safety_screen_for(context)
    if screen:
        return safety_question(screen, language, context, acknowledgment)
    if mixed_topic:
        return completed_followup(mixed_topic, language, context, request_parts.get("references", ()))
    if context.get("severity_uncertain") or context.get("duration_uncertain"):
        detail_summary = known_detail_summary(context, language)
        return {"reply": acknowledgment + detail_summary + pick(language,
                    "Some details are uncertain, so I cannot reliably assess the urgency. Please contact a healthcare professional for assessment. Seek immediate help for severe or rapidly worsening symptoms, sudden weakness, or breathing difficulty. You can add or correct details here. This is not a diagnosis.",
                    "May hindi tiyak na detalye kaya hindi ko matutukoy nang maaasahan ang urgency. Makipag-ugnayan sa healthcare professional para masuri. Humingi agad ng tulong kung matindi o mabilis lumalala ang sintomas, biglang nanghihina, o hirap huminga. Maaari kang magdagdag o magwasto ng detalye. Hindi ito diagnosis."),
                "state": {**context, "stage": "GUIDANCE"}, "chips": next_step_chips(language)}
    return {"reply": acknowledgment + build_guidance_response(context),
            "state": {**context, "stage": "GUIDANCE"},
            "chips": next_step_chips(language, {**context, "stage": "GUIDANCE"})}


def _process_message_legacy(message, state, safety_only=False):
    if state is None:
        state = {"stage": "ASK_SYMPTOMS"}

    stage = state.get("stage", "ASK_SYMPTOMS")
    language = language_for(message, state)

    if is_reset(message) and not safety_only:
        return {
            "reply": pick(
                language,
                "Conversation restarted. Tell me what joint, muscle, bone, back, neck, or injury symptom you are experiencing.",
                "Na-restart ang usapan. Sabihin mo kung anong sintomas sa kasukasuan, kalamnan, buto, likod, leeg, o injury ang nararamdaman mo.",
            ),
            "state": reset_conversation_state(language, state),
            "chips": starter_chips(language),
        }

    if is_greeting(message) and stage == "ASK_SYMPTOMS" and not safety_only:
        return {
            "reply": pick(
                language,
                (
                    "Hello! I'm OrthoGuide, your orthopedic health assistant. "
                    "I can help with joint pain, muscle strain, swelling, injuries, bone discomfort, and back or neck pain.\n\n"
                    "Tell me what orthopedic symptom you are experiencing today."
                ),
                (
                    "Kumusta! Ako si OrthoGuide, ang iyong orthopedic health assistant. "
                    "Makakatulong ako sa joint pain, muscle strain, pamamaga, injury, pananakit ng buto, at sakit sa likod o leeg.\n\n"
                    "Anong orthopedic symptom ang nararamdaman mo ngayon?"
                ),
            ),
            "state": reset_conversation_state(language, state),
            "chips": starter_chips(language),
        }

    emergency = mediguide_nlp.check_emergency(message)
    if emergency == "MENTAL_HEALTH_CRISIS":
        return {
            "reply": pick(
                language,
                (
                    "You deserve immediate human support. Please contact emergency services now, "
                    "go to the nearest emergency room, or ask a trusted person to stay with you."
                ),
                (
                    "Mahalaga ang kaligtasan mo. Tumawag agad sa emergency services, pumunta sa "
                    "pinakamalapit na emergency room, o magpasama sa taong pinagkakatiwalaan mo."
                ),
            ),
            "state": reset_conversation_state(language, state),
            "chips": [],
        }

    if emergency == "EMERGENCY":
        return {
            "reply": pick(
                language,
                (
                    "This may need emergency assessment. Keep the injured area still, do not try "
                    "to straighten it, and call 911 or go to the nearest emergency room now."
                ),
                (
                    "Maaaring kailangan ito ng emergency assessment. Huwag igalaw o subukang "
                    "ituwid ang napinsalang bahagi. Tumawag sa 911 o pumunta agad sa pinakamalapit "
                    "na emergency room."
                ),
            ),
            "state": reset_conversation_state(language, state),
            "chips": pick(language, ["Clinic info"], ["Impormasyon ng klinika"]),
        }

    if emergency == "URGENT":
        return {
            "reply": pick(
                language,
                (
                    "Your symptoms include warning signs that need prompt in-person assessment today. "
                    "Please contact the clinic or go to an urgent-care or emergency facility, especially "
                    "if fever, swelling, weakness, or numbness is worsening. This is not a diagnosis."
                ),
                (
                    "May warning signs ang sintomas mo na kailangang masuri nang personal ngayong araw. "
                    "Makipag-ugnayan sa clinic o pumunta sa urgent-care o emergency facility, lalo na kung "
                    "lumalala ang lagnat, pamamaga, panghihina, o pamamanhid. Hindi ito diagnosis."
                ),
            ),
            "state": reset_conversation_state(language, state),
            "chips": pick(language, ["Clinic info", "Book a visit"], ["Impormasyon ng klinika", "Mag-book"]),
        }

    if is_goodbye(message):
        return {
            "reply": pick(
                language,
                "Take care. If your symptoms worsen or movement becomes difficult, please see a doctor.",
                "Ingat. Kung lumala ang sintomas o nahihirapan kang gumalaw, magpatingin sa doktor.",
            ),
            "state": reset_conversation_state(language, state),
            "chips": [],
        }

    if is_navigation(message):
        return {
            "reply": pick(
                language,
                "Select View clinic below for schedules, services, location, and directions.",
                "Piliin ang View clinic sa ibaba para sa schedule, serbisyo, lokasyon, at direksyon.",
            ),
            "state": {**state, "language": language},
            "chips": [],
            "navigate_to": "/map",
        }

    if is_appointment_request(message):
        return {
            "reply": pick(
                language,
                "Use the booking button below to request an orthopedic consultation. If a symptom summary is available, review it first.",
                "Piliin ang button sa ibaba para magpa-appointment para sa konsultasyong orthopedic. Kung may buod ng sintomas, suriin muna ito.",
            ),
            "state": {**state, "language": language},
            "chips": [],
            "navigate_to": "/appointments",
        }


    redirected = state.get("scope_redirected") is True
    context = {
        "schema_version": 1, "stage": "ASK_SYMPTOMS", "language": language,
        "scope_redirected": True,
    }
    if state.get("preferred_language") in {"english", "filipino"}:
        context["preferred_language"] = state["preferred_language"]
    return {
        "reply": scope_invitation(language) if redirected else pick(language,
            "I can help with orthopedic symptoms, but not unrelated topics. Ask me about joint, muscle, bone, back, or neck concerns.",
            "Orthopedic concerns lang ang sakop ko. Tanungin mo ako tungkol sa orthopedia, gaya ng masakit na tuhod, kalamnan, o likod.",
        ),
        "state": context,
        "chips": starter_chips(language),
    }


@app.route("/api/chat", methods=["POST"])
@rate_limited("chat", 30, 60)
def chat():
    try:
        data = request.get_json(silent=True)
        if not data or "message" not in data:
            return jsonify({"error": "Invalid request. 'message' is required"}), 400

        if not isinstance(data.get("message"), str):
            return jsonify({"error": "'message' must be text"}), 400
        message = data["message"].strip()
        if len(message) > 1000:
            return jsonify({"error": "'message' must be 1000 characters or fewer"}), 400
        conversation_state = data.get("state", None)
        if conversation_state is not None and not isinstance(conversation_state, dict):
            return jsonify({"error": "'state' must be an object"}), 400

        if not message:
            return jsonify({"error": "'message' cannot be empty"}), 400

        logging.info(
            "Chat request accepted | characters=%d | stage=%s",
            len(message),
            conversation_state.get("stage") if conversation_state else "new",
        )
        result = process_message(message, conversation_state)

        return jsonify({
            "reply": result["reply"],
            "state": result["state"],
            "chips": result.get("chips", []),
            "navigate_to": result.get("navigate_to"),
            "is_emergency": result.get("is_emergency", False),
            "is_urgent": bool(result.get("is_urgent", False)),
        })

    except Exception as exc:
        logging.exception("Chat error: %s", exc)
        return jsonify({"error": "Internal server error"}), 500


CHAT_FEEDBACK_RATINGS = {"helpful", "needs_improvement"}
CHAT_FEEDBACK_REASONS = {
    "misunderstood_symptoms",
    "repetitive_questions",
    "guidance_too_generic",
    "language_issue",
    "unclear_next_step",
    "other",
}
CHAT_FEEDBACK_LANGUAGES = {"english", "filipino"}
CHAT_FEEDBACK_CATEGORIES = {"joint", "muscle", "injury", "bone", "spine", "nerve"}
CHAT_FEEDBACK_SEVERITIES = {"mild", "moderate", "severe", "uncertain"}
CHAT_FEEDBACK_DURATIONS = {"acute", "days", "chronic", "uncertain"}
CHAT_FEEDBACK_SOURCES = {"flask", "fallback"}
CHAT_FEEDBACK_PERIOD_DAYS = {"30d": 30, "90d": 90, "all": None}
CHAT_FEEDBACK_BODY_PARTS = set(FILIPINO_BODY_PART_LABELS) | {"thigh"}
CHAT_FEEDBACK_FIELDS = {
    "rating",
    "reason",
    "language",
    "care_category",
    "affected_body_parts",
    "severity",
    "duration",
    "response_source",
}


def validate_chat_feedback(data):
    if not isinstance(data, dict):
        raise ValueError("Feedback must be an object")
    if set(data) - CHAT_FEEDBACK_FIELDS:
        raise ValueError("Feedback contains unsupported fields")

    rating = clean_field(data, "rating")
    reason = clean_field(data, "reason")
    language = clean_field(data, "language")
    care_category = clean_field(data, "care_category")
    severity = clean_field(data, "severity")
    duration = clean_field(data, "duration")
    response_source = clean_field(data, "response_source")
    body_parts = data.get("affected_body_parts", [])

    if rating not in CHAT_FEEDBACK_RATINGS:
        raise ValueError("Choose Helpful or Needs improvement")
    if rating == "helpful" and reason:
        raise ValueError("Helpful feedback cannot include an improvement reason")
    if rating == "needs_improvement" and reason not in CHAT_FEEDBACK_REASONS:
        raise ValueError("Choose what needs improvement")
    if language not in CHAT_FEEDBACK_LANGUAGES:
        raise ValueError("Invalid feedback language")
    if care_category is not None and care_category not in CHAT_FEEDBACK_CATEGORIES:
        raise ValueError("Invalid orthopedic category")
    if severity is not None and severity not in CHAT_FEEDBACK_SEVERITIES:
        raise ValueError("Invalid symptom severity")
    if duration is not None and duration not in CHAT_FEEDBACK_DURATIONS:
        raise ValueError("Invalid symptom duration")
    if response_source not in CHAT_FEEDBACK_SOURCES:
        raise ValueError("Invalid response source")
    if not isinstance(body_parts, list) or len(body_parts) > 6:
        raise ValueError("Affected body parts must be a short list")

    normalized_parts = []
    for part in body_parts:
        if not isinstance(part, str) or part not in CHAT_FEEDBACK_BODY_PARTS:
            raise ValueError("Invalid affected body part")
        if part not in normalized_parts:
            normalized_parts.append(part)

    return {
        "rating": rating,
        "reason": reason if rating == "needs_improvement" else None,
        "language": language,
        "care_category": care_category,
        "affected_body_parts": normalized_parts,
        "severity": severity,
        "duration": duration,
        "response_source": response_source,
    }


@app.route("/api/chat-feedback", methods=["POST"])
@rate_limited("chat_feedback", 12, 3600)
def create_chat_feedback():
    if request.content_length and request.content_length > 4096:
        return jsonify({
            "error": "Feedback request is too large",
            "code": "feedback_request_too_large",
        }), 413

    try:
        feedback = validate_chat_feedback(request.get_json(silent=True))
    except ValueError as exc:
        return jsonify({"error": str(exc), "code": "invalid_feedback"}), 400

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    insert into chatbot_feedback (
                        rating, reason, language, care_category,
                        affected_body_parts, severity, duration, response_source,
                        assessment_schema_version
                    )
                    values (%s, %s, %s, %s, %s, %s, %s, %s, 1)
                    returning id, created_at
                """, (
                    feedback["rating"],
                    feedback["reason"],
                    feedback["language"],
                    feedback["care_category"],
                    feedback["affected_body_parts"],
                    feedback["severity"],
                    feedback["duration"],
                    feedback["response_source"],
                ))
                saved = row_to_json(cursor.fetchone())
        return jsonify({"feedback": saved}), 201
    except Exception as exc:
        logging.exception("Create chatbot feedback failed: %s", exc)
        return jsonify({
            "error": "Feedback could not be saved. Please try again later.",
            "code": "feedback_unavailable",
        }), 503


@app.route("/api/chat-feedback/summary", methods=["GET"])
@require_super_admin
def chatbot_feedback_summary():
    period = request.args.get("period", "all")
    if period not in CHAT_FEEDBACK_PERIOD_DAYS:
        return jsonify({"error": "Invalid feedback period"}), 400
    days = CHAT_FEEDBACK_PERIOD_DAYS[period]
    cutoff = datetime.now(timezone.utc) - timedelta(days=days) if days else None
    date_filter = "where created_at >= %s" if cutoff else ""
    date_params = (cutoff,) if cutoff else ()

    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(f"""
                    select count(*)::int as total,
                           count(*) filter (where rating = 'helpful')::int as helpful,
                           count(*) filter (where rating = 'needs_improvement')::int as needs_improvement
                    from chatbot_feedback
                    {date_filter}
                """, date_params)
                totals = row_to_json(cursor.fetchone())

                breakdowns = {}
                for field in ("reason", "language", "care_category", "response_source"):
                    conditions = []
                    if cutoff:
                        conditions.append("created_at >= %s")
                    if field == "reason":
                        conditions.append("rating = 'needs_improvement'")
                    where_clause = f"where {' and '.join(conditions)}" if conditions else ""
                    cursor.execute(f"""
                        select coalesce({field}, 'not_recorded') as value, count(*)::int as count
                        from chatbot_feedback
                        {where_clause}
                        group by {field}
                        order by count desc, value
                    """, date_params)
                    breakdowns[field] = rows_to_json(cursor.fetchall())

        total = totals.get("total", 0)
        totals["helpful_rate"] = round((totals.get("helpful", 0) / total) * 100, 1) if total else None
        return jsonify({"totals": totals, "breakdowns": breakdowns})
    except Exception as exc:
        logging.exception("Chatbot feedback summary failed: %s", exc)
        return jsonify({
            "error": "Chatbot feedback insights are temporarily unavailable.",
            "code": "feedback_summary_unavailable",
        }), 503


@app.route("/api/facilities", methods=["GET"])
def facilities():
    clinic = {
        "id": "aic-health-hub-san-pablo",
        "name": os.getenv("PARTNER_CLINIC_NAME", "AIC Health Hub San Pablo City"),
        "type": "orthopedic_clinic",
        "doctor": os.getenv(
            "PARTNER_DOCTOR_NAME",
            "Orthopedic Specialist",
        ),
        "address": os.getenv(
            "PARTNER_CLINIC_ADDRESS",
            "M. Alimario St. cor. Lt. R. Brion St., Brgy. III-F, San Pablo City, Laguna",
        ),
        "phone": os.getenv("PARTNER_CLINIC_PHONE", "0917 105 5885"),
        "lat": float(os.getenv("PARTNER_CLINIC_LAT", "14.0685491")),
        "lon": float(os.getenv("PARTNER_CLINIC_LON", "121.3279795")),
        "services": [
            "Orthopedic consultation",
            "Physical therapy and rehabilitation",
            "X-ray and ultrasound",
            "Laboratory and diagnostic services",
        ],
    }
    return jsonify({"facilities": [clinic]})


@app.route("/api/directions", methods=["POST"])
@rate_limited("directions", 10, 60)
def directions():
    if request.content_length and request.content_length > 2048:
        return jsonify({
            "error": "Directions request is too large",
            "code": "directions_request_too_large",
        }), 413

    api_key = os.getenv("OPENROUTESERVICE_API_KEY", "").strip()
    if not api_key:
        return jsonify({
            "error": "Live directions are not configured yet",
            "code": "directions_not_configured",
        }), 503

    data = request.get_json(silent=True) or {}
    origin = data.get("origin") or {}
    mode = data.get("mode", "driving")
    profiles = {
        "driving": "driving-car",
        "walking": "foot-walking",
    }
    if mode not in profiles:
        return jsonify({
            "error": "Directions mode must be driving or walking",
            "code": "invalid_directions_mode",
        }), 400

    try:
        origin_lat = float(origin["lat"])
        origin_lon = float(origin["lon"])
    except (KeyError, TypeError, ValueError):
        return jsonify({
            "error": "A valid starting location is required",
            "code": "invalid_origin",
        }), 400

    if (
        not math.isfinite(origin_lat)
        or not math.isfinite(origin_lon)
        or not -90 <= origin_lat <= 90
        or not -180 <= origin_lon <= 180
    ):
        return jsonify({
            "error": "A valid starting location is required",
            "code": "invalid_origin",
        }), 400

    clinic_lat = float(os.getenv("PARTNER_CLINIC_LAT", "14.0685491"))
    clinic_lon = float(os.getenv("PARTNER_CLINIC_LON", "121.3279795"))
    provider_url = (
        "https://api.heigit.org/openrouteservice/v2/directions/"
        f"{profiles[mode]}/geojson"
    )

    try:
        provider_response = requests.post(
            provider_url,
            headers={
                "Authorization": api_key,
                "Accept": "application/geo+json",
                "Content-Type": "application/json",
                "User-Agent": "OrthoGuide-Directions/1.0",
            },
            json={
                "coordinates": [
                    [origin_lon, origin_lat],
                    [clinic_lon, clinic_lat],
                ],
                "instructions": True,
                "language": "en",
                "units": "m",
            },
            timeout=12,
        )
        provider_response.raise_for_status()
        provider_data = provider_response.json()
        feature = provider_data["features"][0]
        coordinates = feature["geometry"]["coordinates"]
        properties = feature["properties"]
        summary = properties["summary"]
        provider_steps = properties["segments"][0].get("steps", [])
        if not isinstance(coordinates, list) or not 2 <= len(coordinates) <= 10000:
            raise ValueError("Route geometry is empty")

        safe_coordinates = []
        for point in coordinates:
            if not isinstance(point, list) or len(point) < 2:
                raise ValueError("Route coordinate is invalid")
            lon, lat = float(point[0]), float(point[1])
            if (
                not math.isfinite(lat)
                or not math.isfinite(lon)
                or not -90 <= lat <= 90
                or not -180 <= lon <= 180
            ):
                raise ValueError("Route coordinate is invalid")
            safe_coordinates.append([lon, lat])

        distance_m = float(summary["distance"])
        duration_s = float(summary["duration"])
        if (
            not math.isfinite(distance_m)
            or not math.isfinite(duration_s)
            or distance_m < 0
            or duration_s < 0
        ):
            raise ValueError("Route summary is invalid")

        steps = []
        for step in provider_steps[:100]:
            step_distance = float(step.get("distance", 0))
            step_duration = float(step.get("duration", 0))
            if not math.isfinite(step_distance) or not math.isfinite(step_duration):
                raise ValueError("Route step is invalid")
            steps.append({
                "instruction": str(step.get("instruction", "Continue"))[:240],
                "distance_m": max(0, step_distance),
                "duration_s": max(0, step_duration),
            })
    except requests.RequestException:
        return jsonify({
            "error": "The directions service is temporarily unavailable",
            "code": "directions_unavailable",
        }), 503
    except (KeyError, IndexError, TypeError, ValueError):
        return jsonify({
            "error": "The directions service returned an invalid route",
            "code": "invalid_route_response",
        }), 502

    return jsonify({
        "route": {
            "mode": mode,
            "coordinates": safe_coordinates,
            "distance_m": distance_m,
            "duration_s": duration_s,
            "steps": steps,
        },
    })


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    is_dev = os.getenv("FLASK_ENV", "production") == "development"
    logging.info("Starting OrthoGuide API on port %s", port)
    app.run(host="0.0.0.0", port=port, debug=is_dev)
