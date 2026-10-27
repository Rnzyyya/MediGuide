"""Staff MFA policy, evaluated only after Supabase verifies the same bearer token."""
import base64
import binascii
import json


def staff_mfa_error(access_token, verified_user):
    factors = verified_user.get("factors") or []
    enrolled = isinstance(factors, list) and any(
        isinstance(factor, dict) and factor.get("factor_type") == "totp"
        and factor.get("status") == "verified" for factor in factors
    )
    claims = {}
    try:
        if not isinstance(access_token, str) or len(access_token) > 16384:
            raise ValueError("Invalid token shape")
        header, payload, signature = access_token.split(".")
        if not header or not signature or not payload:
            raise ValueError("Incomplete token")
        decoded = base64.b64decode(payload + "=" * (-len(payload) % 4), altchars=b"-_", validate=True)
        claims = json.loads(decoded.decode("utf-8"))
    except (ValueError, UnicodeError, binascii.Error):
        pass

    # Decoding is NOT authentication. The caller must first validate this exact
    # token with Supabase /user; bind its subject to that verified response.
    if (enrolled and isinstance(claims, dict) and claims.get("aal") == "aal2"
            and isinstance(verified_user.get("id"), str)
            and verified_user["id"]
            and claims.get("sub") == verified_user["id"]):
        return None
    return {
        "error": "Authenticator verification is required before accessing the clinic workspace.",
        "code": "staff_mfa_required",
        "enrollment_required": not enrolled,
    }
