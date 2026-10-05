# Booking retry protection

Updated: 2026-10-05. Enabled in production through separate backend/frontend
flags; source defaults remain off. This is booking reliability evidence, not
clinical accuracy or a security certification.

## Protocol

When enabled, the browser creates a secure UUID-based `Idempotency-Key` for a
submission. The key contains a version and issued-at time and expires after
24 hours. The backend fingerprints validated, normalized booking fields using
HMAC with the existing access-code pepper. A transaction-scoped advisory lock
serializes attempts with the same key even before a receipt exists. PostgreSQL
releases these locks when the transaction ends; see the
[PostgreSQL locking documentation](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS).

The appointment and its receipt commit together. A completed replay returns
HTTP 200 with the original appointment and access code instead of inserting
another appointment; first creation returns HTTP 201. The existing active-slot
unique index still protects different keys competing for the same doctor/time.

- A busy key returns `booking_in_progress` without creating a record.
- Changed details with the same key return `booking_key_conflict`.
- Expired/future keys are rejected; expiration is also checked using DB time.
- Deleted, archived, or anonymized appointments are not recreated by replay.
  A deleted appointment leaves a receipt tombstone until expiry.
- Legacy callers without a header keep the existing booking path. Sending a
  key while the backend flag is off fails closed with HTTP 503.
- Existing consent, validation, rate limits, and approved-origin checks remain.
  Appointment responses now include `Cache-Control: no-store`.

## Data protection and recovery limits

Receipts contain only key/payload hashes, appointment ID, and timestamps. They
do not store raw request keys, submitted health/contact fields, or access codes.
The access code is derived server-side with a domain-separated HMAC so it can
be returned after a lost response without storing the plaintext code.

Treat the raw key as a secret: do not log it or put it in URLs/analytics. The
browser keeps it in memory only; session storage keeps only the existing
non-personal pending marker. Reload recovery still requires clinic confirmation.
The 2026-10-05 client adds a manual same-request retry using an original JSON
payload snapshot and selected File references held only in memory. There is no
automatic retry. A reload/remount loses that snapshot and cannot retry with a
fresh key. Expired, conflicting, invalid or unavailable original bookings require
clinic confirmation. Any failed retry remains uncertain, including HTTP 4xx;
it does not prove the first attempt was not saved. Busy/rate-limited retries
temporarily disable the control. See `BOOKING_RETRY_CHECKS.md` for local evidence
and hosted-test limits.
Do not claim retries across browser sessions are implemented.

Expired receipt metadata is removed during successful keyed transactions.
No traffic means cleanup does not run; no scheduled cleanup job was created.
Rotating the existing pepper invalidates replays and requires a separate
credential/retention plan. Do not rotate it as part of routine activation.

## Verified production schema

With the user's approval, `backend/booking_idempotency_migration.sql` was run
against production project `mycdrjyxvypmkvnljmlc` on 2026-10-04. The editor
reported success. A read-only metadata query confirmed:

- RLS enabled; `anon` and `authenticated` have no SELECT/INSERT/UPDATE/DELETE.
- The existing backend `service_role` has SELECT and INSERT privileges.
- Primary key is `key_hash`; appointment FK uses `ON DELETE SET NULL`.
- Receipt count is zero. No appointments, accounts, or doctor profiles changed.

The earlier CLI read-only schema preflight could not connect. A later check
confirmed no local backend database URL is configured, and the default Python
lacks the PostgreSQL driver (the existing `backend/flask_env` has it). Therefore
the live metadata check is not a successful backend connection/preflight result.
No deployed feature flag was changed.

## Activation sequence

1. Review/push the code with both flags unset or false. Apply the additive
   migration before any activation; it is already verified in the named project.
2. Run the backend preflight with process-scoped
   `BOOKING_IDEMPOTENCY_ENABLED=true`. It requires receipt columns/RLS and a
   ready, valid primary key in addition to the existing active-slot index.
3. Verify concurrent same-key attempts, different-key slot conflicts, replay,
   and rollback on an isolated real PostgreSQL database with synthetic records.
   Do not run destructive or clinical-data tests against production.
4. After readiness checks, enable backend `BOOKING_IDEMPOTENCY_ENABLED=true`
   and deploy/verify it before building the frontend with
   `VITE_BOOKING_IDEMPOTENCY_ENABLED=true`. Keep the existing pepper unchanged.
5. Verify deployment and an explicitly approved synthetic workflow. A source
   bundle check alone does not establish live duplicate-prevention behavior.

For rollback, disable/rebuild the frontend first, then disable the backend flag.
Leave the protected table in place; disabling flags does not remove data. An
already-loaded keyed client will fail closed if the backend is disabled.

## Initial implementation evidence

All 310 backend tests, 34 booking tests, 182 chatbot tests, 4 accessibility-source
checks, and the frontend build pass. Backend idempotency tests use a transaction
double, not PostgreSQL concurrency. Tests cover replay identity/code, normalized
payloads, changed-payload rejection, expiry/lock failures, tombstones, rollback,
consent, no-store, flag gating, malformed keys, and CORS.

The local browser with the frontend flag on sent a valid key to a loopback-only
fixture. Its synthetic 503 response produced the focused recovery warning and
disabled resubmission. The fixture requires the key and never saves records,
accesses a database, or logs request bodies. Reproduce using:

