import os
import unittest
from contextlib import contextmanager
from unittest.mock import patch

import app as app_module
import schema_preflight


def complete_schema_rows():
    return [
        {
            "table_name": table,
            "column_name": column,
            "rls_enabled": True,
        }
        for table, columns in schema_preflight.REQUIRED_COLUMNS.items()
        for column in columns
    ]


def active_slot_index_row():
    return {
        "is_unique": True,
        "is_valid": True,
        "is_ready": True,
        "key_columns": ["doctor_id", "preferred_date", "preferred_time"],
        "predicate": "(status = ANY (ARRAY['pending'::text, 'approved'::text, 'confirmed'::text]))",
    }


_DEFAULT_INDEX = object()


class FakeCursor:
    def __init__(self, rows, index_row):
        self.rows = rows
        self.index_row = index_row
        self.calls = []
        self.current_query = None

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def execute(self, query, params=None):
        self.current_query = query
        self.calls.append((query, params))

    def fetchall(self):
        if self.current_query == schema_preflight.DAILY_CAPACITY_QUERY:
            return [
                {'name': name, 'enabled': 'O', 'security_definer': True,
                 'anon_execute': False, 'authenticated_execute': False}
                for name in ('enforce_doctor_daily_capacity', 'guard_doctor_daily_limit')
            ]
        return self.rows

    def fetchone(self):
        return self.index_row


class FakeConnection:
    def __init__(self, rows, index_row=_DEFAULT_INDEX):
        self.schema_cursor = FakeCursor(
            rows, active_slot_index_row() if index_row is _DEFAULT_INDEX else index_row
        )
        self.readonly = False

    def set_session(self, readonly=False):
        self.readonly = readonly

    def cursor(self):
        return self.schema_cursor


