# Clinic reply recovery

Updated: 2026-10-08. Backend and capability-gated staff UI implemented.
The protected live table is installed and verified. Recovery is now enabled
with explicit approval; hosted startup/public boundary checks pass. On 2026-10-07,
the approved single synthetic appointment and authenticated clinic reply were
completed. Read-only database checks confirm one message, one matching protected
receipt and one reply audit. The conversation survives refresh with one message.
The subsequent approved local-tool run against the actual hosted API verified
authenticated receipt GET after a withheld successful confirmation, with exactly
one additional reply and no resend. This is not fault injection in the deployed
workspace UI. On 2026-10-08, a separately approved doctor-authored reply and
sender/other-doctor receipt GETs verified hosted receipt isolation with exactly
one additional reply and no resend. Live keyed POST replay remains unverified.
See Authenticated controlled loss result and Two-doctor hosted result below.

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

1. The 2026-10-07 one-appointment/one-reply approval has been used. Preserve the
   named test record, its shift and all accounts; do not send another reply or
   create another appointment under that approval.
2. Plan a supported, controlled response-loss test and doctor receipt-access
   checks. Obtain new, focused approval before additional live writes or changes
   to test accounts. Do not extract browser credentials or receipt keys from
   hidden application state. Preserve uncertain-write locks and manual review.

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

## Authenticated hosted persistence check

On 2026-10-07, after user sign-in, the live super-admin Requests UI sent exactly
one clinic reply for the explicitly approved synthetic appointment. The user
also separately approved one future test-doctor shift and a guarded correction
of that newly created shift. All earlier accounts and records were preserved.

- Existing doctor: Test Doctor. Shift: October 8, 2026, 09:00-09:30, Manila time.
- Synthetic appointment: Reply Recovery Test, October 8 at 09:00, pending.
- Reason explicitly states a technical test only, with no consultation requested.
  No real patient data, email, documents or medical advice were submitted.
- Exactly one reply button click sent "Synthetic reply test only." The draft
  cleared and the timestamped conversation showed one message.
- Refresh appointment records was used for a subsequent read, not another reply.

Read-only SQL was restricted to the synthetic name/ID. Baseline: no appointment
with that name; after booking: one appointment, zero messages and zero receipts.
After the reply:

| Check | Result |
| --- | --- |
| Test appointment | one, pending, approved shift/date/time |
| Reply summary equals the test message | true |
| Conversation messages | 1 |
| Protected receipts | 1 |
| Reply audit records | 1 |
| Unexpired receipt links to the exact message and same audit actor | 1 |
| Conversation after read-only refresh | same single message |

Synthetic identifiers, for avoiding accidental duplicate tests:

- Shift: `d209bcb9-e4e9-4743-9c82-f9abddfd307b`.
- Appointment: `21c135fe-0adc-4ba8-be77-a3e28a2027e3`.

No receipt hashes, raw keys, access codes, passwords or auth tokens were exported.
The booking also creates its normal synthetic patient profile. The shift,
appointment, profile, message, receipts and audit records were retained. No
existing appointment/account was edited, archived or deleted; no role, schema,
feature flag or secret changed during this test.

During automated shift entry, date/time values displayed the approved values
but the submission saved the defaults (October 7, 09:00-10:00). Testing stopped.
After separate explicit approval, the new shift was identified by its exact ID,
creation timestamp and Test Doctor linkage, and verified to have zero bookings.
A bounded transaction locked that row, rechecked all guards and absence of
bookings, corrected only its date/time, and added a content-free correction audit
attributed to the original creation actor. The corrected row was verified before
booking. Native keyboard events then updated the booking's controlled date input
and showed the expected available slot. This is an automation input discrepancy,
not proof that ordinary manual date/time entry is defective; do not claim a
product fix without a separate reproduction and regression test.

This test verifies authenticated live reply creation and durable receipt
persistence only. It did not lose a response, click Check reply, replay a POST,
switch doctors or test the authenticated receipt endpoint. Local regression
coverage for those cases remains separate from hosted evidence. The approved
one-reply scope is exhausted; further live mutations need new focused approval.

