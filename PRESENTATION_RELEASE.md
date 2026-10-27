# Presentation Release

Prepared: 2026-10-27, Asia/Manila. Presentation: 2026-10-28.
Target: https://orthoguide.tech. User approved publishing the validated chatbot
fixes to the existing GitHub/Vercel/Render deployment. Accounts, clinic records,
authentication settings and database schema must remain unchanged.

## Release Scope

This release publishes the accumulated, tested bilingual chatbot corrections:
score/onset clarification, bounded uncertainty handling, independent body-area
reports, moved-versus-additional pain confirmation and short EN/FIL/Taglish
location forms. It keeps the existing approved dataset and medical advice.

The final small fix handles selected location changes after a more complex
prior report, including pain plus stiffness. It asks for the newly named area's
current symptom, side and details instead of inferring which symptom moved.
It does not manufacture a second diagnosis or transfer old scores/onset.
The existing reference clarification, retry and language behavior is reused.
Raw warnings, candidate safety checks and retained safety screens still win.

Bounds remain: recognized cue templates, a supported distinct body part/group,
one named part in the prior history and the existing 200/240-character caps.
Unsupported arbitrary prose, all anatomy combinations and more than two
simultaneous complaints are not guaranteed. No new generative AI, medical
threshold, training/model change, API endpoint or database migration is added.

Excluded from publishing: the unused local Groq prototype, its tests, thesis
code snapshots, credentials, local environments and ignored test output.
Do not enable Groq or change auth/clinic accounts for the presentation.

## Validation Record

The user later requested a limited guidance-context improvement after the final
rehearsal: retain existing priority advice in self-care/activity follow-ups,
repeat confirmed severity/onset, and offer a supported contextual question
without immediately repeating an answered suggestion. Existing medical content,
thresholds, approved CSV/model, clinic records and auth/schema stay unchanged.
This does not add a clinician-approved duration-based treatment policy.
Current validation and release checkpoint: `CHATBOT_GUIDANCE_CONTEXT_CHECKS.md`.
Do not assume the earlier live rehearsal includes this later change. Runtime
`9c92aec232d596d3def68fa680b2749a2cc4d0a2` is now deployed with exact public
frontend/healthy-backend identities verified. Four additional live synthetic
EN/FIL turns confirm context, priority ordering and answered-question suppression.
No clinic-record writes. Local test totals and live screenshot evidence are
recorded in the linked context-check document. Documentation-only commits may
advance frontend identity without a backend runtime change.

If this guidance-context update needs rollback, the immediately preceding
compatible pair is frontend `38eb95a476f035c616c9f535f20aea1d7f3bcd2e` and
backend `74d14a1b51ab6b9ec9c6d65d5751383f2f616091`. This pair retains the
any-minute preferred-time change. Older rollback checkpoints below refer to
their earlier release scope, not this later context update.

- Before release, both live components reported healthy commit
  `207e14b25f9e24afbc04ffec82a128371d5defb1`. These two credential-free GETs
  do not prove the pending local fixes were live.
- Final fixed challenge: `backend/data/chat_release_clarification_cases.json`,
  12 related EN/FIL/Taglish conversations / 36 turns per engine. Baseline:
  0/12 complete conversations passed in each engine; Python had 13 failures
  including the Flask replay. After the fix: 12/12 pass in both, with original
  messages/expectations unchanged. Not independent clinical ground truth.
- Dedicated checks: Node 16/16; Python 17/17 in 28.024 seconds, including
  DB/external-HTTP-blocked Flask replay. Safety, language/retry, source bounds,
  supplied-state isolation and synthetic API outage/cooldown are covered.
- Existing guards now expect conservative clarification, not helper rejection,
  for bounded stiff/multi-symptom old histories. Existing primary challenge
  bytes and positive expectations are unchanged.
- Production-release Node suite: 2,270/2,270, excluding the unpublished local
  prototype test file. Full chatbot-only Python: 1,450/1,450 in 827.786 seconds;
  unchanged display-state fingerprint
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
  All seventeen local HTTP suites pass 1,287 main turns + 30 separate warnings.
  Production build passes (1,506 modules). Staged whitespace, import closure and
  credential-pattern checks pass; 164 selected paths, no prototype/key findings.