```powershell
rtk proxy node scripts/booking-accessibility-fixture.mjs server keyed
```

In a separate process, set `VITE_API_URL=http://127.0.0.1:5000` and
`VITE_BOOKING_IDEMPOTENCY_ENABLED=true`, then run Vite on an unused local port.
Use synthetic fields only and stop the temporary processes after checking.

The earlier recovery deployment was verified in the live JavaScript bundle,
not by causing a live failed booking. No production request was submitted.

## Real PostgreSQL verification: 2026-10-04

`backend/booking_postgres_checks.py` now provides a repeatable isolated check.
It starts a fresh password-protected SCRAM PostgreSQL cluster, binds only to
`127.0.0.1`, accepts no external DSN, and uses a generated test-owner password
that is neither logged nor put in command arguments. It does not install a
Windows service. PostgreSQL 17.11 portable binaries came from the
[official EDB download page](https://www.enterprisedb.com/download-postgresql-binaries)
and were extracted into a temporary runtime directory, not committed.

The runner applies the repository base, patient-record, amendment, appointment-
document, and booking-receipt migrations unchanged. A local `storage.buckets`
stub allows the document migration to run without Supabase Storage. Local
non-login roles reproduce receipt privileges; endpoint queries run as the
existing backend `service_role`, not the test owner. Auth/Storage services and
hosted networking are not reproduced.

All nine real-database checks and three runner-safety checks pass:

- Overlapping same-key requests return one creation and `booking_in_progress`;
  a replay after the response is discarded returns the original record/code.
- Different keys for the same slot visibly wait on the shift lock; the loser
  returns `slot_unavailable` with no orphan patient or receipt.
- Changed details cannot disclose the original appointment/access code.
- Normalized retries return the original booking even after shift closure and
  cancellation, without creating another record.
- Deletion sets the receipt FK to NULL and prevents recreation; archive and
  anonymization prevent access-code recovery.
- An actual PostgreSQL trigger failure during receipt insert rolls back the
  appointment and patient writes. Retrying after removing the trigger succeeds.
- DB-clock expiry rejects a key and expired metadata cleanup is exercised.
- The flag-enabled preflight passes on all 14 local tables. Both browser roles
  lack every receipt DML privilege and actual SELECT attempts are denied.
- Safety guards reject invalid ports/missing passwords, ignore external DB
  environment settings, and reject absent binaries before starting a process.

Successful cleanup was verified: the server stopped and its synthetic cluster
directory was removed. Cleanup retains the directory if stopping fails. The
portable binaries remain available for repeating tests; no production records
or accounts were used, deleted, or altered. All 310 backend unit tests were
rerun and pass; frontend code and frozen clinician-review packets are unchanged.

From the repository root on this machine, using the existing backend runtime:

```powershell
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend\booking_postgres_checks.py --bin-dir "$env:TEMP\orthoguide-postgres-17.11-5\pgsql\bin"
```

On another machine, install the existing backend requirements in a virtual
environment and pass its Python plus an official PostgreSQL `bin` directory.
The runner generates its own cluster and connection parameters. Never substitute
a production DSN; the runner intentionally has no such option. Default unit-test
discovery does not start this database integration runner.

## Production activation: 2026-10-04

A fresh read-only metadata check against `mycdrjyxvypmkvnljmlc` passed all
eight receipt checks: columns, RLS, ready/valid exact primary key and expiry
index, denied browser-role DML, backend DML privileges, and the SET NULL FK.
The receipt count before activation was zero. This supersedes the earlier
local CLI connection limitation; the successful hosted preflight below is
separate evidence from the metadata query.

Activation was backend-first, with the existing access-code pepper unchanged:

- Render `BOOKING_IDEMPOTENCY_ENABLED=true`: deployment
  `dep-db12das9v7es73dk3rr0`, source `595bc9bc`, succeeded and became Live.
  At 18:14:16 GMT+8 its startup reported all 14 required tables have RLS and
  required booking indexes are ready; it became live at 18:14:25.
- Vercel `VITE_BOOKING_IDEMPOTENCY_ENABLED=true`: Config variable scoped only
  to Production. A fresh no-cache rebuild `GYUvoKE3yhTQL8LWHSwZ1QUnFF59`
  from `595bc9bc` is Ready and assigned to `medi-guide-opal.vercel.app`.
- The public API health check returns `status: ok`. An approved-origin OPTIONS
  request returns HTTP 200, allows `content-type, idempotency-key`, and uses
  `Cache-Control: no-store`.
- The alias serves entry `index-BdiP5KkT.js`, booking
  `Appointments-D9LFnftt.js`, and shared `jsx-runtime-aZMdot-D.js`. The shared
  asset contains the literal flag `true` and its equality check; booking uses
  that flag for the in-memory key factory. The service asset contains the
  `Idempotency-Key` header. The live booking form loads without submitting.

Preview/local settings and source defaults were not enabled. No appointments,
accounts, doctor profiles, or clinician-review packets were changed. No live
booking POST, deliberate failure, replay, or production concurrency test was
performed. Deployment/configuration checks do not establish hosted replay
behavior; the nine real transaction checks above ran only in an isolated DB.

The same-key client control was implemented and locally validated on 2026-10-05;
see `BOOKING_RETRY_CHECKS.md`. A separately approved hosted synthetic replay
workflow, real screen-reader testing and independent clinical review remain open.
