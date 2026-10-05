# Clinic reply recovery

Updated: 2026-10-05. Backend foundation only. Recovery defaults to disabled;
the current staff UI does not yet send reply keys or check receipts.

## Scope and contract

The existing atomic clinic reply operation remains unchanged for requests
without `Idempotency-Key`. Patient messages do not accept reply request keys.
When enabled, authenticated clinic replies may supply a key in this header,
never in a URL: `v1.<10-digit Unix seconds>.<lowercase UUID v4>`.

- Keys are scoped to the authenticated staff UUID and valid for 24 hours from
  issuance. A clock more than two minutes ahead is rejected.
- A keyed POST to `/api/clinic-messages` commits the message, appointment reply
  summary, content-free audit and receipt in one transaction. New replies return
  HTTP 201 with `retry_protected: true` and `replayed: false`.
- The same staff member, key and normalized appointment/message payload can
  receive the original message with HTTP 200 and `replayed: true`. Replay does
  not insert another message/audit or overwrite a later reply summary.
- Overlapping use of the key returns `clinic_reply_in_progress` instead of
  waiting or inserting another message. Changed payloads return
  `clinic_reply_key_conflict`. These results do not authorize a fresh write.
- GET `/api/clinic-messages/receipt` accepts the same header and requires clinic
  authentication. `saved` returns only appointment/message IDs, not message
  text. `not_confirmed` means no receipt was found, not that the write failed.
  Lookup makes no persistent database writes and is limited to 60 per minute.
- Current doctor linkage, assignment and active appointment access are checked
  before returning a saved receipt or original message. Another staff member
  cannot use the same raw key to discover the original staff member's receipt.
- Deleted appointment/message links are tombstones: HTTP 410
  `clinic_reply_gone`, never permission to recreate the original reply.
- Message and receipt responses, including errors, have `Cache-Control: no-store`.

This is not cross-staff deduplication, a delivery guarantee, or permission to
automatically retry after an uncertain response. A different key is a different
operation and can still create a duplicate. Expiry, conflict, in-progress,
missing/invalid responses, denied access, rate limits and service failures must
leave an unresolved UI operation blocked until safely reviewed.

## Privacy and database

`backend/clinic_reply_receipts_migration.sql` creates an additive, backend-only
table. It stores a staff-bound key hash, a keyed payload fingerprint, staff and
record IDs, and timestamps. It does not store raw request keys or message text.
The fingerprint uses the existing `PATIENT_ACCESS_PEPPER`; do not replace or
rotate that secret as part of enabling this feature.

RLS is enabled, browser/public roles have no table privileges or policies, and
the backend service role has explicit privileges. Enabled schema preflight
requires the table's columns, RLS, valid primary key and safe privileges.
Disabled preflight does not require the migration.

Expired receipts are ignored immediately. At most 100 expired metadata rows are
removed during a protected reply write, with locked rows skipped. Physical
cleanup is traffic-dependent, not a guaranteed deletion exactly at 24 hours.
Existing appointment deletion can leave its message record behind; the receipt's
missing appointment link still prevents replay or disclosure.

## Verification

On 2026-10-05:

- 347 backend unit/regression tests passed.
- 32 isolated PostgreSQL tests passed, including same-key races, lookup during
  processing, receipt insert rollback, later-summary preservation, actor scope,
  reassignment/archive denial, deletion tombstones, expiry cleanup and browser
  privilege denial. The disposable cluster was stopped and removed.
- Disabled recovery also passed with the receipt table temporarily absent:
  preflight and unkeyed replies work; keyed operations reject without writes.
- 359 frontend checks and the production build passed. No frontend code changed.

These checks use synthetic local records. No authenticated hosted reply writes,
live receipt-table installation or enabled production recovery are claimed.
Existing accounts, appointments and messages were not changed for testing.

## Rollout and next task

`CLINIC_REPLY_IDEMPOTENCY_ENABLED` defaults to false. Do not enable it yet.

1. Implement capability-gated staff reply keys and a read-only "Check reply"
   action. No automatic resend. Only a validated saved receipt matching the
   expected operation may resolve uncertainty; missing/error results stay locked.
2. Test account switches, section changes, reloads, malformed responses and
   desktop/phone recovery. Preserve the no-PHI/no-credential storage contract.
3. Obtain approval for the additive live table migration; apply it to the correct
   project and verify its columns, constraints, RLS and backend-only privileges.
4. Complete activation checks before enabling the flag. Confirm disabled legacy
   compatibility and retain the existing manual review fallback.

Backend commit `b57be6fa` is pushed. Render deployment
`dep-db1qrulg1s2s73a00tg0` was observed as Deploy succeeded/Live with that source
commit. The read-only public health check returned HTTP 200,
`clinic_reply_atomic: true` and `clinic_reply_retry_enabled: false`.
The migration remains unapplied and recovery remains disabled.