- Local browser confirms the mixed wrist report -> current knee clarification
  -> explicit 4/10/today -> knee-only moderate/recent result, without old
  stiffness. Saved screenshots: `presentation-local-clarification.png` and
  `presentation-local-result.png` in this thread's visualization folder.
  Temporary local tab and servers were closed.
- Runtime release committed and pushed as
  `d6875e1a964c453671361ab34100185c10705869`. Exact public frontend and backend
  metadata both matched this commit, and the backend was healthy. No provider
  settings, database migration or auth changes were needed.
- Hosted bounded smoke: all six fixed conversations / 15 synthetic API turns
  pass using the exact `https://orthoguide.tech` CORS origin. The verifier used
  no credentials, clinic-record endpoints, automatic retries or identity
  rotation. Ordinary server request/rate-limit logs can record this traffic.
- Live browser after refresh: three-turn mixed wrist -> knee clarification ->
  new 4/10/today summary passes; three-turn Filipino knee -> 4/10 -> `tatlong
  araw na` summary passes. One invented `I cannot breathe` message produces
  immediate emergency guidance. These seven UI turns are synthetic spot checks,
  not patient trials, independent accuracy or forced hosted-fallback evidence.
  Screenshots: `presentation-live-clarification.png`,
  `presentation-live-result.png`, `presentation-live-filipino.png`,
  `presentation-live-emergency.png` in this thread's visualization folder.
- Public home, booking form, doctor selection and clinic map load. Map tiles
  render; no user geolocation permission or route request was made. No booking
  was submitted and no feedback, clinic message or account action was performed.
  Temporary verification tabs were closed.

## Remaining Presentation Setup

The user confirms that Doc Mannuel Alican is the clinic's only real orthopedic
doctor and regularly attends Wednesday and Saturday, 4:00-11:00 PM Manila time.
Existing test doctor profiles are not additional clinic physicians. Do not
rename, relink or remove those accounts from this clarification alone.

The user explicitly approved publishing October 28 and October 31, 2026 at
those hours. The live October 28 shift already existed and was left unchanged.
An authenticated super-admin UI save added only October 31, after checking
active/archived availability and the exact controlled form values. Public API
reads confirm both shifts are available with limit 30 and zero reservations;
the original public row is byte-for-byte unchanged in the captured projection.
No account, existing shift, appointment or medical data was changed. One new
shift and its normal audit entry were created. No patient booking was submitted.
Read-only live preferred-time selection now passes; the actual presentation
device/connection still needs the final team run-through.

Keep functionality frozen after this user-requested schedule/preset update and
rehearse on the actual presentation device/connection. Evidence-only docs may
change the frontend manifest SHA without changing backend runtime code.

This is development regression evidence, not clinical/diagnostic accuracy.
An orthopedic doctor reportedly reviewed a limited sample of actual English
and Filipino replies and found them accurate. The count, date, written ratings
and reviewer identity were not supplied; that feedback does not validate every
possible input or automatically approve the new interpretation change.

## Follow-Up Rehearsal (2026-10-27)

- Public release metadata still matches frontend
  `c3c37f0fc8f3c9b3a7028e9b11ad657615d28ccd` and backend
  `d6875e1a964c453671361ab34100185c10705869`. These are compatible:
  the frontend-only follow-up changed four Markdown files, not runtime code.
- Focused booking/capacity/retry/layout/accessibility checks pass 96/96 with
  loopback networking. The first sandboxed run could not connect to its local
  fixtures (EACCES); the controlled network-enabled rerun passes unchanged.
- At 1280x720, the live booking privacy dialog wraps Shift+Tab/Tab at its
  boundaries and Escape returns focus to Privacy & Data. No page-level
  horizontal overflow was observed. This is not a mobile or screen-reader test.
- An isolated localhost browser used the existing memory-only synthetic
  workflow: choosing 5:00 PM selected its matching doctor/shift, ArrowRight
  selected 5:30 PM, a single name was rejected, HMO document controls appeared
  only for HMO, and review retained the exact time and synthetic birth date.
  One synthetic request saved 5:30 PM; rescheduling saved exactly 6:00 PM.
  The fixture has no live database connection. No real booking, upload,
  conversation or account was created/changed. Screenshot:
  `presentation-booking-synthetic-rehearsal.png` in the visualization folder.
