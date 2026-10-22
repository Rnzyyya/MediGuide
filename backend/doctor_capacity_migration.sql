-- Apply before deploying the daily patient-limit API. Existing records are preserved.
begin;

alter table public.doctors
  add column if not exists daily_patient_limit integer not null default 30
  constraint doctors_daily_patient_limit_check check (daily_patient_limit between 1 and 30);

create index if not exists idx_appointments_doctor_day_capacity
  on public.appointments (doctor_id, preferred_date)
  where status in ('pending', 'approved', 'confirmed', 'completed');

create or replace function public.enforce_doctor_daily_capacity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  patient_limit integer;
  booked_count integer;
begin
  if new.doctor_id is null
     or new.status not in ('pending', 'approved', 'confirmed', 'completed') then
    return new;
  end if;
  -- Changes within an already reserved doctor/day do not consume a second place.
  if tg_op = 'UPDATE' then
    if old.doctor_id = new.doctor_id and old.preferred_date = new.preferred_date
       and old.status in ('pending', 'approved', 'confirmed', 'completed') then
      return new;
    end if;
  end if;

  -- A real row update serializes different shifts, including stricter isolation
  -- levels where a mere lock plus COUNT could read an older transaction snapshot.
  update public.doctors set daily_patient_limit = daily_patient_limit
    where id = new.doctor_id returning daily_patient_limit into patient_limit;
  if not found then
    return new; -- The existing foreign key handles invalid doctor IDs.
  end if;
  select count(*) into booked_count from public.appointments a
    where a.doctor_id = new.doctor_id and a.preferred_date = new.preferred_date
      and a.id is distinct from new.id
      and a.status in ('pending', 'approved', 'confirmed', 'completed');
  if booked_count >= patient_limit then
    raise exception using errcode = '23514', constraint = 'doctor_daily_capacity',
      message = 'This doctor has reached the daily patient limit. Choose another date.';
  end if;
  return new;
end;
$$;

create or replace function public.guard_doctor_daily_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.daily_patient_limit < old.daily_patient_limit and exists (
    select 1 from public.appointments a
    where a.doctor_id = new.id
      and a.preferred_date >= (now() at time zone 'Asia/Manila')::date
      and a.status in ('pending', 'approved', 'confirmed', 'completed')
    group by a.preferred_date having count(*) > new.daily_patient_limit
  ) then
    raise exception using errcode = '23514', constraint = 'doctor_daily_limit_bookings',
      message = 'The daily limit cannot be lower than existing bookings on a current or future date.';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_doctor_daily_capacity() from public, anon, authenticated;
revoke all on function public.guard_doctor_daily_limit() from public, anon, authenticated;

drop trigger if exists enforce_doctor_daily_capacity on public.appointments;
create trigger enforce_doctor_daily_capacity
  before insert or update of doctor_id, preferred_date, status on public.appointments
  for each row execute function public.enforce_doctor_daily_capacity();

drop trigger if exists guard_doctor_daily_limit on public.doctors;
create trigger guard_doctor_daily_limit
  before update of daily_patient_limit on public.doctors
  for each row execute function public.guard_doctor_daily_limit();

commit;
