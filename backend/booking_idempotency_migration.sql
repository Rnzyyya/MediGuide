-- Apply before enabling BOOKING_IDEMPOTENCY_ENABLED. No patient rows are changed.
begin;
create table if not exists public.booking_request_receipts (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  appointment_id uuid references public.appointments(id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_booking_receipts_expiry
  on public.booking_request_receipts (expires_at);
alter table public.booking_request_receipts enable row level security;
revoke all on public.booking_request_receipts from public, anon, authenticated;
grant select, insert, update, delete on public.booking_request_receipts to service_role;
commit;