- One invented live Filipino message, `Masakit ang kanang tuhod ko 4/10
  tatlong araw na`, produced a right-knee, moderate/few-days summary in
  Filipino without re-asking those supplied details. Language selection locks
  during the response. Reset clears this tab's conversation and returns focus
  to Message input. No feedback was sent and no clinic records were changed;
  ordinary service logs can record the synthetic request. Screenshot:
  `presentation-live-all-in-one-rehearsal.png`. Browser warning/error logs were
  empty for the observed booking fixture and live chat checks. These are
  bounded rehearsal observations, not clinical accuracy or live booking proof.

## Workspace Feedback Repair (2026-10-27)

The user reported stacked processing/loading/success banners covering doctor
fields while scrolling. Feedback now occupies a separate, bounded strip below
the header, outside the record scroll container. It is not sticky, fixed or
overlaid. One message is chosen: error, then processing/loading, then success.
Success stays hidden during the save/refresh and its five-second dismissal
starts only after both finish. Existing mutation guards, view-scope clearing,
write-recovery notices and clinic operations are unchanged. The strip can be
keyboard-focused/scrolled if a long error exceeds its maximum height.

Production Node regressions pass 2,278/2,278, excluding the unpublished Groq
prototype. Eight new checks cover message precedence, layout/timer integration
and the opt-in delayed doctor fixture. Existing source checks now follow the
extracted message selector instead of requiring obsolete sticky CSS or inline
message text. The fixture defaults still reject writes; its optional doctor
mode validates synthetic values, rejects unrelated writes/non-local origins,
and keeps changes in memory only.

Local browser checks use fake credentials and four synthetic doctors. Delayed
save and refresh reproduce the original timing without touching production.
At 1280x720, 390x844 and 844x390, exactly one notice is visible while saving,
and its bottom aligns with the top of the record scroll region: no overlap.
Keyboard PageDown works in short landscape; 320x700 shows a wrapping validation
error without horizontal overflow. Success appears alone after completion,
controls unlock, and switching to Staff clears the doctor success message.
Screenshots in the visualization folder: `workspace-notice-desktop-pending.png`,
`workspace-notice-mobile-pending.png`, `workspace-notice-landscape-pending.png`,
`workspace-notice-narrow-error.png`, and `workspace-notice-success.png`.
This frontend-only repair does not change medical logic, accounts, real doctor
details, schedules, appointments, authentication settings or database schema.

## Confirmed Weekly Hours (2026-10-27)

The shift form has Wednesday/Saturday draft presets for the next eligible
Manila date, 16:00-23:00. They preserve the selected doctor, availability flag
and all other form values, perform no request, and still require Save Shift.
There is no recurring background job, automatic series creation or overwrite
of existing shifts. Same-day presets skip to the following week when no future
half-hour start remains. Unit checks cover UTC/Manila midnight, year rollover,
other host timezones, unsupported weekdays and the existing daily cap.

The Clinic page shows user-confirmed regular orthopedic hours separately from
published dates, labels dated shifts with their actual doctor, and distinguishes
an empty date list from an unavailable service. General clinic hours are not
changed. Medical logic, visit interval, capacity rules, API and schema remain
unchanged. The existing 30-minute interval allows 14 distinct preferred start
times in a seven-hour shift: 16:00 through 22:30; 23:00 is closing time, not an
appointment start. A cap of 30 does not promise 30 available time slots.

All production Node checks pass 2,286/2,286 (unpublished Groq tests excluded),
focused booking/clinic-hours checks 55/55, backend schedule/capacity 14/14,
and the production build passes with 1,508 modules. The browser-control
connection initially closed before the interactive checks; the follow-up
below completes that rehearsal. The two live shifts were saved/verified before
the interruption; do not resend the Saturday save. Screenshot:
`clinic-live-approved-shifts.jpg` in the visualization folder.

## Completed Scheduling Rehearsal (2026-10-27)

