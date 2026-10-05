# Staff workspace layout checks

Verified locally: 2026-10-05. These are layout/interaction checks with synthetic
records, not live role-authorization or clinical evidence.

## Fixed

- The shift form now contains doctor, date, start, and end only. The unnecessary
  free-text label is removed from the UI, with the existing default retained in
  the payload. End time must be at least 30 minutes after start; invalid ranges
  focus End time and display an inline alert before making an API request.
  Save/refresh failures also appear beside the form. Success expires after five
  seconds, and changing workspace sections clears the shift notice.
- Direct staff URLs did not load `pages.css`, which owned the shared `.page`
  flex layout. The body is deliberately viewport-locked, so the staff content
  expanded outside its parent and could not scroll. The route shell now lives
  in globally loaded `App.css`, with constrained height/minimum sizes.
- The content panel owns vertical scrolling and keeps sections from shrinking.
  It is a labelled, keyboard-focusable region with a visible focus indicator.
- The desktop sidebar scrolls independently in short windows. A mobile-only
  landscape rule no longer hides desktop navigation labels.
- Doctors now precedes Availability in both DOM and visual order, rather than
  depending on CSS ordering that disagreed with keyboard/screen-reader order.
- Doctor cards stack when two columns would crowd their fields. Doctor names
  have a full-width edit row on desktop; narrow phones use single-column fields.
  Grid tracks and input minimum widths no longer cause horizontal overflow.
- Shift actions say Open shift or Close shift instead of Toggle. Doctor save,
  archive, and shift actions are disabled while a save is processing. An empty
  doctor-candidate list has an explicit empty state and disables Add Doctor.

## Evidence

### Unconfirmed staff saves, 2026-10-05

The staff request helper now persists only the literal `pending` before a write.
It stores no identifiers, endpoint, payload, draft, token or account information.
An opaque in-memory ticket prevents stale completions clearing a newer operation.
Confirmed existing response envelopes and parsed explicit API 4xx errors clear
the marker. Connection loss, abort/timeout, invalid confirmations, HTTP 408 and
5xx leave the outcome uncertain, not a confirmed failure with an invitation to
repeat it. Auth failure before dispatch does not leave a new marker. Public
booking/access-code/multipart behavior is unchanged.

The shared marker survives section navigation and same-tab reload/sign-in.
Staff record mutation controls and delete/cleanup confirmations are disabled
while uncertain; read-only record review/search/paging remains available.
The warning takes focus when mounted. Resuming requires both acknowledgement
and exact CHECKED, after the staff member has verified the earlier result with
the clinic. It clears unsent workspace drafts, remounts child forms, returns
focus to the workspace and refreshes reads only. It never retries the write.
Unavailable storage fails closed, including failed marker removal. The bilingual
privacy notice describes this marker separately from private booking lookup data.

All 353 frontend tests and the production build pass, including 54 focused
recovery cases: storage denial, stale completion, subscriptions, existing success
contracts, explicit rejections, timeout DOMException, 5xx, malformed confirmation,
authentication-before-dispatch, lost confirmation after a simulated committed
write, read-refresh failure, partial two-step reply and unchanged public headers.
Source checks inspect every guarded mutation button, not just each JSX line.

The loopback-only fixture supports `--uncertain-mutations`: record writes return
503 without changing any fixture record. Default behavior remains read-only 405.
Browser checks used fabricated accounts/records only:

- A profile save produced one synthetic PATCH. Save/archive and staff access
  actions stayed disabled after navigating to Staff and after reload/re-sign-in.
- Neither typed CHECKED alone nor the checkbox alone enabled recovery. Both
  together unlocked controls with workspace focus and no additional write.
- A second deliberate synthetic save was then acknowledged in Patients. The
  detail form was removed; reopening the patient restored the empty saved address
  rather than the unsent draft. The total remained two deliberate PATCH requests.