## Controlled loss verification tool

Prepared on 2026-10-07. The user separately approved one additional reply,
"Synthetic lost-confirmation test only.", on the existing synthetic appointment
above, using a local verification tool against the live API. This approval does
not permit a second appointment, another reply, account changes or deletion.
The subsequent authenticated run below used that additional approval once.

`scripts/reply-loss-relay.mjs` is NOT a deployed feature or general proxy. It
serves a small local page and the existing requester/recovery modules, listens
only on `127.0.0.1:5188`, and refuses live forwarding by default. With explicit
arming it permits only the fixed API origin, three bounded login attempts with
current super-admin verification, health reads, the exact synthetic conversation,
one pinned keyed clinic reply and its matching receipt reads. Unknown paths,
other writes, other payloads/keys, foreign origins/Host values and redirects are
rejected. No cookies or caller-supplied proxy headers go upstream.

The reply budget is consumed BEFORE dispatch and never restored after failure,
timeout or disconnect. A scoped pre-dispatch conversation read also rejects an
already-existing exact test reply, preventing a normal tool restart from sending
another copy. Do not restart to retry any uncertain write. The server stops after
15 minutes; expiry never authorizes a resend. This tool intentionally has no
replay or cross-doctor mode.

Tokens, passwords and raw request keys are transient in memory only, never
printed or written to files/storage. Login discards refresh tokens; the relay
keeps only hashed token/key bindings and content-free counters. The UI keeps
the access token and recovery context in memory, not browser storage. Receipt
responses expose only status/appointment/message IDs; conversation responses
expose IDs/sender and whether a message is the exact synthetic test string, not
the text. The tool uses self-only CSP, no-store and no external assets.

The relay withholds the POST confirmation. Check reply uses the unchanged
application recovery controller's explicit GET and resolves only the matching
receipt. The final PASS additionally requires one dispatched write, a withheld
valid HTTP 201 confirmation, one matching synthetic reply and exactly one more
conversation message than the baseline. A passing local fixture is NOT evidence
of hosted recovery or the deployed workspace UI.

```powershell
# Synthetic tests only; no live API requests or credentials.
rtk proxy node --test scripts/test-reply-loss-relay.mjs
rtk proxy node scripts/reply-loss-browser-fixture.mjs
# Unarmed preview; no live forwarding.
rtk proxy node scripts/reply-loss-relay.mjs
# Only with focused approval and manual sign-in; not for deployment.
rtk proxy node scripts/reply-loss-relay.mjs --allow-one-synthetic-reply
```

20 relay checks and the related existing recovery checks passed (141 total),
plus production build. A browser exercise against the synthetic-only transport
verified password visibility, lost-confirmation resend locking and explicit
receipt recovery. Desktop 1280px and mobile 390px had no horizontal overflow.
The synthetic fixture was stopped and its tab closed before the live run.

### Authenticated controlled loss result

On 2026-10-07, the existing super-admin account signed in through the local tool
to the existing hosted authentication endpoint. The verified session permitted
the scoped conversation baseline read: one existing message, zero matches for
the new exact test string. Send was clicked exactly once. The relay received the
hosted API's HTTP 201 with `retry_protected: true`, `replayed: false` and matching
appointment/sender/message/valid message ID; it then discarded that confirmation
and returned a synthetic HTTP 503 to the unchanged application requester.

The recovery controller kept the reply uncertain and locked resend. One Check
reply click made an authenticated receipt GET with the original in-memory key;
the matching saved receipt resolved the uncertainty. The final read-only
conversation count was two messages, with exactly one match for the new string.
Content-free relay counters required one reply dispatch, a withheld valid saved
confirmation and a receipt lookup before the visible PASS. No automatic or
manual resend, replay POST, new appointment, account edit or deletion occurred.
The existing test shift/appointment/profile and both synthetic replies are kept.
The deployed Requests UI was then refreshed read-only; it shows each of the two
exact synthetic reply strings once. No message was sent from that refresh.