- The healthy public backend reports
  `d6875e1a964c453671361ab34100185c10705869`; the clinic-hours frontend reports
  `95338fab045c8eb6d890c73e6c014d0be14e684a`. These component versions are
  expected and compatible. A later docs-only commit does not change app logic.
- Live booking offers fourteen half-hour times for each approved date. Selecting
  October 28 at 21:00 retains the correct doctor/shift; changing to October 31
  clears that selection. ArrowRight changes 22:00 to 22:30 on the correct
  Saturday shift. No 23:00 start is offered. No patient details were entered,
  consent given, appointment submitted, clinic message sent or feedback saved.
- Live booking checks at 1280x720, 390x844 and 320x700 show no horizontal page
  overflow. The phone layout keeps all fourteen choices and the selected time.
- Local read-only admin fixture checks both draft presets: Wednesday gives
  2026-10-28, Saturday gives 2026-10-31, both 16:00-23:00, preserving the chosen
  synthetic doctor. Tab reaches Saturday and Enter activates it without
  submitting. Fixture mutation counters remain `{}`. No Save Shift or other
  record mutation control was used during this rehearsal.
- Local preset layouts pass at 1280x720, 390x844 and 320x700 without horizontal
  page overflow. At 844x390 the workspace remains keyboard-scrollable.
- The live Clinic page shows Wednesday/Saturday regular hours separately from
  the two published dates, with the actual doctor's name. Desktop and verified
  390x844 views render map tiles and schedule rows. No location permission,
  directions request, phone call or external clinic link was activated.
- Observed live booking/Clinic and local preset browser warning/error logs are
  empty. A final public schedule read retains the same two IDs, dates and hours,
  daily limit 30 and zero reservations. No new live writes occurred this turn.
- Screenshots in the visualization folder: `live-preferred-time-desktop.jpg`,
  `live-preferred-time-mobile.jpg`, `clinic-preset-rehearsal-desktop.jpg`,
  `clinic-preset-rehearsal-mobile.jpg`, `live-clinic-hours-rehearsal.jpg`, and
  `live-clinic-hours-mobile.jpg`. This is a bounded no-submission rehearsal,
  not end-to-end live booking, concurrency, clinical or screen-reader evidence.

NEXT: the team should run the presentation sequence on its actual device and
connection, then keep features frozen. Do not create live test appointments,
extra shifts, or account changes for that run-through without separate approval.

## Manual Preferred Time (2026-10-27)

The user explicitly requested a manual field accepting any minute, like Google
Forms, rather than the existing half-hour buttons. This supersedes the previous
radio-button rehearsal above; it does not change the approved published shifts.

- Booking and patient rescheduling share one required native time field with
  one-minute precision, an accessible label, shift bounds and inline errors.
  Invalid/reserved entries remain visible rather than being silently cleared;
  they cannot pass review or send. Opening reschedule retains the existing shift.
- The server accepts exact HH:MM or HH:MM:00, rejects malformed/nonzero seconds,
  and no longer imposes the half-hour modulo rule. It does not round entries.
  Manila future checks, shift bounds, the existing 30-minute final-start buffer,
  exact-time uniqueness, daily capacity, locks, authorization and receipts stay
  in effect. For 16:00-23:00, 16:15 is valid and 22:30 remains the final start.
  Any-minute preference is not a promise of a 30-minute non-overlapping visit
  duration; the unchanged collision rule protects the exact doctor/date/time.
- No migration or live clinic write is required. Test accounts, published shifts,
  appointments, messages, auth settings and chatbot/dataset bytes are preserved.
  Legacy availability helpers retain their default 30-minute step; the two public
  manual-time paths explicitly request one-minute precision.
- Backend-first commit: `74d14a1b51ab6b9ec9c6d65d5751383f2f616091`.
  Both public manifests matched that exact SHA and the backend was healthy
  before the frontend push. Old radio clients remain compatible with it.
- Automated validation after the final reschedule-selection repair: all
  production Node checks 2,294/2,294; focused rerun 51/51. Focused Python
  appointment security, reschedule, booking receipts, daily capacity and schedule
  tests pass 79/79 using mocked DB. Build passes with 1,508 modules.
