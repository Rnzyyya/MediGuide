# Atomic clinic reply checks

Updated: 2026-10-05. Synthetic checks do not represent clinical validation or
successful authenticated writes on the hosted service.

## Contract and compatibility

`POST /api/clinic-messages` retains its existing request and HTTP 201
`{ "message": { "id", "appointment_id", "sender", "message", "created_at" } }`
response. For `sender: "clinic"`, authentication and assigned-doctor ownership
are checked inside the operation. The active appointment is locked for update;
message insertion, `clinic_reply` summary update and a content-free audit entry
commit together. A failure, including at commit, rolls back all three writes.
The audit records the actor and message ID, not the message content.

The doctor ownership query takes an update lock directly to avoid share-lock
upgrade deadlocks. Archive or reassignment committed while a reply waits is
rechecked before writing. `clock_timestamp()` records actual insertion time,
after the lock wait, rather than transaction-start time.

Patient messages still require patient access verification, do not alter the
clinic summary and do not create a clinic-reply audit entry. The API rejects
non-text/empty/overlong messages and missing appointment IDs. No copied patient
name or phone number is needed in the clinic reply payload.

The UI sends only this POST, not a preliminary appointment PATCH. The existing
success-envelope checker recognizes the actual `/api/clinic-messages` path;
the previous `/api/messages` spelling could misclassify a successful reply.
Pending/uncertain staff-write protection remains in force; no automatic resend
is introduced. The legacy appointment PATCH remains available for backwards
compatibility. Deploy the backend before switching the frontend to one request.
No schema migration, feature flag, new credential or account change is needed.

## Verification

- 333 backend unit checks pass, including 10 reply checks: staff roles, patient
  separation, forged clinic sender, wrong/unlinked doctor, archived appointment,
  input validation, private audit metadata and simulated failures.
- Disposable PostgreSQL 17.11: 22 checks pass (17 existing plus five reply
  checks). Real triggers verify rollback on summary, audit and deferred commit
  failure. Two simultaneous assigned-doctor replies wait on a real row lock,
  both commit without a lock-upgrade deadlock, and the summary matches the
  later message. A competing archive/reassignment rejects the waiting reply.
- The PostgreSQL runner accepts no external DSN, overrides database environment
  variables, runs on loopback and removes its own disposable cluster afterwards.
  It does not access production or Supabase Auth/Storage.
- 359 frontend checks and the production build pass, including single-request
  source contracts, real endpoint success confirmation, uncertain reply locking
  and the opt-in synthetic browser fixture. All other fixture mutations reject.
- Synthetic browser checks: double-click sends one POST and no appointment
  PATCH; the message appears once with a timestamp, the draft clears and
  controls unlock on confirmation. Desktop (1280px) and phone (320px) checks
  use fabricated records and a loopback API, not real clinic accounts. Both
  layouts have no horizontal overflow. An HTTP 503 reply leaves staff writes
  locked after navigation to Staff. Manual typed/checkbox recovery clears the
  reply draft and does not dispatch another request; the fixture count stays
  at one POST with no summary PATCH.

Commands (PowerShell, repository root):

```powershell
rtk proxy backend/flask_env/Scripts/python.exe -B -m unittest discover -s backend -p "test_*.py"
rtk proxy backend/flask_env/Scripts/python.exe -B backend/booking_postgres_checks.py --bin-dir "C:/path/to/pgsql/bin"
rtk proxy node --test "scripts/test-*.mjs"
rtk proxy npm.cmd run build
```

## Deployment and remaining boundaries

Backend commit `68521bc2` is pushed. Render deployment
`dep-db1pmiivcj2c73ah66v0` is Live. The public health route returned HTTP 200
with `clinic_reply_atomic: true` before the single-request frontend was
published. Frontend application commit `54dd91e6` is pushed; Vercel deployment
`FUG1FxNryABB84DpEG4oTS9fRUAR` is Ready and assigned the production alias.
Read-only checks of the public production bundles confirm:

- `/assets/index-CbRFxdiD.js` references the updated clinic/service chunks.
- `ClinicAdmin-CbUpci6t.js` sends one clinic-message POST, omits the preliminary
  summary PATCH and copied patient name/phone, and clears the draft after success.
- `appointmentService-D2P9lP1G.js` confirms the actual message endpoint envelope.

No authenticated live reply was submitted solely to test deployment. No live
accounts, roles, appointments, schema, flags or credentials were modified.
Temporary browser tabs, viewport overrides and local servers were closed after
verification. This public check verifies rollout, not a hosted database write.

Atomicity is not idempotency: deliberately repeating the same POST can still
insert another message. Session recovery is not a cross-browser lock or a
server-issued completion receipt. Hosted role/authenticated mutation checks and
real assistive-technology testing remain unverified. Next: server-backed reply
receipts and safe recovery for lost confirmations, after this rollout is verified.
