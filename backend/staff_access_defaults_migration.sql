-- Safe follow-up for installations that already ran patient_records_migration.
-- Does not revoke, promote, or reactivate existing staff. Audit legacy grants
-- separately because the database cannot infer which approvals were legitimate.
alter table clinic_staff alter column role drop default;
alter table clinic_staff alter column is_active set default false;
