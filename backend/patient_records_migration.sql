create table if not exists clinic_staff (
  user_id uuid primary key,
  email text not null unique,
  full_name text,
  doctor_id uuid references doctors(id) on delete set null,
  role text not null default 'clinic_admin'
    check (role in ('super_admin', 'clinic_admin', 'doctor', 'secretary')),
  is_active boolean not null default true,
  archived_at timestamptz,
  archived_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists clinic_staff_requests (
  user_id uuid primary key,
  email text not null unique,
  full_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'declined')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  review_notes text,
  updated_at timestamptz not null default now()
);

create table if not exists patient_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  date_of_birth date,
  gender text,
  complete_address text,
  contact_number text not null,
  email text,
  company_name text,
  hmo_provider text,
  hmo_card_number text,
  height_cm numeric(5,2),
  weight_kg numeric(5,2),
  clinical_notes text,
  archived_at timestamptz,
  archived_by uuid,
  archive_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists patient_encounters (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patient_profiles(id) on delete restrict,
  appointment_id uuid references appointments(id) on delete set null,
  doctor_id uuid references doctors(id) on delete set null,
  visit_date date not null default current_date,
  chief_complaint text,
  diagnosis text,
  treatment_plan text,
  clinical_notes text,
  status text not null default 'draft' check (status in ('draft', 'completed')),
  archived_at timestamptz,
  archived_by uuid,
  archive_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists patient_documents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patient_profiles(id) on delete restrict,
  encounter_id uuid references patient_encounters(id) on delete set null,
  title text not null,
  document_type text not null default 'other',
  file_url text not null,
  notes text,
  archived_at timestamptz,
  archived_by uuid,
  archive_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table appointments add column if not exists patient_id uuid references patient_profiles(id) on delete set null;

insert into clinic_staff (user_id, email, full_name, role)
select
  id,
  email,
  coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)),
  case
    when coalesce(raw_app_meta_data ->> 'role', raw_app_meta_data ->> 'user_role') = 'admin'
      then 'super_admin'
    when coalesce(raw_app_meta_data ->> 'role', raw_app_meta_data ->> 'user_role')
      in ('super_admin', 'clinic_admin', 'doctor', 'secretary')
      then coalesce(raw_app_meta_data ->> 'role', raw_app_meta_data ->> 'user_role')
    else 'clinic_admin'
  end
from auth.users
where email is not null
on conflict (user_id) do nothing;

update clinic_staff
set role = 'super_admin', updated_at = now()
where user_id = (select user_id from clinic_staff order by created_at asc limit 1)
  and not exists (select 1 from clinic_staff where role = 'super_admin');

insert into patient_profiles (full_name, contact_number, email, created_at, updated_at)
select distinct on (lower(patient_name), contact_number)
  patient_name,
  contact_number,
  email,
  min(created_at) over (partition by lower(patient_name), contact_number),
  max(updated_at) over (partition by lower(patient_name), contact_number)
from appointments
where patient_name is not null
  and contact_number is not null
order by lower(patient_name), contact_number, updated_at desc
on conflict do nothing;

update appointments a
set patient_id = p.id
from patient_profiles p
where a.patient_id is null
  and lower(p.full_name) = lower(a.patient_name)
  and p.contact_number = a.contact_number
  and p.archived_at is null;

create unique index if not exists uq_active_patient_identity
  on patient_profiles (lower(full_name), contact_number)
  where archived_at is null;
create index if not exists idx_appointments_patient_id on appointments(patient_id);
create index if not exists idx_patient_profiles_name on patient_profiles(lower(full_name));
create index if not exists idx_patient_profiles_contact on patient_profiles(contact_number);
create index if not exists idx_patient_profiles_archived on patient_profiles(archived_at);
create index if not exists idx_patient_encounters_patient on patient_encounters(patient_id, visit_date desc);
create index if not exists idx_patient_documents_patient on patient_documents(patient_id, created_at desc);
create index if not exists idx_clinic_staff_role on clinic_staff(role, is_active);
create index if not exists idx_clinic_staff_requests_status
  on clinic_staff_requests(status, requested_at desc);

alter table clinic_staff enable row level security;
alter table clinic_staff_requests enable row level security;
alter table patient_profiles enable row level security;
alter table patient_encounters enable row level security;
alter table patient_documents enable row level security;
