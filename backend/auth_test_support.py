"""Non-cryptographic synthetic claims; usable ONLY with mocked provider verification."""
import base64
import json


def synthetic_access_token(subject, aal="aal2"):
    def part(value):
        return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")
    return f"{part({'alg': 'HS256', 'typ': 'JWT'})}.{part({'sub': subject, 'aal': aal})}.synthetic-provider-mock-only"


def verified_totp():
    return {"id": "00000000-0000-4000-8000-000000000001", "factor_type": "totp", "status": "verified"}
