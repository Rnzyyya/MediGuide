# Doctor Daily Patient Limit

Implemented on 2026-10-22. Production migration applied and read-only checks pass;
application deployment is the next step.

## Agreed Rule

- One doctor can accept at most 30 appointments per Manila calendar date, shared
  across every shift on that date. The setting is per doctor, not a clinic-wide
  limit, so existing test/other doctor accounts remain independent.
- Clinic managers can set a lower whole-number limit, from 1 through 30, in
  Doctors. The default for existing and new doctors is 30.
- Pending, approved, confirmed and completed appointments consume capacity.
  Declined and cancelled requests do not. Completed visits still count after
  archival; archiving is not a way to reopen daily capacity.
- Limits cannot be lowered below bookings already reserved on a current or future
  date. No existing appointment is automatically cancelled or deleted.
- Existing appointment-time rules still apply. A limit of 30 does not create 30
  time slots or shorten the existing 30-minute appointment interval.

## Enforcement

`backend/doctor_capacity_migration.sql` adds the checked doctor setting, a count
index and two protected trigger functions. A doctor-row write serializes new
reservations across different shifts. A stale repeatable-read transaction must
abort rather than admit an extra patient. Rescheduling within the same doctor/day
does not consume a second place; moving to another doctor/day rechecks that quota.

Trigger functions use a fixed empty search path and cannot be executed directly
by the browser roles. Startup preflight requires the column and enabled,
protected triggers. Public schedule responses expose only aggregate daily counts,
not patient identities. API quota failures are explicit HTTP 409 responses.

The frontend hides times when the doctor/day is full, refreshes a stale rejected
booking without clearing patient details, and retains the existing uncertain-write
and idempotent retry protections. Capacity is checked again by PostgreSQL even
if a client submits an old time or directly calls the API.

Concurrency design references:
[PostgreSQL isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
and [locking](https://www.postgresql.org/docs/current/explicit-locking.html).

## Verified Locally

- 237 focused backend unit regressions pass, including access/appointment,
  scheduling, archive, pagination, receipt, retention and login checks.
- 169 frontend booking, staff-session, write-recovery, layout, security-config
  and accessibility regressions pass, including seven new capacity tests.
- 45 checks pass in a runner-owned disposable PostgreSQL 17.11 cluster, including
  11 new daily-capacity checks: 30th versus 31st booking, original-key replay,
  different shifts competing for the final place, stale repeatable-read snapshot,
  concurrent limit reduction, lower caps, cancellation/decline, archived completed
  visits, same-day versus full-day rescheduling, independent doctors/dates, public
  count privacy, direct-SQL bounds and migration reapplication. Some individual
  checks cover more than one scenario. The runner stops and removes its own
  synthetic cluster; it accepts no external database URL.
- Production build succeeds (1,481 modules).
- After the subsequent chatbot clarification changes, the combined checkout also
  passes the full backend suite (1,140 tests), all frontend tests (1,487) and build
  (1,482 modules). See `CHATBOT_AMBIGUOUS_REFERENCE_CHECKS.md`; neither feature
  has been deployed yet; the production schema is now prepared as recorded below.
- Synthetic browser checks at 1280x720 and 390x844: doctor controls stay within
  the viewport; invalid 31 is rejected; 30/30 displays no time choices; 29/30
  displays one daily place remaining and permits selecting a preferred time.
  Fixtures are not a hosted/clinician test and cannot save clinic records.

Commands from the repository root:

```powershell
rtk npm run test:doctor-capacity
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend\booking_postgres_checks.py --bin-dir "<official-postgresql-bin>"
rtk npm run build
rtk proxy node scripts/doctor-capacity-ui-preview.mjs
```

The optional preview uses synthetic local services only: staff on port 5190,
full-day booking on 5191, and one-place-left booking on 5192. The staff fixture
accepts a synthetic email/password but rejects record mutations. Never enter
actual clinic credentials in this preview.

## Next: Production Rollout

User approved continuing rollout and signed in manually. The exact tested SQL
was applied to production project `mycdrjyxvypmkvnljmlc` on 2026-10-22. The first
editor attempt retained previous query text and failed parsing; the full document
was cleared and the exact migration then succeeded. All nine post-migration
checks pass: five auth accounts, five staff records, two doctors, six appointments
and six messages preserved; both doctors default to 30; integer/default/NOT NULL,
validated 1-30 constraint and locked function search paths verified. No existing
records were deleted, cancelled or reassigned, and no live test booking was made.

Read-only metadata from the dashboard was checked with the actual local schema
preflight validators, with both receipt requirements enabled: all 15 tables and
their required columns/RLS, active-slot index, receipt primary keys/access and
capacity triggers pass with no issues. This was a metadata-snapshot validation,
not a local CLI database connection. Render startup will run the connection-based
preflight during deployment. No local production credentials were stored.

1. Completed: apply `backend/doctor_capacity_migration.sql` and validate production
   metadata read-only. Precheck found no over-30 doctor/date groups.
2. Deploy backend and frontend together, then verify their release/health identity
   and read-only schedule counts. Do not create a live test booking without
   separate approval.

Rollback application code before removing schema objects. Leaving the additive
column and triggers in place preserves quota protection even with the older API;
that API may show a generic refusal instead of the new capacity message.