class SchemaPreflightTests(unittest.TestCase):
    def test_daily_capacity_triggers_must_be_present_enabled_and_protected(self):
        self.assertEqual(len(schema_preflight.daily_capacity_issues([])), 2)
        rows = [
            {'name': name, 'enabled': 'O', 'security_definer': True,
             'anon_execute': False, 'authenticated_execute': False}
            for name in ('enforce_doctor_daily_capacity', 'guard_doctor_daily_limit')
        ]
        self.assertEqual(schema_preflight.daily_capacity_issues(rows), [])
        for field, value in [('enabled', 'D'), ('security_definer', False),
                             ('anon_execute', True), ('authenticated_execute', True)]:
            with self.subTest(field=field):
                unsafe = [{**rows[0], field: value}, rows[1]]
                self.assertEqual(len(schema_preflight.daily_capacity_issues(unsafe)), 1)

    def test_explicit_reply_readiness_requires_table_without_enabling_flag(self):
        with patch.dict(os.environ, {'CLINIC_REPLY_IDEMPOTENCY_ENABLED': 'false'}):
            self.assertNotIn('clinic_reply_receipts', schema_preflight.required_columns())
            self.assertIn('clinic_reply_receipts', schema_preflight.required_columns(True))
            self.assertIn(
                'missing table: public.clinic_reply_receipts',
                schema_preflight.schema_issues(complete_schema_rows(), True),
            )
            self.assertEqual(os.environ['CLINIC_REPLY_IDEMPOTENCY_ENABLED'], 'false')

    def test_explicit_reply_readiness_checks_privileges_and_pk_read_only(self):
        with patch.dict(os.environ, {
            'CLINIC_REPLY_IDEMPOTENCY_ENABLED': 'false',
            'BOOKING_IDEMPOTENCY_ENABLED': 'false',
        }):
            rows = complete_schema_rows() + [
                {'table_name': 'clinic_reply_receipts', 'column_name': column, 'rls_enabled': True}
                for column in schema_preflight.required_columns(True)['clinic_reply_receipts']
            ]
            connection = FakeConnection(rows)

            @contextmanager
            def connection_factory():
                yield connection

            pk = {'is_primary': True, 'is_valid': True, 'is_ready': True, 'key_columns': ['key_hash']}
            access = {'has_policies': False, 'anon_access': False,
                      'authenticated_access': False, 'backend_access': True}
            for unsafe in (False, True):
                with self.subTest(unsafe=unsafe), patch.object(
                    connection.schema_cursor, 'fetchone',
                    side_effect=[active_slot_index_row(), pk, {**access, 'authenticated_access': unsafe}],
                ):
                    issues = schema_preflight.inspect_schema(connection_factory, require_reply_receipts=True)
                    self.assertEqual(bool(issues), unsafe)
                    if unsafe:
                        self.assertIn('unsafe clinic reply receipt privileges: public.clinic_reply_receipts', issues)
            self.assertTrue(connection.readonly)
            self.assertIn('clinic_reply_receipts', connection.schema_cursor.calls[0][1][0])
            self.assertEqual(connection.schema_cursor.calls[2][0], schema_preflight.REPLY_RECEIPT_PK_QUERY)
            self.assertEqual(connection.schema_cursor.calls[3][0], schema_preflight.REPLY_RECEIPT_ACCESS_QUERY)
            self.assertEqual(os.environ['CLINIC_REPLY_IDEMPOTENCY_ENABLED'], 'false')

    def test_explicit_readiness_rejects_missing_receipts_without_privilege_query(self):
        with patch.dict(os.environ, {
            'CLINIC_REPLY_IDEMPOTENCY_ENABLED': 'false',
            'BOOKING_IDEMPOTENCY_ENABLED': 'false',
        }):
            connection = FakeConnection(complete_schema_rows())

            @contextmanager
            def connection_factory():
                yield connection

            with patch.object(connection.schema_cursor, 'fetchone', side_effect=[active_slot_index_row(), None]):
                issues = schema_preflight.inspect_schema(connection_factory, require_reply_receipts=True)
            self.assertIn('missing table: public.clinic_reply_receipts', issues)
            self.assertNotIn(schema_preflight.REPLY_RECEIPT_ACCESS_QUERY, [query for query, _ in connection.schema_cursor.calls])

    def test_readiness_cli_passes_explicit_option_without_changing_flag(self):
        with patch.dict(os.environ, {'CLINIC_REPLY_IDEMPOTENCY_ENABLED': 'false'}), \
             patch.object(schema_preflight, 'inspect_schema', return_value=[]) as inspect, \
             patch('builtins.print'):
            self.assertEqual(schema_preflight.main(['--require-clinic-reply-receipts']), 0)
            inspect.assert_called_once_with(require_reply_receipts=True)
            self.assertEqual(os.environ['CLINIC_REPLY_IDEMPOTENCY_ENABLED'], 'false')

    def test_booking_receipts_are_required_only_when_feature_is_enabled(self):
        with patch.dict(os.environ, {'BOOKING_IDEMPOTENCY_ENABLED': 'false'}):
            self.assertNotIn('booking_request_receipts', schema_preflight.required_columns())
        with patch.dict(os.environ, {'BOOKING_IDEMPOTENCY_ENABLED': 'true'}):
            self.assertIn('missing table: public.booking_request_receipts', schema_preflight.schema_issues(complete_schema_rows()))
            rows = complete_schema_rows() + [
                {'table_name': 'booking_request_receipts', 'column_name': column, 'rls_enabled': False}
                for column in schema_preflight.required_columns()['booking_request_receipts']
            ]
            self.assertIn('RLS is disabled: public.booking_request_receipts', schema_preflight.schema_issues(rows))

    def test_booking_receipt_primary_key_is_validated(self):
        self.assertTrue(schema_preflight.booking_receipt_pk_issues(None))
        row = {'is_primary': True, 'is_valid': True, 'is_ready': True, 'key_columns': ['key_hash']}
        self.assertEqual(schema_preflight.booking_receipt_pk_issues(row), [])
        for field in ['is_primary', 'is_valid', 'is_ready']:
            self.assertTrue(schema_preflight.booking_receipt_pk_issues({**row, field: False}))
        self.assertTrue(schema_preflight.booking_receipt_pk_issues({**row, 'key_columns': ['appointment_id']}))

    def test_enabled_receipt_inspection_checks_table_rls_and_primary_key(self):
        with patch.dict(os.environ, {'BOOKING_IDEMPOTENCY_ENABLED': 'true'}):
            rows = [
                {'table_name': table, 'column_name': column, 'rls_enabled': True}
                for table, columns in schema_preflight.required_columns().items() for column in columns
            ]
            connection = FakeConnection(rows)

            @contextmanager
            def connection_factory():
                yield connection

            pk = {'is_primary': True, 'is_valid': True, 'is_ready': True, 'key_columns': ['key_hash']}
            with patch.object(connection.schema_cursor, 'fetchone', side_effect=[active_slot_index_row(), pk]):
                self.assertEqual(schema_preflight.inspect_schema(connection_factory), [])
            self.assertIn('booking_request_receipts', connection.schema_cursor.calls[0][1][0])
            self.assertEqual(connection.schema_cursor.calls[2][0], schema_preflight.BOOKING_RECEIPT_PK_QUERY)

    def test_complete_schema_passes(self):
        self.assertEqual(schema_preflight.schema_issues(complete_schema_rows()), [])

    def test_missing_table_is_reported(self):
        rows = [
            row for row in complete_schema_rows()
            if row["table_name"] != "chatbot_feedback"
        ]

        self.assertIn(
            "missing table: public.chatbot_feedback",
            schema_preflight.schema_issues(rows),
        )

    def test_missing_column_and_disabled_rls_are_reported(self):
        rows = complete_schema_rows()
        rows = [
            row for row in rows
            if not (
                row["table_name"] == "appointments"
                and row["column_name"] == "patient_id"
            )
        ]
        for row in rows:
            if row["table_name"] == "doctors":
                row["rls_enabled"] = False

        issues = schema_preflight.schema_issues(rows)

        self.assertIn(
            "missing columns in public.appointments: patient_id",
            issues,
        )
        self.assertIn("RLS is disabled: public.doctors", issues)

    def test_active_slot_index_must_be_unique_and_cover_exact_keys(self):
        row = active_slot_index_row()
        self.assertEqual(schema_preflight.active_slot_index_issues(row), [])
        self.assertIn("missing active appointment slot index", schema_preflight.active_slot_index_issues(None)[0])
        row["is_unique"] = False
        self.assertIn("invalid active appointment slot index", schema_preflight.active_slot_index_issues(row)[0])
        row["is_unique"] = True
        row["is_valid"] = False
        self.assertIn("invalid active appointment slot index", schema_preflight.active_slot_index_issues(row)[0])
        row["is_valid"] = True
        row["is_ready"] = False
        self.assertIn("invalid active appointment slot index", schema_preflight.active_slot_index_issues(row)[0])
        row["is_ready"] = True
        row["key_columns"] = ["schedule_id", "preferred_time"]
        self.assertIn("invalid active appointment slot index", schema_preflight.active_slot_index_issues(row)[0])

    def test_active_slot_index_predicate_must_include_every_active_status(self):
        row = active_slot_index_row()
        row["predicate"] = "(status = ANY (ARRAY['pending'::text, 'approved'::text]))"
        self.assertIn("invalid active appointment slot predicate", schema_preflight.active_slot_index_issues(row)[0])
        row["predicate"] = "(status = ANY (ARRAY['pending'::text, 'approved'::text, 'confirmed'::text, 'completed'::text]))"
        self.assertIn("invalid active appointment slot predicate", schema_preflight.active_slot_index_issues(row)[0])
        row["predicate"] = None
        self.assertIn("invalid active appointment slot predicate", schema_preflight.active_slot_index_issues(row)[0])
        row["predicate"] = active_slot_index_row()["predicate"] + " AND archived_at IS NULL"
        self.assertIn("invalid active appointment slot predicate", schema_preflight.active_slot_index_issues(row)[0])

    def test_database_inspection_is_read_only_and_parameterized(self):
        connection = FakeConnection(complete_schema_rows())

        @contextmanager
        def connection_factory():
            yield connection

        issues = schema_preflight.inspect_schema(connection_factory)

        self.assertEqual(issues, [])
        self.assertTrue(connection.readonly)
        self.assertIn("columns.table_name = any(%s)", connection.schema_cursor.calls[0][0])
        self.assertEqual(
            connection.schema_cursor.calls[0][1],
            (sorted(schema_preflight.REQUIRED_COLUMNS),),
        )
        self.assertIn("pg_catalog.pg_index", connection.schema_cursor.calls[1][0])
        self.assertEqual(connection.schema_cursor.calls[1][1], (schema_preflight.ACTIVE_SLOT_INDEX,))

    def test_database_inspection_fails_when_booking_index_is_missing(self):
        connection = FakeConnection(complete_schema_rows(), index_row=None)

        @contextmanager
        def connection_factory():
            yield connection

        self.assertIn(
            "missing active appointment slot index: public.uq_active_appointment_slot",
            schema_preflight.inspect_schema(connection_factory),
        )

    def test_main_hides_database_exception_details(self):
        with patch.object(
            schema_preflight,
            "inspect_schema",
            side_effect=RuntimeError("postgresql://user:secret@example.test/db"),
        ), patch("builtins.print") as print_mock:
            exit_code = schema_preflight.main([])

        self.assertEqual(exit_code, 1)
        output = " ".join(str(call.args[0]) for call in print_mock.call_args_list)
        self.assertNotIn("secret", output)
        self.assertIn("could not connect", output)

    def test_app_startup_skips_preflight_outside_production(self):
        with patch.dict(os.environ, {"FLASK_ENV": "development"}), patch.object(
            schema_preflight,
            "inspect_schema",
            side_effect=AssertionError("preflight should not run"),
        ):
            app_module.enforce_production_schema_preflight()

    def test_app_startup_stops_when_production_schema_is_incomplete(self):
        with patch.dict(os.environ, {"FLASK_ENV": "production"}), patch.object(
            schema_preflight,
            "inspect_schema",
            return_value=["missing table: public.chatbot_feedback"],
        ):
            with self.assertRaisesRegex(RuntimeError, "schema preflight failed"):
                app_module.enforce_production_schema_preflight()

    def test_app_startup_accepts_complete_production_schema(self):
        with patch.dict(os.environ, {"FLASK_ENV": "production"}), patch.object(
            schema_preflight,
            "inspect_schema",
            return_value=[],
        ):
            app_module.enforce_production_schema_preflight()


if __name__ == "__main__":
    unittest.main()
