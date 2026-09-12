create table if not exists patient_encounter_amendments (
  id uuid primary key default gen_random_uuid(),
  encounter_id uuid not null references patient_encounters(id) on delete cascade,
  author_id uuid not null,
  author_email text not null,
  reason text not null check (length(trim(reason)) between 3 and 500),
  amendment text not null check (length(trim(amendment)) between 3 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists idx_encounter_amendments_encounter
  on patient_encounter_amendments(encounter_id, created_at asc);

alter table patient_encounter_amendments enable row level security;
