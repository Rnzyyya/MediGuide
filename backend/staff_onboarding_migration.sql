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

create index if not exists idx_clinic_staff_requests_status
  on clinic_staff_requests(status, requested_at desc);

alter table clinic_staff_requests enable row level security;