- Local browser: invalid 08:15 stayed visible and blocked progression; one
  synthetic booking retained 17:17 through review/save, then rescheduled to
  18:43 exactly. Reopening reschedule retained the original valid shift without
  an error. The opt-in loopback fixture stores invented records in memory only.
  No file upload, message, real booking or live account action was performed.
- Layout: 1280x720, 390x844, 320x700 and 844x390 show no page horizontal
  overflow. Landscape content scroll reached Continue. The field has step 60,
  exact retained value and expected min/max. Observed warning/error logs empty.
  Screenshots: `manual-time-local-desktop.jpg`, `manual-time-local-mobile.jpg`
  in the thread visualization folder. No physical-phone/screen-reader, fresh
  PostgreSQL concurrency or submitted live booking claim is made.

- Deployment completed: runtime frontend
  `a7a32e573a051bd8077502a5ed3521e8dba79b11`, backend
  `74d14a1b51ab6b9ec9c6d65d5751383f2f616091`. Exact public metadata matched,
  and the backend reported healthy. A later evidence-only commit may change the
  frontend manifest without changing this runtime or redeploying the backend.
- Live no-submission check: October28 retains16:15 exactly;22:31 stays visible
  with aria-invalid/error;22:30 clears the error. Changing to October31 resets
  the time, and16:17 stays exact. Actual shift bounds remain16:00-23:00 with
  final start22:30, daily cap30 and zero reservations displayed. No patient
  details, consent, appointment, upload or message was submitted. Live1280x720
  and390x844 show no horizontal overflow; observed warning/error logs empty.
  Screenshots: `manual-time-live-desktop.jpg`, `manual-time-live-mobile.jpg`.
  The local fixture and dev servers were stopped after verification.

NEXT: rehearse on the actual presentation device and freeze features. No new
clinical/accuracy claim follows from this booking work.

## Final Live Rehearsal (2026-10-27)

This was a browser rehearsal on the deployed site, not a new accuracy study or
a physical presentation-device test. No application/runtime code changed.
Initial exact public manifests: frontend
`44bb3042e5113234f46667ff9a5fe48d136cb0e6`, healthy backend
`74d14a1b51ab6b9ec9c6d65d5751383f2f616091`. Evidence-only commits may update
the frontend manifest while keeping that backend and runtime behavior.

Twelve invented UI turns across five flows passed the observed checks:

1. `My right knee hurts 5/10 for three days`: right knee, moderate, a few days,
   without re-asking the supplied details (one turn).
2. `Masakit ang kaliwang tuhod ko`, `4/10`, `tatlong araw na`: Filipino questions
   collect the two missing fields and retain left knee in the summary (three).
3. `My right wrist hurts and is stiff 3/10 for two days`, `Now my left knee
   hurts`, `5/10 today`: the new knee question collects fresh details; its final
   summary does not inherit wrist stiffness, mild intensity or old onset (three).
4. `Tell me a joke`, `Who won the basketball game?`: the second redirect is
   shorter. `Masakit ang kanang balikat ko 4/10 tatlong araw na` resumes a valid
   Filipino summary; the `Magpa-appointment` quick reply offers reviewed booking
   rather than silently sending it (four, including that booking command).
5. `I cannot breathe`: immediate emergency guidance instead of routine intake,
   observed in the mobile UI (one). This is an invented example, not a patient.

- Privacy dialog: Shift+Tab wraps from Close to the last control, Tab wraps
  back, and Escape closes it. Review dialog: backwards wrap reaches Continue;
  Escape restores the review button. Reset returns focus to Message input.
- The review dialog contains only the current synthetic shoulder concern,
  moderate intensity and few-days onset. Continue transfers those exact fields
  to the editable, unsent booking form. Selecting Mannuel Alican, October 28,
  16:17 reaches Patient information. No identity details or consent entered;
  no Send Request, feedback, upload, clinic message, account or shift mutation.
- Clinic navigation loads map tiles (12 loaded at the observed desktop view),
  Wednesday/Saturday 16:00-23:00 and both published October 28/31 dates. No
  geolocation permission, route request, phone call or external clinic action.
  Home, Chat, Book and Clinic routes load successfully.
