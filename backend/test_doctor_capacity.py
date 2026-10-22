import unittest
from types import SimpleNamespace
from unittest.mock import patch

import app as api


class DoctorCapacityTests(unittest.TestCase):
    def test_limit_is_an_integer_from_one_to_thirty(self):
        for value in range(1, 31):
            self.assertEqual(api.validate_daily_patient_limit(value), value)
        for value in (0, 31, -1, 1.5, '30', None, True, False, [], {}):
            with self.subTest(value=value), self.assertRaises(ValueError):
                api.validate_daily_patient_limit(value)

    def test_invalid_limits_are_rejected_before_any_database_write(self):
        manager = {'id': 'synthetic-manager', 'clinic_role': 'clinic_admin'}
        with patch.object(api, 'authenticate_admin_request', return_value=(manager, None)), \
             patch.object(api, 'get_connection') as connect:
            for method, path, fields in [
                ('POST', '/api/doctors', {'staff_user_id': 'synthetic'}),
                ('PATCH', '/api/doctors/synthetic', {}),
            ]:
                for limit in (0, 31, 2.5, '10', True, None):
                    with self.subTest(method=method, limit=limit):
                        response = api.app.test_client().open(path, method=method,
                            json={**fields, 'daily_patient_limit': limit})
                        self.assertEqual(response.status_code, 400)
                        self.assertIn('1 to 30', response.json['error'])
            connect.assert_not_called()

    def test_doctors_and_secretaries_cannot_change_the_daily_limit(self):
        for role in ('doctor', 'secretary'):
            with self.subTest(role=role), patch.object(api, 'authenticate_admin_request',
                    return_value=({'id': 'synthetic', 'clinic_role': role}, None)), \
                 patch.object(api, 'get_connection') as connect:
                response = api.app.test_client().patch('/api/doctors/synthetic', json={'daily_patient_limit': 5})
                self.assertEqual(response.status_code, 403)
                connect.assert_not_called()

    def test_database_quota_errors_have_specific_conflict_codes(self):
        with api.app.test_request_context():
            for constraint, code in [('doctor_daily_capacity', 'doctor_daily_limit_reached'),
                                     ('doctor_daily_limit_bookings', 'doctor_daily_limit_below_bookings')]:
                error = SimpleNamespace(pgcode='23514', diag=SimpleNamespace(constraint_name=constraint))
                response, status = api.doctor_capacity_error(error)
                self.assertEqual(status, 409)
                self.assertEqual(response.json['code'], code)
            self.assertIsNone(api.doctor_capacity_error(Exception('unrelated')))
            self.assertIsNone(api.doctor_capacity_error(SimpleNamespace(pgcode='23514',
                diag=SimpleNamespace(constraint_name='other_check'))))


if __name__ == '__main__':
    unittest.main()
