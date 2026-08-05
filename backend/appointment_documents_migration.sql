create table if not exists appointment_documents (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  document_type text not null check (
    document_type in ('hmo_card_front', 'hmo_card_back', 'company_id', 'doctor_referral')
  ),
  storage_path text not null unique,
  original_name text not null,
  mime_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  created_at timestamptz not null default now(),
  unique (appointment_id, document_type)
);

create index if not exists idx_appointment_documents_appointment
  on appointment_documents (appointment_id, created_at);

alter table appointment_documents enable row level security;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
) values (
  'appointment-documents',
  'appointment-documents',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