- Switching the fixture to its default 405 produced a visible rejection, an
  enabled Save profile button and no uncertain-outcome warning.
- Warning/confirmation controls fit at 320x568, 390x844 and 1280x800. Document
  horizontal overflow was absent; inspected staff mutation buttons were disabled.
  No browser console errors/warnings were recorded.

This is a client-side duplicate-prevention workflow, not server idempotency.
The typed acknowledgement is human verification, not a receipt proving server
completion. A read or absent/paged record cannot prove that an old write stopped.
Tab closure, browser storage clearing, other browsers/devices or direct API calls
can bypass this marker. No hosted authenticated writes or actual screen readers
were tested. No live accounts, records, roles, schema, backend or flags changed.
The two-step clinic reply still needs an atomic server transaction; this change
only blocks resubmitting it after an uncertain step.

Application commit `a7fa87e7` was pushed. Vercel deployment
`D5yetxKFwMUmQnqm44eXWqFPiXLk` was Ready with the production alias assigned.
Public read-only checks retrieved `/assets/index-D9dW4Ei7.js`,
`ClinicAdmin-DUM48uoo.js` and `appointmentService-B835GjFT.js`, confirming warning,
typed acknowledgement, draft-clearing copy, marker and uncertainty handling.
No authenticated production mutation was performed. Temporary test tabs,
viewport overrides and loopback servers were closed/reset/stopped afterward.

### Pending staff mutations, 2026-10-05

One synchronous mutation gate belongs to the mounted parent workspace, not each
tab or patient. A second handler is ignored before React can paint its disabled
state; repeated form events still prevent native navigation. The lock covers the
original operation and its awaited refresh, releases in finally, and does not
automatically retry. Child sections use the same guard after unmount/remount.
A native disabled fieldset prevents editing, record selection, registration,
detail-tab changes, search and paging while pending. Main navigation, reading
and scrolling remain available. A status outside the fieldset reports pending
work. Patient write results also stop changing forms after their view unmounts.

Covered controls: staff approval/decline/access/archive; patient profile,
encounter, amendment and document writes/archive/restore; doctor/shift writes;
appointment status/schedule/reply/archive; archived record restore/delete and
retention confirmation. Existing confirmation and authorization rules remain.
Document archive icons also have record-specific accessible names.

All 299 frontend checks and the production build pass. Pure gate tests cover
same-tick duplicate events, write-plus-refresh locking, new section callbacks,
failure release, cancelled actions and subscription cleanup. Source checks
verify shared bindings and native control/layout containment. These tests are
not successful API writes or clinical/role-authorization evidence.

The delayed read-only fixture exposes loopback-only in-memory counts at
`/_fixture/mutation-counts`; it retains only method/path counts, not request
payloads, and continues rejecting every record mutation with 405. Browser
double-clicks produced exactly one request each for Patient 1's profile,
Synthetic Doctor 1's staff access, Save Shift and appointment approval. Patient
2's single save remained locked after visiting Staff and returning to Patients;
after rejection no old profile or alert reappeared. Staff -> Doctors and
Requests -> Staff also kept all record controls disabled until the old request
settled. Current-view rejected profile/shift saves unlocked and displayed errors.

At 320x568 the profile fits a 320px document with a 305px content scroll width.
At 390x844 the pending shift form fits a 390px document and 375px content viewport.
At 1280x800 the document stays 1280px wide, content width/scroll width are 1045px,
and keyboard End reaches the exact 4516px maximum scroll and final Archive button.
Screenshots confirm the profile, pending shift and final shift layout. The local
test tab reported no console errors. No real credentials, records or accounts
were used or changed.

Limits: the guard lasts only for the mounted workspace. It is not a server
idempotency guarantee, a cross-browser lock, or protection after reload/lost
confirmation. A timeout can still follow a completed server write. Next: safe
uncertain-result recovery for staff creates/replies before another submission;
successful hosted writes and real screen-reader checks remain open.