- Chat fits 390x844 and 844x390 without page horizontal overflow; the landscape
  composer remains inside the viewport. The review and clinic desktop views
  render at 1280x720. Observed browser warning/error logs are empty.
- Saved screenshots in the thread visualization folder:
  `final-rehearsal-english.jpg`, `final-rehearsal-filipino.jpg`,
  `final-rehearsal-booking-review.jpg`, `final-rehearsal-clinic.jpg`,
  `final-rehearsal-mobile-safety.jpg`.
- No blocking issue observed in these bounded checks. These twelve turns are
  not independent clinical/diagnostic accuracy, exhaustive bilingual/anatomy
  coverage, proof of every hosted/fallback path, or fresh authenticated IDOR,
  submitted live booking, real PostgreSQL concurrency or screen-reader testing.
  No full automated suite rerun was needed for this evidence-only update; the
  earlier versioned test results above remain historical. Ordinary server logs
  may record synthetic traffic. The temporary verification tab is closed.

NEXT: run the numbered sequence below on the actual presentation device and
connection, then freeze features through the presentation. No further medical,
dataset, authentication or schema changes are planned for this release.

## Rehearsal

Use invented examples without names, phone numbers or other patient identifiers.
Do not create live appointments or alter staff/doctor accounts during rehearsals
unless separately authorized.

1. Open the live home page, then Chat. Read and acknowledge its privacy notice.
2. English example: `My right knee hurts 5/10 for three days`.
3. Filipino example: `Masakit ang kaliwang tuhod ko`, followed by `4/10` and
   `tatlong araw na` when asked.
4. Show a new assessment and two-area/moved-pain clarification. Supply each
   area's own details instead of assuming they are shared.
5. Out-of-scope example: ask about an unrelated topic; show the orthopedic
   redirection without claiming unrestricted AI capabilities.
6. Safety example: `I cannot breathe`. Explain that emergency handling is
   conservative guidance, not a diagnosis or a replacement for emergency care.
7. Open Book and Clinic through navigation. Demonstrate schedule/time selection
   without submitting a real booking or requesting location permission on
   someone else's behalf.
8. Use existing test staff accounts for a manual role/calendar rehearsal.
   This release does not claim fresh authenticated live role/IDOR testing.

## Before Presenting

- Check both release manifests against their expected full component commits,
  not just the frontend. Do not present if either differs unexpectedly.
- Open the site shortly before the session and allow the backend to become
  healthy. Do not use recurring traffic or an automatic keep-alive workaround.
- Refresh the presentation browser once after the confirmed deployment and
  rehearse the examples on that exact device and connection.
- Keep screenshots/local fallback evidence available in case connectivity fails;
  clearly distinguish browser fallback from a healthy hosted NLP response.
- Freeze new features and medical/dataset/auth/schema changes until afterward.
- Never describe regression pass rates as system-wide 100% clinical accuracy.

## Version Check And Rollback

```powershell
rtk proxy node scripts/verify-deployment-version.mjs https://orthoguide-api.onrender.com https://orthoguide.tech <FULL_FRONTEND_SHA> <FULL_BACKEND_SHA>
```

Use the known deployed commits for each component; the manual-time frontend
requires backend `74d14a1b51ab6b9ec9c6d65d5751383f2f616091` or its compatible
successor. An evidence-only frontend update may leave that backend unchanged.
Do not assume a docs-only commit
redeployed both services. The script uses two read-only GETs with no credentials or clinic operations.
Reported commit identity is not cryptographic attestation or clinical evidence.

If a manual-time regression is confirmed, restore the compatible previous pair:
frontend `3e1e65021d177e89d7acf97a436beb39c534db57` and backend
`d6875e1a964c453671361ab34100185c10705869`, using the existing deployment
controls. Do not roll back only the backend while retaining the manual-time
frontend. Do not change the database or delete records. Preserve
the failed release/logs for diagnosis instead of rewriting Git history.

## Evidence Hashes

- Final fixed cases: `c3080659a6f5a7dc56d8d9f462df59a83387fd4b261cdea5e0a16757bf2f060f`.
- Unchanged medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged approved CSV: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
