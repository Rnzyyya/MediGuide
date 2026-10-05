# Booking UX checks

## Manual original-request retry: 2026-10-05

The original payload, key and File selections stay in memory for a manual retry
after an uncertain response. Editing/fresh sends are locked; any failed retry
remains uncertain. Reload and terminal/expired keys require clinic confirmation.
No automatic booking retry or persistent health-data snapshot was added. All 280
frontend checks, 323 backend tests, build and 17 isolated PostgreSQL checks pass.
Local browser checks cover lost-save confirmation, keyboard recovery, reload
without a key and 320/1280px geometry. See `BOOKING_RETRY_CHECKS.md` for exact
evidence and limits. No production writes, accounts or feature flags changed.
Older dated checkpoints below describe their then-current state.

## IT expert workflow checks: 2026-10-05

Reschedule now locks synchronously before sending a request, disables doctor,
date/time and Save/Close controls while pending, and refreshes both appointment
records and schedule availability after success. Selection must still belong to
the displayed available shift/time group before sending. A refresh failure is
reported as a saved change with incomplete refresh, not a failed save.

An explicit `workflow` mode was added to the loopback fixture. It accepts only
the documented synthetic patient, holds one record in memory and connects to no
database. Default fixture mode remains read-only. Workflow mode cannot be combined
with booking-fault/idempotency modes; it is a UI contract fixture, not a substitute
for Flask, database transactions or hosted idempotency verification.

Browser workflow: choose Synthetic UI Doctor at 10:00 AM; enter Synthetic UI
Patient, birth date 2000-01-01, mobile 09170000001 and complaint Synthetic UI check;
Review retains that exact doctor/date/time. Opening/closing privacy preserves
Review. With fresh consent, Send Request shows the synthetic access code and
pending appointment. Reschedule to Synthetic Doctor B at 2:30 PM updates the
record; reloading its lookup returns the changed doctor/time. In new booking
choices, 10:00 AM for the original doctor is available and 2:30 PM for the new
doctor is excluded. Mobile time selection is visibly checked; no browser console
errors were recorded. No real appointment or account was changed.

Three workflow checks cover exact create/lookup/reschedule payloads, slot release/
reservation, per-run isolation, forbidden origins and non-synthetic/unauthorized/
booked/off-grid/malformed-time rejection, plus source guards for duplicate saves
and schedule refresh. All 259 frontend tests, 310 backend regression tests and the
build pass. The real backend reschedule integrity tests are separate from fixture
tests. Production write workflows, screen-reader testing and clinical review remain
open. See `PRIVACY_NOTICE_CHECKS.md` for the expanded notice and retention limits.

To reproduce only the synthetic browser success workflow:

```powershell
rtk proxy node scripts/booking-accessibility-fixture.mjs workflow
```

Use the isolated preview environment described below, with API and Supabase URL
pointed at loopback and booking idempotency disabled. Never use real patient data
in the fixture. `FIXTUREONLY` is a fabricated lookup value, not a live credential.

## Preferred time simplification: 2026-10-05

Booking and rescheduling share one native radio picker grouped by doctor/shift.
Selecting a time sets the doctor, schedule, date, and time together; patients no
longer select a shift button before choosing a time dropdown. Closed/full shifts,
booked times, and elapsed times are excluded. Rescheduling may retain the existing
appointment's booked time only on its own shift. A date must be selected before
choices appear. The existing 30-minute interval and server validation remain.

The clock refreshes choices every 30 seconds. An elapsed or unavailable selected
booking time clears only while the form is editable, not during submission or
an uncertain-result warning. This is a local clock refresh, not a live poll for
new bookings; the backend still handles competing/stale requests.

Local browser checks with synthetic records verify one-click selection, native
radio arrow keys and visible focus, Back retaining selection, date changes
clearing selection, booked 09:30 excluded from new booking but available to its
own reschedule, and reschedule selection without saving. Desktop 1280x800 and
phone 390x844 screenshots/measurements show no horizontal overflow. All 250
frontend tests and the production build pass. Backend tests were not rerun
because backend/schema logic is unchanged. No production request was submitted.