This verifies the actual hosted reply/receipt endpoints with the production
requester/recovery modules under controlled response loss. The UI was the local
verification page, not fault injection in the deployed workspace. It does not
prove cross-doctor receipt isolation, live keyed replay, or arbitrary network
failure behavior. Existing automated coverage remains separate evidence.
Credentials/raw keys were not exported in evidence or stored in project files.
The temporary relay was stopped and its tab closed after proof capture. The
additional one-reply scope is exhausted. Next: separately scoped read-only
cross-doctor receipt-access testing; no further live writes are authorized here.

## Two-doctor hosted verification tool

Prepared on 2026-10-08; hosted run subsequently completed as recorded below.
The user approved
one new exact reply, "Synthetic doctor receipt isolation test only.", on the
existing Reply Recovery Test appointment. Preserve every account and record.
Do not reuse the earlier one-reply permissions or create another appointment.

`scripts/doctor-receipt-relay.mjs` is separate from the used loss-test tool.
It binds loopback only, is disabled by default, expires after 15 minutes and
accepts only fixed same-origin routes. It pins the assigned Test Doctor and
other doctor emails, verifies their distinct authoritative doctor roles and
rechecks both before sending. Preflight checks active recovery, assigned
conversation access, other-doctor 404/no-store and absence of the exact test
reply. Its one write budget is consumed before preflight, including failures;
no replay, arbitrary target/payload, account change or deletion is allowed.
Sessions and raw key stay only in relay memory, never logs/browser storage.
Live doctor email bindings come from process environment, not committed source;
the default bindings are non-deliverable synthetic fixture addresses.
Passwords are cleared after each sign-in; provider errors are sanitized.

After its one send, explicit verification forwards only receipt/conversation
GETs. Both actors receive the same raw key but separate authentication. PASS
requires protected HTTP 201, a matching sender receipt, exact other-doctor
not_confirmed without links, exactly one new test reply and no-store. An absent
or uncertain result is never permission to resend. The relay permits at most
two read-only verification attempts; the UI offers one.

27 new relay tests plus the 20 existing loss-relay tests passed (47 total).
They cover origin/Host controls, pinned identity/role, token minimization,
expiry during preflight, concurrency, restart duplicates, uncertain writes,
receipt mismatch/disclosure and false-PASS prevention. A synthetic browser
exercise reached PASS, cleared password fields and kept Send locked, with no
horizontal overflow at the observed desktop viewport. These are local tests,
not hosted cross-doctor evidence.

```powershell
rtk proxy node --test scripts/test-doctor-receipt-relay.mjs scripts/test-reply-loss-relay.mjs
# Only after focused approval; have the user sign in manually with both doctors.
$env:DOCTOR_RECEIPT_SENDER_EMAIL = Read-Host 'Approved assigned doctor email'
$env:DOCTOR_RECEIPT_OTHER_EMAIL = Read-Host 'Approved other doctor email'
rtk proxy node scripts/doctor-receipt-relay.mjs --allow-one-doctor-reply
```

Local URL: `http://127.0.0.1:5189`. Do not deploy this tool or retain credentials,
raw keys, message bodies or hashes in evidence. Stop it and close its temporary
tab after verification; retain the approved synthetic record.

## Two-doctor hosted result

Completed on 2026-10-08 against the actual hosted API, through the bounded local
tool, after the user manually signed in as both existing doctors. The approved
reply, "Synthetic doctor receipt isolation test only.", was sent ONCE by the
assigned Test Doctor on the existing synthetic appointment. No new appointment,
shift, account or role was created or changed.

- Both authoritative doctor sessions passed verification before dispatch.
- Sender conversation GET succeeded; the other doctor received 404 with the
  exact non-disclosing error and no-store before the reply was sent.
- POST returned protected 201, replayed=false, with the exact target/payload.
- Sender receipt GET returned saved with the same appointment and message ID.
- Other-doctor GET using the same raw key returned exactly
  `{ "reply_receipt": { "status": "not_confirmed" } }`, without record links.
- A sender conversation GET confirmed exactly one additional matching clinic
  reply, while all baseline message IDs remained present. Dispatch count was one.
