# Clinic reply recovery

Updated: 2026-10-07. Backend and capability-gated staff UI implemented.
The protected live table is installed and verified. Recovery is now enabled
with explicit approval; hosted startup/public boundary checks pass. No
authenticated hosted reply test has been performed in this phase. On 2026-10-07,
the user approved one named synthetic appointment and exactly one test clinic
reply, with read-only verification and no record/account deletion. Execution
is pending an authenticated browser session; activation approval alone did not
authorize this test.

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

These checks use synthetic local records. At this backend test checkpoint the
live table was not installed. No authenticated hosted reply writes or enabled
production recovery are claimed.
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

`CLINIC_REPLY_IDEMPOTENCY_ENABLED` defaults to false. The approved live service
now explicitly sets it true; see Approved activation below.

Completed on 2026-10-05 with the user's explicit approval to prepare the empty,
protected table only:

- Verified the live project is `mycdrjyxvypmkvnljmlc`, OrthoGuide/main Production.
  The receipt table was absent before running the additive migration.
- The migration reported Success. No rows returned. A subsequent read-only
  catalog/count query and its result JSON confirmed the following:

| Check | Result |
| --- | --- |
| Receipt row count | 0 |
| RLS enabled; no browser policies | true |
| Public, anon and authenticated table privileges denied | true |
| Backend SELECT, INSERT, UPDATE and DELETE grants | true |
| Valid, ready, single-column key_hash primary key | true |
| Two foreign keys with SET NULL deletion behavior | true |
| Two hash check constraints; expiry index present | true |
| Expected columns in order | key_hash, payload_hash, actor_id, appointment_id, message_id, expires_at, created_at |

During table preparation, no existing accounts, appointments or messages were
changed, no recovery flag was enabled and no production test reply was sent.

Application commit `0ca70df3bef2fc931e37d08912e49f2f4e2e725a` is pushed.
Vercel deployment `2F16YbLbFoS7GFxtWybtzaGTEJTw` was observed Ready with that
source commit and the `medi-guide-opal.vercel.app` production alias. Read-only
public bundle inspection confirms Check reply in `ClinicAdmin-BwAyUCrl.js`, and
capability gating, Idempotency-Key and `/api/clinic-messages/receipt` in
`appointmentService-Dy3DCsKt.js`. This verifies deployed code, not an enabled
or authenticated hosted recovery workflow.

Next:

1. Use the 2026-10-07 approval only for one "Reply Recovery Test" synthetic
   appointment and exactly one test clinic reply using an existing test account.
   Preserve it and all accounts. The browser was signed out at preparation;
   await user sign-in rather than retrieve credentials or bypass authentication.
2. Verify one persisted reply, correct receipt access and no automatic resend
   before calling the authenticated hosted workflow live-tested. Preserve the
   uncertain-write lock and manual review fallback throughout.

Backend commit `b57be6fa` is pushed. Render deployment
`dep-db1qrulg1s2s73a00tg0` was observed as Deploy succeeded/Live with that source
commit. The read-only public health check returned HTTP 200,
`clinic_reply_atomic: true` and `clinic_reply_retry_enabled: false`.
A fresh read-only public health check after live table preparation returned
HTTP 200 with `clinic_reply_atomic: true` and
`clinic_reply_retry_enabled: false`. Recovery remained disabled at that checkpoint.

## Activation readiness

The preflight has an explicit read-only option that requires the reply table,
RLS, primary key and backend-only privileges without changing the feature flag:

```powershell
rtk proxy backend/flask_env/Scripts/python.exe -B backend/schema_preflight.py --require-clinic-reply-receipts
```

Run this only in a trusted environment configured for the approved target
database. Do not print or copy the DSN, passwords or pepper. Normal startup
without the option keeps its existing feature-dependent behavior. The option
does not enable endpoints, create receipts or alter the schema.

On 2026-10-05, a guarded local attempt stopped before connecting because its
configured database did not match the approved live project. No local database
configuration was changed. Instead, the signed-in live Supabase SQL editor ran
a catalog-only readiness query derived from the current required-column lists,
including both booking and reply receipts. The result confirmed:

- 15 expected tables; no missing columns or missing/RLS-disabled tables.
- Active booking index unique, valid and ready, with exact ordered keys
  doctor_id/preferred_date/preferred_time and only pending/approved/confirmed.
- Reply key primary index ready; no reply browser policies or browser grants;
  backend SELECT/INSERT/DELETE privileges present; zero reply receipt rows.

This is live catalog evidence, not a hosted execution of the Python CLI using
Render's credentials. The enabled startup was not verified at this readiness
checkpoint; it was subsequently verified during approved activation below.
Authenticated hosted reply recovery remains unverified. No records were written.