Application commit `f1332bf2` is pushed. Vercel deployment
`EpEd3YWn31uUtN2zKDEmTkmBLdQS` was Ready/current on
`medi-guide-opal.vercel.app`. Public bundle `ClinicAdmin-BfG2bblE.js` confirms
the external-store gate, native fieldset lock and pending status text. This
confirms published frontend code, not an authenticated successful live save.
Temporary browser tabs/viewport overrides and loopback test servers were closed.

### Delayed-action and focus audit, 2026-10-05

Workspace feedback now belongs to a committed visit/session token. Returning to
the same section creates a different token, so an old success/error callback
cannot publish into the new visit. Post-mutation UI updates and refreshes check
that token; loads also keep their existing request-generation protection.
Staff load cleanup rejects old responses, and child refreshes stop after unmount.
This suppresses stale UI only: it does not cancel an already-submitted server
operation, retry a mutation, or guarantee it failed when the user navigated away.

The fixture has an opt-in `--delay-mutations` switch. It waits 2.5 seconds before
the existing 405 rejection, never saving records; login/GET responses remain
immediate. Browser checks at 390x844 observed the intermediate Calendar heading
before returning from Staff, Appointments and Doctors. After each delayed reject,
the returned section had no alert/notice; Appointments retained its two freshly
loaded Approved rows rather than an obsolete optimistic state. Staying in Doctors
showed the normal 405 alert, proving valid current-view errors still work.

Section changes reset the scroll position and focus the labelled content region.
Explicit patient selection focuses a programmatically focusable h3 and scrolls
it near the top of the content viewport. Routine record reloads default to no
focus request, and only the current detail request can request focus. New patient
registration focuses its heading; Cancel restores focus to Register patient.
At 390x844 the selected heading was at y=107.5 with content starting at y=91.5;
at 320x568 it was y=95.5 with content starting at y=83.5 and no horizontal document
overflow. At 1280x800, Tab from the heading reached Archive, with a 1280px document
and 1045px content viewport. The test tab reported no console errors.

All 291 frontend checks and build pass: five new scope/action tests and two
focus/delayed-fixture checks. Pure scope tests cover late success/failure, A -> B
-> A, session replacement/unmount, stale cleanup and effect setup/cleanup/setup.
Browser mutations deliberately fail; successful hosted writes and actual screen
readers are not verified. No live accounts/records, backend or clinician packets
changed. Next: duplicate-click and in-flight patient-selection safety on forms.

Application commit `620bb8fc` was deployed as Vercel
`6MLbKGa4PWBcWVtiZnFAaF3RkRYQ`, Ready/current on the live alias. Read-only live
bundle checks confirm scope activation/deactivation/current checks, profile
scrolling and workspace scroll/focus handling. Authenticated hosted writes were
not performed.

### Populated workspace audit, 2026-10-05

The fixture now also provides three synthetic patients/bookings, six timestamped
messages with long unbroken text, a pending staff request, archived records and
aggregate feedback. Requests and approved appointments are distinct. Profile
responses and pagination match the UI contracts. Local CORS permits mutation
preflights so the browser can display the deliberate 405 rejection; every record
mutation remains rejected. No live records or credentials are used.

This audit fixed the active mobile tab being outside the visible navigation strip.
The current link is revealed on route/viewport changes without moving keyboard
focus. Staff table rows become full-width labelled fields on phones, retaining
explicit table/row/cell semantics and the original desktop table. Appointment
status, refresh, doctor, date and time controls now have accessible names.
Workspace errors/status/loading have alert/status roles, and a single sticky
notice group keeps feedback visible after actions far down the page.

