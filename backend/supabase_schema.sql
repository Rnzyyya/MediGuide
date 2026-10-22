create extension if not exists pgcrypto;

create table if not exists doctors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  specialty text not null default 'Orthopedic Specialist',
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists clinic_schedules (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid references doctors(id) on delete cascade,
  schedule_date date not null,
  start_time time not null,
  end_time time not null,
  slot_label text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  unique (doctor_id, schedule_date, start_time)
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid references clinic_schedules(id) on delete set null,
  doctor_id uuid references doctors(id) on delete set null,
  patient_name text not null,
  contact_number text not null,
  email text,
  consultation_mode text not null default 'face_to_face'
    check (consultation_mode in ('face_to_face', 'online')),
  appointment_type text not null default 'new'
    check (appointment_type in ('new', 'follow_up')),
  previous_doctor_name text,
  payment_type text not null default 'self_pay'
    check (payment_type in ('self_pay', 'hmo')),
  concern text not null,
  symptom_description text,
  attachment_url text,
  preferred_date date not null,
  preferred_time time not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'confirmed', 'declined', 'cancelled', 'completed')),
  clinic_reply text,
  access_code_hash text,
  privacy_notice_version text,
  privacy_consent_at timestamptz,
  retention_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists clinic_messages (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete set null,
  sender text not null check (sender in ('user', 'clinic')),
  patient_name text,
  contact_number text,
  message text not null,
  created_at timestamptz not null default now()
);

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

create table if not exists chatbot_feedback (
  id uuid primary key default gen_random_uuid(),
  rating text not null check (rating in ('helpful', 'needs_improvement')),
  reason text check (reason is null or reason in (
    'misunderstood_symptoms', 'repetitive_questions', 'guidance_too_generic',
    'language_issue', 'unclear_next_step', 'other'
  )),
  language text not null check (language in ('english', 'filipino')),
  care_category text check (care_category is null or care_category in (
    'joint', 'muscle', 'injury', 'bone', 'spine', 'nerve'
  )),
  affected_body_parts text[] not null default '{}',
  severity text check (severity is null or severity in ('mild', 'moderate', 'severe', 'uncertain')),
  duration text check (duration is null or duration in ('acute', 'days', 'chronic', 'uncertain')),
  response_source text not null check (response_source in ('flask', 'fallback')),
  assessment_schema_version smallint not null default 1 check (assessment_schema_version = 1),
  created_at timestamptz not null default now(),
  retention_until date not null default (current_date + interval '12 months')::date,
  check (
    (rating = 'helpful' and reason is null)
    or (rating = 'needs_improvement' and reason is not null)
  )
);

alter table appointments add column if not exists doctor_id uuid references doctors(id) on delete set null;
alter table appointments add column if not exists schedule_id uuid references clinic_schedules(id) on delete set null;
alter table appointments add column if not exists symptom_description text;
alter table appointments add column if not exists attachment_url text;
alter table appointments add column if not exists access_code_hash text;
alter table appointments add column if not exists privacy_notice_version text;
alter table appointments add column if not exists privacy_consent_at timestamptz;
alter table appointments add column if not exists retention_until date;
alter table appointments add column if not exists consultation_mode text not null default 'face_to_face';
alter table appointments add column if not exists appointment_type text not null default 'new';
alter table appointments add column if not exists previous_doctor_name text;
alter table appointments add column if not exists payment_type text not null default 'self_pay';
alter table appointments add column if not exists archived_at timestamptz;
alter table appointments add column if not exists archived_by uuid;
alter table appointments add column if not exists archive_reason text;
alter table doctors add column if not exists archived_at timestamptz;
alter table doctors add column if not exists archived_by uuid;
alter table doctors add column if not exists archive_reason text;
alter table clinic_schedules add column if not exists archived_at timestamptz;
alter table clinic_schedules add column if not exists archived_by uuid;
alter table clinic_schedules add column if not exists archive_reason text;
alter table appointments drop constraint if exists appointments_status_check;
alter table appointments add constraint appointments_status_check
  check (status in ('pending', 'approved', 'confirmed', 'declined', 'cancelled', 'completed'));

insert into doctors (name, specialty, phone)
select 'Orthopedic Specialist', 'Orthopedic Specialist', '0917 105 5885'
where not exists (select 1 from doctors);

create index if not exists idx_appointments_status on appointments(status);
create index if not exists idx_appointments_schedule on appointments(preferred_date, preferred_time);
create unique index if not exists uq_active_appointment_slot
  on appointments (doctor_id, preferred_date, preferred_time)
  where status in ('pending', 'approved', 'confirmed');
create index if not exists idx_clinic_messages_appointment_id on clinic_messages(appointment_id);
create index if not exists idx_clinic_schedules_date on clinic_schedules(schedule_date, start_time);
create index if not exists idx_appointments_archived_at on appointments(archived_at);
create index if not exists idx_doctors_archived_at on doctors(archived_at);
create index if not exists idx_clinic_schedules_archived_at on clinic_schedules(archived_at);
create index if not exists idx_audit_logs_entity on audit_logs(entity_type, entity_id, created_at desc);
create index if not exists idx_chatbot_feedback_created_at on chatbot_feedback(created_at desc);
create index if not exists idx_chatbot_feedback_retention on chatbot_feedback(retention_until);

alter table doctors enable row level security;
alter table clinic_schedules enable row level security;
alter table appointments enable row level security;
alter table clinic_messages enable row level security;
alter table audit_logs enable row level security;
alter table chatbot_feedback enable row level security;

-- Apply patient_records_migration.sql after this base schema to add longitudinal
-- patient records, clinical documents, and staff role management.
-- Apply booking_idempotency_migration.sql before enabling booking retry protection.
-- Apply doctor_capacity_migration.sql before deploying the daily patient-limit API.
