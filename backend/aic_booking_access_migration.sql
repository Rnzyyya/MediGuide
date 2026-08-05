alter table appointments
  add column if not exists consultation_mode text not null default 'face_to_face',
  add column if not exists appointment_type text not null default 'new',
  add column if not exists previous_doctor_name text,
  add column if not exists payment_type text not null default 'self_pay';

alter table appointments drop constraint if exists appointments_consultation_mode_check;
alter table appointments add constraint appointments_consultation_mode_check
  check (consultation_mode in ('face_to_face', 'online'));

alter table appointments drop constraint if exists appointments_appointment_type_check;
alter table appointments add constraint appointments_appointment_type_check
  check (appointment_type in ('new', 'follow_up'));

alter table appointments drop constraint if exists appointments_payment_type_check;
alter table appointments add constraint appointments_payment_type_check
  check (payment_type in ('self_pay', 'hmo'));

create index if not exists idx_appointments_assigned_doctor
  on appointments (doctor_id, archived_at, preferred_date, preferred_time);
