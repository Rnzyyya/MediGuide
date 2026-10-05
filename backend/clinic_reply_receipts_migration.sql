-- Apply before enabling CLINIC_REPLY_IDEMPOTENCY_ENABLED. Existing records stay unchanged.
begin;
create table if not exists public.clinic_reply_receipts (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  actor_id uuid not null,
  appointment_id uuid references public.appointments(id) on delete set null,
  message_id uuid references public.clinic_messages(id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_clinic_reply_receipts_expiry
  on public.clinic_reply_receipts (expires_at);
alter table public.clinic_reply_receipts enable row level security;
revoke all on public.clinic_reply_receipts from public, anon, authenticated;
grant select, insert, update, delete on public.clinic_reply_receipts to service_role;
commit;