Current validation passes 351 backend unit checks, 400 frontend checks, the
production build and 33 disposable PostgreSQL checks. The new real-database
rollback check saves a keyed reply, disables recovery, verifies both keyed POST
and receipt GET return 503 without changing it, and sends a separate deliberate
legacy reply. After re-enabling, lookup and replay recover the first message
without replacing the later summary: two messages/audits and one receipt remain.
The explicit readiness option passes while the flag remains false. The synthetic
cluster was stopped and removed. No live setting or record was changed by these
readiness tests.

Readiness commit `836d2aed00445471b30ddd1f899119a3f4af954f` is pushed. Render
deployment `dep-db1rpbdg1s2s73a1etq0` was observed Deploy succeeded/Live with that
source commit. Its normal startup logged a successful 14-table schema preflight.
A read-only public health check after deployment returned HTTP 200, atomic
replies true and reply recovery false. A focused approval question was sent for
enabling recovery only; it excludes creating or sending a hosted test reply.
That approval was subsequently received, and activation is recorded below.

## Approved activation

On 2026-10-05, the user approved: "Yes, enable recovery only." The only Render
environment change was adding `CLINIC_REPLY_IDEMPOTENCY_ENABLED=true` to
`srv-d9iv76jeo5us73aj3r60`. Existing variables, database configuration and secrets
were preserved; no credentials were revealed, replaced or rotated.

Using Save and deploy reused source `836d2aed00445471b30ddd1f899119a3f4af954f`.
Environment deployment `dep-db1rrou0tbcc73c6sc50` was observed Deploy succeeded/Live.
The new worker logged successful enabled schema preflight for 15 required tables.
Read-only public GET/OPTIONS checks then confirmed:

| Check | Result |
| --- | --- |
| Public health | HTTP 200 |
| clinic_reply_atomic | true |
| clinic_reply_retry_enabled | true |
| Unauthenticated receipt GET | HTTP 401, Cache-Control: no-store |
| Receipt CORS preflight | HTTP 200, live frontend origin allowed |
| Browser request headers | Authorization and Idempotency-Key allowed |

No production appointment, message or account was created, edited or deleted for
activation/testing. These checks verify enabled startup and public boundaries,
not authenticated hosted recovery, actor isolation or lost-confirmation behavior.
Those behaviors passed synthetic local tests but still need a separately approved
hosted workflow. Activation approval is not permission for test reply writes.

## Rollback procedure

If activation fails readiness or reply confirmation checks:

1. Set only `CLINIC_REPLY_IDEMPOTENCY_ENABLED=false` on the approved Render
   service, save/redeploy, and wait for the new deployment to be Live. Verify
   public health is HTTP 200 with `clinic_reply_retry_enabled: false` and
   `clinic_reply_atomic: true`. Keep normal startup preflight enabled.
2. Preserve the receipt table, existing receipts and `PATIENT_ACCESS_PEPPER`.
   Do not drop/truncate the table, rotate secrets, delete accounts or erase
   conversations as part of rollback. Previously dispatched requests may still
   complete; changing a flag is not proof that a pending write was cancelled.
3. Leave uncertain staff operations locked. While disabled, Check reply returns
   unavailable rather than confirming failure. Review the actual conversation
   with the clinic, then use the existing manual acknowledgement to clear drafts.
   Do not resend the uncertain draft with a fresh key or as an unkeyed POST.
4. New, separate deliberate replies use the existing unkeyed atomic flow after
   health advertises false. Re-enable only after resolving the activation issue;
   still-valid original receipts remain usable subject to current actor/access
   checks. Expired or missing receipts never authorize an automatic resend.

Live flag changes and synthetic hosted reply writes require focused approval.

## Repeatable public verification

On 2026-10-07, `scripts/verify-reply-recovery.mjs` passed against the approved
live API/frontend origins. It makes four credential-free GET/OPTIONS requests:
enabled atomic/recovery capabilities, receipt HTTP 401 with no-store, exact
frontend CORS with GET and required headers, and unrelated-origin denial.
Redirects are refused, URLs must be origin-only, requests have bounded timeouts,
errors are sanitized, and no failed request is automatically repeated.
All 425 frontend checks, including 25 verifier regressions with real loopback HTTP
and redirect refusal, and the production build passed. Backend code, schema and
live settings were unchanged.

```powershell
rtk proxy npm.cmd run verify:reply-recovery -- https://orthoguide-api.onrender.com https://medi-guide-opal.vercel.app
```

The command does not write records, use authentication, submit messages, create
receipts or test actor isolation/lost confirmation. Its output explicitly keeps
authenticated recovery unverified. Do not use it as continuous uptime traffic.