- Receipt and conversation responses were no-store; the browser showed PASS
  and kept Send locked. Password inputs were cleared.

The local screenshot `hosted-doctor-receipt-isolation-2026-10-08.jpg` records the
minimized result without credentials or receipt keys. The temporary browser tab
was closed and the verified relay process stopped, discarding sessions and the
raw key. All earlier accounts/roles/records and the approved synthetic reply
remain in place. The one-reply approval is USED; do not repeat under that scope.

This verifies the specific hosted sender/other-doctor receipt and conversation
boundary. It does not establish live deactivation/unlinking/reassignment checks,
other staff-role receipt isolation, keyed POST replay, deployed UI fault injection
or complete OWASP coverage. Those local regression results remain distinct from
this live evidence. A not_confirmed result never authorizes resending.

## Cross-staff receipt authorization: local evidence

On 2026-10-08, `backend/test_reply_receipt_access.py` added 14 endpoint tests.
They use the actual authentication/role-resolution, receipt-key hashing,
actor-scoped lookup and current doctor-access functions; only the Auth HTTP and
SQL transports are synthetic. Every synthetic Auth identity claims super-admin
in metadata, so successful denial also checks the authoritative staff-directory
role rather than trusting that claim.

| Boundary | Expected outcome |
| --- | --- |
| Sender doctor, active and still assigned | saved; only appointment/message IDs |
| Another doctor/staff role, same raw key | not_confirmed; no original record IDs |
| Different roles with their own receipts for the same raw key | only their own receipt |
| Other doctor has own receipt but is not currently assigned | 404 before reading message |
| Sender's appointment reassigned | 404; new assignee does not inherit sender's receipt |
| Sender unlinked from doctor profile | 403 |
| Sender deactivated or unregistered | 403 before receipt query |
| Missing/invalid authentication | 401 before receipt query |
| Staff role changed to an unassigned doctor | 404 despite forged privileged metadata |
| Appointment archived or missing | 404 |
| Clinic message missing or replaced by patient message | 410, no recovery links |
| Malformed/expired/unknown key | invalid/expired/not_confirmed; no links |
| Forged actor/doctor/appointment query parameters | cannot change authenticated receipt scope |

Every endpoint test checks no-store, unchanged synthetic state, SELECT-only SQL,
and absence of raw keys/message text/payload fingerprints in responses. Another
staff member's same-key HTTP 200 `not_confirmed` is intentionally not a 403: the
receipt is actor-private and its existence must not be disclosed. It is never
permission to resend or proof that the original reply failed.

The disposable PostgreSQL runner also gained an authoritative-directory check:
two real synthetic doctor/staff rows, a protected doctor reply, sender/other-doctor
receipt reads, cross-doctor conversation denial, then local-only deactivation,
unlinking and reassignment. This keeps the real SQL, migrations, receipt hashing,
transaction and staff-role lookup. Only external Auth HTTP is mocked. It confirms
one unchanged reply, audit and receipt across reads/revocations. All 34 isolated
PostgreSQL checks passed; the temporary cluster was stopped and removed.
All 365 backend unit/regression tests also passed. The initial full run hit seven
sandbox temporary-file permission errors in review-template tests; the same suite
passed outside the sandbox. These are test-environment failures, not evidence of
a production application defect.

```powershell
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p "test_*.py"
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend\booking_postgres_checks.py --bin-dir "$env:TEMP\orthoguide-postgres-17.11-5\pgsql\bin"
```

No hosted writes, credentials, account changes, schema/flag changes or production
application changes were made for this phase. This is automated local evidence,
not itself a completed live two-doctor test; the separately approved live result
is documented above. The previous raw reply key was deliberately
not retained and must not be extracted/reconstructed from browser internals or
protected hashes. The positive sender-versus-other-doctor test required a new,
separately approved doctor-authored reply with a short-lived memory-only key;
that live scope is now completed above. Its raw key was also discarded after
verification. Any further live write needs new approval. Preserve the existing
accounts and all prior synthetic replies.
