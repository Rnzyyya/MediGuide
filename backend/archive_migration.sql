create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table appointments add column if not exists archived_at timestamptz;
alter table appointments add column if not exists archived_by uuid;
alter table appointments add column if not exists archive_reason text;
alter table doctors add column if not exists archived_at timestamptz;
alter table doctors add column if not exists archived_by uuid;
alter table doctors add column if not exists archive_reason text;
alter table clinic_schedules add column if not exists archived_at timestamptz;
alter table clinic_schedules add column if not exists archived_by uuid;
alter table clinic_schedules add column if not exists archive_reason text;

create index if not exists idx_appointments_archived_at on appointments(archived_at);
create index if not exists idx_doctors_archived_at on doctors(archived_at);
create index if not exists idx_clinic_schedules_archived_at on clinic_schedules(archived_at);
create index if not exists idx_audit_logs_entity on audit_logs(entity_type, entity_id, created_at desc);

alter table audit_logs enable row level security;
