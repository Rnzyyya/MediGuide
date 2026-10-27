"""Mandatory MFA authorization checks; no real credentials, accounts or HTTP."""
import unittest
from copy import deepcopy
from unittest.mock import MagicMock, Mock, patch

import app as api
from auth_test_support import synthetic_access_token, verified_totp
from staff_mfa import staff_mfa_error


USER = {"id": "synthetic-staff", "email": "staff@example.invalid", "factors": [verified_totp()]}


class StaffMfaPolicyTests(unittest.TestCase):
    def test_matching_verified_provider_identity_with_aal2_and_totp_is_allowed(self):
        self.assertIsNone(staff_mfa_error(synthetic_access_token(USER["id"]), USER))

    def test_aal1_missing_or_malformed_claims_cannot_bypass(self):
        for token in (synthetic_access_token(USER["id"], "aal1"), synthetic_access_token(USER["id"], None),
                      "invalid", "a.b.c", "a.W10.c", "a.@@@@.c", "a..c", "a." + "a" * 20000 + ".c"):
            with self.subTest(token=token[:40]):
                error = staff_mfa_error(token, USER)
                self.assertEqual(error["code"], "staff_mfa_required")
                self.assertFalse(error["enrollment_required"])

    def test_subject_must_match_even_after_provider_verification(self):
        error = staff_mfa_error(synthetic_access_token("other-staff"), USER)
        self.assertEqual(error["code"], "staff_mfa_required")

    def test_aal2_without_current_verified_totp_still_requires_enrollment(self):
        for factors in (None, [], {}, [{**verified_totp(), "status": "unverified"}],
                        [{**verified_totp(), "factor_type": "phone"}], [None]):
            error = staff_mfa_error(synthetic_access_token(USER["id"]), {**USER, "factors": factors})
            self.assertTrue(error["enrollment_required"])

    def test_metadata_and_old_feature_flag_do_not_replace_the_second_factor(self):
        with patch.dict("os.environ", {"ADMIN_MFA_REQUIRED": "false"}):
            user = {**USER, "user_metadata": {"aal": "aal2", "mfa_verified": True}, "app_metadata": {"aal": "aal2"}}
            self.assertIsNotNone(staff_mfa_error(synthetic_access_token(USER["id"], "aal1"), user))

    def test_error_exposes_no_factor_secrets_or_user_profile(self):
        error = staff_mfa_error("bad", USER)
        self.assertEqual(set(error), {"error", "code", "enrollment_required"})


class StaffMfaEndpointTests(unittest.TestCase):
    def call(self, *, role="doctor", aal="aal1", enrolled=True, active=True,
             provider_status=200, path="/api/admin/session", registered=True, allowlisted=False):
        user = deepcopy(USER)
        user["factors"] = [verified_totp()] if enrolled else []
        user["app_metadata"] = {"role": "super_admin"}
        cursor = MagicMock()
        cursor.__enter__.return_value = cursor
        staff = {"user_id": USER["id"], "email": USER["email"], "full_name": "Synthetic Staff",
                 "role": role, "doctor_id": "doctor-a", "is_active": active}
        cursor.fetchone.return_value = staff if registered else None
        connection = MagicMock()
        connection.__enter__.return_value = connection
        connection.cursor.return_value = cursor
        response = Mock(status_code=provider_status, json=lambda: user)
        with patch.object(api, "supabase_auth_config", return_value=("https://auth.example.invalid", "synthetic")), \
             patch.object(api.requests, "get", return_value=response) as provider, \
             patch.object(api, "get_connection", return_value=connection) as database, \
             patch.object(api, "admin_email_allowlist", return_value={USER["email"]} if allowlisted else set()):
            result = api.app.test_client().get(path, headers={"Authorization": f"Bearer {synthetic_access_token(USER['id'], aal)}", "X-MFA-Verified": "true"})
        return result, cursor, provider, database

    def test_every_role_requires_second_factor(self):
        for role in ("doctor", "secretary", "clinic_admin", "super_admin"):
            for enrolled in (True, False):
                with self.subTest(role=role, enrolled=enrolled):
                    response, _, _, _ = self.call(role=role, enrolled=enrolled)
                    self.assertEqual(response.status_code, 403)
                    self.assertEqual(response.json["code"], "staff_mfa_required")
                    self.assertEqual(response.json["enrollment_required"], not enrolled)
                    self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_all_roles_can_complete_aal2_session(self):
        for role in ("doctor", "secretary", "clinic_admin", "super_admin"):
            response, cursor, _, _ = self.call(role=role, aal="aal2")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json["user"]["role"], role)
            self.assertEqual(cursor.execute.call_count, 1)

    def test_direct_private_api_cannot_read_clinic_records_before_mfa(self):
        for path in ("/api/patients", "/api/staff", "/api/appointments?admin=true", "/api/audit-logs"):
            response, cursor, _, _ = self.call(path=path, role="super_admin")
            self.assertEqual(response.status_code, 403, (path, response.json))
            self.assertEqual(response.json["code"], "staff_mfa_required")
            self.assertEqual(cursor.execute.call_count, 1, "Only role lookup may occur before MFA")

    def test_provider_rejection_precedes_claims_and_database_lookup(self):
        response, _, _, database = self.call(aal="aal2", provider_status=401)
        self.assertEqual(response.status_code, 401)
        database.assert_not_called()

    def test_deactivation_and_unapproved_staff_are_not_bypassed_by_mfa(self):
        for kwargs in ({"active": False}, {"registered": False}):
            response, _, _, _ = self.call(aal="aal2", **kwargs)
            self.assertEqual(response.status_code, 403)
            self.assertEqual(response.json["code"], "admin_forbidden")

    def test_allowlisted_bootstrap_superadmin_also_requires_mfa(self):
        response, _, _, _ = self.call(registered=False, allowlisted=True, enrolled=False)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json["code"], "staff_mfa_required")


if __name__ == "__main__":
    unittest.main()