The read-only fixture now supplies a fabricated appointment for My Appointments:
use synthetic contact `09170000001` and code `FIXTUREONLY`. These are fixture
values, not real credentials or access codes. All PATCH/write operations still
return 405; local fault scenarios remain explicitly opt-in. No database is used.
Actual screen-reader testing and live booking/reschedule writes remain unverified.

## Checkpoint: 2026-10-04

Live incomplete booking validation blocks Continue and focuses the error.
No matching live shift was available for today; no production schedule was
invented and no request was submitted. Full browser checks used synthetic
data through a loopback-only fixture, not production Flask or a database.

The audit found malformed mobile numbers and emails could reach Review because
Continue checked presence only, and earlier-step HTML inputs unmount before
submission. The backend already rejects those values. Client validation now
rejects them before Review using the same accepted formats, while still
requiring server validation on submission. Invalid/future birth dates, missing
full names, malformed visit dates/times, past visit dates, and malformed stored
visit dates have regression guards. The frontend supplies today's date to both
step and final-submit checks.

Verified in the local browser:

- Missing required values stay on their step, with error focus.
- `abc` mobile and `not-an-email` are rejected before Review.
- A future birth date is rejected; a valid birth date can continue.
- A formatted +63 Philippine mobile number can continue.
- Successive steps focus their headings; Back preserves in-memory fields.
- Refresh keeps doctor, shift, date, and time, and returns to Visit details.
- Refresh clears name, birth date, mobile, email, complaint, and symptoms.
- Consent is unchecked when returning to Review after refresh.
- Review fits at 390 px and 1280 px without horizontal overflow.

Checks pass: 27 appointment tests, 182 chatbot tests, 4 accessibility-source
checks, and the frontend build. Backend code was unchanged in this checkpoint;
its prior 294-test result was not rerun here. No clinician packets were changed.
Actual screen-reader testing, live submission, and concurrency remain unverified.

## Reproduce without production writes

In a terminal from the repository root:

```powershell
rtk proxy node scripts/booking-accessibility-fixture.mjs
```

In a second terminal:

```powershell
$env:VITE_API_URL = 'http://127.0.0.1:5000'
rtk proxy npm.cmd run dev -- --host 127.0.0.1 --port 5177 --strictPort
```

Open `http://127.0.0.1:5177/appointments`. Choose a synthetic shift and a
non-elapsed time. Use synthetic names and contact details only. Do not click
Send Request; these checks stop at Review. The fixture rejects every write
method with HTTP 405, accepts only local origins, and has no credentials,
database, body storage, or request-body logging. Its late-day hours are synthetic
test data, not clinic hours. Do not use it in deployment. Stop both temporary
processes with Ctrl+C afterward; do not interrupt the user's separate server.

Run `rtk proxy npm.cmd run test:appointments` for validation, safe-draft,
calendar/reminder, and read-only fixture guards. The fixture test uses an
ephemeral loopback port rather than the manual port 5000.

## Submission recovery: 2026-10-04

The previous booking-validation deployment was verified on the live form:
selecting a doctor and entering a past date blocks Continue with the new
date-specific error. No production booking was sent.

The client now distinguishes definite rejection from an uncertain write result:

- A `slot_unavailable` conflict or missing shift returns to Visit details,
  clears the chosen shift/time, refreshes public schedules, and keeps other
  in-memory details. A failed schedule refresh clears stale choices and offers
  the existing schedule retry control.
- A timeout, network error, server error, or incomplete success response shows
  Request status not confirmed. Sending again is blocked until the patient
  confirms the clinic checked that no request was saved. Consent is reset when
  unlocking. The clinic phone link uses existing facility configuration.
- The immediate submission guard blocks duplicate events before React renders.
  A single non-personal pending marker is stored before sending, so navigating
  away or refreshing during a request retains the warning. No request body is
  stored. Definite rejection or verified creation removes the marker.
