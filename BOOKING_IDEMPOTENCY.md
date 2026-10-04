# Booking retry protection

Updated: 2026-10-04. Implemented behind separate backend/frontend flags; not
activated on the live site. This is booking reliability evidence, not clinical
accuracy or a security certification.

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
There is no automatic retry or same-request retry button in this checkpoint.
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

The CLI read-only schema preflight could not connect in this session. Therefore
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

## Evidence and next task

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
Next: isolated real-PostgreSQL concurrency/readiness verification, followed by
coordinated activation. A same-key retry control would be a separate UX change
with an in-memory original payload snapshot and no persisted personal data.
Real screen-reader testing and independent clinical review remain open.