At 320x568, Staff previously placed its active navigation link at x=412 and its
table extended to x=580.5. After the fix the active link fits x=240..320 and the
table is 255px wide. The calendar, selected patient profile, insights and archive
have 320px document width and 305px content scroll width, matching their content
viewport. At 390x844, archive and expanded long-message conversations fit the
375px content viewport. A keyboard-triggered Staff save returns the intentional
405 alert near the visible top while the page remains scrolled to lower records.
Changing to Requests clears that error. At 1280x800, Staff remains a native-style
table and document width is exactly 1280px. No production saves/deletes occurred.

All 284 frontend tests and the production build pass, including four new
source/fixture regressions. These are local DOM/layout/keyboard observations, not
actual screen-reader or hosted role-authorization verification. Late asynchronous
action feedback after leaving a section still needs a focused race-condition
audit; ordinary completed-action feedback clearing was verified here.

Application commit `35165874` is pushed. Vercel production deployment
`36QN4D2NzBxDCPRCjYNRBhZze3mU` was Ready on the live alias. Read-only public
bundle checks confirm the stacked table, named refresh control, sticky notices,
and active-link reveal/resize listener. This verifies published code, not an
authenticated production save or real screen-reader session.

The local fixture supplies four synthetic doctors and 18 shifts. It binds only
to loopback, rejects non-local origins, and rejects all record mutations. Its
login returns a fabricated local session; it is not real Supabase authentication.
No live doctor, account, appointment, or schedule was changed.

Before the fix at 1280x720, the staff page computed to `display: block`; its
content height and scroll height were both 2750px despite a 720px route parent.
After the fix, it computed to flex, with a 643px content viewport and a larger
scroll height. Wheel scrolling reached the exact bottom and last Archive action.
Focusing the content region and pressing End also reached its maximum scroll.

Screenshots and DOM measurements covered 1920x900, 1280x720, 1280x500,
768x600, 390x844, and 320x700. Phone/tablet content scroll width equals client
width. At 1280x500 the sidebar scrolls 86px, keeping Archive inside the viewport
and retaining its labels. Wide layouts retain two card columns; laptop layouts
stack cards. Viewport overrides were reset after checking.

All 244 frontend tests pass, including five new source/fixture checks; the
production build succeeds. Source checks alone do not establish rendered layout:
the browser measurements above provide separate local evidence. The live browser
session was signed out, so authenticated production layout was not exercised.

The subsequent scheduling simplification passes all 250 frontend tests and the
build. Native keyboard input followed by Save Shift reproduces the invalid-range
alert with End time focused. A valid-range submission to the read-only fixture
shows its intentional 405 error inline, without saving a record. Changing to
Staff clears the notice. At 390x844 the doctor/date are stacked and start/end
remain side by side; input widths and page scroll widths stay within the viewport.
Desktop 1280x800 also fits. This does not test a successful production shift save.

## Repeat

Run `rtk proxy node scripts/admin-layout-fixture.mjs` from the repository root.
In another process, configure Vite with process-scoped values only:

- `VITE_API_URL=http://127.0.0.1:5002`
- `VITE_SUPABASE_URL=http://127.0.0.1:5002`
- `VITE_SUPABASE_PUBLISHABLE_KEY=synthetic-fixture-only`

Run `rtk proxy npm.cmd run dev -- --host 127.0.0.1 --port 5178 --strictPort`.
Open `/super-admin?section=doctors` directly and use a synthetic email/password
only; the fixture does not validate or retain them. Never use real credentials.
Scroll both content and sidebar, focus the content region and press End, and
inspect narrow layouts. Stop both temporary processes after verification.

Run `rtk proxy npm.cmd run test:admin-layout` for source/fixture regressions.

Remaining: authenticated live layout confirmation, actual screen-reader testing,
and uncertain staff-write recovery. Pending duplicate/in-flight selection checks
now pass locally as described above. Delayed-action feedback and
focus were checked locally as described above. The same-request booking retry control
is now implemented; see `BOOKING_RETRY_CHECKS.md`. Existing clinical review packets
and backend authorization behavior remain unchanged.