- Validation and rate-limit rejections remain correctable without claiming
  the request was saved. Document-upload failures do not repeat creation.

The fixture is still read-only by default. Opt into a local fault scenario with:

```powershell
rtk proxy node scripts/booking-accessibility-fixture.mjs slot
```

Other scenarios are `timeout` (35-second response, beyond the real client's
30-second timeout), `incomplete`, `server`, and `rate-limit`. Use the same
isolated Vite setup above. In fault mode only, Send Request may be clicked using
synthetic data: every simulated POST returns a failure or incomplete response,
never saves records, and never accesses a database or logs request bodies.
All other write endpoints remain rejected. Non-local origins remain blocked.
Stop the fixture before switching scenarios; do not connect these checks to
production. Unit tests shorten only the fixture delay, not the client timeout.

Verified in the local browser: the slot conflict returns to Visit details with
the complaint retained and stale shift removed; the pending button and Back are
disabled; the real 30-second timeout blocks resubmission; an incomplete HTTP 200
and a disconnected loopback service produce the same protective warning.
Refreshing both after timeout and while a request is still pending preserves
the warning, keeps scheduling, and clears personal/health fields. After re-entry,
Send Request remains disabled until explicit recovery. Recovery resets checked
consent and focuses the step heading. Screenshots at desktop 1280 px and mobile
390 px show the warning text, call link, and recovery control fit without overlap.
All 31 appointment tests, 182 chatbot tests, 4 accessibility-source checks, and
the build pass. No backend code or frozen clinician packet was changed. The
new recovery code has not yet been verified in production.

Limitations: this is a UI guard, not server-side idempotency. It cannot guarantee
protection across separate browser sessions/tabs, cleared or unavailable storage,
or direct API calls. Patients must genuinely contact the clinic before unlocking
an uncertain request. Automated retry is intentionally not used for creation.
No clinical review, real screen-reader session, or production submission is
covered by these checks.

## Server-side retry checkpoint: 2026-10-04

The recovery strings and marker are present in the deployed booking bundle.
This was artifact verification, not a live failed booking test. Server-side
idempotency is now implemented behind default-off flags, with 310 backend tests
and 34 booking tests passing; chat/accessibility-source checks and build pass.
A keyed local-only fault fixture verified the frontend header and retained
uncertain-response guard. Its synthetic POST never writes a record.

The approved additive production migration succeeded. Read-only metadata
verified the empty receipt table, RLS, revoked browser-role access, backend
privileges, primary key, and deletion tombstone FK. The CLI preflight could not
connect. Flags remain off; real DB concurrency and live protection are not
claimed. See `BOOKING_IDEMPOTENCY.md` for protocol, limits, and rollout steps.

The follow-up isolated PostgreSQL 17.11 runner now passes nine actual database
transaction/permission checks and three safety guards. It exercises the real
Flask booking endpoint with concurrent connections and the repository migrations;
the local flag-enabled preflight passes. Its disposable cluster was stopped and
removed. This is not Supabase Auth/Storage or hosted production verification.
The local backend has no database URL; no live activation flag was changed.

## Production activation: 2026-10-04

Hosted readiness and backend-first/frontend-second activation are verified.
Render's enabled startup passed the 14-table preflight and is Live; Vercel's
production-only enabled rebuild is Ready. The live alias bundle contains the
enabled flag, keyed submission factory, request header, and recovery warning.
Public API health and approved-origin OPTIONS pass, and the booking page loads.
See `BOOKING_IDEMPOTENCY.md` for deployment IDs and exact evidence.

No production booking POST or failure/replay/concurrency test was performed.
No appointment, account, or clinician packet changed. The current uncertain-
result guard still requires clinic confirmation; there is no same-key retry
button or automatic retry. Source defaults and preview/local settings remain off.

Next: same-request retry UI using an original in-memory key/payload snapshot,
validated with local fault fixtures; then a separately approved hosted synthetic
workflow. Real screen-reader testing remains open.
