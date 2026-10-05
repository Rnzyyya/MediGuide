# Clinic reply recovery

Updated: 2026-10-05. Backend and capability-gated staff UI implemented.
Live recovery remains disabled until protected database setup and activation
verification are complete.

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

The subsequent UI phase passes 400 frontend checks and the production build.
It includes real local HTTP fixture integration and adversarial recovery checks
for malformed/missing receipts, HTTP failures, strict POST confirmation matching,
duplicate clicks, identity changes (including sign-out then the same account),
stale lookups, storage failure and reloads.

Synthetic browser checks at 1280x800 and 320x568 confirm:

- Double-click reply sends one POST; changing sections keeps mutations locked.
- Double-click Check reply makes one GET while busy. A not-confirmed receipt
  keeps the lock and displays a warning, without another POST.
- A saved receipt clears all unsent workspace drafts, unlocks mutations and
  refreshes records. Counters show one POST and two explicitly requested GETs.
- Reload preserves only the pending marker. After fixture sign-in, there is no
  Check reply button; manual review requires acknowledgement and CHECKED, clears
  drafts and makes no resend. There is no horizontal overflow at either size.

These are fixture/browser checks, not hosted authenticated recovery or a real
screen-reader audit. The fixture contains synthetic data and only explicitly
opted-in local reply mutations; other mutations still reject.

## Staff UI behavior

Before an explicit staff reply, a no-store health check reads the backend's
`clinic_reply_retry_enabled` capability. Only boolean true enables a new
staff-bound key. False, missing, malformed or unavailable capability retains the
existing unkeyed reply flow. No POST is automatically repeated in either mode.

The key and expected staff/appointment identifiers stay in memory only. Only the
existing literal pending marker is persisted in tab storage. Sign-out/account
change discards recovery context without clearing an unresolved marker. Refresh
of credentials for the same identity does not discard it. A sign-out and return
to the same account invalidates delayed completions from the earlier session.

The Check reply button is available only for an uncertain keyed reply belonging
to the current staff identity. It makes an authenticated, no-store GET, with the
key in a header and no message payload. Only a saved receipt with the matching
appointment and a valid message identifier may clear that exact unresolved
operation. Stale/malformed/error/missing results cannot unlock another operation.
Keyed POST errors, including 409/410, remain unresolved rather than granting
permission to send another reply. Bilingual privacy copy describes this scope.

Lookup is explicitly user-triggered, has a synchronous duplicate guard, and
disables both checking and manual acknowledgement while in progress. Section
changes clear stale lookup feedback without cancelling the server request.

## Rollout and next task

`CLINIC_REPLY_IDEMPOTENCY_ENABLED` defaults to false. Do not enable it yet.

1. Obtain approval for the additive live table migration; apply it to the correct
   project and verify its columns, constraints, RLS and backend-only privileges.
2. Complete activation checks before enabling the flag. Confirm disabled legacy
   compatibility and retain the existing manual review fallback.

Backend commit `b57be6fa` is pushed. Render deployment
`dep-db1qrulg1s2s73a00tg0` was observed as Deploy succeeded/Live with that source
commit. The read-only public health check returned HTTP 200,
`clinic_reply_atomic: true` and `clinic_reply_retry_enabled: false`.
The migration remains unapplied and recovery remains disabled.
