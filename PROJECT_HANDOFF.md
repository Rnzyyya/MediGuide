# MediGuide handoff

Updated: 2026-10-27. This document preserves the working plan for Codex tasks
started on another computer. Verify the repository state and any claims below
before continuing.

## Project goal

Build and evaluate OrthoGuide, a non-diagnostic bilingual orthopedic guidance
chatbot with clinic booking and role-based clinic workflows for AIC Health Hub
San Pablo. The chatbot and defensible thesis evidence are the highest priority.
The supported branch is San Pablo City. Physician and Orthopedic Specialist are
the current doctor specialties.

## Confirmed progress

- Guidance context 2026-10-27, DEPLOYED and verified: user requested improvements
  after severity/duration repetition checks. Follow-up self-care/avoidance now
  keeps the existing priority instruction first and repeats confirmed severity/
  duration labels. A single-region completed assessment offers an existing
  supported follow-up question selected by severe/chronic versus other known
  details; booking remains first, just-answered questions suppressed. No new
  medical thresholds, advice, diagnosis, model/CSV, state schema, API/DB or
  frozen-packet edits. Unknown details, references and safety still win.
  Fixed initial Node baseline 1/20 -> final focused 23/23; Python focused 24/24
  includes blocked-DB/external-HTTP Flask route. All production Node 2,317/2,317
  after final fix. Full chat/language Python 1,531/1,531 in 1380.942s; unchanged
  display fingerprint. Final build 1,508. Local final-code browser 12 invented
  turns: 9 healthy backend, 1 injected503/fallback, 1 cooldown-local and 1 direct
  warning; healthy recovery, repeat suppression, 320/390/844/1280 layouts and
  reading scroll preservation pass, logs empty. Tabs/servers closed; five
  clinical/model/CSV hashes unchanged. Exact public frontend and healthy backend
  match runtime 9c92aec232d596d3def68fa680b2749a2cc4d0a2. Four live synthetic
  turns across EN ongoing/FIL recent symptoms verify contextual actions, confirmed
  labels, priority-first ordering and answered-question suppression. Screenshots
  saved, logs empty, temporary tab closed. No clinic-record or auth/schema write.
  Evidence-only commits may advance frontend identity while backend stays at
  this runtime. See CHATBOT_GUIDANCE_CONTEXT_CHECKS.md.
  NEXT: versioned clinician review of medical-response relevance and escalation;
  current work improves context/actions, not duration-based triage. Rehearse on
  the actual presentation device/connection, then freeze features.

- Final live rehearsal 2026-10-27: no runtime edits or clinic writes. Initial
  public metadata matches frontend 44bb3042e5113234f46667ff9a5fe48d136cb0e6 and
  healthy backend 74d14a1b51ab6b9ec9c6d65d5751383f2f616091. Twelve invented UI
  turns across five flows verify English all-in-one, Filipino follow-ups,
  independent new-region facts, shorter repeated off-topic redirection plus
  valid Filipino return/booking command, and immediate emergency handling.
  Reviewed synthetic shoulder summary transfers correctly to the unsent form;
  exact 16:17 on October 28 reaches Patient information. No identity, consent,
  booking, upload, message, feedback, account or shift write. Privacy/review
  keyboard wrap and Escape/focus return pass. Clinic map tiles and both approved
  dates render; no geolocation/directions/call permission/action. Home/clinic/
  chat/booking navigation passes; mobile 390 and landscape 844 fit, logs empty.
  Corrected stale no-future-slots sentence in CHATBOT.md. Evidence details in
  PRESENTATION_RELEASE.md. No full test rerun or fresh clinical/auth/IDOR/live
  booking/concurrency claim. NEXT: user/team run the same sequence on the actual
  presentation device and connection, then feature freeze. Preserve all records.

- Manual preferred time 2026-10-27: user explicitly chose any-minute entry like
  Google Forms. Booking and rescheduling now share one native time input with
  one-minute precision, replacing the half-hour radio grid. Invalid typed times
  stay visible and cannot pass review/submit; initial reschedule retains its
  current shift. Exact doctor/date/shift binding, booked-time exclusion, Manila
  future check, 30-minute final-start buffer, daily cap and retry/auth guards
  remain. A 16:00-23:00 shift permits 16:15, but last start remains 22:30.
  Legacy helper default stays 30 minutes; public paths explicitly request 1.
  Backend parser accepts HH:MM or HH:MM:00 and rejects nonzero seconds without
  rounding. No DB migration, account/clinic record, dataset or chatbot change.
  Backend-first release: 74d14a1b51ab6b9ec9c6d65d5751383f2f616091 was pushed
  before the frontend; both public manifests matched and backend was healthy
  before the frontend push. Production Node 2,294/2,294 after the final repair;
  focused rerun 51/51, Python booking/security/capacity 79/79, build
  1,508 modules. Local memory-only browser saved exact 17:17 then rescheduled
  to 18:43; invalid 08:15 blocked progress without clearing. Desktop1280,
  mobile390/320 and landscape844 checks fit/scroll; observed logs empty.
  See `PRESENTATION_RELEASE.md` for deployment completion and evidence limits.
  This supersedes the prior fourteen-button booking UI, not the published shifts.
  DEPLOYED: runtime frontend a7a32e573a051bd8077502a5ed3521e8dba79b11 and
  backend 74d14a1b51ab6b9ec9c6d65d5751383f2f616091 matched public metadata;
  backend healthy. Live no-submission check retains 16:15/16:17, accepts22:30,
  flags22:31 without clearing, resets time on Oct28->Oct31. Desktop1280/mobile390
  fit; logs empty. No patient details, consent, booking or clinic writes. Local
  servers stopped. NEXT: team rehearsal on the actual presentation device, then
  feature freeze. Subsequent docs-only frontend SHA may differ; backend unchanged.

- Confirmed weekly hours 2026-10-27: user says Doc Mannuel Alican attends Wed/
  Sat 16:00-23:00 Manila, and explicitly approved October 28/31. October 28
  already existed unchanged; after active/archived conflict and controlled-form
  checks, added ONLY October 31 through signed-in super-admin UI. Public reads
  verify both dates, limit 30, zero reservations, original projected row
  unchanged. No accounts, appointments or other shifts changed. Do NOT resend.
  Added draft-only weekday presets and separate regular/public dates on Clinic
  page; no recurring job, API/DB/medical/capacity/interval changes. Existing
  half-hour interval means 14 starts (16:00..22:30), not 30 promised slots.
  Node 2,286/2,286, focused 55/55, backend schedule/capacity 14/14, build 1,508.
  Follow-up completes the interrupted rehearsal: live metadata matches frontend
  95338fab045c8eb6d890c73e6c014d0be14e684a and healthy backend d6875e1a.
  Live preferred times and date-reset/arrow-key selection pass; fourteen starts
  on each date, no 23:00 start, no patient data/submission. Booking widths
  1280/390/320 pass. Local presets preserve the selected fake doctor, fill exact
  dates/hours, support Tab/Enter, fit 1280/390/320 and scroll at 844x390; mutation
  counters empty. Live Clinic desktop/390 shows regular hours and published
  dates separately. No observed browser warnings/errors; public shifts retain
  both IDs/hours, limit 30 and zero reservations. No new live writes. Screenshots
  and limits in `PRESENTATION_RELEASE.md`. Application code unchanged in this
  follow-up. NEXT: actual presentation-device team run-through, then feature
  freeze. No fresh live booking, role/IDOR, concurrency or clinical claims.

- Workspace feedback repair 2026-10-27: user reported sticky stacked loading/
  success notices over doctor fields. Feedback now sits outside the scroll
  region below the header, displays one priority message, and delays the
  success dismissal timer until save/refresh complete. Mutation/scope/recovery
  guards unchanged. All production Node 2,278/2,278. Delayed synthetic doctor
  fixture/browser verifies pending/success, scrolling and no overlap at
  1280x720, 390x844, 844x390, wrapping error at 320x700, and section cleanup.
  Local fake accounts/data only; no live record/account changes. See
  `PRESENTATION_RELEASE.md`. Frontend-only correction; chatbot/DB unchanged.

- Presentation follow-up rehearsal 2026-10-27: 96 focused booking/capacity/
  retry/layout/accessibility checks pass with loopback networking; initial
  sandbox EACCES resolved by an unchanged controlled rerun. Local synthetic UI
  verifies keyboard preferred-time selection, name validation, HMO visibility,
  exact review/create time and rescheduling; no live booking/records changed.
  Live privacy keyboard wrap/Escape and one invented Filipino all-in-one
  moderate/few-days right-knee reply pass at 1280x720. No new app code or medical
  changes. User identifies Doc Mannuel Alican as the only real orthopedic
  doctor; preserve test profiles/accounts. Confirmed future date/start/end
  hours still missing: do not invent a shift. See `PRESENTATION_RELEASE.md`.

- User clarification: an orthopedic doctor reviewed a limited sample of actual
  chatbot replies in both English and Filipino and found those replies accurate.
  Record this as preliminary, user-reported physician feedback, not no review.
  Case count, consultation date, reviewer identity and written ratings were not
  supplied. Do not turn this into system-wide 100% accuracy, independent blinded
  validation or approval of later changes. Keep frozen packets/process untouched.

- Presentation release 2026-10-27: user will demonstrate https://orthoguide.tech
  on 2026-10-28 and explicitly approved publishing validated chatbot fixes to
  GitHub and Vercel/Render. Preserve all clinic accounts/records/auth/schema.
  Both components initially healthy at 207e14b25f9e24afbc04ffec82a128371d5defb1;
  accumulated local fixes not yet live. Added bounded conservative reference
  clarification for selected new-location cues after complex symptom histories;
  existing safety and fresh-intake behavior reused, no new medical logic.
  Fixed new 12 related dialogues / 36 turns, baseline 0/12 -> 12/12 both engines.
  Node dedicated 16/16, Python focused 17/17; release Node 2,270/2,270 excludes
  unpublished prototype tests. Full chatbot-only Python 1,450/1,450 in 827.786
  seconds with unchanged display fingerprint; 17 local HTTP suites pass 1,287
  main turns + 30 warnings. Build 1,506, staged whitespace/import/credential
  checks pass. Local browser verifies no inherited stiffness or old fields;
  test tab/servers closed. Runtime release d6875e1a964c453671361ab34100185c10705869
  committed/pushed; both live metadata components matched and API was healthy.
  Hosted 6 cases/15 synthetic turns pass with exact orthoguide.tech CORS. Live
  UI mixed-history, Filipino and emergency checks pass (7 synthetic turns);
  home/booking/clinic map load. No live writes. No future public schedule dates
  are available (latest is 2026-10-08), so positive live preferred-time booking
  remains untested; clinic staff must add confirmed future availability before
  that demo. No schedules were changed. `PRESENTATION_RELEASE.md` has checklist, limits,
  exact hashes and rollback. Exclude local Groq prototype, thesis snapshots,
  keys/environments/output from Git publishing. NEXT: finish verification,
  clinic-confirmed availability setup and rehearsal, then feature freeze until
  the presentation. Evidence-only docs commits can update frontend SHA while
  backend remains at the runtime release; verify components separately.

- Earlier 2026-10-26 task adds six anchored bare moved/additional pain forms,
  shared location policy v2. Reuses explicit moved/both confirmation, fresh
  unknown fields and independent reports. Complete bodies consume `ko` rather
  than using it as a trailing detail. Bounds, safety priority and old cases
  unchanged; no new medical/CSV/model/state/API/DB changes. Fixed primary 24
  related EN/FIL/Taglish dialogues / 117 turns per engine: baseline six complete
  passes (three clear controls + three accidental Filipino matches) -> 24/24
  in both; primary bytes/expectations unchanged. Dedicated Node 84/84 includes
  47 older shared checks; 37 tests added. Focused Python 31/31 with 117 DB/
  external-HTTP-blocked Flask turns. All Node 2,263/2,263, build 1,506; seventeen
  real local HTTP suites pass 1,287 main turns + 30 separate warnings. Full
  chatbot-only Python 1,433/1,433 in 837.317 seconds, unchanged display-state
  fingerprint. Browser verifies bare English moved/Filipino additional-pain
  flows, separate new fields and the saved wrist. Temporary tab and QA servers
  closed. Evidence: `CHATBOT_BARE_LOCATION_CHECKS.md`.
  Local only, not deployed. No live accounts/records/auth/schema, providers/
  Groq/keys, frozen packets or manuscript changes. Not clinical/independent
  language accuracy or approval by earlier limited physician feedback. NEXT:
  fixed/baselined location/additional-pain clarification after a multi-symptom
  previous report. Separate probes still merge wrist/knee history or omit the
  prior report queue; excluded from positive results.

- Earlier 2026-10-26 task adds finite moved-versus-additional pain confirmation.
  `Pain moved` starts fresh; `Both areas hurt` reuses the independent report
  queue. Shared EN/FIL/Taglish cue patterns, strict bounded optional metadata,
  no unconfirmed main-state facts, language-preserving finite retries, and raw/
  candidate/retained safety priority. No medical/CSV/model changes. Fixed primary
  24 related dialogues / 102 turns per engine, baseline three complete controls
  only -> 24/24 in both; original bytes/expectations unchanged. Dedicated Node
  78/78 includes 40 older shared checks; 38 tests added. Focused backend 32/32,
  including 102 DB/external-HTTP-blocked Flask turns. All Node 2,226/2,226,
  build 1,506; sixteen real local HTTP suites pass 1,170 main turns + 27 separate
  warnings. Full chatbot-only backend 1,402/1,402 in 673.485 seconds, unchanged
  display-state fingerprint. Browser verifies moved/both, Filipino switch and
  independent saved wrist; temporary tab and both QA servers closed. Evidence:
  `CHATBOT_LOCATION_REFERENCE_CHECKS.md`. Local only, not deployed. No accounts,
  records, auth/schema, external providers/Groq/keys, frozen packets or paper
  snapshot changes. Not clinical/independent bilingual accuracy or approval by
  earlier limited physician feedback. NEXT: short bare moved/additional phrases
  without supplied details. Separate EN browser-engine probes still merge old
  history or omit the prior report queue; not included in the positive results.

- Earlier 2026-10-26 task re-enters fresh intake for bounded explicit symptom
  reports with assessment details at a different body part/opposite named side.
  One old/new specific part, positive signal, stage/focus/reference and 320/480
  character gates. No inherited answers, symptoms, side or retry/unknown state.
  Detail-bearing transitions hold pending/retained safety; old bare/correction
  behavior stays unchanged. Initial-score policy v3 adds optional whole ago/na
  suffix to existing onset vocabulary, fixing three Filipino cases. No medical
  wording/rules, state schema, anatomy/model/training or approved CSV edits.
  Fixed primary 24 related EN/FIL/Taglish dialogues / 81 turns, wrist -> knee/
  opposite wrist/shoulder/ankle: baseline only three complete clear controls
  pass; now 24/24 in both. Original primary bytes/expectations unchanged. Node
  dedicated 70/70 includes 33 older transport checks; 37 tests added. Focused
  backend 31/31 includes 81 DB/external-HTTP-blocked Flask turns. All Node
  2,188/2,188, build 1,504; all fifteen real local HTTP suites pass 1,068 main
  turns + 24 separate warning checks. Full chatbot-only backend 1,370/1,370 in
  674.783 seconds with unchanged display-state fingerprint; whitespace passes.
  Browser confirms wrist -> left knee, Filipino switch,
  then right-knee unknown onset -> moderate/days; temporary QA tab/servers closed.
  Local only, not deployed. No live accounts/records/schema/auth, provider/Groq/
  keys, frozen-review access or paper snapshot changes. Evidence/bounds/guard
  correction: `CHATBOT_CONCERN_TRANSITION_CHECKS.md`; not clinical/independent
  language accuracy or approval by earlier limited physician sample. NEXT:
  fixed/baselined implicit location references and additional-vs-replacement
  concerns. Separate browser-engine moved-location/no-symptom probes still merge
  old/new history and guess an uncertain score; excluded from positive results.

- Earlier 2026-10-26 task handles selected mixed updates (new clear onset with
  uncertain score, or new clear score with uncertain onset), plus bounded
  sequential standalone answer histories. Retains latest independently affirmed
  detail/symptoms/side; asks only unknown detail. Shared follow-up policy v2 caps
  history at six clauses/480 characters, message at 320. Arbitrary clauses,
  ambiguous histories, conflicting sides, pending/urgent safety stay guarded;
  old clear whole corrections retain priority. No medical/schema/anatomy/model/
  approved CSV changes. Fixed primary 24 related EN/FIL/Taglish wrist dialogues /
  87 turns per engine: baseline only three complete H controls pass, each failed
  dialogue stopped at first failed turn; now 24/24 complete dialogues in both.
  Original primary bytes/expectations unchanged. Dedicated Node 63/63 includes
  26 older transport checks; 37 tests added. Focused backend 31/31 includes 87
  DB/external-HTTP-blocked Flask turns. All Node 2,151/2,151, build 1,502, all
  fourteen real local HTTP suites pass 987 main turns + 21 separate warnings.
  Full chatbot-only backend 1,339/1,339 in 850.596 seconds with unchanged
  display-state fingerprint; whitespace checks pass.
  Browser verifies each mixed direction and a Filipino switch; temporary QA
  tab/servers closed. Local only, not deployed. No accounts/records/auth/schema,
  providers/Groq/keys, frozen packets or paper snapshots changed. Evidence:
  `CHATBOT_MIXED_UPDATE_CHECKS.md`; not clinical/independent language accuracy or
  approval by earlier limited physician sample. NEXT: fixed/baselined transitions
  to another body part or side. Three separate browser-engine probes still
  infer an uncertain detail after changing concern/side; excluded from positive
  primary results. Preserve warning/safety outcomes when resetting intake.

- Earlier 2026-10-26 task invalidates selected newly uncertain score/onset fields
  during an ongoing single-body assessment, removing obsolete history while
  retaining the other known detail, side and affirmed symptoms. Bounded shared
  policy composes existing grammars; clear whole corrections retain priority.
  No medical copy/rules, schema, vocabulary, model/training or approved CSV edits.
  Raw/pending safety, later screening, retry/language and queued-report isolation
  guarded. Fixed 24 related EN/FIL/Taglish dialogues / 84 turns per engine pass
  in both engines; baseline correction-entry checks 3/24 clear controls, not an
  84-turn baseline score. Original primary bytes/expectations unchanged. New
  Node 31 direct/guard checks + seven transport checks; dedicated command 57/57
  includes nineteen older transport checks. Backend focused 31/31 includes 84
  DB/external-HTTP-blocked Flask turns. All Node 2,114/2,114, build 1,502; all
  thirteen real local HTTP suites pass 900 main turns + eighteen separate warning
  checks. Full chatbot-only backend 1,308/1,308 in 832.242 seconds, unchanged
  display-state fingerprint; whitespace checks pass.
  Browser verifies separate questions and Filipino summary; temporary QA tab/
  servers closed. Local only, not deployed. No live accounts/records/auth/schema,
  providers/Groq/keys, frozen packets or paper snapshots changed. Evidence:
  `CHATBOT_FOLLOWUP_UNCERTAINTY_CHECKS.md`; not clinical/language accuracy or
  approval by the limited earlier physician sample. NEXT: fixed/baselined mixed
  follow-ups with one unknown and a newly affirmed other detail, plus competing
  values after sequential corrections. Separate probes still expose guessing;
  exclude them from positive primary counts rather than claiming general prose.

- Earlier 2026-10-26 task composes existing intake parsers for simultaneous score/
  onset uncertainty in fresh single-concern reports. Both unknown details are
  removed from affirmed facts and left unset; clear intensity still leads to an
  onset question. No new metadata/schema, copy, medical thresholds, vocabulary,
  anatomy, model/training or approved CSV changes. Explicit internal boolean
  parser options only; old helper guards remain default. Fresh one-specific-
  affirmed-concern and separate-detail gates, raw warning/multi-area/pending
  safety priority retained. Fixed primary 24 related right-wrist cases / eight
  families across EN/FIL/Taglish, 66 turns per engine: baseline 6/24 single-
  uncertainty controls to 24/24 in both, original bytes/expectations unchanged.
  Dedicated Node 50/50 includes twelve existing shared transport checks (38 new
  checks), backend 31/31 including 66 DB/external-HTTP-blocked Flask turns. All
  Node 2,076/2,076; full chatbot-only backend 1,277/1,277 in 574.078 seconds,
  unchanged display-state fingerprint; build 1,500 and whitespace pass. All
  twelve real HTTP suites pass 816 main turns + fifteen separate warning checks.
  New suite verifies fallback/cooldown/recovery without either guessed value.
  Browser confirms intensity -> onset -> Filipino mild/days summary; temporary
  tab/servers closed. No deployment, live account/record/schema/auth changes,
  providers/keys/Groq, frozen packets or manuscript snapshots. This is development
  evidence, not clinical/independent language accuracy or approval by the earlier
  limited physician sample. Evidence: `CHATBOT_INITIAL_UNCERTAINTY_CHECKS.md`.
  NEXT: fixed/baselined uncertainty introduced during an ongoing assessment.
  Two separate probes after a known wrist mild/days assessment still guess
  chronic onset (one also guides with a qualified score). Fresh-only fix does
  not cover them; exclude these remaining gaps from positive primary results.

- Earlier 2026-10-26 task handles bounded punctuation-free onset spans in fresh
  single-concern intake. Shared initial-duration policy v3 reuses unchanged
  pending-duration vocabulary and delegates captured correction fragments back
  to that interpreter after inserting only a comma. Supports explicit I mean/
  I meant/ibig kong sabihin, trailing pala and affirmed-before-denied order.
  Maximum whole/answer length 320/160 and twelve raw temporal matches; whole-word
  boundaries, competing-span/known-onset and recognized score-conflict guards.
  One affirmed specific concern still required; multi-area focus, raw/pending
  safety and older suffix/internal paths retain priority. No medical copy/rules/
  thresholds/anatomy/model/training/approved CSV changes. Fixed primary 24 related
  right-wrist cases / eight families across EN/FIL/Taglish, 36 turns per engine:
  strict baseline 3/24 estimate controls to 24/24 in both, unchanged fixture.
  Several baseline correction failures concern rejected history, not category.
  Dedicated Node 44/44 includes six existing internal-transport tests (38 added
  checks), backend 32/32 including 36 DB/external-HTTP-blocked Flask turns plus
  repeated replays. All Node 2,038/2,038; full chatbot-only backend 1,246/1,246 in
  643.621 seconds, unchanged display-state fingerprint; build 1,499 and whitespace
  pass. All eleven real HTTP suites pass 750 main turns + twelve separate warning
  checks, including new failed API/malformed/cooldown/recovery cases. Browser
  confirms no-comma onset question, clear Filipino reply, and fresh Filipino pala
  correction; temporary tab/servers closed. No deployment, live accounts/records/
  schema/auth changes, providers/keys, Groq, frozen packets or paper snapshots.
  Not clinical or automatic-language accuracy or approval by earlier physician
  feedback. Evidence/hashes: `CHATBOT_UNPUNCTUATED_DURATION_CHECKS.md`.
  NEXT: fixed/baselined simultaneous score-plus-duration uncertainty. Two separate
  probes still assign chronic onset despite uncertain time (one also guides with
  a qualified score); these are known remaining gaps, excluded from passing
  primary results. Preserve both unknowns and safety priority, do not guess.

- Earlier 2026-10-26 task handles bounded sentence-internal onset clauses in fresh
  single-concern intake. Shared initial-duration policy v2 allows at most five
  nonempty comma/semicolon clauses, reuses unchanged duration-reply grammar,
  preserves fact order and rejects collected onset/recognized score conflicts.
  Complete corrections precede shorter denied fragments; successful sanitized
  onset parsing cannot be overwritten by raw initial-score reparse. No medical
  copy/threshold/anatomy/model/training/approved CSV changes. One specific
  affirmed concern still required; multi-area focus and raw/pending safety retain
  priority. Primary fixed before edits: 24 related right-wrist cases / eight
  families across English/Filipino/Taglish, 36 turns per engine. Strict baseline
  3/24 (estimate controls) to 24/24 in both engines; several corrected-duration
  baseline failures were rejected-history hygiene, not wrong coarse categories.
  Original fixture/expectations unchanged. Dedicated Node 38/38, backend 31/31
  including 36 DB/external-HTTP-blocked Flask test-client turns; all Node 2,000/
  2,000, build 1,499 and whitespace pass. Full chatbot-only backend 1,214/1,214 in
  468.422 seconds, unchanged display-state fingerprint (not the entire backend
  or clinical accuracy). New real local HTTP suite passes 36 main
  turns + three warning bypasses, API/outage/malformed/cooldown/recovery. All ten
  suites pass 714 main turns + nine separate warnings. Browser confirms onset
  question instead of guessing, then Filipino clear answer produces wrist/mild/
  days. No deployment, production account/clinic/schema/auth changes, providers/
  keys, Groq, frozen packets or paper snapshot access. Review of this
  interpretation remains separate from limited prior physician feedback.
  Evidence/hashes/limits: `CHATBOT_INTERNAL_DURATION_CHECKS.md`. NEXT: fixed and
  baselined punctuation-free uncertain/corrected internal-duration cases, then
  bounded parsing with no onset guessing or per-area fact sharing. Two separate
  no-comma English/Filipino probes still choose GUIDANCE/chronic; they are a
  confirmed remaining gap, not part of the passing primary matrix. Temporary
  browser tab/servers closed.

- Earlier 2026-10-26 task preserves incomplete independent two-area reports.
  Optional score/onset in shared report policy v2; existing single-area questions
  collect only missing facts. Second area starts fresh from its own saved text,
  never the first area's details/corrections/uncertainty/safety clearance. Same
  finite pain/stiffness, different-limb-group, 480/200-character restrictions;
  supplied numeric scores remain 1-6/10 before onset. No severe/ambiguous/denied/
  three-area/spine expansion. Raw warnings and pending safety retain priority.
  Fixed-before-runtime 18 related cases / six families / 90 turns per engine:
  baseline 0/18 retained report entries, now all pass, original fixture unchanged.
  Node 25 direct/guard + six runner tests, backend 24 including 90 DB/HTTP-blocked
  Flask test-client turns, all Node 1,962/1,962 and build 1,499 pass. Final full
  chatbot-only backend 1,182/1,182 in 501.674 seconds, unchanged display-state
  fingerprint (not the entire backend or clinical accuracy). New real HTTP
  suite passes 90 main turns + three separate warning checks, including outage,
  invalid payload, cooldown and recovery; strict six-conversation count only for
  this suite. All nine real HTTP suites pass 678 main turns + six separate warning
  checks. Browser confirms hand mild/days then independent left-toe stiffness
  moderate/chronic after Filipino switch, asking only missing details; temporary
  tab and QA servers closed. Test-only
  queue-lifecycle/uncertainty guard corrections are not runtime gains. No clinical
  accuracy claim, deployment, live records/accounts/schema/auth/provider/key,
  model/medical-rule/anatomy/approved CSV, frozen packet or paper snapshot changes.
  Details/hashes: `CHATBOT_PARTIAL_REPORT_CHECKS.md`. NEXT: fixed/baselined natural
  sentence-internal uncertain/corrected durations, then bounded handling without
  guessing or sharing per-area facts. Formal independent review remains separate.

- Earlier 2026-10-26 task investigates the intermittent test result, not parser
  expansion. Reproduced a PowerShell false failure: loops ended with code 1 while
  all three repeated or all eight suite reports contained only passing cohorts
  and child exit 0. Minimal stderr-only/exit-0 native program reproduces it;
  capturing native status before formatting and explicitly exiting with it
  restores correct status. Corrected real replay passes 108/108, wrapper exit 0.
  This explains today's false alarms and is a plausible, not proven, explanation
  for the older incomplete-output alert. No natural chatbot failure reproduced.
  New synthetic-only diagnostics retain exact case/turn/check, monotonic request/
  body timing, status, abort and safe error types; no request/reply/credential/
  URL/history values. Fixture has bounded content-free service diagnostics and
  opt-in one-time healthy delay (default 0). Deliberate 3,800-ms delay produces
  genuine EN-A turn-1 transport_source failure, abort at 3,503.725 ms; fixture
  later completes 200 at 3,958.032 ms. Expected negative exit 1, not a benchmark
  pass or proof of old root cause. Production timeout/cooldown/copy/rules/model/
  dataset unchanged. Python runner saves unique ignored output/chat-transport
  JSON reports, preserves all cohorts and errors, and prints one complete batch
  summary. Cleanup errors no longer erase primary runner failures. Area-report
  runner retains named-field/case/turn errors. Node 1,931/1,931, backend integration
  subset 72/72 and fixture/reporting 13/13 (85 distinct focused backend checks),
  build 1,499. Eight real local suites: 588 main turns + three area warning checks
  pass. Three extra initial-duration repeats pass 324 turns; corrected-wrapper
  replay adds 108. Primary hashes unchanged. Not a new full-backend, clinical,
  browser/hosted result or deployment. No live records/accounts/schema/auth,
  provider/key, paper or frozen-packet changes; temporary servers closed.
  Details/evidence and reliable PowerShell commands:
  `CHATBOT_TRANSPORT_DIAGNOSTICS.md`. NEXT: fixed/baselined incomplete two-area
  reports, then ask only each area's missing details; retain safety priority.

- Earlier 2026-10-25 task preserves explicit independent two-area pain/stiffness
  reports, not just location keys. New `chat_area_reports` helpers/policy keep two
  bounded normalized report strings and an active key in page-memory/API context.
  Exact validated metadata only; no persistent history/storage or provider added.
  Both clauses need a score 1-6/10 and onset, distinct supported limb groups,
  maximum whole/report lengths 480/200. More severe/unclear/missing/complex forms
  stay on existing paths; no new triage accuracy claim. Selection uses only its
  own report; next area uses only its saved report and no first-area history or
  safety clearance. Warning/pending safety priority retained. Primary fixed nine
  related cases / 27 turns per engine: selected-report baseline 0/9 to 9/9, fixture
  unchanged. Node 19/19, backend 18/18 including 27 blocked-DB/external-HTTP Flask
  test-client turns, all Node 1,923/1,923, build 1,499. New real local HTTP suite
  `area-reports`: 9/9 conversations, 30/30 main turns, three separate warning
  checks, 24 requests, 15 actual Flask replies, nine injected failures and six
  cooldown bypasses. Test-only import cycle corrected before successful replay.
  Full chatbot-only backend 1,149/1,149 in 462.078 seconds, unchanged display-state
  fingerprint; not entire backend or independent clinical validation.
  Browser shows independent right-hand mild/days, then left-toe stiffness with
  moderate/chronic details after switching to Filipino. New copy requires future
  review, not inherited physician approval. No deployment, live records/accounts,
  schema/auth/provider/key/model/training/medical-rule/anatomy/CSV changes or
  frozen packet/paper snapshot access. Full backend/compatibility final evidence
  and hashes: `CHATBOT_AREA_REPORT_CHECKS.md`. All seven older real HTTP suites
  passed their complete per-cohort rerun (558 turns). First concurrent initial-
  duration batch failed despite final Taglish cohort passing; filtered output
  lost the earlier failed check, cause not established. NEXT: preserve complete
  failure diagnostics and investigate that intermittent transport result before
  expansion, then fixed/baselined two-area cases with missing details. Earlier
  sentence-internal duration work remains queued. Scores are not clinical accuracy.

- Earlier 2026-10-25 user-prioritized original-chatbot task adds bounded shared-
  pain pairs: exact ambiguous hand/finger-on-feet wording confirms hand/toes,
  asks which to assess first, then offers the second from entirely fresh state.
  Only location keys persist, not two parallel assessments. Finite whole-message
  grammar/240-character/two-different-group bounds; complex/independent details
  stay on existing paths. Warning checks first; queued selection cannot bypass
  pending safety and unsafe outcomes discard the queue. New phrasing needs future
  review, not inherited physician approval. Primary fixed nine related cases /
  66 turns per engine, entry 0/9 to 9/9; original fixture unchanged. Dedicated
  Node 18/18, backend 17/17 including 66 Flask test-client turns (DB/external HTTP
  forbidden); full Node 1,904/1,904 and build 1,497 pass. Full chatbot-only backend
  1,131/1,131 in 506.132 seconds and seven old local HTTP suites passed before the
  last queue-only safety guard; focused backend/all Node repeated after it, not
  a second final-revision full-backend claim. Synthetic browser confirms exact
  wording, separate intake and Filipino switch. Vite hot reload left stale state
  during QA; explicit reset used for final confirmation. Temporary fixtures are
  not production servers. No deployment, clinic/account/schema/auth writes,
  provider/key use, anatomy/medical-rule/model/CSV, paper snapshot or frozen packet
  changes. See `CHATBOT_MULTI_AREA_CHECKS.md`. NEXT: fixed natural two-area reports
  with independently stated details and real HTTP failure/recovery before widening
  parsing. Earlier sentence-internal duration work remains queued. Development
  passes are not clinical or system-wide language accuracy.

- Earlier 2026-10-25 original-chatbot task adds initial-duration transport
  regression coverage, not runtime/medical-rule changes. Fixed
  `chat_initial_duration_integration.json`: nine conversations / 108 turns, three
  related families across English/Filipino/Taglish inputs with explicit preferences
  and switches. Saved/hashed before replay; all original inputs/expectations/hash
  unchanged, no primary fixture authoring corrections or runtime fixes needed.
  Covers fresh uncertain/denied/corrected onset, same-category wording, bounded
  attempts, missing severity then polite score, severe recent screening,
  language changes, warning retention, reset and single-estimate controls.
  Actual local HTTP 36/36 turns per cohort, 9/9 conversations: 75 requests,
  51 actual Flask replies, 24 injected failures (15 unavailable/nine malformed),
  18 cooldown bypasses, 15 warning/safety bypasses and 39 recoveries. Existing
  strict schemas reused; tests check severity/duration counters/uncertainty,
  history, details and actions. Database/external HTTP forbidden, globals/fixture
  health restored and local servers closed by runner. Dedicated Node 17/17;
  backend 13/13 in 12.799 seconds, included in final integration subset 72/72 in
  65.846 seconds. All Node 1,886/1,886, six older real local suites 87/87, 27/27,
  60/60, 72/72, 96/96, 108/108 and build 1,495 modules pass. Not a new full-backend/
  chatbot-suite total or independent clinical/automatic-language result; no new
  browser/UI/hosted verification. No runtime, medical copy/threshold/model/
  training/anatomy/approved CSV/duration grammar changes, provider/key use,
  production/clinic/account/schema/auth writes, paper snapshot edits or frozen
  packet access. See `CHATBOT_INITIAL_DURATION_INTEGRATION_CHECKS.md` for hashes
  and reproduction. NEXT: save a separate fixed challenge for sentence-internal
  duration clauses followed by symptom/score details, measure complete current
  routing first, then fix confirmed failures. Do not infer full-parser safety
  from helper rejection or treat these related cases as clinical accuracy.
  Preliminary physician feedback remains separate from formal independent review.

- Earlier 2026-10-25 original-chatbot task fixes selected fresh initial-duration
  suffixes, not provider activation. New `chat_initial_duration` helpers share a
  320-character policy and reuse existing initial-score boundaries plus pending-
  duration grammar/detectors. No earlier collected complaint, one specific body
  concern, orthopedic signal, no earlier onset/separate details required. Known
  severity survives; missing severity is collected first. Recognized score clauses
  stay on their existing path. Raw warnings, safety/focus and bounded attempts
  remain first. No new medical wording/threshold/model/training/anatomy/CSV or
  existing score/duration policy changes. Fixed-before-runtime 24 cases/eight
  related groups/three input cohorts with explicit preferences: strict state/
  routing/history 3/24 to 24/24 each; three estimate controls pass throughout.
  Some denied-first categories were already correct but retained rejected text.
  Original inputs/expectations/hash unchanged, no primary authoring correction,
  36 dialogue turns including twelve clear-onset recoveries. Eight later guard
  groups separate; dedicated Node/backend 33/33 each, backend 24.687 seconds.
  Includes mock failure/cooldown/recovery and 36 Flask endpoint turns with DB/
  external HTTP forbidden. All Node 1,869/1,869; full backend chatbot-only
  1,101/1,101 in 437.666 seconds, unchanged display-state fingerprint (not the
  entire backend suite); six old real local suites 87/87,
  27/27, 60/60, 72/72, 96/96, 108/108 and build 1,495 modules pass. Five synthetic
  browser turns verify actual Flask, Filipino switch, outage correction, cooldown
  follow-up and emergency bypass: three requests, two actual replies, one failure.
  Captured logs empty, fixture restored, agent tabs closed, local servers stopped.
  No production/provider/account/clinic/schema/auth/frozen-packet changes. Paper
  code-only appendix remains its earlier snapshot, not silently refreshed.
  See `CHATBOT_INITIAL_DURATION_CHECKS.md` for exact limits, hashes and commands.
  NEXT: fixed combined initial-duration/correction conversations through real
  local HTTP with failure/recovery, then a separate sentence-internal duration
  challenge before widening parsing. Helper rejection is not complete-parser
  safety; development scores are not clinical/automatic-language accuracy.
  Preliminary limited physician feedback and formal independent review remain
  separate. Keep working on the original chatbot, not the experimental provider.

- Earlier 2026-10-25 original-chatbot task adds fixed duration transport coverage,
  not runtime/medical-rule or provider changes. `chat_duration_integration.json`
  has nine conversations / 108 turns, three related families across English,
  Filipino and Taglish inputs with explicit preferences and switches. Saved/hashed
  before direct replay; original messages/expectations/hash remain unchanged,
  no fixture authoring corrections needed. Covers alternatives, denied onset,
  uncertain correction replacement, bounded clarification, clear correction,
  same-category wording, severe recent screening, warning retention and reset.
  Shared test contract now supports strict duration counters/uncertainty;
  negative/mutation tests catch misspellings, bool/string/fractional counters,
  invalid booleans, dropped budgets and retained/missing duration history.
  Actual HTTP 36/36 turns per cohort, 9/9 conversations: 78 requests, 54 actual
  Flask replies, 24 injected failures (15 unavailable/nine malformed), 15 cooldown
  bypasses, 15 warning/safety bypasses and 36 recoveries. Database/external HTTP
  forbidden; helper restores globals/fixture health and closes local servers.
  Dedicated Node 17/17; backend 13/13 in 10.011 seconds, included in final
  integration subset 59/59 in 45.021 seconds. All Node 1,836/1,836, five old real
  local suites 87/87, 27/27, 60/60, 72/72, 96/96 and build 1,493 modules pass.
  Not a new full-backend/chatbot-suite, independent clinical/language result,
  browser/UI or hosted verification. No chatbot runtime, medical copy/threshold,
  model/training, anatomy/approved CSV/duration policy changes, provider/key use,
  deployment, clinic/account/schema/auth writes or frozen packet access. See
  `CHATBOT_DURATION_INTEGRATION_CHECKS.md` for exact hashes and reproduction.
  NEXT: save a separate fixed challenge for conflicting/denied duration in
  initial/all-in-one complaints, measure full routing first, then fix actual
  failures while preserving body/side/severity and warnings. Do not infer full-
  parser safety from helper rejection or call development pass rates clinical
  accuracy. Formal independent review remains separate from the limited physician
  feedback reported by the user. Stay focused on the original chatbot.

- Earlier 2026-10-25 original-chatbot task handles selected whole uncertain/denied
  duration replies and affirmed corrections at `ASK_DURATION`, not Groq activation.
  Shared `chat_duration_reply.json` finite grammar, maximum 160 characters; each
  engine's existing detector/category thresholds/copy remain unchanged. Different
  coarse alternatives clarify; sole denied onset supplies no positive duration;
  supported corrections collect only affirmed text. Single estimates and same-
  category alternatives retain wording, not an invented exact onset. Clear
  body/side/severity/preference, bounded clarification and safety/focus priority
  are preserved. Initial/all-in-one duration ambiguity is outside this scope.
  Fixed-before-runtime 24 cases/eight related groups/three input cohorts with
  explicit preferences, 60 full-dialogue turns; original inputs/expectations/hash
  unchanged. Strict state/routing/context 6/24 to 24/24 each, six controls pass
  throughout; some failures concern denied-history hygiene despite right category.
  Eight later guard groups separate; guards exposed uncertain replacements and
  unknown detector results accepted as clear, now clarified. Test-only import
  path corrected, not a clinical/behavior gain. Dedicated Node/backend 33/33 each,
  backend 27.087 seconds; includes mock transport and 60 Flask endpoint requests
  with database/external HTTP forbidden. All Node 1,819/1,819 after loopback-enabled
  rerun; full backend chatbot-only 1,055/1,055 in 416.589 seconds (not the entire
  backend suite), unchanged display-state fingerprint, five old actual local
  HTTP suites 87/87, 27/27, 60/60, 72/72, 96/96 and build 1,493 modules pass.
  Six synthetic browser turns verify actual Flask,
  Filipino switch, correction during outage, cooldown follow-up and warning bypass:
  four requests, three actual responses, one injected failure. Captured logs empty,
  fixture restored, temporary tabs closed and servers verified stopped.
  No new medical copy/thresholds, model/training, anatomy/approved CSV changes,
  provider/key use, deployment, clinic writes, accounts/schema/auth settings or
  frozen review packet access. See `CHATBOT_DURATION_REPLY_CHECKS.md` for exact
  hashes, limitations and commands. NEXT: fixed multi-turn duration conversations
  through real local HTTP, outage/cooldown and recovery; extend strict assertions
  to duration counters/uncertainty and collected history. Later, separately test
  initial/all-in-one duration ambiguity. Do not infer full-parser safety from
  helper rejection. Formal independent review remains open; Groq synthetic-only.

- Earlier 2026-10-25 original-chatbot task adds combined score transport coverage,
  not runtime/medical-rule changes or Groq activation. Fixed
  `chat_score_integration.json`: nine conversations / 96 turns, three related
  families across English/Filipino/Taglish inputs with explicit preferences and
  switches. Saved/validated/hashed before direct replay; all original messages,
  expectations and hash unchanged, no fixture-authoring correction needed.
  Covers initial/inline uncertainty, pending negation/qualification/range,
  correction after uncertainty, polite short answers, onset collection, zero,
  severe recent correction, screening uncertainty, warnings and resets.
  Shared test contract now supports strict severity counters/uncertainty and
  non-empty collected-history contains/excludes lists. Negative tests catch
  misspellings, bool/string counters, bad lists, dropped budgets and retained or
  missing scores. Python actual-counter assertion rejects `True == 1`; no
  clinical-accuracy gain is implied by this checker change.
  New real local Node/Flask suite passes 32/32 turns per cohort, 9/9 conversations:
  63 requests, 42 actual Flask responses, 21 injected failures (12 unavailable,
  nine malformed), 21 cooldown turns, 12 local warning/safety bypasses and 27
  recoveries. Dedicated Node 17/17; 13 new backend checks included in final
  integration subset 46/46 in 30.137 seconds. All Node 1,786/1,786, four older
  real local suites 87/87, 27/27, 60/60, 72/72 and build 1,491 modules pass.
  Not a new full-backend/chatbot-suite or independent clinical/language result.
  Database/external HTTP forbidden; helper mode/clock/global state restored and
  local servers closed by runner. No browser/UI or hosted validation claim.
  No chatbot runtime/medical copy/threshold/model/training/anatomy/approved CSV/
  score-policy changes, provider/key use, deployment, accounts, clinic records,
  schema/auth settings or frozen review packet access. See
  `CHATBOT_SCORE_INTEGRATION_CHECKS.md` for exact counts, hash and commands.
  NEXT: a separate fixed full-dialogue challenge for uncertain/contradictory
  duration answers, preserving body/side/severity and bounded clarification.
  Do not infer full-parser safety from helper rejection or call development
  pass rates clinical accuracy. Independent clinical/Filipino review stays
  pending; Groq remains separate, synthetic-only and outside live chat.

- Earlier 2026-10-24 original-chatbot task extends the existing initial-message
  parser for selected score clauses before a finite trailing onset. Shared
  `chat_initial_score.json` version 2 adds inline boundaries/onset forms; old
  suffix path first, then the complete score clause plus enumerated onset. Keep
  fresh/no-history, one affirmed specific body concern, no preceding severity/
  separate conflicts and 320-character bounds. Retain clear facts, clarify
  uncertainty or collect only the affirmed correction. Raw warnings, scope,
  focus/safety and bounded clarification remain first. No new clinical wording,
  thresholds, training/model, anatomy or approved CSV changes.
  Fixed-before-runtime 24 cases, eight related groups/three input cohorts with
  explicit reply preferences; original inputs/expectations/hash unchanged.
  Strict state/routing/context 6/24 to 24/24 each; state/category alone 9/24 to
  24/24. Twelve uncertain/denied scores wrongly became definite, three
  affirmative-first corrections chose denied categories, three denial-first
  corrections already had correct categories but retained rejected text. Three
  exact-score and three prior uncertainty controls passed throughout. Fixed
  dialogues: 39 turns including fifteen clear-score recoveries. Eight later
  guard groups plus transport/endpoint test, dedicated 33/33 each. One guard
  expectation about existing severe/recent versus days routing was corrected to
  check both paths, without runtime/clinical threshold changes or validation.
  All Node 1,769/1,769, backend chatbot-only 1,009/1,009 in 401.956 seconds,
  unchanged display fingerprint, build 1,491 modules and old actual local HTTP
  87/87, 27/27, 60/60, 72/72 pass. Five synthetic browser turns: actual Flask
  English inline-score clarification/clear answer, UI reset, Filipino inline
  score during outage, cooldown clear answer retaining days and current warning.
  Three requests: two actual Flask responses and one injected failure; two local
  bypasses, no captured console warnings/errors. Screenshot inspected, fixture
  healthy, temporary tabs/servers closed and preview ports refused. No hosted/
  provider/key use, deployment, accounts, clinic records, schema/auth changes or
  frozen review packet access. Not a full-backend or clinical-accuracy result.
  See `CHATBOT_INLINE_SCORE_CHECKS.md` for exact bounds, hashes and guard chronology.
  Its combined score failure/recovery follow-up is completed above.
  Do not infer unsupported full-parser safety
  from helper rejection. Independent clinical/Filipino review stays pending;
  Groq remains separate, synthetic-only and outside live chat.

- Earlier 2026-10-24 original-chatbot task handles selected uncertain/denied score
  suffixes in fresh all-in-one complaints. Shared `chat_initial_score.json` sets
  boundaries (comma, semicolon, colon, and/at) and 320-character maximum. Helpers
  reuse existing finite ambiguity/statement/word policies. Only absent or
  `ASK_SYMPTOMS` stage and no prior complaint/symptom history; callers require
  exactly one specific affirmed body concern, no preceding severity or separate
  conflicting details. Preserve clear body/side/onset; exclude uncertain score
  text or append only an affirmed correction. Raw warnings/scope/focus/safety
  precede collection, and later clarification stays bounded. No new medical copy,
  thresholds, training/model, anatomy or approved CSV change.
  Fixed-before-runtime 24 cases, eight related groups/three input cohorts with
  explicit reply preferences. Messages/expectations/hash unchanged. Strict
  state/routing/context 6/24 to 24/24 each; state/category alone 9/24 to 24/24.
  Twelve uncertain/denied cases wrongly accepted definite scores, three
  affirmative-first corrections selected denied categories, three denial-first
  corrections had correct categories but retained rejected text, six controls
  passed throughout. Fixed dialogue: 36 turns including twelve recoveries.
  Eight later guard groups plus transport/endpoint check, dedicated 33/33 each.
  Guard corrections, not runtime gains: existing duration supports `3 hrs`, not
  `3d`; safety test now answers the pending question instead of changing body.
  All Node 1,736/1,736, backend chatbot-only 976/976 in 433.795 seconds, unchanged
  display-state fingerprint; build 1,491 modules and old actual local transport
  87/87, 27/27, 60/60, 72/72 pass. Five synthetic browser turns: Flask initial
  estimate/clear reply, UI reset, Taglish initial qualified score during outage,
  cooldown clear reply and current warning. Three requests: two actual Flask
  responses and one injected failure, two local bypasses. No captured console
  warnings/errors; screenshot inspected, fixture healthy, tabs/servers closed,
  preview ports refused. No hosted/provider/key use, deployment, accounts, clinic
  records, schema/auth settings or frozen review packet access. Not a new full-
  backend or clinical-accuracy result. See `CHATBOT_INITIAL_SCORE_CHECKS.md` for
  exact bounds/hashes and guard chronology.
  Its sentence-internal qualifier/onset follow-up is completed above. Helper
  rejection is not proof of safety through other parsers.
  Independent clinical/Filipino review stays pending; Groq remains separate,
  synthetic-only and outside live chat.

- Earlier 2026-10-24 original-chatbot task adds finite negated/qualified numeric
  replies and two-clause corrections only at pending `ASK_SEVERITY`. Shared
  `chat_score_statement.json` uses existing score words and estimate/range grammar;
  whole statements, maximum 160 characters, enumerated prefixes/commas/particles.
  Unclear replies clarify without a guessed score; supported corrections collect
  only the affirmed value, not the denied clause. Body/side/onset/preference and
  the one-extra-attempt budget survive. Raw warnings, safety and focus precede
  collection; zero/high corrections and selected mixed follow-ups are covered.
  No new clinical copy or medical threshold/model/dataset/anatomy change.
  Fixed set saved/run before runtime edits: 24 cases, eight related groups across
  three input cohorts with explicit reply preferences; messages/expectations/hash
  unchanged. Strict state/routing/context 6/24 to 24/24 each; state/category alone
  9/24 to 24/24. Twelve denied/qualified cases wrongly accepted a definite score,
  three affirmative-first corrections selected the denied category, three
  denial-first corrections got the category right but retained denied text;
  six exact-score controls passed throughout. Fixed dialogue replay: 60 turns,
  including twelve clear recoveries. Eight later guard groups exposed uncertain
  replacements with `I mean` / `pala` and doubly denied values; policy extended,
  primary fixture unchanged. Dedicated 33/33 each including transport/endpoint.
  All Node 1,703/1,703, backend chatbot-only 943/943 in 444.145 seconds, unchanged
  display fingerprint, build 1,489 modules and old actual local HTTP 87/87, 27/27,
  60/60, 72/72 pass. Six local browser turns: Flask concern/clarification/language,
  correction during outage, Filipino self-care during cooldown and current
  emergency. Four chat requests: three actual Flask and one injected failure;
  two local bypass turns, no captured console warnings/errors. Screenshot
  inspected, fixture healthy; temporary tabs/helpers closed, ports refused.
  No hosted/provider/key use, clinic/account/schema/auth/deploy changes or frozen
  review packet access. See `CHATBOT_SCORE_STATEMENT_CHECKS.md` for exact bounds
  and hashes. These are software regression scores, not clinical accuracy.
  Its fresh initial-message suffix follow-up is completed above. Unsupported helper
  rejection is not proof of safety through other parsers. Independent clinical/
  Filipino review stays pending. Groq lab remains separate, synthetic-only.

- Earlier 2026-10-24 original-chatbot task adds finite estimate/range clarification
  at pending `ASK_SEVERITY`, not Groq activation. Shared `chat_score_ambiguity.json`
  grammar/copy and small Python/JS helpers reuse the short-score word map. Whole
  answers only, max 80 characters, selected estimate prefixes or two-to-four
  distinct alternatives. Denominators do not count as values; equivalent values
  retain old behavior. Recognized ambiguous scores clear any stale score and do
  not append to original symptom context. Side/body/onset/language and the existing
  one-extra-attempt severity budget survive; repeated ambiguity becomes uncertain,
  never a guessed category. Supported mixed facts clarify; warnings/safety/focus
  precede this collection. New researcher-authored conversation copy needs review;
  medical urgency thresholds/model/dataset/anatomy unchanged.
  Fixed set saved/run before runtime edits: 24 cases, eight related groups across
  three input cohorts with explicit reply preferences; messages/expectations/hash
  unchanged. Core state/routing 18/24 to 24/24 each; strict including new wording
  6/24 to 24/24 each. Twelve prior cases already clarified generically, six had
  wrongly accepted an estimate/range, six controls passed throughout. Do not call
  all 18 strict failures unsafe or clinical accuracy gains. Eight later guard
  groups plus transport/endpoint check separate; dedicated 33/33 each. All Node
  1,670/1,670, backend chatbot-only 910/910 in 357.012 seconds with unchanged display
  fingerprint, build 1,487 modules and old local real HTTP 87/87, 27/27, 60/60,
  72/72 pass. Six local UI turns: Flask clarification, language switch, repeated
  range during outage, bounded uncertainty, explicit correction during cooldown,
  current warning. Four requests: three actual Flask and one injected fault, two
  local bypass turns; no captured console warnings/errors. Fixture healthy;
  temporary tabs/helpers closed. No hosted/provider/key use, accounts/clinic/
  schema/auth/deploy changes or frozen review packet access. See
  `CHATBOT_SCORE_AMBIGUITY_CHECKS.md` for hashes and exact limits.
  Its negated/qualified numeric-score dialogue follow-up is completed above.
  Outside-grammar helper rejection is NOT
  proof that other existing parsers handle those sentences safely. Keep scope
  pending-severity only; broader ranges and independent clinical/Filipino review
  remain open. Groq lab is still separate, synthetic-only, not live.

- Latest 2026-10-24 original-chatbot task adds bounded polite short-score answers,
  not Groq activation. New shared `chat_short_score.json` grammar/existing word
  map and small Python/JS helpers replace duplicated bare-number/word paths in
  context collection and supported mixed fact/follow-up routing. Only pending
  `ASK_SEVERITY`, whole answer, maximum 80 characters, finite zero-ten digits/
  English/Filipino words, optional po/opo/please and terminal periods/exclamations.
  Preserve zero, existing thresholds, safety priority, onset/side/body/preference
  and clarification bounds. No free-form extraction, fuzzy matching or new ranges.
  Fixed challenge saved/run before runtime edits: 24 cases, eight related groups
  across three input cohorts with explicit reply preference. Both engines 6/24
  to 24/24, original inputs/expectations/hash unchanged. Seven later guard groups
  plus mocked HTTP / Flask endpoint check separate; dedicated 32/32 each. Endpoint
  test initially exceeded its shared synthetic budget; per-case clearing affects
  only that test process, not live limits. HTTP recovery mock corrected to include
  required emergency boolean. All Node 1,637/1,637, production build 1,485 modules
  and old real local suites general 87/87, boundaries 27/27, ambiguity 60/60,
  scope 72/72 pass. Final backend chatbot-only 877/877 in 276.015 seconds, unchanged
  display-state fingerprint; full run repeated after the synthetic budget fix.
  This is not a new full-backend or clinical result.
  Nine local UI turns: actual Flask accepts `2 po`, invalid dose
  prompts clarification, `five po` works in outage/cooldown, current warning
  bypasses HTTP. Seven requests, six actual Flask replies and one injected fault;
  no warning/error console logs. Temporary tabs/servers closed, fixture healthy.
  No hosted/provider/key use, accounts/clinic/schema/auth/deployment or frozen
  review changes. Existing medical rules/anatomy/model/CSV unchanged. See
  `CHATBOT_SHORT_SCORE_CHECKS.md` for hashes and exact limits.
  Its approximate/conflicting-score follow-up is completed above. Independent clinical/Filipino
  review remains pending; Groq synthetic-only lab is still separate and disabled
  in production. Do not represent development scores as clinical accuracy.

- Latest 2026-10-24 request returns to the original chatbot, not Groq activation.
  Added fixed multi-concern real-HTTP transport suite: nine conversations /
  72 turns, three related English/Filipino/Taglish families with explicit reply
  preferences and language switches. Local Node/Flask run passes 24/24 per cohort:
  45 requests, 30 actual Flask replies, 15 injected failures, 15 cooldown turns,
  12 local warning/safety bypasses and 15 recoveries. Verifies preserved focus,
  bounded counters, corrected concerns with fresh side/score/onset, summaries
  and assessment/feedback/navigation boundaries. Shared evaluator now checks
  scope flag/counter and ID/cohort agreement, rejects invalid expectations and
  compares preserved body locations without requiring engine traversal order.
  Mutation tests still reject lost/replaced/duplicated locations. Initial fixture
  was saved before runs, then four warning messages corrected from difficulty to
  explicit inability to breathe and one `2 po` changed to explicit `2/10 po`.
  Existing medical policy/expectations were not weakened. This is fixture repair,
  not a before/after chatbot accuracy gain; exact initial/final hashes recorded.
  Dedicated Node 17/17, Python 13/13, all Node 1,605/1,605, old real HTTP suites
  general 87/87, boundaries 27/27, ambiguity 60/60 and build 1,483 modules pass.
  Backend chatbot-only: 845/845 in 214.684 seconds, old display-state fingerprint
  unchanged. This is not a new full-backend result.
  Runtime/dataset/model/medical/anatomy/scope policy unchanged, CSV hashes intact.
  No hosted/provider requests, account/clinic/schema/auth/deploy changes or frozen
  review packet access. No new UI/clinical/full-backend claim. Tests initially
  blocked by sandbox loopback permissions pass with local-network access.
  See `CHATBOT_SCOPE_INTEGRATION_CHECKS.md`; run with `--suite scope`.
  Its polite short-score follow-up is completed by the later task above.
  Independent clinical/Filipino review remains pending. The separate Groq lab
  and its private-key/manual-wording-review task remain experimental, not live.

- Latest 2026-10-23 task adds the isolated synthetic browser lab, not production
  AI. Start: `rtk proxy node scripts/start-chat-prototype.mjs` (builds isolated
  `prototype/dist`, serves loopback 5194; `--port` supported). Server expires after
  30 minutes; key is only in browser memory for use up to 15 minutes/page-hide,
  then used in a local request body for one fixed Groq call. No key file/env/
  browser persistence/server key cache. Session key eye toggle, Free-account
  assertion, 15 fixed cases/27 turns, preview/AI modes, source excerpts without
  condition labels, per-case in-memory results/review flags and sanitized JSON
  export. No arbitrary messages/history, clinic routes or production integration.
  Exact Host/Origin/loopback plus page-token gates, restrictive CSP/no-store,
  2 KiB requests, one in flight, three-second cooldown, 12 provider attempts and
  64 key-free synthetic receipts per server lifetime. Duplicate IDs replay;
  mismatched IDs reject. Read-only Check result recovers without resending.
  Free billing status is operator-confirmed, not independently verified.
  Final Python 51/51 in 26.788 seconds (19 browser boundary/receipt + 32 prototype),
  Node 9/9, isolated build 1,336 modules, normal build 1,483 pass. No new full-suite
  or clinical accuracy claim. Mock browser QA forbids external HTTP/DB; preview,
  AI-display path, timestamps, filters, eye/key clearing, keyboard/dialog, evidence,
  export and malformed-confirmation recovery checked. Mock counter stayed ONE
  after read-only recovery. No new real Groq calls or new-key use in this task.
  Screenshots inspected 1280x720, 390x844, 320x568, 640x360; no horizontal overflow,
  narrow/short page scrolling works and bitmap assets load. Normal server also
  verified real canonical preview with zero provider calls, no console warnings/
  errors; final case-switch preservation checked. User reports revoking exposed
  key and supplied successful replacement-key CLI output, not the replacement
  secret itself. No accounts/clinic/schema/provider-setting/deployment/frozen-
  review changes. See `CHATBOT_AI_PROTOTYPE.md` for launch and exact limitations.
  Next: user privately enters replacement in browser, then review a fixed small
  English/Filipino/Taglish sample for wording/fact/repetition issues. AI still
  adds only an opening; broader medical generation and live activation are NOT
  approved/completed. Prior paraphrase transport and independent review remain open.

- Subsequent 2026-10-23 synthetic Groq connectivity check used a user-supplied key
  transiently only, not in source/frontend/.env or a new key file. Key was exposed
  in chat: user should revoke/replace before further use. No account billing
  changes or independent Free-plan verification. First sandbox attempt fell back;
  public DNS failed inside sandbox and worked outside. Two CLI `knee-fil` turn-0
  requests then reached Groq outside sandbox. Initial acknowledgement copied
  patient first person (`Masakit ang kanan kong tuhod.`), a manual-review FAILURE
  that the original structural gate missed. Added role instructions, normalized
  verbatim-message rejection, selected first-person patient-ownership guards and
  four regression tests. Follow-up: `Nabanggit mong masakit ang kanan mong tuhod.`
  Canonical guidance unchanged; still experimental-needs-human-review. Final
  prototype-only 32/32 tests in 32.437 seconds; earlier 172-test combined run was
  not rerun in full after this change. Two same-message outputs, intervening fix
  and a similar prompt example are not independent language/clinical accuracy.
  No real patient data, live chatbot integration, clinic/account writes, deploy
  or UI verification. Next: replace exposed key privately, then evaluate a fixed
  English/Filipino/Taglish sample without enabling live AI. See prototype guide.

- Latest 2026-10-23 user-authorized generative-AI work is a LOCAL SYNTHETIC-ONLY
  Groq Free prototype, not a live chatbot integration. New standalone
  `backend/synthetic_groq_prototype.py` accepts only 15 fixed invented cases /
  27 selectable turns. Default offline preview; external use requires explicit
  `--send --confirm-free-plan` and a hidden terminal key prompt (no env/file key).
  Retrieves exact positive-symptom excerpts from the pinned existing CSV, strips
  condition labels from outgoing context, requests a short acknowledgement and
  appends unchanged canonical guidance after HTML-to-text conversion. Warnings,
  safety screens, severe/unsupported stages and no-evidence cases bypass the LLM.
  Fixed endpoint/model, one POST, no redirects/retries/paid fallback, bounded
  response and strict JSON/hygiene checks. These do not prove clinical safety,
  hallucination resistance or output-language correctness. Free billing status
  is operator-confirmed, not programmatically verified. Existing dataset approval
  is user-reported and does not extend to generated replies.
  Final combined suite: 172/172 in 76.606 seconds, including 28 prototype tests
  and 144 existing warning/breathing/leg/saddle/paraphrase tests. All 27 fixed
  turns replay offline with network/database forbidden; provider outputs mocked.
  CLI Filipino knee dry run and protected Filipino warning with `--send` pass;
  warning makes no provider call. Both CSV hashes verified unchanged. No real
  Groq request/key, hosted chat POST, clinic/account/schema/provider-setting
  changes, frozen-review access, deployment or full-suite/frontend rerun.
  See `CHATBOT_AI_PROTOTYPE.md` for exact commands and limitations. Next: user
  privately creates a Free Groq key, runs ONE fixed synthetic request, then
  evaluate generated wording separately across English/Filipino/Taglish before
  considering broader generation. Live AI stays disconnected; clinical/language
  review, privacy controls and patient opt-in remain open. Earlier paraphrase
  real-HTTP failure/recovery task is also still open, not silently completed.

- Latest 2026-10-23 multi-concern paraphrase task expands finite punctuation and
  selected conjunction boundaries, and prevents a still-conflicting one-body
  message from escaping pending focus. Keeps one-concern restatement, shared
  predicates, one-extra-attempt budget, language switches and safety priority.
  Fixed 24 cases saved/run before runtime edits: 6/24 to 24/24 each engine,
  eight related groups/three input cohorts with explicit output preference;
  inputs/expectations unchanged. Eight later guards plus transport/endpoint check
  separate, dedicated 33/33 each. All frontend 1,579/1,579, full backend
  1,228/1,228 in 304.447 seconds, old display-state fingerprint unchanged, build
  1,483 modules and old real local transport 87/87, 27/27, 60/60 turns pass.
  Ten local synthetic UI turns pass: seven chat requests/six Flask/one unavailable,
  two cooldown/one local emergency. Corrected wrist gets fresh side/score/onset;
  repeated opposite knees remain in focus. Screenshots inspected 1280x720, no
  new mobile claim. History reset, fixture healthy, temporary tabs closed and
  helpers stopped; no listeners on their ports. No hosted chat POST, production
  records/accounts/schema/provider settings, medical copy, thresholds, anatomy,
  checked-in model or frozen-review changes. See
  `CHATBOT_SCOPE_PARAPHRASE_CHECKS.md` for hashes and release limits. Next: a
  separately fixed multi-turn real-HTTP suite for the new paraphrases and
  corrections through failed/malformed responses and recovery. Independent
  clinical/Filipino review is still pending.

- Latest user-prioritized 2026-10-22 typo tolerance adds 19 finite whole-token
  variants shared by Flask/fallback, not arbitrary fuzzy/repeated-letter repair.
  Numbers, medicines, negation words and leg/leeg/paa are not spelling-guessed.
  Fixed 36-case challenge saved/run before runtime edits: browser 9/36, backend
  8/36 to 36/36 each, original expectations unchanged. Twelve related groups,
  three input cohorts, explicit output preference. Eight later guard groups
  plus transport/endpoint check give dedicated 45/45 each; a guard found and
  fixed existing denied Filipino severity being counted as positive. Old medical
  rules/anatomy/model artifacts/copy unchanged. Frontend 1,546/1,546 and full
  backend 1,195/1,195 in 264.430 seconds (normal-temp-access rerun), build
  1,483 modules and old real local suites 87/87, 27/27, 60/60 pass. Eight local
  browser turns pass (three requests/two Flask/one outage/four cooldown/one local
  emergency), screenshots inspected 1280x720, no new mobile claim. History reset,
  fixture healthy, temporary verification tabs closed and helpers stopped. See
  `CHATBOT_TYPO_CHECKS.md` for final backend result, hashes and release limits.
  No live clinic writes, hosted-chat POST or frozen-review access. Next: fresh
  multi-body-part/correction paraphrases with separate side, score and onset;
  independent clinical/language review is still pending.

- Latest 2026-10-22 ambiguity transport task adds tests/evaluator checks only;
  production chat replies/rules/model/anatomy/state are unchanged. New finite
  suite: nine conversations / 60 turns, three related families across English,
  Filipino and Taglish inputs with explicit output language. All pass through
  real local Flask/Node: 45 chat requests, 36 actual Flask replies, nine injected
  failures, six cooldown and nine local urgent/emergency turns, nine recoveries.
  Strict checks cover action/feedback/navigation flags and whitelisted context
  preservation, including an already-used reference clarification counter.
  Initial urgent-recovery label and empty-string/omitted-field evaluator issues
  corrected as test authoring, not chatbot/clinical accuracy gains. New frontend
  unit 14/14, backend endpoint 10/10; all frontend 1,501/1,501, 154 focused backend
  in 42.206 seconds, build 1,482 modules, old real 27/27 and 87/87 turns pass.
  No new full-backend or visual/browser claim. No hosted chat POST, clinic writes,
  account/schema/provider-setting changes or frozen-review access. Helpers stop
  and temporary globals restore. See `CHATBOT_AMBIGUOUS_INTEGRATION_CHECKS.md` for
  hashes, commands and correction chronology. Next chatbot task: a fresh fixed
  multi-body-part/correction paraphrase challenge, keeping per-body side, score
  and onset separate without guessed facts. Independent review remains open.

- Latest 2026-10-22 ambiguous-reference task is implemented/verified locally,
  pushed/deployed as `84fe054cff08f9e4a776bde4558db57ab3feadf3` together with doctor
  capacity. Selected `pwede ba ito?` / `Can I take that?` questions
  clarify without guessing a medicine/action/diagnosis. Both engines reuse the
  existing boundary routing, preserve symptoms and pending clarification budgets,
  and keep safety first. Fixed 24 cases: 9/24 to 24/24 each engine, eight related
  groups/three input cohorts with explicit output preference; original inputs and
  expectations unchanged. Eight later guards separate, dedicated 32/32 each.
  Full backend 1,140/1,140 in 306.213 seconds, old display-state fingerprint
  unchanged; all frontend 1,487/1,487, build 1,482 modules. Existing real transport
  suites pass 27/27 and 87/87 turns. Five synthetic browser turns pass (four
  requests/three Flask/one injected outage; warning local). Screenshot inspected;
  no new mobile claim. Test conversation reset, fixture healthy, temporary tabs
  closed and helpers stopped. No training/model/anatomy/old clinical-copy changes,
  frozen packet access, hosted chat POST or production record writes. Details:
  `CHATBOT_AMBIGUOUS_REFERENCE_CHECKS.md`. User authorized rollout continuation;
  User signed in manually; capacity migration now applied and read-only metadata
  passes all actual preflight validators (15 tables, both receipt requirements).
  Nine preservation/default/bounds/search-path checks pass. No local production
  credentials stored. First public two-GET verifier accepted frontend/current
  health but rejected older backend identity; after bounded 60-second wait,
  second passed both exact implementation SHAs and API status ok. Two additional
  public read-only GETs verified two doctor limits of 30 and six shift/day capacity
  aggregates, with checked patient identity fields absent. No hosted chatbot POST,
  booking or staff edit. Reported identity/current health only, not hosted chat
  behavior, full booking E2E or clinical validation. A docs-only checkpoint may
  advance frontend metadata while Render retains runtime SHA. Subsequent
  ambiguity transport task is now complete as recorded above. Independent
  clinical/language review remains pending.

- Latest 2026-10-22 user-prioritized doctor capacity task is implemented locally,
  migrated and deployed in `84fe054c`; release and read-only capacity checks pass.
  User confirmed a per-doctor daily
  cap, shared across shifts. Default 30; managers may choose 1-30. Pending,
  approved, confirmed and completed reserve capacity; cancellation/decline release
  it; archived completed visits still count. Database triggers serialize new
  reservations and reject reductions below current/future bookings. Same-day
  reschedules reuse their place; other days/doctors are rechecked. Public schedules
  expose aggregate counts only; UI hides full days and handles stale refusals.
  237 focused backend, 169 focused frontend and 45 disposable PostgreSQL checks
  pass, including real cross-shift final-place and repeatable-read races, concurrent
  limit reduction and rollback/no-orphan checks. Build 1,481 modules passes.
  Synthetic browser desktop/mobile checks (1280x720, 390x844) pass. No production
  account, schedule, appointment or schema was changed during local verification.
  Later user-approved rollout applied the exact migration to the live project;
  initial retained-editor-text parse failure fixed by clearing the full document.
  Five auth users, five staff, two doctors, six appointments and six messages
  preserved; both doctors default to 30, bounds/default/NOT NULL and protected
  search paths pass. Actual preflight validators accept read-only browser metadata
  with both receipt requirements enabled (15 tables); no local DB connection or
  production credentials used. Release verified as described above, including
  public aggregate response fields; no live booking/edit was made. Details in
  `DOCTOR_DAILY_CAPACITY.md`. Chatbot ambiguous-reference work is locally verified
  as recorded above; both changes are deployed. Subsequent ambiguity transport
  checks are complete above. Independent review remains open; no live writes.

- Latest 2026-10-20 informal-boundary implementation expands finite diagnosis,
  medicine/dose and medicine-change questions; no clinical copy changes. Fixed
  challenge 6/24 to 24/24 each engine, eight related groups/three input cohorts,
  explicit reply preference; original inputs/expectations unchanged. Eight later
  guards separate, dedicated 32/32 each. Existing copy/prompts/sources fingerprint
  unchanged; selected water/stretching/history/definition exclusions retained.
  All frontend 1,448/1,448, build 1,481 modules, old real boundary 27/27 and general
  87/87 integration turns pass. Seven local synthetic UI turns pass: six requests /
  four Flask / two unavailable; warning local, water also reached unavailable
  fixture (not manual cooldown). Filipino dose retained onset; answer resumed
  knee summary; Taglish diagnosis fallback declined diagnosis. Screenshots
  inspected 1280 x 720, no mobile claim. Fixture healthy/history reset/tabs closed/
  exact helpers stopped/parent completed. Final full backend 1,103/1,103 in
  556.983 seconds, prior display-state fingerprint unchanged. Implementation
  pushed as `0140bba487e7c052f7a3ce3298f24fe937109e7f`. First public two-GET
  verifier accepted frontend/current health but rejected older backend identity.
  After bounded 60-second wait, second passed both exact reported identities and
  API `status: ok`. Identity/current health only, not hosted behavior, permanent
  uptime or clinical validation. Later docs-only checkpoint may advance frontend
  metadata while Render retains this runtime SHA.
  No training/model/anatomy/old-medical-rule/threshold changes or frozen packet
  access. No hosted chatbot POST or clinic writes; accounts/test doctors/records/
  schemas/provider settings/user tabs preserved. See
  `CHATBOT_INFORMAL_BOUNDARY_CHECKS.md` for hashes, scope and release checkpoint.
  Next: ambiguous follow-up references (`pwede ba ito?`) without guessed medicine,
  action or diagnosis. Independent clinical/language review remains open.

- Later 2026-10-20 completed implementation of diagnosis/medicine boundaries,
  then a separate real-transport challenge. Finite selected requests get explicit
  limitations, no guessed diagnosis/dose; real symptoms, current warnings and
  pending safety retain priority. Pure requests preserve details/budgets without
  new assessment actions. Original fixed 18 cases: 3/18 to 18/18 each, six related
  groups/three cohorts, explicit language. Six later guards separate; dedicated
  24/24 each including final water/stretching grammar exclusions. Final full backend
  1,071/1,071 in 566.598 seconds after those exclusions, prior display fingerprint
  unchanged; earlier run is not final-version evidence. Following task:
  nine conversations / 27 turns through local Flask and
  frontend, all pass; 21 requests / 12 Flask / nine failures, three cooldown and
  three local warning turns, three recoveries. Reuses strict runner with finite
  suite selector. New symptom-row and empty-key assertion corrections are test
  authoring issues, not accuracy improvements; fixed boundary cases unchanged.
  All final frontend 1,416/1,416, build 1,481 modules, old real integration 9/9 /
  87/87 pass. Five local synthetic UI turns before final grammar exclusions:
  four requests / three Flask / one unavailable, one local breathing warning.
  Diagnosis limit retained onset question; answer resumed original knee case;
  Filipino dose request gave limitation, not new assessment. Screenshots inspected
  1280 x 720; no mobile claim. Fixture healthy, history reset, tabs closed, exact
  helpers stopped/parent completed. No hosted POST, accounts/test doctors/records/
  schemas/provider settings/user tabs/frozen review material changed. No numeric
  triage/old-medical-rule/anatomy/training/model edits or retraining. Both tasks
  pushed as `e23da86c90c6d32d4495dccb8679128c8b90e509`. First public two-GET
  verifier accepted frontend/current health but rejected older backend identity.
  After bounded 60-second wait, second passed both exact reported identities and
  API `status: ok`. Identity/current health only, not hosted behavior, permanent
  uptime or clinical validation. Later docs-only checkpoint may advance frontend
  metadata while Render retains this runtime SHA. New wording and interpretation
  need independent review. See `CHATBOT_BOUNDARY_CHECKS.md`.
  Next: broader informal diagnosis/medicine paraphrases and ambiguous wording
  with a new fixed challenge; no 100% clinical/bilingual accuracy claim.

- Latest 2026-10-20 educational-question task adds four finite AAOS-linked general
  definitions in English/Filipino, separate from personal symptom facts. Existing
  warnings/pending safety retain priority; pure definitions preserve details
  without new assessment/feedback/booking actions. Three selected unsupported
  terms get a glossary limitation; not a complete dictionary. Fixed 24-case
  challenge: 6/24 to 24/24 each, eight related groups/three cohorts, explicit reply
  language. Eight later guard groups separate, dedicated 32/32 each. Initial
  broad unknown matching caused 12 old frontend failures; finite matching fixed
  them without weakening old expectations. All frontend 1,381/1,381, build 1,479
  modules, existing real loopback 9/9 conversations / 87/87 turns pass. Final full
  backend 1,047/1,047 in 560.647 seconds, prior display-state fingerprint unchanged.
  Implementation `1be1419183b8e772cf920bf83b04ef87a41830e6` pushed. First public
  two-GET verifier accepted frontend/current health but rejected older backend
  identity. After bounded 60-second wait, second passed both exact reported
  identities and API `status: ok`. Identity/current health only, not hosted chat
  behavior, permanent uptime or clinical validation. Later docs-only checkpoint
  may advance frontend metadata while Render retains this runtime SHA.
  Six local synthetic browser turns: four requests / three
  Flask / one unavailable; unsupported-term cooldown and warning handled locally.
  English definition/mixed assessment and Filipino fallback/limitation/emergency
  observed. Screenshots inspected 1280 x 720, no mobile claim. Fixture healthy,
  history reset, temporary tabs closed, exact helpers stopped/parent completed.
  Accounts/test doctors/records/schemas/provider settings/user tabs/frozen review
  material untouched; no hosted POST or clinic write. No training/model/anatomy/
  old-medical-rule/threshold edits. New educational copy and interpretation need
  independent review. See `CHATBOT_EDUCATION_CHECKS.md` for sources, hashes and
  release status. Next: fixed personal diagnosis/medication-question challenge,
  with uncertainty and no guessed diagnoses/doses. No clinical accuracy claim.

- Latest 2026-10-18 report-context task distinguishes selected explicit quoted
  tasks/hypothetical clauses from actual reports. Routine third-person reports
  clarify instead of replacing personal details; caregiver warnings still take
  priority. Excluded emergency examples get a conditional reminder, not confirmed
  current-emergency state. Finite source grammar, no universal speaker/tense
  understanding or full multi-person workflow. Original fixed 24 cases: 9/24 to
  24/24 each engine, eight related groups across three cohorts, explicit language;
  eight later guard groups separate, dedicated 32/32 each. All frontend 1,349/1,349,
  build 1,477 modules and existing real loopback integration 9/9 conversations /
  87/87 turns (51 requests / 42 Flask / nine injected failures) pass. Node online
  mock setup correction is a test fix, not product improvement. Intermediate full
  backend runs stopped for later guards/rules; final full backend 1,015/1,015 in
  424.541 seconds, earlier display-state fingerprint unchanged. Release verification
  passed: implementation `69a65ed6cd866ca590c14ada03860a082fc4af29` pushed; first
  public two-GET verifier accepted frontend/current health but rejected older
  backend identity. After bounded 60-second wait, second passed both exact
  reported identities and API `status: ok`. Identity/current health only, not
  hosted chat behavior, permanent uptime or clinical validation. Later docs-only
  checkpoint may advance frontend while Render retains this runtime SHA. Five local
  synthetic browser turns, four requests / three Flask / one unavailable, one
  local warning. English sample/mixed/other-person checks and Filipino fallback
  hypothetical versus actual caregiver warning observed. Screenshots inspected
  1280 x 720, no mobile claim. Fixture healthy/history reset/temporary tabs closed/
  exact helpers stopped/parent commands completed. Accounts/test doctors/records/
  schemas/user tabs/provider settings/frozen review material untouched; no hosted
  POST, booking or feedback write. New interpretation and conditional copy need
  independent review; thresholds/training/artifacts/anatomy/old medical rules
  unchanged. See `CHATBOT_REPORT_CHECKS.md` for sources, hashes, limits and release
  checkpoint. Next: fixed educational orthopedic question versus symptom-report
  challenge. Clinical and independent language validation remains open.

- Later 2026-10-18 spelling task adds eight exact whole-token aliases and numeric
  hr/hrs/wk/wks forms, preserves selected negations, recognizes Taglish known-body
  `ko hurts` predicates and removes selected denied pain predicates. Unknown
  bodies/ambiguous units ask for clarification; not fuzzy correction. Fixed
  24-case challenge, eight related pattern groups across three cohorts with
  explicit reply preference. Initial baseline 10/24 had two overstrict detail-
  clearing assertions; corrected before runtime edits to 12/24 each. Original
  corrected expectations now 24/24 each; eight later guard groups separate,
  dedicated 32/32 each. All frontend 1,317/1,317 and build 1,475 modules pass;
  existing real Flask/frontend integration 9/9 conversations / 87/87 turns,
  51 requests / 42 real replies / nine injected failures passes. Five synthetic
  local browser turns: three requests / two real Flask / one unavailable,
  two local warnings. English typo summary, Filipino ambiguous onset/fallback,
  leg and breathing warning priority observed. Screenshots inspected 1280 x 720,
  no mobile claim. Fixture healthy/history reset/temporary tabs closed/exact
  helpers stopped/parent completed. Accounts/test doctors/records/schemas/user
  tabs/provider settings/frozen review material untouched; no hosted POST or
  clinic write. Full backend 983/983 in 444.470 seconds, earlier display-state
  fingerprint unchanged. Implementation `71561ec36cab913830203fa690b9f0a1b5a15340`
  pushed; first public two-GET verifier accepted frontend/current health but
  rejected older backend identity. After bounded 60-second wait, second passed
  both exact reported identities and API `status: ok`. Identity/current health,
  not hosted chat behavior, permanent uptime or clinical validation. Later
  docs-only checkpoint may advance frontend metadata while Render retains the
  runtime SHA above.
  See `CHATBOT_SPELLING_CHECKS.md` for finite limits and authoring chronology.
  No advice/threshold/training/artifact/anatomy edits or manual training. Next:
  fixed current-symptom versus quoted/hypothetical/third-person report challenge.
  Independent clinical and language review remains pending.

- Latest 2026-10-18 integration task adds a strict nine-conversation / 87-turn /
  648-expectation challenge and opt-in real Flask/frontend transport runner.
  Three translated families in English-led/Filipino-led/Taglish forms, explicit
  reply language; not nine independent clinical cases or accuracy evidence.
  Corrected standalone baseline already passes 9/9 and 87/87 each; no runtime
  chatbot logic/medical copy/threshold/model/training/anatomy edits. Runner uses
  fresh loopback fixtures blocking DB/external HTTP, asserts actual source/request
  counts through 503/malformed/cooldown/recovery/warning paths, restores temporary
  Node browser/clock/fetch and shuts servers down. Final real transport 9/9,
  87/87: 51 chat POSTs / 42 real Flask / nine injected failures, 15 local cooldown
  and 21 local warning turns; nine Flask recoveries. Dedicated frontend 15/15,
  backend 10/10; all frontend 1,285/1,285, full backend 951/951 in 554.439 seconds
  and build 1,475 modules pass, earlier display fingerprint unchanged. Test
  assertion-scope and Node online-environment setup corrections are documented
  honestly in `CHATBOT_INTEGRATION_CHECKS.md`; not product accuracy improvements.
  Nine separate synthetic browser turns: five requests / four real Flask / one
  malformed response, four local turns. Correction, resolution/recurrence, fresh
  wrist details, recovery, language switch and warnings behaved as expected;
  screenshots inspected 1280 x 720, no mobile claim. Fixture healthy/history
  cleared/tabs closed/exact helpers stopped/parent complete; automatic harness
  servers shut down. All accounts/test doctors/records/schemas/provider settings/
  frozen review material/user tabs untouched; no hosted POST or clinic write.
  Tests/tooling `6d12bbec77025d0c47fd45fdd6cffe4d8604a960` is pushed. First
  public two-GET verifier accepted frontend but rejected older backend; after a
  bounded wait, second passed both exact reported identities and API `status: ok`.
  This is identity/current health, not hosted behavior or clinical validation.
  Later docs-only checkpoint may advance frontend while Render retains this SHA.
  Next: fixed spelling/informal
  Filipino/Taglish challenge without guessing unclear bodies or details.
  Independent clinical/language review remains pending.

- Latest 2026-10-17 partial-reference task now asks for an explicit body part and
  side on selected `other knee` / `yung kabila` forms instead of inferring the
  opposite side or sharing old details. State stores location hints only; fresh
  confirmation requires one specific part and side without detected separate
  detail alternatives. Language changes preserve budget; unclear repeats are
  bounded, restart clears, implicit recurrence/trend/resolution cannot bypass.
  Warnings still take precedence. No medical advice/threshold/model/training/
  anatomy changes; finite grammar, not clinical or independent language accuracy.
  Original fixed 24-case challenge improved 6/24 to 24/24 each, eight EN/FIL/
  Taglish per cohort with explicit output language. Eight later guard groups
  separate; dedicated 32/32 each, all frontend 1,270/1,270 and build 1,475 modules
  pass. Full backend 941/941 in 317.181 seconds, earlier display fingerprint
  unchanged. Implementation `34c65521ffc7afe46a11e6c5ebaf4c8e7b132ac1` is pushed.
  First public two-GET verifier accepted frontend but rejected older backend;
  after a bounded wait, second passed both exact reported identities and API
  `status: ok`. This is identity/current health, not hosted behavior or clinical
  validation. Later docs-only checkpoint may advance frontend while Render
  retains runtime SHA. See
  `CHATBOT_REFERENCE_CHECKS.md` for later guard repairs, hashes and limits.
  Twelve synthetic local browser turns: eight requests / seven real Flask / one
  injected 503, four later local turns. Fresh English knee details, Filipino
  reference/side-only clarification and explicit wrist, leg warning priority
  behaved as expected; no new failure observed in this finite session. Screenshots
  inspected 1280 x 720, no mobile claim; fixture healthy/history cleared/tabs
  closed/exact helpers stopped/parent complete. Accounts/test doctors/records/
  schemas/provider settings and frozen review material untouched; no hosted POST
  or clinic write. Next: fixed end-to-end mixed-language conversations with body
  switches, corrections, references and warnings across API/fallback transport.
  Independent clinical/language review remains pending.

- Latest 2026-10-17 multi-body/reference task now clarifies selected independent
  named-body clauses, opposite sides and returning pain plus another location,
  without reusing another concern's score/onset/symptoms. Focus state retains
  location hints only; selecting a body starts fresh details. Pending/urgent/
  uncertain warnings still take precedence. Shared-predicate reports retain
  existing behavior; this is not parallel per-body assessment or clinical
  validation. Original fixed 24-case challenge improved 6/24 to 24/24 each engine,
  eight EN/FIL/Taglish cases per cohort with explicit output language; eight later
  guard groups are separate. Dedicated 32/32 each, all frontend 1,238/1,238, full
  backend 909/909 in 430.615 seconds and build 1,473 modules pass. Old prompt
  contract caught incompatible new wording; new copy fixed, old tests unchanged.
  Prior display state fingerprints still pass. See `CHATBOT_SCOPE_CHECKS.md`.
  Nine local synthetic browser turns: seven requests / five real Flask / two
  injected 503, two local warnings. English fresh wrist score/onset, Filipino
  fresh knee intensity and warning priority behaved as expected; no new failure
  observed in this finite session. Screenshots inspected 1280 x 720, no mobile
  claim; fixture healthy/history cleared/tabs closed/exact helpers stopped/parent
  complete. Hosted tabs/accounts/test doctors/records/schemas/provider settings
  and frozen review material untouched; no hosted POST or clinic write.
  Implementation `eee31e6550c33980e15d46fa85994c553cc795f5` is pushed. First
  public two-GET verifier accepted frontend but rejected older backend; after a
  bounded wait, second passed both exact reported identities and API `status: ok`.
  This is identity/current health, not hosted behavior or clinical validation.
  Later docs-only checkpoint may advance frontend while Render retains runtime
  SHA. Next:
  fixed partial-body/laterality references such as `the other knee` / `yung kabila`
  without guessing. Independent clinical and language review remains pending.

- Latest 2026-10-17 symptom-summary task fixes the preceding browser omission:
  healthy English row now shows `knee pain, swelling`; fallback gains a symptom
  row and Filipino lists selected pain/stiffness/numbness. Display-only union
  preserves labels, adds missing selected affirmative symptom types and filters
  selected denials/non-report clauses, using existing localization. No clinical
  routing/urgency/state/model/training change. Original fixed 24-case rendered
  challenge 0/24 frontend and 19/24 backend now 24/24 each; eight EN/FIL/Taglish
  cases per cohort with explicit output language. Pre-edit state fingerprints
  remain identical. Eight later guard groups separate; dedicated 32/32 each,
  with old display tests 42/43, all frontend 1,206/1,206 and build 1,471 modules
  pass. Full backend 877/877 in 231.954 seconds with unchanged fingerprint.
  Implementation `d39d3864c931f00d368f3087b5f529feeb0a0ae3` is pushed. First
  public two-GET verifier accepted frontend but rejected older backend; after a
  bounded wait, second passed both exact reported identities and API `status: ok`.
  This is identity/current health, not hosted behavior or clinical validation.
  Later docs-only checkpoint may advance frontend while Render retains runtime
  SHA. See `CHATBOT_SYMPTOM_SUMMARY_CHECKS.md`. Eight local browser turns: six requests /
  five real Flask / one injected 503, two local turns. Original omission and
  selected corrections now behave as expected, urgent advice still takes priority;
  no new failure observed in this finite session. Screenshots inspected 1280 x
  720, no mobile claim; fixture healthy/history cleared/tabs closed/exact helpers
  stopped/parent command complete. Accounts/test doctors/records/schemas/provider
  settings/user tabs and frozen review materials untouched, no hosted POST or
  clinic write. Display changes do not expand booking state. Next: fixed compound
  multi-body/reference challenge to avoid wrong symptom-location/detail attachment.
  Independent clinical and language validation remain pending.

- Latest 2026-10-17 compound recurrence task: selected affirmative recurrence
  heads now accept one added swelling/stiffness/numbness or explicit denial
  clause, retaining fresh details without old score/onset or false `back` location.
  Full-input warnings and retained screens still precede the fresh assessment.
  Added denial guard found `no stiffness` is not removed by the old matcher;
  new parser explicitly omits selected denied symptoms instead of changing old
  rules or weakening expectations. Original fixed 24-case development challenge
  improved 12/24 to 24/24 each, eight EN/FIL/Taglish cases per cohort with explicit
  output language; eight later guard groups separate. Combined new/prior runner
  58/58 each, all frontend 1,174/1,174, full backend 845/845 in 363.471 seconds
  and build (1,469 modules) pass. Implementation
  `d1818e86b1c2c2ac21a192db1cb1e3178f05fecb` is pushed. First public two-GET
  verifier accepted frontend but rejected older backend; after a bounded wait,
  second passed both exact reported identities and API `status: ok`. This is
  reported identity/current health, not hosted behavior or clinical validation.
  Later docs-only checkpoint may advance frontend while Render retains runtime
  SHA. See `CHATBOT_COMPOUND_RECURRENCE_CHECKS.md`.
  Ten synthetic browser turns: six requests / five real Flask / one injected 503,
  four local turns. NOT overall all-pass: after English swelling screen `no`,
  `Your symptoms` omitted reported swelling and showed only knee pain despite
  correct fresh timing/safety routing. NEXT PRIORITY: patient-visible symptom
  summary faithfulness with positives/denials/corrections/API-fallback parity,
  then compound multi-body ambiguity. Screenshots inspected 1280 x 720, no mobile
  claim. Fixture healthy/history cleared/tabs closed/exact helpers stopped/parent
  command completed. Hosted tabs, accounts/test doctors/records/schemas/provider
  settings and frozen clinician materials untouched; no hosted POST or clinic
  write. Independent clinical/translation validation remains pending.

- Latest 2026-10-16 recurrence task: selected `Masakit ulit` / `It came back`
  paths start fresh intensity/onset collection, reuse only reliable location,
  clarify ambiguous/missing/cleared location and retain pending/urgent/uncertain
  safety precedence. Explicit restart works; broad `ulit` inside a complaint no
  longer restarts. Continuous relative trends still keep onset. Original fixed
  18-case development challenge improved 4/18 to 18/18 each engine, six cases per
  EN/FIL/Taglish cohort with explicit output language; eight later guard groups
  are separate. Dedicated 26/26 each, all frontend 1,142/1,142, full backend
  813/813 in 237.447 seconds and build pass.
  Nine synthetic browser turns: five requests / four real Flask / one injected
  503, four local turns during cooldown/warnings. Screenshots inspected 1280 x
  720, no mobile claim. Healthy fixture restored, history cleared, tabs closed,
  exact helpers stopped/parent command completed. Hosted tab/accounts/records/
  schemas/provider settings and frozen clinician material untouched; no hosted
  POST/feedback/booking/reply. Implementation
  `aa764a6953cea387a0ffea9ea83733bce2801c6e` is pushed. First public two-GET
  verifier accepted frontend but rejected older backend; after a bounded wait,
  second check passed both exact reported identities and API `status: ok`.
  This is identity/current health, not hosted behavior or clinical validation.
  Later docs-only checkpoint may advance frontend while Render retains runtime
  SHA. See `CHATBOT_RECURRENCE_CHECKS.md`. Next: fixed compound recurrence
  and correction challenge with additional symptoms/negations. Independent
  clinical/translation review remains open.

- Latest 2026-10-16 breathing safety task: original `Hirap akong huminga` failure
  after nerve uncertainty now routes directly to medical safety advice; selected
  severe Filipino forms use neutral emergency copy before older urgent routes.
  New shared finite policy differentiates report kinds and uses existing
  list-aware negation, then bounded denial/hypothetical scope. Existing urgent
  or uncertain advice remains visible through unknown GUIDANCE updates; breathing
  warnings survive language changes without an orthopedic location. This changes
  warning routing and adds bilingual advice, NOT only metadata. Source and
  independent-review limits in `CHATBOT_BREATHING_CHECKS.md`. Original fixed
  challenge 16/24 to 24/24 each, 8 English / 8 Filipino / 8 Taglish; six later
  guards separate. Final frontend 1,116/1,116 and build (1,465 modules) pass.
  Final full backend 787/787 in 305.761 seconds. Implementation
  `069e931edef496a18d23e9e6fa08137b7b9b96b6` is pushed. First public two-GET
  verifier accepted frontend but rejected the older backend; after a bounded
  wait, the next check passed both exact identities and API `status: ok`. This is
  current reported identity/health, not hosted behavior or clinical validation.
  Docs-only checkpoint may advance frontend while Render retains this runtime SHA.
  A broad frontend denied-list
  regression was fixed using existing affirmed-text handling without changing the
  old test; superseded backend discovery was interrupted and final run restarted.
  Ten local browser turns: three API requests / two Flask / one injected 503,
  seven local warnings, including original failure and denied-list boundary.
  No additional failure observed in this finite session. Screenshots inspected
  at 1280 x 720, no new mobile claim; fixture healthy/history cleared/tabs closed/
  exact helpers stopped. No hosted chatbot POST or clinic write; accounts,
  records/schema/credentials/frozen clinician packets untouched. Model/artifact,
  training data, old rules/anatomy/leg/resolution policies unchanged. Next:
  recurrence/changing-current-symptom challenge without old intensity/onset reuse
  or silently clearing warnings. Independent clinical/translation review open.

- Latest 2026-10-16 warning-transport contract: selected generic uncertain replies
  now have explicit urgency flags in both engines; Flask joint/raw urgent routes
  and `/api/chat` preserve urgency, client validates/maps optional boolean
  `is_urgent`. Existing local pre-request path now bypasses fetch/timers for those
  selected warnings. Medical copy/rules/state/model data and thresholds unchanged;
  pre-fix selected content/state fingerprints still match. Fixed 24-scenario
  baseline 16/24 frontend, 0/24 Flask/API now 24/24 each, dedicated later guards
  30/28. Final all frontend 1,086/1,086, full backend 757/757 and build pass.
  Final backend tests isolate only their local limiter; production limits intact.
  Implementation `51c5d18eea43527ec853b387b9f9b2f7c6b9ead3` is pushed. Initial
  public two-GET verifier accepted frontend but rejected the older backend; after
  a bounded wait, the next check passed both exact identities and API `status: ok`.
  This is reported identity/current health, not hosted behavior or clinical
  correctness. Docs-only checkpoint may advance frontend while Render retains
  this runtime SHA. See `CHATBOT_WARNING_TRANSPORT_CHECKS.md`.
  Ten synthetic browser turns: four API requests / two healthy Flask / two
  injected 503, six local warning turns. This session is NOT all-pass: standalone
  `Hirap akong huminga` after Filipino nerve screen + `Hindi ko alam` entered a
  generic scope reply and attempted API rather than emergency escalation. State
  retained uncertainty but visible warning/flags were lost. Known chest/breathing
  combination escalated. Direct fallback reproduction confirmed the failure.
  NEXT PRIORITY before recurrence: paired standalone Filipino breathing matching
  and retained-warning context audit, with denials/hypotheticals and explicit
  failing cases. Do not hide this gap with passing metadata totals or claim
  broad bilingual/clinical accuracy. Screenshots inspected at 1280 x 720; no new
  mobile claim. Fixture healthy/history cleared/tabs closed/verified helpers
  stopped. Hosted tab, accounts, records, schema and frozen review packets
  untouched; no hosted chatbot POST or clinical writes. Independent review open.

- Latest 2026-10-16 historical-only dialogue: a bounded shared grammar now
  acknowledges explicit remote/resolved reports and asks about current symptoms,
  without old intensity questions or medical clearance. Current remainders start
  fresh; existing warnings/pending screens retain precedence. Fixed development
  baseline 11/24 in each engine is now 24/24 without weakened expectations;
  six later guard groups are separate. Dedicated frontend/backend runners 30/30,
  frontend with prior leg checks 70/70, all frontend tests 1,056/1,056 and build
  pass. First sandboxed all-frontend run hit local-network EACCES; permitted rerun
  passed without app changes. Final full backend 729/729 in 467.971 seconds;
  expected mocked failure logs are not live outages. Implementation
  `d292397072e4d1d6b74157ce6271f9dcef801d5d` is pushed. The first public two-GET
  check accepted frontend but rejected the older backend; after a bounded wait,
  the next check passed both exact identities and API `status: ok`. This is current
  reported identity/health, not hosted behavioral or clinical validation. A later
  docs-only checkpoint can advance frontend while Render retains this runtime SHA.
  Eight local browser turns: five API requests / four healthy Flask / one injected
  503, three immediate local warnings; measured 1280 x 720, no new mobile claim.
  Screenshots visually inspected; fixture healthy/history cleared, temporary tabs
  closed and exact helper PIDs stopped. Hosted signed-in tab/accounts/records
  untouched; no hosted chatbot POST or clinical write. Model/data/artifact,
  old rules/anatomy/leg-warning policy and frozen review packets unchanged.
  See `CHATBOT_HISTORICAL_CHECKS.md`. Next: generic uncertain-screen transport
  metadata audit. Its existing same-day advice lacks `isUrgent`/`is_urgent` unlike
  leg warnings; test consistent paired flags and immediate local handling, not
  new clinical thresholds. Then recurrence/current-symptom dialogue. Independent
  clinical and language review remains pending.

- Current 2026-10-16 leg-scope task: paired warning parsers now retain selected
  uncertainty, distinguish remote explicitly resolved reports, and recognize
  explicit shared swelling in two named body parts. Existing emergency rules run
  first, uncertain warnings keep same-day precautions and follow-up uncertainty.
  Fixed 24-case development baseline 8/24 in each engine is now 24/24 without
  weakened expectations; four later guard groups are separate. Final selected
  frontend 784/784, focused backend 55/55, full backend 699/699 and build pass.
  Nine local browser turns: two requests / one real Flask / one injected 503,
  seven local bypasses; measured 1280 x 720 only, no new mobile claim. Screenshots
  visually inspected, history cleared, helpers stopped and commands completed.
  Hosted signed-in tab and all accounts/records/schema stayed untouched; no
  hosted chatbot POST. Model/data/artifact, anatomy and old rules unchanged.
  Frozen review packets not read/edited/unblinded. See `CHATBOT_LEG_SCOPE_CHECKS.md`
  for cohorts, hashes and source limits. Implementation
  `f9de668493741232cf762b0a8d219f8b92b9a30b` is pushed. Initial public verifier
  accepted frontend but rejected the older backend; after a bounded wait, the
  second two-GET check passed both exact identities and API `status: ok`. This is
  current reported identity/health, not hosted behavioral or clinical validation.
  Docs-only checkpoint may advance frontend while backend keeps this runtime SHA.
  Next:
  historical-only conversation UX: resolved-only reports should ask about current
  concerns rather than intensity, without suppressing new/ongoing warning facts.
  Clinical/bilingual validation still requires independent review.

- Current 2026-10-15 health recovery: direct terminal/browser health requests
  still time out. Public HEAD establishes transport but returns no response.
  Render app logs show control-socket startup without worker boot for the new
  instance, followed by a port-scan timeout; old instances had healthy workers.
  This resembles the upstream Gunicorn 25.1.0 control-thread/fork report, not a
  proven identical root cause. `backend/gunicorn.conf.py` now disables only the
  unused local control interface through default cwd config loading. Dependency,
  app authentication, preflight and chatbot rules are unchanged. Config tests
  plus existing health-contract checks pass 6/6; Linux boot needs live evidence.
  User approved live HTTP health path `/api/health`; saving it triggered
  `dep-db8dopdg1s2s739uj740` from the old runtime. Workaround
  `a039eb5cc1dce73c556bd0bc84f08f78542b2295` is pushed and live as
  `dep-db8dpgflk1mc739n0du0`. New instance logs worker boot and Render HTTP health
  200s; the saved HTTP path is re-read as `/api/health`. Two public two-GET checks
  pass both exact component identities and API health (~3.0 / 1.3 seconds), and
  the previously failed browser health page reloads to `status: ok` with the new
  SHA. This verifies recovery now, not permanent uptime, clinical correctness
  or a proven identical upstream deadlock. Node release/security selection 24/24
  also passes. Full backend/build not repeated for this single config setting.
  Screenshots visually inspected, temporary tabs closed, all commands finished.
  Docs-only checkpoint can advance frontend identity while backend keeps the
  runtime SHA above. See `DEPLOYMENT_HEALTH_RECOVERY.md`. Next:
  temporal/uncertain/mixed-body chatbot warning challenge. Preserve all records,
  accounts and frozen review packets; no hosted chatbot POST or clinic writes.

- Latest leg-warning audit on 2026-10-15: Flask and fallback now use an additive
  shared policy for early same-day assessment of matched leg swelling or leg
  pain/skin-colour reports, without fever or detail-collection delays. Matched
  leg plus chest/breathing symptoms reuse existing neutral emergency copy.
  Existing emergency rules run first; model/data, anatomy catalog, numeric
  thresholds and old rules remain unchanged. Do not claim urgency routing is
  unchanged: these combinations now escalate earlier. Routine pain without a
  match still uses prior care and cannot rule out non-orthopedic causes.
  Original checks: 1/9 frontend / 1/8 backend methods, 25 backend failure reports
  including subtests. Original expectations now pass; added boundaries bring
  focused totals to 12/10, final nearby backend selection 27/27. Selected frontend
  suite 756/756 and build pass. Full backend 669/669 passed before the final
  hypothetical-clause refinement; final focused 27/27 covers that refinement.
  Full discovery was not repeated afterward. Implementation
  `65e01ee9c12529effc3fad3b990e04970cfab317` is pushed. Public verifier accepted
  frontend identity but initially rejected the old backend; two later bounded
  attempts timed out on a deployment GET. Read-only Render inspection confirms
  exact SHA with `Deploy succeeded | Live` for `dep-db8c91u0tbcc73ee1870` and
  database preflight passed in its startup log. API health / paired identity are
  NOT verified by that provider status. No dashboard settings were changed.
  Dashboard screenshot saved and temporary tab closed. A docs-only checkpoint
  can advance frontend identity while backend retains this runtime SHA.
  Nine local browser turns: two API requests / one Flask response / one injected
  HTTP-503 and seven local bypasses. Warnings intentionally bypass the API;
  new Flask warning paths and final hypothesis guards are automated evidence.
  Actual viewport stayed 1280 despite the mobile override; no new mobile claim.
  Override reset, synthetic history/tabs cleared, exact helpers stopped; hosted
  signed-in tab and all accounts/records/schema untouched. No hosted chatbot POST,
  booking, reply or feedback. Frozen packets were not read/edited or unblinded.
  See `CHATBOT_LEG_WARNING_CHECKS.md` for fingerprints, sources and limits.
  Next: resolve the external health-check timeout before the open-ended
  temporal/uncertain and mixed-location warning challenge. Do not assume its cause.
  Independent clinical and Filipino review remain pending; no 100% accuracy claim.

- Latest on 2026-10-15: region-aware default care now replaces mismatched generic
  joint instructions for known non-joint locations in Flask and fallback. Shared
  policy has three routine tips plus a conditional safety note, always visible
  outside details and retained once in ordinary completed follow-ups (max six
  items). Unknown locations do not select it; existing other-category care and
  broad joint sites remain. Non-joint default display is `Orthopedic concern`;
  internal `joint` category, trained model/data, anatomy/rules and urgency
  thresholds are unchanged. Baseline 2/8 frontend and 2/6 backend methods (15
  failure reports including subtests); unchanged initial expectations now pass.
  Added boundaries bring focused checks to 11/9. Final selected software suite
  744/744, full backend 659/659 and build pass. Ten fresh local browser turns:
  seven API requests / six real Flask responses / one injected HTTP-503, plus
  three local-only turns. Mobile 390 x 844 has no horizontal overflow; fresh
  desktop tab confirmed 1280-pixel width. Both screenshots visually inspected.
  Synthetic history cleared; exact verified helpers stopped. User live tab and
  all hosted records/accounts/schema untouched; no hosted chatbot POST, booking,
  reply or feedback. See `CHATBOT_REGION_CARE_CHECKS.md` for sources, hashes,
  browser cleanup limitation and clinical/Filipino review boundary. Frozen review
  packets remain untouched. Implementation
  `a9f1743f9ffab7a3222c99cd0786a39838dcd648` is pushed. The first public check
  rejected the prior backend SHA; after a bounded wait, two read-only GETs passed
  both exact component identities and API health. This verifies reported release
  identity/health, not hosted conversation behavior or clinical correctness.
  This docs-only checkpoint can advance frontend identity while Render retains
  that runtime SHA; verify expected component versions separately.
  Next: audit calf/thigh warning screening for non-musculoskeletal causes. The
  conditional advice is not a DVT detector or rule-out; existing mild/monitor
  priority can still be computed. Do not claim 100% accuracy or clinical approval.

- Later on 2026-10-15 the non-injury limb-response audit fixes injury assumptions
  in already recognized emergencies. Both engines reuse existing bilingual neutral
  medical-emergency text when affirmative injury context is absent; explicit
  injury examples retain their instructions. The response-only selector handles
  immediate denials and the non-injury idiom `fell asleep`. It does not determine
  urgency. Completed unrelated injury history cannot relabel a new limb warning;
  existing pending-context rules remain. Warning patterns, urgency thresholds,
  anatomy terms, trained model/preprocessing/data and self-care text are unchanged.
  Primary NHS references, limits and fingerprints are in
  `CHATBOT_LIMB_REPLY_CHECKS.md`. Frozen review packets were not read/edited or
  used for tuning; future versioned clinical/Filipino review is still required.
  Initial checks passed 5/9 frontend and 3/6 backend methods (14 failure reports).
  Unchanged initial expectations now pass; two later groups bring current focused
  checks to 11 frontend / 8 backend. Final selected frontend/software suite
  733/733, full backend 650/650 and build pass, including the final idiom guard.
  The suspected empty-care display was collapsed native details, not a missing
  list in the inspected cases. Nonempty lists are checked across 83 regions and
  two selected languages; that is availability, not medical appropriateness.
  Six synthetic browser turns verify English/Filipino neutral warning copy,
  preserved injury/general warning instructions, English Flask care expansion
  and Filipino fallback care expansion. Counters: two API requests / one real
  Flask response / one injected HTTP-503, plus four immediate warning bypasses.
  Later idiom guards are automated-test evidence only. Screenshots
  `limb-care-expanded.jpg` and `limb-neutral-filipino.jpg` were visually inspected.
  Synthetic history/tabs are cleared and exact verified helpers stopped; live
  signed-in tab and all hosted accounts/records/schema remain untouched. No
  hosted chatbot POST, booking, reply, feedback, account or schema operation was
  performed. Implementation `e7ad07f0954ac2ae129a6316eea81ace0765903b` is pushed.
  The first public check rejected the old backend identity during deployment;
  after a bounded wait, two read-only GETs passed both exact component identities
  and API health. This verifies reported release identity/health, not hosted
  chatbot behavior or clinical correctness. A docs-only checkpoint can advance
  frontend identity while Render keeps this backend SHA; verify expected
  component versions separately.
  Next: category/region-aware self-care selection. Concrete unresolved fallback
  probe: `My calf hurts 3/10 for three days` recognizes calf but selects joint
  care and starts with joint rest instructions. Do not infer a diagnosis or invent
  specific care merely from location. Independent clinical/language review,
  open-ended coverage and the broader emergency-family audit remain open.

- Later on 2026-10-15 the additional natural-phrase development challenge exposed
  formatting/clarification gaps: fixed 48-case baseline 17/48 fallback and 23/48
  Flask, now 48/48 each with unchanged core inputs/expectations. Language cohorts
  are 16 each, containing 12 positive locations, two ambiguous cases and two
  non-anatomical controls. This is researcher-authored after catalog tests and
  before these fixes, not an independent unseen/clinical holdout. See
  `CHATBOT_ANATOMY_PHRASE_CHECKS.md` for cohorts, fingerprints and limitations.
  Both engines now tolerate separators/possessives inside known location phrases
  without altering numeric ranges, and more symptom expressions trigger existing
  ambiguity questions. Three literal aliases bring the catalog to 83 groups /
  378 terms. Hyphenated non-anatomical compounds stay excluded. Model feature
  preprocessing/artifact, training data, urgency thresholds, warning rules and
  advice text remain unchanged. Frozen review packets were not read/edited or
  used for tuning. Existing model-comparison expectations still pass unchanged.
  Current phrase runners each have 53 tests/methods; combined exact/phrase tests
  pass 143 frontend / 142 backend. Selected frontend/software suite 722/722,
  full backend 642/642 and production build pass. Nine synthetic browser turns
  give six API requests / five real Flask responses / one injected HTTP-503,
  plus three local-only turns. English shoulder-blade booking review was inspected
  without submission; Filipino calf and little-finger clarification/resolution,
  Taglish thumb fallback, English radius resolution and a raw breathing warning
  were verified. Screenshot `anatomy-phrase-review.jpg` was captured after the
  dialog was ready and visually inspected. Synthetic history/tabs are cleared
  and the two exact verified helper processes stopped. Live signed-in tab and
  all hosted accounts/records/schema are untouched; no hosted chatbot POST,
  feedback, booking or reply was made. Implementation
  `396a63b692280cbdcf52225323ad05fd06a88fa6` is pushed. An initial public check
  rejected the old backend identity during deployment; after a bounded wait,
  the two-read-only-GET check passed both exact component identities and health.
  This verifies release identity/health, not hosted chatbot behavior or clinical
  correctness. A docs-only checkpoint can advance frontend identity while Render
  keeps this exact backend SHA; verify expected component SHAs separately.
  Next: response/advice quality for recognized locations, starting with the
  previously observed non-injury limb-warning wording and empty/general guidance
  presentation. Do not invent advice from vocabulary alone. Independent clinical
  and Filipino review, spelling/dialect coverage and all-condition support remain
  open. Preserve every account/record and the frozen Phase 1/Phase 2 boundary.

- On 2026-10-15 the user prioritized body-location coverage before the next
  accuracy phase. `CHATBOT_ANATOMY_COVERAGE.md` and the shared anatomy catalog
  define 83 locations/structure groups and 375 terms across major musculoskeletal
  regions, with finite scope and explicit ambiguity questions. Both engines,
  localized symptom labels, booking review and structured feedback use the new
  vocabulary. Model preprocessing/artifact, training data, numeric thresholds,
  advice text and frozen reviewer packets are preserved. An initial attempt to
  alter model normalization was discarded after comparison regressions; no test
  expectations or independent labels were changed to accept altered metrics.
  Warning matching now evaluates raw/projected copies separately, avoiding an
  observed calf denial false alarm; two joint-first patterns preserve an existing
  urgent ankle/chills behavior on actual text. Recognition/routing changes still
  need independent clinical/Filipino review. Do not call the dictionary exhaustive
  anatomy/condition coverage or its tests clinical accuracy. Keep all hosted
  records/accounts and frozen review packets protected.
  Final selected frontend/software suite 669/669, full backend 589/589 and build
  pass, including the final clarification choices. Anatomy framework
  counts: 90 frontend tests and 89 backend methods; exact aliases are grouped.
  Final synthetic browser counters: ten turns / seven API requests / four real
  Flask responses / three injected failures, plus three local-only turns.
  Targeted clarification choices and resolution work during failure; backend
  choices are verified by tests. Booking review was inspected without submission.
  Earlier exploratory runs are excluded from final counters. Helpers were stopped,
  synthetic history/tabs cleared and the live signed-in tab left untouched.
  Implementation `8d85779cbac46c2e4517f59626240000ca5ec2b2` is pushed. A public
  two-GET check passed both exact component identities and API health after
  deployment, without hosted chatbot POSTs or clinic operations. This is release
  identity/health, not hosted behavioral or clinical verification. A docs-only
  checkpoint can advance frontend identity while this backend SHA remains;
  verify each explicitly expected component SHA separately.
  Next: unseen bilingual/Taglish coverage challenge, natural word orders and
  unresolved/ambiguous locations, before the accuracy/advice phase. The older
  non-injury emergency-copy audit remains queued, not silently completed.

- On 2026-10-14 recognized saddle/control warnings now use shared bilingual
  medical-emergency copy rather than injury instructions. Recognition rules,
  numeric thresholds, trained model/data and frozen reviewer packets are unchanged.
  Backend emergency chips are suppressed for this family; general-warning
  precedence and injury/mental-health instructions are retained. Focused baseline:
  42/44 frontend tests; two backend methods failed with five failure reports out
  of 43 methods. Unchanged copy checks now pass; later combined-warning and crisis
  guards also pass. Selected software suite 579/579, full backend 500/500 and build
  pass. Six local synthetic UI turns verify English/Filipino copy, injury wording,
  benign healthy assessment and HTTP-503 behavior: two API requests / one real
  Flask response / one injected failure, plus four raw-warning bypasses. No hosted
  records/accounts/schema were accessed or changed. Independent clinical and
  Filipino review remain pending; do not report test counts as clinical accuracy.
  `CHATBOT_EMERGENCY_COPY_CHECKS.md` records sources, hashes and limitations.
  Implementation `8f22383ea4ebb0760b15d1015a88ef0f185bd65b` is pushed. Initial
  public checks rejected the backend's old identity during deployment; later two
  read-only GETs passed both components at this exact implementation and API
  health. No hosted chatbot POST or clinic operation was made. Release identity
  does not establish hosted behavior or clinical validity. Temporary helpers were
  stopped and synthetic history/tabs cleared; the live signed-in tab is untouched.
  A documentation checkpoint can advance frontend identity only: verify the
  frontend's exact current SHA and this backend SHA separately.
  Next: audit remaining emergency replies, starting with recognized loss of limb
  sensation without an injury. Keep frozen packets and all hosted accounts/records;
  older live-write approvals remain consumed.

- On 2026-10-14 saddle/control warning paraphrases and targeted denials are
  corrected in both engines using one shared raw-input catalog, replacing five
  broad patterns that missed word orders and linked unrelated translated copies.
  Baseline 36 cases: fallback 20/36 and Flask 21/36; unchanged core now 36/36.
  Eight later balanced boundaries also pass. Framework counts: 41 frontend tests
  and 40 backend methods. Final selected frontend/software suite 576/576, full
  backend 497/497 and production build pass. Existing development conversation
  expectations and ablation tests remain unchanged/passing. Warning routing
  changed, but numeric thresholds, response/advice text, training model/data and
  frozen clinician packets did not. NHS primary references support the concepts;
  independent clinical/Filipino review remains pending. Fresh local browser run
  after tooling restart verifies eight turns: 4 API requests / 3 real Flask
  responses / 1 injected failure, plus 4 immediate raw-warning bypasses. Earlier
  exploration is excluded from those counters. No live account/clinic record was
  accessed or changed in this task. `CHATBOT_WARNING_PARAPHRASE_CHECKS.md` records
  corrected baseline, hashes, sources, screenshots and limitations. Next: tailor
  the existing emergency reply so non-injury sensory/control warnings do not get
  injury-specific instructions. Preserve frozen packets and all live accounts;
  keep independent review unclaimed. Implementation
  `34a62709e8b5dfd34ed408a0eca1da81ded108c5` is pushed. The first public version
  check correctly failed while the backend still reported its previous release;
  a later two-GET check passed both components at the exact implementation SHA.
  No live chatbot POST, staff operation or clinic write was made. This verifies
  release identity/health, not hosted behavior or clinical validation. A docs-only
  checkpoint can advance frontend SHA while Render keeps this backend SHA;
  verify each component's explicitly expected commit rather than assuming equality.

- On 2026-10-14 the user manually signed into the super-admin account on
  `orthoguide.tech`. Read-only browser checks loaded Calendar, Requests,
  Appointments, Patient Records, Doctors, Staff, Chatbot Insights and Archive
  without final application alerts. Four staff rows and two linked doctor
  profiles loaded; existing appointments and conversations remained unchanged.
  Approved filtering displayed one existing record; the all-active filter was
  restored. Calendar month/day buttons displayed a known approved appointment
  on its recorded date. Native date ArrowUp/ArrowDown events updated the agenda;
  automated date fill did not commit React state and is NOT an application-bug
  finding. Calendar returned to October 14. Some bounded loading waits expired,
  but subsequent fresh observations showed completed views without alerts.
  All five archive groups showed empty states. Patient-profile detail/document
  operations were not tested. No Save, approval/status, reply, archive/delete,
  account, schedule, cleanup or feedback write was performed; sign-in was kept.
  `CUSTOM_DOMAIN.md` records this and the preceding public retest. This is an
  authenticated read/navigation smoke check, not CRUD, IDOR, cross-role access,
  complete booking, clinical or security certification. No runtime changes were
  needed. Keep every account and hosted record; old live-write approvals are
  consumed. Return next to the chatbot warning-paraphrase gap below; new-domain
  doctor-only authorization, booking submission, auth emails and GPS remain open.

- On 2026-10-13 precise `hita/thigh` vs `binti/leg` recognition is corrected in
  Flask and fallback, including plural/bilateral phrases. Existing context rules
  now distinguish new thigh/leg complaints without borrowing details; explicit
  location corrections and same-body side corrections preserve intended existing
  details. Assessment-only bounded noun-first denials are excluded without
  changing raw warning rules. Corrected baseline: fallback 7/16 and backend 2/7
  methods; unchanged checks now 16/16 and 7/7. Later guards bring focused coverage
  to 18 frontend checks and 9 backend methods. 535 selected frontend/software
  checks, full 456 backend tests, later focused 9 backend tests and build pass.
  The unchanged 103-case development ablation now has model-only routing 38/48
  versus historical 37/48 due to shared normalization, not retraining; rule/hybrid
  remain 103/103. Nine local synthetic browser turns verify Flask/fallback labels,
  corrections, new-concern isolation and reviewed booking without submitting.
  Fixture counters: 7 requests / 6 backend responses / 1 injected failure, plus
  cooldown and raw-warning local turns. Helpers stopped and temporary tabs closed.
  `CHATBOT_BODY_LOCATION_CHECKS.md` records fingerprints, screenshot and limits.
  No medical advice/threshold, warning pattern, trained model, frozen packet,
  hosted record or account changed. Next priority: fix the observed unrecognized
  emergency paraphrase `I have numbness around my groin and inner thigh and cannot
  control my bladder.` with primary references, bounded paired positives and
  negated/benign controls. The supported positive control uses `inner thigh has
  numbness and bladder control trouble`. Do not report clinical/emergency accuracy
  from these development checks. Keep all accounts/records and consumed live-write
  approvals protected. Implementation `cee7952843571e6090dca098dfbead41fe605d3b`
  is pushed. First public version check correctly failed on the previous frontend;
  Render then showed this exact auto-deploy in progress. Later two read-only public
  metadata/health GETs passed with both components reporting the exact implementation
  SHA. No hosted chatbot POST, account sign-in or clinic write was made for this
  checkpoint. Release identity/health is not deployed behavioral or clinical
  validation. A docs-only checkpoint push may change frontend SHA while Render's
  backend-root filter keeps this reviewed backend SHA; verify both explicitly.

- On 2026-10-13 the user prioritized connecting the purchased `orthoguide.tech`
  domain. Vercel now assigns apex to Production and www to a one-way 308 apex
  redirect, preserving the old Vercel address. Get.tech/Namify saved and verified
  apex A `216.198.79.1` and www CNAME `daeeaf722f9f1bbd.vercel-dns-017.com`; no existing
  records/nameservers/email/renewal/security settings were changed. Public Cloudflare
  A lookup returned the new target after an earlier NXDOMAIN. With specific approval,
  Supabase added only `https://orthoguide.tech/staff-access`, preserving all four old
  redirects and default Site URL. No accounts or records changed. Backend CORS gains
  only the exact HTTPS apex origin, preserving existing origins. Removing static
  app-shell ACAO initially passed source checks, but live HEAD showed Vercel adds
  `*` when absent; follow-up restores explicit `https://orthoguide.tech`, with
  CORP/CSP protections unchanged. Verify the deployed corrected header.
  Four CORS checks passed 2/4 baseline and now 4/4. 517 frontend/software checks,
  448 backend tests and build pass. `CUSTOM_DOMAIN.md` records saved settings and
  repeat checks. Initial HTTPS failed, but later normal-TLS HEAD returned apex 200
  and www 308 to apex. DNS save alone is NOT a workflow pass; recheck corrected
  headers, release identity and API CORS before claiming full domain readiness.
  Render sign-in allowed inspection: preceding chatbot implementation `6438fcf...`
  is marked Live, resolving its earlier deployment-status uncertainty at dashboard
  level only. First finish custom-domain HTTPS/release/CORS verification after the
  new code push; verify exact public versions and keep all clinic checks read-only.
  Then resume precise body recognition (`hita` vs `binti`). Preserve every account,
  hosted record and consumed live-write approval; don't bypass certificate warnings.
  Live follow-up passed normal HTTPS: apex 200, www 308 to apex, frontend exact ACAO,
  API exact CORS for new/old origins, unrelated-origin denial and booking OPTIONS
  without writing a record. Component verifier passed frontend `769d8aca...` and
  backend `7853f274...` (distinct expected SHAs). One fixed synthetic chat turn,
  read-only booking doctor loading and blank staff login page passed on the domain;
  chat history reset afterward. No credentials, appointments/replies/uploads/feedback
  or accounts changed. This is a public smoke test, not authenticated access or
  booking-lifecycle verification. Recheck frontend HEAD after docs-only push; API
  remains reviewed `7853f274a65d2f94a9e13de27e0d0e2e288ad597` until another backend
  deployment. Default Supabase Site URL remains old with the exact new redirect
  approved/added; confirmation/recovery mail and new-domain staff sign-in are untested.

- On 2026-10-13, known Filipino assessment headings, concern/symptom labels,
  side wording and canonical thigh display now use a shared presentation catalog.
  Flask/fallback and booking review share bounded label helpers; unknown/English
  terms and patient source wording stay unchanged. Corrected baselines passed
  3/6 fallback and 3/7 backend; the same expectations now pass 6/6 and 7/7. Four
  later boundary/uncertainty checks per engine bring coverage to 10/10 and 11/11.
  Seven local browser turns verify actual Flask labels, English switching, Filipino
  followups, existing nerve safety screening and failure fallback on desktop/mobile.
  Counters show four real Flask requests and one injected failure; no clinic routes
  or DB/external HTTP access. 511 frontend/software checks, 444 backend tests and
  build pass. `CHATBOT_DISPLAY_CHECKS.md` records fingerprints, proof and limits.
  No extraction/classification, thresholds, warnings, advice/training, accounts,
  hosted records/schema or frozen packets changed. Helpers stopped and temporary
  tabs closed. This is presentation/software evidence, not clinical or general
  bilingual accuracy; translations still need independent language/clinical review.
  Next: improve precise body recognition in paired English/Filipino/Taglish cases,
  starting with the observed parser generalization of `hita` to `leg`/`binti`.
  The canonical thigh display fix does not repair extraction. Preserve all accounts,
  records and consumed live-write boundaries.
  Implementation `6438fcf41ffae585209aa24be4ef3c5ba761e201` is pushed. Frontend
  version passed, but backend did not match after initial/bounded recheck; do NOT
  mark live backend deployment verified. Render dashboard required sign-in. First
  recheck exact API implementation SHA plus latest frontend HEAD (docs-only push),
  inspect Render if still mismatched, then proceed to body-recognition work.

- On 2026-10-13, reviewed chat-to-booking verification found Flask compound
  symptom labels stayed English in Filipino review and dialog Tab wrapping could
  focus an offscreen action without scrolling. Only exact known body/symptom labels
  are translated using existing labels; shared dialog edge focus now permits scroll.
  The corrected initial 12-check handoff baseline already passed; adding targeted
  compound-label checks produced 13/15, and the same checks now pass 15/15. Corrected
  keyboard visibility checks passed 6/8 before the fix and now 8/8. Nineteen local
  browser turns verify Flask/fallback corrections, new concerns, patient edits,
  cancel/Escape, form clear/refresh, blank identity fields and 320/390/844/1280-width
  views. The opt-in fixture adds synthetic doctor/shift GETs only; final counters
  show zero booking-operation attempts, with thirteen chat requests across two
  instances (ten Flask, three injected). 501 frontend/software checks, 433 backend
  tests and build pass. `CHATBOT_BOOKING_HANDOFF_CHECKS.md` records fingerprints,
  proofs and limits.
  This is software evidence, not clinical/general bilingual accuracy. The overall
  booking UI remains English; source description retains wording for patient review.
  No hosted accounts/records/schema, advice/triage/data or frozen packets changed.
  Helpers stopped and temporary tabs closed. Next: audit remaining Filipino chatbot
  assessment labels/follow-up prompts against actual Flask and fallback, keeping
  medical rules unchanged. Preserve all accounts and consumed live-write boundaries.
  Implementation `fa08565da89bca62bf956b007ef513b99d4c71ad` is pushed; two public
  metadata/health GETs verified that exact frontend/API commit, not hosted workflow
  behavior. Recheck each expected SHA after documentation-only pushes.

- On 2026-10-13, continuity/cancellation baseline passed 6/9: both language-switch
  directions, corrections, new-body isolation and retained warnings already worked;
  three caller-cancellation cases failed. The unchanged suite now passes 9/9.
  Chat transport accepts an AbortSignal; reset, withdrawal and unmount cancel the
  old request without logging an API failure or arming cooldown. Existing version
  guards remain. Timings, advice, classification, language copy and data are unchanged.
  Thirteen local synthetic browser turns verify pending reset/unmount/withdrawal,
  fresh Flask conversations, English/Filipino switching and new elbow severity/onset
  followed by actual Flask recovery. Counters show 11 local requests: five backend
  responses and six injected/delayed failures, including three canceled delays.
  Nine new continuity checks, 21 transport checks, 375 existing frontend chatbot
  checks, six privacy checks, 17 accessibility checks, 18 release checks, 432 backend
  tests and build pass. `CHATBOT_CONTINUITY_CHECKS.md` records baseline/fingerprint,
  proofs, repeat commands and limitations. This is software evidence, not clinical
  or general bilingual accuracy. No production outage was induced; no hosted
  accounts, doctors, records, schema or frozen packets changed. Next: patient-reviewed
  chatbot-to-booking handoff in both languages, checking corrected/new concerns and
  fallback state without submitting appointments. Preserve all accounts/records
  and consumed live-write approval boundaries.

- On 2026-10-13, controlled fallback checks found malformed HTTP 200 chat replies
  were accepted without a usable state/reply. The corrected 19-test baseline passed
  8/19; the unchanged checks now pass 19/19, with two later guards bringing current
  coverage to 21/21. Only the frontend transport validates reply/state/schema/stage/
  language/warning/chips/navigation shape and rejects expired responses; failure
  retains the current local turn and existing cooldown without resending. Logs no
  longer echo raw transport/JSON errors. Timings, warning logic, advice/copy,
  training datasets and frozen packets are unchanged. A loopback-only fixture
  delegates healthy requests to real Flask chat, blocks DB/external HTTP, exposes
  no clinic routes and caps synthetic traffic. Four boundary/contract checks pass.
  Twelve local browser turns verify English outage and real-backend recovery,
  Filipino malformed-response continuity, retained urgent warnings, timeout and a
  raw warning bypass. Counters show seven local requests: four real backend and
  three injected failures. 432 backend tests, 375 frontend chatbot checks, 21
  transport checks, 17 accessibility checks, seven live-verifier tests and build
  pass. `CHATBOT_FALLBACK_CHECKS.md` records baseline, fingerprint, proofs and limits.
  This is software evidence, not clinical/overall bilingual accuracy; forced hosted
  outage was NOT tested. No hosted records/accounts/schema or review packets changed.
  Next: language-switch/correction continuity and reset/late-response races across
  engines under controlled failures. Preserve every account and consumed approvals.

- On 2026-10-13, frontend builds emit an allowlisted public release manifest and
  API health includes strict full-commit Render metadata. Both are no-store; the
  existing health contract and immutable asset caching remain intact. Unknown
  identity does not break the app, and local dirty source is disclosed. A read-only
  verifier requires matching expected full commits, healthy API and uncached JSON,
  with at most two credential-free GETs, no redirects/retries and bounded responses.
  PWA caching bypasses only these two version endpoints. 18 release/PWA tests,
  six header tests, 428 backend tests, 375 frontend chatbot tests,
  seven hosted-chat verifier tests and production build pass. The local manifest
  correctly reports dirty source before commit and clean source afterward. The
  hosted checker passed both public endpoints for implementation commit
  `29f22a8f6aa1318ea878a42f03fc877bb08e8f0a` after an initial deployment-time
  failure and bounded wait/recheck. Only metadata/health GETs were used; no chat
  or clinic writes. Re-run against HEAD after subsequent deployments rather than
  assuming alignment. This is reported release identity, not
  cryptographic attestation or clinical accuracy. `DEPLOYMENT_VERSIONS.md` records
  repeat commands and limits. No chatbot logic, advice, training data, accounts,
  clinic records, schema or frozen review packets changed. Next: controlled chatbot
  fallback/context-continuity checks with English/Filipino and retained warnings.
  Preserve all accounts/records and consumed live-write approval boundaries.
  A later docs-only push advanced frontend metadata but failed strict same-commit
  API matching: Render's backend root can skip outside-only commits. The checker
  now optionally accepts a second explicit expected API SHA, validates both
  exactly, and reports whether the commits are identical; no mismatch is inferred
  harmless. Expected API remains the verified implementation SHA above until a
  backend/config change deploys. Recheck frontend HEAD plus the reviewed API SHA.
  The explicit live two-version check passed frontend `e9c936ae...` and backend
  `29f22a8f...`, reporting nonidentical commits; an intervening backend/render.yaml
  diff was empty. Recheck exact frontend HEAD after this checker/docs follow-up.

- On 2026-10-13, public hosted chatbot health passed and a capped, opt-in verifier
  passed six fixed synthetic conversations / 15 turns against the live API.
  English/Filipino/Taglish spot checks cover trend reassessment, preserved onset,
  re-screening, retained warning, partial/standalone resolution and body-scope
  refusal. Three separate hosted-browser turns show severity recollection and
  preserved onset on the live website. Exact frontend CORS passed. Seven offline
  verifier tests cover bounded traffic, safe origins, opt-in, no credentials,
  budget/error stopping and malformed/stale responses; 375 frontend chatbot
  regressions also pass. No runtime code, patient
  feedback, appointments/messages/uploads, accounts or schema changed. The tool
  calls only health/chat; normal request/rate-limit logs may record traffic.
  `CHATBOT_HOSTED_CHECKS.md` records scope and repeat commands. This asymmetric,
  reused development spot check is not clinical or independent bilingual accuracy.
  Exact deployed Git commits are unavailable in health and not verified; forced
  hosted fallback was not tested. Next: add exact frontend/API deployment-version
  checks. Preserve all accounts/records and consumed live-test approval boundaries.

- On 2026-10-13, bounded improvement/worsening updates now recollect current
  severity without guessing a score or replacing onset with now/ngayon. Numeric
  scores update existing categories; one established concrete body/side is required,
  and mismatched references cannot borrow details. Raw warnings and pending/legacy/
  urgent/uncertain screens retain priority; in-scope details survive pending-screen
  answers. Worsening invalidates a prior clear completion and normal routing repeats
  any required screen. Repeated vague comparisons use the existing bounded retry
  budget. Both engines initially passed 1/4, 0/4, 0/4 conversations across English/
  Filipino/Taglish (7/11, 6/11, 6/11 turns); both now pass 12/12 conversations /
  33/33 turns on unchanged labels. 424 backend tests, 441 focused frontend checks,
  build, unchanged 150/150 conversations / 250/250 turns and existing 144-case NLP
  benchmark pass. Browser checks use a cleared synthetic, database-free local chat.
  Clinical/language review and hosted smoke remain open. New re-screening behavior
  is unreviewed; numeric thresholds, advice/copy, training data, schema, hosted
  records/accounts and frozen packets are unchanged. `CHATBOT_TRENDS.md` records
  fingerprint, baseline and limits. These are software regressions, not clinical
  or population bilingual accuracy. Next: verify the deployed chatbot checkpoint
  using synthetic conversations only, without changing clinic records/accounts.
  Preserve all accounts and consumed live-test approval boundaries.

- On 2026-10-13, bounded qualified resolution (pain stopped but another symptom
  remains) now reassesses only the remaining statement, without old score/onset,
  side or completed screens. Explicit body references win; bounded implicit
  wording uses only one concrete prior body, otherwise asks which part. Full-input
  warnings and pending/unknown/urgent/uncertain screens retain precedence.
  Baseline also exposed pamamaga and eight-day wording gaps; the swelling noun
  and eight/nine/ten day counts now work with denial/conflict checks. Both engines
  initially passed 0/4 conversations per English/Filipino/Taglish cohort and 1/9,
  3/9, 0/9 turns; both now pass 12/12 conversations / 27/27 turns on unchanged
  labels. 417 backend tests, 423 focused frontend checks, build, unchanged 150/150
  conversations / 250/250 turns and existing 144-case NLP benchmark pass. Browser
  checks use a delayed database-free fixture. No new visible copy, clinical advice,
  thresholds, training datasets, schema, accounts, hosted records or frozen packets
  changed. New behavior/presentations still need independent review; hosted smoke
  remains pending. `CHATBOT_QUALIFIED_RESOLUTION.md` records fingerprint and limits.
  This is regression evidence, not clinical or population bilingual accuracy.
  Next: scoped improvement/worsening updates without guessed scores, using a fresh
  balanced baseline. Preserve all accounts and consumed live-test boundaries.

- On 2026-10-13, bounded resolved-symptom updates clear stale routine conversation
  fields and ask for fresh current symptoms when prior details are only partially
  resolved. This is not medical clearance. Full-input/retained warnings, pending
  or unknown screens and urgent/uncertain outcomes take precedence. Exact "yes
  naman" / "oo naman" affirmative safety answers are recognized; qualified
  answers remain ambiguous. Both engines initially passed 0/3, 1/3, 0/3
  conversations (5/8, 6/8, 5/8 turns) across English/Filipino/Taglish; both now pass
  nine conversations / 24 turns on unchanged labels. 410 backend tests, 405
  focused frontend checks, build, unchanged 150/150 conversations / 250/250 turns
  and existing 144-case NLP benchmark pass. Browser checks use a delayed synthetic
  fixture only. Hosted smoke and independent review remain pending. New
  conversational acknowledgment copy is unreviewed; clinical advice/thresholds,
  training data, schema, hosted records/accounts and frozen packets are unchanged.
  See `CHATBOT_RESOLUTION.md` for baseline/fingerprint/limits. This is software
  regression evidence, not clinical or general bilingual accuracy. Next: qualified
  resolution clauses and remaining symptoms with a fresh balanced baseline.
  Preserve all accounts, records and consumed live-test approval boundaries.

- On 2026-10-13, bounded informal question segmentation now supports symptom/
  question and safety-answer/question messages without punctuation. Every
  candidate must fully match a known question. Full-input warning checks, missing
  details, separate-body focus and urgent/uncertain outcomes remain higher priority.
  Question-only now/ngayon preserves onset; a new concern cannot inherit another
  body's side or completed screen. The 12-conversation / 24-turn challenge initially
  passed 1/4 conversations / 5/8 turns per English/Filipino/Taglish cohort in both
  engines; it now passes 12/12 and 24/24 on unchanged expectations. Warning cases
  already passed at baseline. 405 backend tests, 391 focused frontend checks,
  build, unchanged 150/150 conversations / 250/250 turns, existing 144-case NLP
  benchmark and earlier language suites pass. Local browser uses only a delayed,
  database-free fixture for all-in-one Taglish and changed-concern safety follow-up.
  Hosted smoke and independent language/clinical review remain pending. No advice,
  triage thresholds, model training data, schema, hosted records/accounts or frozen
  packets changed. Baseline/fingerprint/limits: `CHATBOT_INFORMAL_MESSAGES.md`.
  Results are software regressions, not clinical/overall bilingual accuracy.
  Next: resolved-symptom updates and stale-context handling without automatically
  dismissing retained urgent warnings. Preserve test accounts and consumed approvals.

- On 2026-10-12, up to three recognized follow-up questions now share a bounded,
  deduplicated answer. Explicit body/side references must match a single existing
  assessment; unknown/mismatched references prompt clarification without copying
  details. Warning and urgent/uncertain-screen precedence remain intact. The
  shared pananakit->sakit alias preserves denials. A nine-conversation / 21-turn
  original challenge initially passed 1/3 conversations per cohort in both engines;
  English/Taglish turns passed 4/7 and Filipino 2/7. The original file is retained;
  its current backend score is 2/3 and 6/7 because one keyword expectation per
  cohort incorrectly demands "clinic" instead of accepting the existing "doctor"
  priority message. A separately versioned correction passes 9/9 and 21/21 in
  both engines; this is NOT an unchanged-label before/after comparison or clinical
  accuracy. Provenance: `CHATBOT_QUESTION_SCOPE.md`. 400 backend tests, 374 focused
  frontend checks, build, unchanged 150/150 conversations / 250/250 turns, existing
  144-case NLP benchmark and earlier language suites pass. Local browser uses only
  a delayed synthetic fixture. Hosted smoke and independent review remain open.
  No hosted records/accounts, schema, clinical advice/thresholds or frozen packets
  changed. Next: informal/unpunctuated mixed messages with a fresh balanced
  baseline and ambiguity guards. Preserve test accounts and consumed approvals.

- On 2026-10-12, broader polite English/Filipino/Taglish questions and bounded
  mixed fact/question requests now work in both chatbot engines. Facts update
  the normal assessment once; full-input warning checks occur before splitting.
  Question-only "now/ngayon" preserves onset. Pending scores, uncertainty and
  safety answers remain usable; clear completion returns GUIDANCE. Urgent or
  uncertain outcomes cannot become routine advice. An 18-conversation / 39-turn
  challenge initially passed 2/6 conversations and 9/13 turns per cohort in both
  engines; it now passes 18/18 and 39/39 on unchanged expectations. Warning cases
  already passed at baseline. 361 focused frontend checks, 395 backend tests,
  production build, unchanged 150/150 conversations / 250/250 turns and earlier
  language suites pass. Local synthetic browser checks cover English/Taglish
  corrected-score follow-ups; hosted smoke remains pending. No hosted records,
  accounts, schema, clinical copy/thresholds or frozen review packets changed.
  Baseline, fingerprint and limits: `CHATBOT_MIXED_FOLLOWUPS.md`. Scores are
  software regressions, not clinical or overall bilingual accuracy.
  Next: multiple follow-up questions and explicit body-part references without
  mixing concerns. Independent bilingual/clinical review remains open. Preserve
  all test accounts and consumed live approvals.

- On 2026-10-12, completed-assessment follow-ups now answer bounded self-care,
  avoidance and care-timing questions using existing concern/body-specific
  advice and priority copy. They preserve corrected context without appending
  questions, repeating a full assessment or adding another feedback form.
  Exact booking commands remain separate from timing questions. A balanced
  nine-conversation / 21-turn challenge initially passed 0/3 conversations,
  4/7 turns per English/Filipino/Taglish cohort in both engines; both now pass
  9/9 conversations / 21/21 turns on unchanged labels. Shared follow-up wrappers
  are researcher-authored and need independent clinical/language review.
  Transient safety_outcome records clear/urgent/uncertain screening, preventing
  routine advice from downgrading a prior warning after a question, language
  switch or pain-score change. Legacy unknown outcomes are re-screened.
  338 focused frontend checks, 390 backend tests, build, unchanged 150/150
  development conversations / 250/250 turns and earlier challenge sets pass.
  Local browser uses a synthetic delayed fixture; hosted smoke remains pending.
  Accounts, live records, schema and frozen review packets are untouched.
  Sources, baseline, fingerprint and limits are in `CHATBOT_FOLLOWUPS.md`.
  Future versioned clinician packets must include these new reply wrappers;
  old approval does not transfer. Scores are regressions, not clinical accuracy.
  Next: broader bilingual paraphrases and mixed follow-up/new-symptom questions,
  prioritizing warning detection. Preserve all test accounts and used approvals.

- On 2026-10-12, the chatbot body/onset task added a separate balanced
  12-conversation / 24-turn detail challenge. Both engines initially passed
  1/4 conversations and 4/8 turns per English/Filipino/Taglish cohort. Labels
  remain unchanged; both now pass 12/12 conversations / 24/24 turns. Known
  denied onset phrases no longer override a definite correction, and denial
  without replacement clears duration for clarification. Differing explicit
  scores, times or sides across multiple specific body parts trigger one-concern
  clarification, not a combined last-value assessment. Shared descriptions
  continue to work. Transient focus_required/focus_clarifications fields preserve
  language, bound retry loops and clear unrelated detail/safety state on focus.
  Body-only answers do not invent pain; backend anatomical "it hurts" wording
  is recognized without changing warning precedence. 325 focused frontend
  checks, 385 backend tests, build, unchanged 150/150 development conversations
  / 250/250 turns, the 144-case NLP benchmark and earlier challenge sets pass.
  Local browser uses only a synthetic delayed fixture; hosted smoke remains
  pending. No live data/accounts, clinical advice, triage thresholds or frozen
  clinician packets changed. See `CHATBOT_DETAIL_CHALLENGE.md` for baseline,
  fingerprint and limits. Scores are regressions, NOT clinical accuracy.
  Next: context-aware follow-ups on an existing assessment, with bilingual tests
  and researched non-diagnostic wording. Independent language and specialist
  review remain open. Preserve test doctors/accounts and consumed live approvals.

- On 2026-10-09, multi-turn chatbot robustness added a separate, balanced
  18-conversation / 48-turn challenge for corrections, conflicts and language
  switches. Initial-input cohorts each had a 2/6 first-run conversation score
  in both engines; English turns passed 11/16 and Filipino/Taglish 12/16.
  Shared bounded rules now discard explicitly denied numeric scores, identify
  explicit alternatives instead of guessing and exclude non-anatomical "right".
  State retains the complaint and other known fields, bounds repeated conflicts,
  and lets definite answers clear uncertainty. Language requests after guidance
  restate the assessment without dropping context. Both engines now pass 18/18
  conversations / 48/48 turns on unchanged labels, NOT an unseen holdout.
  The original language challenge and development fixtures remain unchanged.
  310 focused frontend checks, 380 backend tests, build and the unchanged
  150-conversation / 250-turn evaluation pass. Local browser checks cover a
  conflicting Filipino score, correction and English switch via the synthetic
  loopback fixture. Frozen clinician packets and all hosted accounts/records
  are untouched; hosted deployment smoke remains pending. Details and baseline
  are in `CHATBOT_MULTITURN_CHALLENGE.md`. Next: multiple-body-part and
  negated/corrected onset robustness, still prioritizing the chatbot. Fresh
  independent bilingual testing and specialist review remain open. Do not repeat
  consumed live reply-test approvals or remove test accounts.

- On 2026-10-09, chatbot accuracy work took priority over remaining UI copy.
  A separate balanced input-language challenge contains 30 conversations / 36
  turns across English, Filipino and Taglish. The first-run backend conversation
  scores were 6/10, 3/10, 6/10; fallback scores were 5/10, 3/10, 6/10. Both engines
  missed two Filipino urgent cases and one Taglish urgent case. Shared bounded
  rules now cover these chest/exposed-bone wordings with denials and unchanged
  pairing bounds. Four explicit typo aliases, additional pain morphology,
  "this morning" onset and body-qualified "dalawang" laterality resolve the
  remaining failures without changing labels. Both engines pass 30/30
  conversations / 36/36 turns on this now-used regression set, NOT an independent
  or unseen holdout. The evaluator separates input cohorts from output language,
  rejects invalid/unbalanced fixtures and detects exact normalized overlap with
  existing development turns. Full baseline, limitations and commands are in
  `CHATBOT_LANGUAGE_CHALLENGE.md`. Frozen clinician packets were not read/edited.
  288 focused frontend tests, 375 backend tests, build and the unchanged
  150-conversation / 250-turn evaluation pass. A local browser verified the
  corrected typo/duration response and immediate urgent warning after completed
  guidance. No hosted accounts, records or schemas changed. Hosted deployment
  smoke and independent clinician/language review are pending. Next: expand
  multi-turn correction/conflicting-detail/language-switch robustness while
  preserving challenge v1; use a fresh independent set for generalization claims.

- On 2026-10-09, the Filipino booking handoff and review dialog were localized.
  Fallback and Flask booking replies now tell patients to review any available
  summary, without naming a button that may differ by assessment state. Action
  labels, dialog headings, accessible close name, fields, options, cancellation
  and continue buttons follow the originating response language. Drafts carry
  validated language; known body/symptom labels and summary lines are localized,
  while free text, unknown symptoms and patient edits remain untouched. Existing
  severity/duration enums, prefill version/source and appointment API fields are
  unchanged; no automatic booking or new storage was introduced. Canonical
  "leg" uses "Binti" instead of inheriting the more specific "Hita" translation.
  The source description remains editable. 253 focused frontend tests (187 chat,
  9 accessibility-source, 8 keyboard, 49 privacy/booking), 367 backend tests, the
  build and 150/150 development conversations / 250/250 turns pass. Local browser
  verification covers Filipino/English review, mobile/desktop framing, keyboard
  containment and Escape focus return. An edited Filipino summary reached the
  appointment form without submission; the loopback fixture provides no live
  schedule or booking writes. No accounts, hosted records or frozen clinician
  packets changed. Translation usability and clinical validation still require
  independent review; automated scores are not clinical accuracy. Hosted smoke
  verification is pending. Next: finish Filipino clinic-navigation and
  greeting/reset copy, which still contains English in places, then verify
  deployment. Do not repeat the used hosted reply-test approvals.

- On 2026-10-08, the local chatbot keyboard/mobile audit repaired shrinking
  header controls, wrapped quick replies that consumed history space, ancestor
  scrolling and reduced-motion handling. Controls now keep 44 px targets;
  suggestions use a keyboard-scrollable single row. A history ResizeObserver
  keeps the latest reply visible when already at the bottom, without pulling
  readers away from older messages. Both native chat dialogs now guard Tab and
  Shift+Tab boundaries; Escape and focus return remain intact. Local browser
  checks cover pending drafts, duplicate blocking, stale replies after reset,
  normal/urgent live-region separation and 320x400, 320x568, 390x844, 640x360,
  1280x800 framing. Actual screen-reader speech and full WCAG remain unverified.
  The synthetic audit found "Masakit ang dibdib ko at hirap akong huminga"
  missed the existing chest/breathing warning. Shared rules now recognize seven
  first-person breathing forms in both orders, with matching denial removal and
  the unchanged pairing-distance bound. JS/Python regressions cover fresh and
  completed assessments, denials, separate affirmed warnings and local API
  bypass. 249 focused frontend checks (184 chatbot), 366 backend tests, the build,
  150/150 development conversations / 250/250 turns and the 144-case NLP benchmark
  pass. Scores are development evidence, not clinical accuracy. Frozen review
  packets, accounts and hosted records were untouched. Local preview uses a
  delayed loopback fixture, not the hosted NLP service. Deployment smoke checks
  remain open. Next: localize the Filipino booking handoff and review dialog;
  the audit found English booking copy despite a Filipino preference, and the
  leg summary says "Hita" although the source says "binti". Independent clinician
  review remains pending. Do not repeat the used hosted reply-test approval.

- On 2026-10-08, the separately approved two-doctor hosted receipt check passed
  after the user manually signed in with both existing doctor accounts. The
  assigned Test Doctor sent "Synthetic doctor receipt isolation test only."
  ONCE on the existing Reply Recovery Test appointment. Preflight verified both
  authoritative doctor roles, sender conversation access, other-doctor 404,
  active recovery and absence of that exact reply. The hosted API returned a
  protected HTTP 201. Explicit read-only receipt GETs with the same memory-only
  key returned the matching saved receipt for the sender and exact not_confirmed
  without record links for the other doctor. A scoped conversation GET confirmed
  exactly one additional matching reply; all earlier message IDs remain present.
  PASS also required one dispatch and no-store. This proves this hosted
  sender/other-doctor boundary, not live deactivation/reassignment, other staff
  roles, keyed POST replay or complete OWASP coverage. The one-reply approval is
  USED: do not resend, restart to repeat, or create another reply. All accounts,
  roles, shifts and existing records were preserved; only the approved reply and
  its normal summary/receipt/audit writes were added. Password fields were clear;
  the temporary tab closed and its verified relay process stopped, discarding
  sessions and raw key. Screenshot evidence is local and contains no credentials
  or keys. No production app/settings/schema changes. Next: return to the
  remaining chatbot keyboard/mobile and accessible-response UX audit while
  independent clinician review and additional staff-account prerequisites remain
  pending. Live keyed POST replay remains unverified and needs separate scope.

- On 2026-10-08, a separate loopback-only two-doctor receipt verification tool
  was prepared. The user approved ONE new reply, "Synthetic doctor receipt
  isolation test only.", by the assigned Test Doctor on the existing Reply
  Recovery Test appointment. Approval is not used until dispatch; do not repeat
  creation or earlier replies. The tool pins the two existing doctor emails,
  target and payload, verifies current authoritative doctor sessions, checks
  sender conversation access and other-doctor 404, consumes one write budget
  before preflight and prevents restart duplicates by checking the exact reply.
  Tokens and receipt key stay server-memory-only; passwords clear after sign-in.
  Both receipt GETs use the same key with different actors. PASS requires the
  matching sender receipt, exact other-doctor not_confirmed, one additional
  reply, one dispatch and no-store. 47 synthetic relay checks and the synthetic
  browser flow passed. Hosted execution was initially pending; the separately
  authorized completion is recorded above. The local tool is
  never deployed. See `CLINIC_REPLY_RECOVERY.md` for the bounded procedure.

- On 2026-10-08, cross-staff receipt-access coverage was expanded with 14 direct
  endpoint tests using actual authentication/authoritative role resolution,
  actor-bound key hashing and access gates; only Auth HTTP/SQL transports are
  synthetic. They cover same-key cross-doctor/staff non-disclosure, own-key
  ownership, reassignment, deactivation, unlinking, role changes despite forged
  metadata, missing/archived records, missing/non-clinic messages, invalid/expired
  keys and forged query parameters. Every response checks no-store, no raw key or
  message disclosure, SELECT-only queries and unchanged fixture state. A new real
  PostgreSQL check uses authoritative staff-directory rows and real transactions
  with synthetic Auth HTTP, checking the same doctor-access/revocation boundaries.
  All 365 backend regressions and 34 disposable PostgreSQL checks passed; its
  temporary cluster was stopped and removed. The initial full-suite sandbox run
  failed seven review-template temporary-file permission checks; rerunning outside
  the sandbox passed, with no product fix needed. No live records, accounts,
  roles, settings, schema or production app code changed. A foreign actor's key
  returns 200 not_confirmed without record
  links; it is not permission to resend. Hosted two-doctor receipt isolation is
  still unverified: yesterday's raw key was deliberately not retained, and both
  previous live-reply approvals are used. Next: a separately approved single
  doctor-authored synthetic reply with a memory-only key, then read-only sender
  and other-doctor GETs using the existing test accounts. Do not create another
  reply or change accounts without that focused scope. See
  `CLINIC_REPLY_RECOVERY.md` for the local authorization matrix and limitations.

- On 2026-10-07, a local-only controlled reply-loss tool was prepared and checked.
  It uses the unchanged application requester/recovery modules, pins the live API
  and existing synthetic appointment, allows only one exact reply, refuses all
  other writes, drops its confirmation and permits explicit receipt GET. Default
  forwarding is disabled; explicit arming, same-origin/Host checks, current
  super-admin verification, bounded budgets/timeouts and a 15-minute lifetime
  constrain live use. Before dispatch it rejects an already-existing identical
  test reply, including after restart. Credentials/keys stay in memory and are
  not logged; response data is minimized. 141 focused recovery checks (20 new
  relay checks), build and synthetic browser recovery passed; desktop/mobile
  widths showed no horizontal overflow. No production application code/settings
  changed. The user explicitly approved ONE additional reply:
  "Synthetic lost-confirmation test only." on appointment
  `21c135fe-0adc-4ba8-be77-a3e28a2027e3`, preserving all accounts/records.
  After the approved sign-in, that exact reply was sent ONCE against the hosted
  API. The relay received a valid protected HTTP 201, deliberately withheld its
  confirmation, and the shared recovery controller locked resend. One explicit
  Check reply GET confirmed the matching receipt and resolved uncertainty.
  Scoped conversation counts verify exactly one additional matching message
  (baseline one, final two); the relay confirms one dispatch and withheld saved
  confirmation. Browser PASS screenshot contains no credentials/keys. This is
  local verification UI against the real hosted API, not loss injection in the
  deployed workspace UI. The additional one-reply approval is now USED: do not
  resend or create another test. No account/settings/schema changes. The relay
  and temporary tab are stopped/closed after verification. Next: separately
  scoped cross-doctor receipt isolation checks; those and live keyed POST replay
  remain unverified. See `CLINIC_REPLY_RECOVERY.md`.

- On 2026-10-07, after user sign-in, the approved single synthetic hosted booking
  and clinic reply were completed through the live UI. One Reply Recovery Test
  appointment is pending for Test Doctor on October 8 at 09:00 Manila time.
  The user separately approved its one 09:00-09:30 test shift and correction of
  only that newly created shift after automated input saved default date/time.
  The guarded correction verified exact ID/timestamp, doctor and zero bookings,
  locked the row and added a content-free audit. Native keyboard events then
  produced the expected booking date/slot. No ordinary manual-input defect or
  product fix is claimed. Exactly one reply, "Synthetic reply test only.", saved;
  the draft cleared. Scoped read-only SQL verifies one message, one matching
  unexpired receipt and one reply audit with the same actor; summary matches.
  Read-only UI refresh retains one message. All earlier accounts/records stay
  untouched; new synthetic profile/shift/appointment/message/receipts/audits are
  retained. No hashes, raw keys, access codes or credentials were exported.
  Shift ID: `d209bcb9-e4e9-4743-9c82-f9abddfd307b`; appointment ID:
  `21c135fe-0adc-4ba8-be77-a3e28a2027e3`. Do not repeat creation/reply under the
  used approval. Authenticated receipt GET, lost-response recovery, keyed replay
  and cross-doctor receipt isolation remain hosted-unverified. Next: supported
  controlled response-loss and receipt access checks, with new focused approval
  before any further live writes. See `CLINIC_REPLY_RECOVERY.md`.

- On 2026-10-07, a repeatable public recovery verifier was added:
  `npm.cmd run verify:reply-recovery -- <api-origin> <frontend-origin>`.
  Its four credential-free GET/OPTIONS requests passed against the live site:
  enabled atomic/recovery capabilities, receipt 401/no-store, exact frontend
  CORS/headers/GET and unrelated-origin denial. No live records were written.
  URL validation, no redirects, bounded timeouts, sanitized failures and no
  retries limit its scope. It explicitly does not verify authenticated recovery.
  All 425 frontend checks (including 25 verifier checks) and the production build
  passed. Backend application code/schema/settings were not changed.
  The user separately approved one "Reply Recovery Test" synthetic appointment
  and exactly one test clinic reply with read-only verification, preserving all
  accounts and records, including the test record. Browser sign-in is required:
  the existing session was signed out. Do not retrieve credentials, create a
  second test record/reply, delete test data or claim hosted recovery tested
  without execution evidence. That preparation checkpoint was subsequently
  followed by the approved persistence test recorded above; it is not full hosted
  receipt/lost-response recovery evidence. See `CLINIC_REPLY_RECOVERY.md`.

- On 2026-10-05, the user explicitly approved enabling reply recovery only,
  excluding live test replies. Only `CLINIC_REPLY_IDEMPOTENCY_ENABLED=true` was
  added to the approved Render service; existing variables/secrets were left
  untouched. Environment deployment `dep-db1rrou0tbcc73c6sc50` reports Deploy
  succeeded/Live on source `836d2aed`, with enabled 15-table startup preflight
  passed. Read-only public health returned HTTP 200 with atomic replies true and
  recovery true. Unauthenticated receipt GET returned 401 with no-store; CORS
  OPTIONS returned 200 and permits the live frontend plus Authorization and
  Idempotency-Key. No appointments, messages or accounts were created, edited or
  deleted for activation/testing. This confirms enabled startup and public
  boundaries, NOT authenticated hosted receipt recovery. Next: obtain focused
  approval for one explicitly identified synthetic hosted reply workflow; do not
  send live test replies or remove test accounts without that scope. Preserve
  uncertain-write locks and the manual review fallback. Rollback is documented
  in `CLINIC_REPLY_RECOVERY.md`.

- On 2026-10-05, reply recovery activation readiness gained an explicit
  `schema_preflight.py --require-clinic-reply-receipts` read-only option. It
  requires reply table/RLS/PK/privileges without enabling the feature. 351 backend
  and 400 frontend checks, build and 33 isolated PostgreSQL checks pass. The new
  rollback test proves disabled keyed POST/GET do not change saved replies;
  deliberate legacy replies still work; re-enabled lookup/replay preserves the
  original receipt without overwriting a later summary or duplicating records.
  The synthetic cluster was stopped and removed. A guarded local live-preflight
  attempt stopped before connecting because the configured target did not match.
  Signed-in live SQL catalog checks instead verified all 15 expected tables and
  columns/RLS, exact active booking index, reply PK/backend privileges/browser
  denial and zero reply receipt rows. This is not hosted execution of the enabled
  Python preflight. Public health still advertises reply recovery false. No flags,
  accounts, appointments or messages were changed. Rollback instructions are in
  `CLINIC_REPLY_RECOVERY.md`. Subsequent approved live activation is recorded
  above; authenticated hosted reply testing remains separate and unverified.
  Readiness commit `836d2aed` is pushed. Render deployment
  `dep-db1rpbdg1s2s73a1etq0` reports Deploy succeeded/Live with that source commit;
  startup logs confirm the normal 14-table schema preflight passed. Read-only
  public health after deployment returned HTTP 200, atomic replies true and
  recovery false at that checkpoint. The subsequent approval was for activation
  only, excluding synthetic hosted reply writes.

- On 2026-10-05, the approved empty clinic-reply receipt table was installed in
  live Supabase project `mycdrjyxvypmkvnljmlc` (OrthoGuide/main Production).
  Read-only verification returned zero rows, RLS enabled, no browser policies,
  no public/anon/authenticated privileges, explicit backend CRUD privileges,
  valid primary key, two SET NULL foreign keys, two hash checks, expiry index
  and all seven expected columns. Existing accounts, appointments and messages
  were not changed. Recovery remains disabled: public health returned HTTP 200,
  `clinic_reply_atomic: true`, `clinic_reply_retry_enabled: false`.
  UI commit `0ca70df3` is pushed; Vercel deployment
  `2F16YbLbFoS7GFxtWybtzaGTEJTw` is Ready and assigned the live alias. Public
  `ClinicAdmin-BwAyUCrl.js` and `appointmentService-Dy3DCsKt.js` contain Check
  reply, capability gating and the read-only receipt endpoint. See
  `CLINIC_REPLY_RECOVERY.md`. Next: controlled activation checks and approval for
  enabling recovery and a narrowly scoped hosted synthetic reply test. This
  table-preparation approval did not authorize activation or live reply writes.
  Hosted authenticated recovery and actual screen readers remain unverified.

- On 2026-10-05, the capability-gated staff Check reply UI was implemented.
  Backend health must advertise boolean true before a reply gets a staff-bound
  key; disabled/unavailable capability retains the existing unkeyed flow.
  Keys and expected staff/appointment IDs stay in memory only. The existing
  storage marker contains no record details, credentials or raw keys. Sign-out
  invalidates context and old-session completions, even after returning to the
  same account. Check reply performs an explicit read-only GET with no message
  body; only a matching saved receipt resolves the exact uncertain operation.
  Missing, malformed, denied, expired and processing results remain locked.
  Valid recovery clears unsent drafts without resending. All 400 frontend checks
  and build pass; synthetic desktop/320px browser checks cover duplicate reply/
  lookup clicks, section changes, missing then saved receipts, cleared drafts
  and reload/manual fallback without horizontal overflow. No live records,
  accounts, schema or flags were changed during these implementation tests.
  The subsequent approved table setup and UI deployment are recorded above.
  Live recovery remains disabled; hosted authenticated recovery and actual
  screen readers remain unverified. See `CLINIC_REPLY_RECOVERY.md`.

- On 2026-10-05, the server-backed clinic reply recovery foundation was added
  behind `CLINIC_REPLY_IDEMPOTENCY_ENABLED` (default false). Staff-bound,
  short-lived hashed receipts commit atomically with replies; identical keyed
  replays do not duplicate messages or overwrite later summaries. Read-only
  receipt lookup rechecks current doctor access, has no-store headers and a
  bounded rate limit. Deleted links reject recovery rather than recreate replies.
  At that foundation checkpoint the additive migration was not yet applied
  live and no flag was enabled. Subsequent table preparation is recorded above;
  the disabled live UI still uses its existing unkeyed atomic reply flow.
  All 347 backend and 359 frontend checks, 32 disposable PostgreSQL checks and
  production build pass. Disabled compatibility also passes with no receipt
  table. No live accounts/appointments/messages were changed for these tests.
  See `CLINIC_REPLY_RECOVERY.md`. Next: capability-gated staff "Check reply" UI,
  protected database setup and activation verification, with no automatic resend.
  Hosted authenticated reply recovery remains unverified.
  Backend commit `b57be6fa` is pushed; Render deployment
  `dep-db1qrulg1s2s73a00tg0` reports Deploy succeeded/Live with that exact source
  commit. A read-only public health check returned HTTP 200 with
  `clinic_reply_atomic: true` and `clinic_reply_retry_enabled: false`.

- On 2026-10-05, clinic replies became one atomic API operation. The existing
  POST `/api/clinic-messages` locks the active appointment and commits the
  conversation message, latest reply summary and content-free audit together.
  Assigned-doctor access is rechecked after lock waits; simultaneous doctor
  replies avoid share-lock upgrade deadlocks. Patient messages remain separate
  from the clinic summary. The UI sends one POST with no preliminary PATCH or
  copied patient name/phone; the success checker now uses the actual endpoint
  name. Uncertain response protection still blocks resends. All 333 backend and
  359 frontend checks, 22 disposable PostgreSQL checks and build pass. Real DB
  tests cover summary/audit/deferred-commit rollback, concurrent replies and a
  competing archive/reassignment. Synthetic browser tests confirm one request
  on double-click, timestamped message, draft clearing and unlocked controls.
  No live appointment/account/role, schema, flag or clinical packet changed.
  See `CLINIC_REPLY_CHECKS.md`. Backend commit `68521bc2` is pushed; Render
  deployment `dep-db1pmiivcj2c73ah66v0` is Live, and a read-only public health
  check returned HTTP 200 with `clinic_reply_atomic: true`. Frontend application
  commit `54dd91e6` is pushed; Vercel `FUG1FxNryABB84DpEG4oTS9fRUAR` is Ready
  and assigned the live alias. Public `ClinicAdmin-CbUpci6t.js` and
  `appointmentService-D2P9lP1G.js` confirm the one-request flow and corrected
  endpoint success check. Synthetic HTTP 503 testing confirms cross-section
  locking and manual recovery clears drafts without a resend. Desktop/320px
  phone checks have no horizontal overflow. Temporary test tabs, viewport
  overrides and local servers were closed.
  This is not server idempotency; repeated deliberate POSTs can still duplicate
  messages. Next: server-backed reply receipts and safe lost-confirmation
  recovery. Hosted authenticated reply writes remain unverified.

- On 2026-10-05, uncertain staff writes gained tab-session recovery protection.
  Only a literal pending marker is persisted before dispatch, never record IDs,
  payloads, account details or credentials. Lost/malformed responses, HTTP 408
  and 5xx lock subsequent staff writes across section changes and same-tab reloads;
  parsed explicit 4xx rejections and valid existing success envelopes release it.
  Reads remain available for review. Staff must check the result with the clinic,
  tick acknowledgement and type CHECKED to clear unsent drafts; recovery makes
  no write/retry. Storage failure is fail-closed. Dialog confirmations and each
  mutation button honor the lock. The bilingual privacy notice describes the
  marker. All 353 frontend checks and build pass. Synthetic browser checks cover
  cross-section/reload locking, typed/checkbox confirmation, draft clearing,
  rejection unlock and 320/390/1280px layouts without horizontal overflow.
  No live records/accounts, roles, schema, backend, flags or clinical packets
  changed. See `STAFF_UI_CHECKS.md`. This is not server idempotency, a durable
  cross-browser lock, or machine-verified completion. Hosted authenticated writes,
  actual screen readers and independent clinical review remain unverified.
  Application commit `a7fa87e7` is pushed; Vercel deployment
  `D5yetxKFwMUmQnqm44eXWqFPiXLk` was Ready and assigned the live alias.
  Read-only public bundle checks confirm `ClinicAdmin-DUM48uoo.js` contains the
  warning/typed acknowledgement/draft clearing and `appointmentService-B835GjFT.js`
  contains the recovery marker and unconfirmed-result handling. Temporary test
  tabs/viewport overrides and loopback test servers were closed.
  Next: make clinic replies one atomic API operation; currently the reply summary
  and conversation message require two separate writes and can partially succeed.

- On 2026-10-05, staff forms gained a synchronous, memory-only mutation gate
  owned by the parent workspace. It blocks repeated clicks before React renders
  and stays locked through write/refresh and section changes. A native disabled
  fieldset locks record editing, patient selection, registration and pagination;
  navigation and scrolling remain available, with a visible pending status.
  Patient write results stop resetting forms after unmount. Staff approval/access,
  patient profile/encounter/amendment/document, doctor/shift, appointment/reply,
  archive/restore and confirmation actions share the guard. All 299 frontend
  checks and build pass. Read-only synthetic browser checks verify one request
  per double-click, blocked cross-section writes, A -> B -> A safety, unlocking
  after rejection and 320/390/1280px layouts. No live records/accounts, roles,
  schema, backend, flags or clinical packets changed. See `STAFF_UI_CHECKS.md`.
  This is not server idempotency and does not cover reloads, multiple browsers
  or ambiguous completed writes. Next: uncertain staff-save responses and safe
  recovery before allowing another create/reply. Successful hosted writes,
  actual screen readers and independent clinical review remain unverified.
  Application commit `f1332bf2` is pushed; Vercel deployment
  `EpEd3YWn31uUtN2zKDEmTkmBLdQS` was Ready/current on the live alias. Public
  bundle `ClinicAdmin-BfG2bblE.js` contains the shared gate subscription, native
  fieldset lock and pending status. No authenticated production write was tested.

- On 2026-10-05, delayed staff action feedback and patient focus were hardened.
  A per-visit/session scope guards both notice setters, post-action updates and
  workspace loads, including section A -> B -> A. Child staff loads use request
  generations and stop refreshing after unmount. The original server operation
  is not cancelled or retried. Section navigation resets scroll/focus to the
  workspace region; explicit patient selection focuses/scrolls the detail heading,
  routine reloads do not request focus, and cancelling registration restores its
  trigger. All 291 frontend checks and build pass. Read-only fixture browser checks
  use 2.5-second rejected mutations for Staff, Appointments and Doctors, confirming
  no late notices on return while current-view errors still work. Profile focus
  checks cover 320x568, 390x844 and 1280x800. No live accounts, roles, records,
  flags, schema, backend or clinical packets changed. See `STAFF_UI_CHECKS.md`.
  Next: staff-form duplicate-click guards and safe in-flight patient selection.
  Hosted successful writes, actual screen readers and independent review remain
  unverified.
  Application commit `620bb8fc` is pushed; Vercel deployment
  `6MLbKGa4PWBcWVtiZnFAaF3RkRYQ` was Ready/current on the live alias. Public
  bundle `ClinicAdmin-B7L1MCmw.js` contains the scope guard and focus/scroll paths.

- On 2026-10-05, populated synthetic staff mobile screens were audited. The active
  navigation link is now revealed after route/viewport changes; Staff controls
  stack on phones while retaining table semantics and desktop layout. Appointment
  filter/refresh/doctor/date/time controls are labelled. Workspace feedback has
  alert/status roles and remains visible in a single sticky group while scrolling.
  The loopback fixture now includes pending/approved bookings, long timestamped
  messages, patient profiles, pending staff, archives and feedback aggregates;
  all record writes still return 405. All 284 frontend checks and build pass.
  Browser checks cover 320x568, 390x844 and 1280x800 with no document overflow on
  inspected screens. No live accounts, roles, records, flags, backend or clinical
  packets changed. See `STAFF_UI_CHECKS.md`. Next: delayed-action feedback races
  and keyboard focus after staff navigation/profile selection. Actual screen
  readers, hosted authenticated verification and independent review remain open.
  Application commit `35165874` is pushed; Vercel production deployment
  `36QN4D2NzBxDCPRCjYNRBhZze3mU` was Ready. Public bundle checks confirm the
  table, feedback, accessible labels and navigation reveal/resize listener.

- On 2026-10-05, the manual original-request booking retry was implemented and
  verified locally. The original JSON payload/key/File selections stay only in
  memory; an uncertain result locks editing and fresh submissions. Manual retry
  reuses that snapshot, never automatically posts or generates a new key. Any
  failed retry remains uncertain; terminal/expired keys and reload require clinic
  confirmation. Success restores focus to the private access-code panel and
  uploads only the original files after confirmation. All 280 frontend checks,
  323 backend tests, build and 17 isolated PostgreSQL checks pass. Loopback/browser
  checks verify one saved booking after lost confirmation, reload locking and
  320/1280px layouts. No live writes, accounts, roles, flags or clinician packets
  were changed. Application commit `70ea9296` was pushed; Vercel deployment
  `7kBLC7SHjw8GRt1NuTcUm1hn1Npm` was Ready/current on the live alias. Public
  bundle checks verify retry/snapshot/form lock, key header and the enabled flag;
  API health returns 200 and the live booking form loaded read-only after warm-up.
  See `BOOKING_RETRY_CHECKS.md`; hosted replay, actual screen readers and
  independent clinical review remain open. Next: audit remaining staff mobile
  screens/status feedback using synthetic data. No live booking was submitted.

- On 2026-10-05, retention cleanup was audited and hardened locally. Super admins
  review aggregate counts and type CLEANUP before mutation; other staff cannot
  access the preview or cleanup. Signed snapshots reject changed records, batches
  are bounded to 100 closed bookings/1,000 feedback rows, and only previewed child
  rows are removed. Previous-doctor names and archive reasons are now redacted.
  Patient profiles, clinical records, audit history/backups and their links remain;
  this is not anonymization. Failed/uncertain responses require a fresh preview.
  264 frontend checks, 323 backend tests, the build and 17 isolated PostgreSQL
  checks pass. Local browser checks verify typed confirmation, rejected writes,
  focus restoration and 320px scrolling. No live cleanup/account change occurred.
  See `RETENTION_CLEANUP_CHECKS.md` for scope and storage/SQL transaction limits.
  Application commit `fc561a0f` is pushed and deployed: Vercel
  `58MSku1jzd8iyS5qP9sNccQxZhka` Ready/current on the production alias; Render
  `dep-db1ga3g473hc7392ovb0` Live with all 14 table/RLS/booking-index startup
  checks passing. The revised public notice was verified read-only. Hosted
  authenticated cleanup remains intentionally untested. Next: same-request booking retry UX;
  clinic policy approval and independent clinical review remain open.

- On 2026-10-05, both IT expert recommendations were implemented locally.
  Privacy & Data now has shared English/Filipino content in a public page and
  in-place chat/booking dialog: collection, processing, providers, access,
  device storage, optional feedback, retention limits and privacy choices.
  Consent version is 2026-10-05; old chat consent requires fresh review, and
  Stop chat clears consent/draft/context and invalidates late responses.
  Preferred Time was checked through an opt-in memory-only synthetic booking,
  lookup and cross-doctor reschedule. Reschedule prevents repeated pending saves
  and refreshes slot availability after success. All 259 frontend tests, 310
  backend regression tests and the build pass; phone/desktop browser checks pass.
  No production records/accounts or deployment flags were changed. See
  `PRIVACY_NOTICE_CHECKS.md` and `BOOKING_UX_CHECKS.md`. Application commit
  `6be3d117` deployed: Vercel `46e1Crz6ozeVsFWPZE8mFN8LU4kp` was Ready/current
  on the live alias; Render `dep-db1for6q1p3s73f9bso0` became Live with all 14
  required tables/RLS/booking-index preflight checks passing. The live bilingual
  notice and chat entry point were verified read-only. A follow-up centers the
  native dialog explicitly against the global CSS reset; local 1280px geometry
  confirms exact centering. No live booking/reschedule write was performed.
  Clinic policy/privacy-contact confirmation, actual screen readers and hosted
  write verification remain open. Cleanup has incomplete demographic/linked-record
  coverage; the notice discloses that rather than promising full anonymization.
  Next: audit retention-cleanup coverage locally, without running live cleanup;
  then resume the same-request booking retry UX and independent clinical review.
- On 2026-10-05, doctor scheduling and preferred-time selection were simplified.
  Staff enter doctor/date/start/end without a free-text label, with local
  minimum-duration validation and feedback next to the shift form. Booking and
  rescheduling use one shared native radio time picker; a choice selects the
  exact doctor/shift/date/time. Unavailable/booked/elapsed choices are excluded,
  with the patient's existing time retained only for its own reschedule shift.
  Date clearing cannot mix different days. The clock refreshes every 30 seconds
  without changing an in-flight/uncertain booking. All 250 frontend tests and the
  build pass. Synthetic loopback browser checks cover selection, keyboard focus,
  Back/date changes, rescheduling, inline shift errors and 390/1280px layouts.
  The fixture rejects record writes; no production accounts/records, backend,
  schema, clinical packets, or deployment flags were changed. See
  `BOOKING_UX_CHECKS.md` and `STAFF_UI_CHECKS.md` for evidence and limits.
  The prior scroll-fix deployment `FR4zuAwx3fVgc9u9nrBiJ9Ak8Zo1` was Ready on
  the production alias, with global flex-shell CSS verified in live assets.
  Scheduling deployment `HSUbdbz4e5tRvpNPUYTUmymrowQJ` was Ready on the production
  alias and live time choices were verified read-only. Real screen-reader testing, hosted write
  verification, and independent clinical review remain open.
- On 2026-10-05, the reported staff-page scroll failure was reproduced on a
  direct Doctors URL with synthetic records: the shared `.page` flex shell
  existed only in a lazy patient stylesheet. It now lives in global `App.css`.
  Staff content scrolls to its last control with wheel/keyboard; the sidebar
  scrolls in short desktop windows without hiding navigation labels. Doctors
  DOM/visual order now agrees, cramped cards adapt to width, and phone fields
  no longer overflow. Shift actions are explicit and save-time controls/empty
  doctor-candidate states are guarded. All 244 frontend tests and the build pass.
  Local browser measurements/screenshots cover desktop, short laptop, tablet,
  and 320/390px phones. A loopback fixture rejects all record changes. No live
  account/record or backend authorization logic changed. See `STAFF_UI_CHECKS.md`.
  Authenticated live verification remains open because the connected session
  was signed out. Next: verify deployment, then resume the same-request booking
  retry control; actual screen-reader testing and clinical review remain open.
- On 2026-10-04, production booking idempotency was activated backend-first,
  frontend-second after the isolated PostgreSQL checks. A live read-only
  receipt metadata query passed eight readiness/permission checks with zero
  receipts before activation. Render deployment `dep-db12das9v7es73dk3rr0`
  from `595bc9bc` is Live and its startup passed all 14 required tables/RLS
  and booking indexes. Vercel production-only Config flag was saved and fresh
  rebuild `GYUvoKE3yhTQL8LWHSwZ1QUnFF59` is Ready on the live alias. Public
  assets confirm the enabled flag, in-memory key factory, and request header;
  API health/CORS and booking form loading pass. Source defaults and preview/
  local settings remain off, and the existing pepper was not changed.
  No production booking POST, record/account modification, or hosted replay/
  concurrency test was performed. Earlier default-off entries below describe
  historical checkpoints, not the current production flags.
  See `BOOKING_IDEMPOTENCY.md` for deployment IDs, evidence, and limitations.
  Next: same-request retry UX retaining the original key/payload only in memory,
  tested with local fault fixtures; then a separately approved hosted synthetic
  workflow. Real screen-reader testing and independent clinical review remain.
- On 2026-10-04, isolated PostgreSQL 17.11 verification passes nine real
  booking-transaction checks plus three runner-safety checks. The new
  `backend/booking_postgres_checks.py` starts its own loopback-only, SCRAM-
  protected disposable cluster; it accepts no external database URL and applies
  the repository migrations. Real Flask endpoint transactions prove same-key
  overlap/replay, different-key slot exclusion with rollback, changed-payload
  rejection, deleted/archived/anonymized replay denial, receipt-trigger rollback,
  expiry cleanup, flag-enabled schema readiness, and browser-role receipt denial.
  The full 310-test backend unit suite was rerun and passes. The test server
  stopped and synthetic cluster was removed. No live account,
  appointment, or feature flag changed; portable runtime binaries are outside Git.
  Supabase Auth/Storage and hosted behavior are not covered. The local backend
  has no database URL; hosted readiness must not be inferred from this local run.
  See `BOOKING_IDEMPOTENCY.md` for the exact command and limitations.
  Next: hosted backend readiness, coordinated backend/frontend activation, and
  deployment verification. Same-key retry UX, real screen-reader testing, and
  independent clinical review remain open.
- On 2026-10-04, deployed recovery strings/marker were verified in the live
  booking bundle without submitting a production request. Server-side booking
  idempotency is now implemented behind default-off backend/frontend flags.
  Same-key attempts use a transaction lock and protected receipt; replay returns
  the original record/code, changed payloads fail closed, and deleted records
  leave expiring tombstones. All 310 backend tests, 34 booking tests, 182 chat
  tests, 4 accessibility-source checks, and the build pass. A keyed local-only
  fault fixture verified the request header and uncertain-response guard.
  With explicit approval, the additive receipt migration was applied to live
  project `mycdrjyxvypmkvnljmlc`: metadata confirms RLS, no browser-role access,
  backend read/write access, key primary key, SET NULL deletion FK, and zero rows.
  No production bookings/accounts changed; both deployment flags remain off.
  The CLI preflight could not connect. Transaction-double tests are not real
  PostgreSQL concurrency verification. See `BOOKING_IDEMPOTENCY.md`.
  Next: isolated real-PostgreSQL concurrency/readiness verification, then
  coordinated backend/frontend activation and deployment checks. Same-key
  retry UX, actual screen-reader testing, and independent review remain open.
- On 2026-10-04, the prior booking-validation deployment was verified through
  the live past-date error without submitting a production request. The next
  local checkpoint adds booking recovery: slot conflicts refresh public shifts
  and return to Visit details; timeout, network, server, and incomplete-response
  results block blind retries with a focused warning and clinic contact link.
  A non-personal session marker is written before POST, so an in-flight refresh
  retains the guard. Confirming the clinic found no saved request unlocks the
  form, resets consent, and restores step focus. Local browser checks cover a
  slot conflict, actual 30-second timeout, disconnection, incomplete HTTP 200,
  refresh during/after submission, and desktop/mobile warning layouts. The
  opt-in loopback fault fixture never saves records; default mode remains
  read-only. All 31 booking tests, 182 chat tests, 4 accessibility-source checks,
  and the build pass. No production records/accounts, backend code, or frozen
  clinician packets were changed. See `BOOKING_UX_CHECKS.md` for limits.
  Next: verify this recovery deployment and implement server-side booking
  idempotency with transaction/security tests. The client guard is not a
  guarantee across browser sessions or direct API calls. Real screen-reader
  testing and independent clinical review remain open.
- On 2026-10-04, a fresh live chatbot check verified `d191bdd9` behavior:
  Filipino remains selected after an English breathing-warning input and the
  next greeting remains Filipino. Warnings bypass the network; the hosted-style
  greeting also kept the preference. No accounts or production records changed.
  The booking audit reproduced malformed mobile/email values reaching Review.
  Client validation now matches the backend's Philippine mobile/email rules,
  rejects missing full names and invalid/future birth dates, checks visit date
  and time formats, and resets invalid stored visit dates. A loopback-only
  read-only fixture verified the rejection, valid +63 formatting, step/error
  focus, and refresh recovery. Scheduling survives refresh; identity, contact,
  health fields and consent do not. Mobile 390 px and desktop 1280 px review
  layouts have no horizontal overflow. All 27 booking tests, 182 chat tests,
  4 accessibility-source checks, and the build pass. Backend code and frozen
  clinician packets were not changed. No booking request was submitted.
  See `BOOKING_UX_CHECKS.md` for repeatable checks and limits.
  Next: verify the booking update after deployment, then test stale-slot,
  slow-network, and ambiguous submission recovery using local-only fixtures.
  A real screen-reader session and independent clinical review remain open.
- The booking and chatbot checkpoint `29a57bf7` was pushed to `origin/master`
  on 2026-09-26. Check the current branch and remote before new work.
- The chatbot now extracts supplied context, handles corrections and bounded
  negation, asks for missing details, and shares a conversation schema between
  backend and browser fallback. See `CHATBOT.md`.
- The development regression documented in `CHATBOT.md` passes 144 unique
  single-turn inputs and 150 conversations / 250 turns. These are researcher-
  authored tests, not clinical accuracy or proof of diagnosis.
- The 2026-10-03 chatbot keyboard pass keeps the composer enabled during a
  pending reply, preserves the next draft, restores focus on explicit send/reset
  actions, and does not move focus when a reply arrives. The history is keyboard
  scrollable. Separate polite/urgent live regions announce only bot reply text,
  excluding timestamps, feedback controls, and collapsed self-care tips.
  Local browser checks cover Enter/Shift+Enter, quick replies, history scrolling,
  booking-dialog Escape/focus return, Filipino language metadata, emergency
  announcements, and a 390 px layout without horizontal overflow. A temporary
  loopback fixture verified draft preservation, duplicate-submit blocking,
  history focus retention, and discarding a stale reply after Reset; it was
  stopped afterward. This is not hosted Flask or real screen-reader verification.
  The audit also found and fixed chest-pain warning synonyms: "trouble breathing"
  and "short of breath". Shared development cases now pass 144 conversations /
  229 turns; 173 browser-engine tests, 291 backend tests, 23 appointment tests,
  4 accessibility-source tests, and the frontend build pass. The frozen clinician
  packets remain unchanged. The following safety-language pass addresses the
  ordering and denial gaps; live chat-to-booking and screen-reader checks remain.
- The next 2026-10-03 safety-language pass fixes chest/breathing warning order
  and adjacent sentences within a bounded 90-character window in one message.
  English/Filipino explicit chest and breathing denials are removed before warning
  checks. Comma lists need a final conjunction so a later affirmed symptom is
  not hidden. Separate "cannot breathe/walk" and Filipino inability warnings
  remain protected. Six new shared conversations add 21 turns, reaching 150
  conversations / 250 turns; all pass the backend evaluator, and 181 JavaScript
  chat tests, 293 backend tests, 23 appointment tests, 4 accessibility-source
  tests, and the frontend build pass. Local fallback browser checks cover
  English/Filipino denials, reversed warnings, adjacent sentences, and urgent
  announcements without focus loss. Frozen clinician-review packets remain
  unchanged. These are not clinical accuracy or hosted deployment results.
  Next: verify the deployed chatbot checkpoint and the patient-reviewed
  chat-to-booking handoff without creating production test records. Actual
  screen-reader testing and independent clinical review remain open.
- The 2026-10-03 live chatbot/booking check passed synthetic denied-warning
  knee assessment, reversed warning order, Filipino emergency announcements,
  and composer focus retention. The reviewed booking summary carried all six
  edited fields to the live form; Escape focus return, a 390 x 844 dialog, and
  Clear summary passed. No appointment was submitted or account changed.
  No matching shift was available today. Browser storage was inaccessible;
  draft privacy was checked by source/tests, not live storage inspection.
  The check exposed language preference loss after warnings. Both engines now
  preserve only the validated explicit preference on warning/safety resets,
  typed restarts, and greetings, while clearing old assessment details.
  Local browser verification and 182 JavaScript chat tests, 294 backend tests,
  23 appointment tests, 4 accessibility-source tests, the build, and the same
  150 conversations / 250 turns pass. Frozen review packets are unchanged.
  Next: verify this language fix after deployment, then audit booking validation
  and refresh without creating production records. Real screen-reader testing
  and clinical review remain open. See the dated live section in `CHATBOT.md`.
- The disease-classifier holdout result is weak. See `NLP_EVALUATION.md` for
  exact metrics and limits. Do not describe broad routing results as model-only
  performance.
- Two frozen, unlabeled specialist review packets are ready. The blinded
  conversation review and guidance review have not been reported as completed.
  Follow `SPECIALIST_REVIEW_HANDOFF.md`; do not label the holdout while coding.
- Backend checks now scope doctors to their assigned appointments and records;
  clinical writing and staff management have separate role checks. The most
  recent change limits doctor and schedule management to clinic managers and
  retention cleanup to super admins. All 184 backend tests passed on
  2026-09-22, including the new role regression tests.
- A 2026-09-26 synthetic bearer-token API matrix now checks doctor A/B,
  secretary, and clinic-admin roles across direct object IDs, bulk listings,
  management URLs, and forged Auth metadata. See `AUTH_SECURITY_TEST_REPORT.md`.
  The full backend suite passed 193 tests. Live staging role/RLS verification
  remains open because the approved staging project was unreachable; the user
  chose automated tests for now.
- The latest appointment privacy change removed contact details from browser
  persistence and set app-shell routes to `no-store`. The September 22 ZAP scan
  exercised login and chatbot, not every authenticated role workflow. Its
  medium login finding was on a Supabase-managed preflight response; that scan
  alone does not establish a clinic API vulnerability.
- The booking flow and chat-to-booking path received recent improvements, but
  the remaining UX and concurrency items below have not been marked complete.
- On 2026-09-26, the patient-reviewed chat-to-booking flow gained a
  symptom-specific complaint, centered review dialog, narrow-screen upload
  progress, and a saved-request confirmation that survives a later schedule or
  appointment-list refresh failure. Both chat engines now recognize common
  spoken English day counts. Local checks passed: 161 chat tests, 14 appointment
  tests, 194 backend tests, production frontend build, and synthetic browser
  flows at 320/390 px mobile and 1280 px desktop. Browser APIs were mocked;
  this is not a live booking or clinical-accuracy result.
- The next local booking audit cleared queued HMO card files when payment
  changes to self-pay, excludes hidden HMO files from review/submission, and
  rejects HMO-card uploads to self-pay appointments in the backend. Lost-code
  guidance now routes patients to clinic contact information; the private code
  is not recoverable from its server-side hash. Local checks passed: 15
  appointment tests, 195 backend tests, production frontend build, and mocked
  booking flows at 320/390/1280 px. These changes are not yet live-verified.
- The next booking/chat accessibility pass strengthened keyboard focus rings,
  moved booking validation errors into view, restored focus to the chat booking
  trigger after its dialog closes, and darkened chat/header text backgrounds.
  Browser checks passed at 320/390/1280 px for error focus and user-message
  contrast (5.77:1), and at 390/1280 px for dialog focus return. The frontend
  build, 161 chat tests, and 15 appointment tests passed. APIs were mocked;
  live behavior and a full accessibility audit remain open.
- Schedule edits and archival now lock the shift before checking active bookings.
  A booked shift cannot change doctor, date, or hours; saving a duplicate shift
  cannot shorten its booked hours. Availability and label changes remain allowed.
  Ten focused synthetic tests and the full 205-test backend suite passed. The
  database's active-slot unique index and concurrent live bookings still need
  verification in a non-production environment.
- The read-only schema preflight now checks that `uq_active_appointment_slot` is
  unique on doctor/date/time and covers all three active statuses. All 208
  backend tests passed. The approved staging project's public hostname still
  does not resolve, so no live index or two-client booking test was completed.
  Verify the index in the deployment database before pushing this stricter
  startup check; a missing index will prevent the API from starting.
- Rescheduling now preserves the existing time when an update names only its
  current shift. An unavailable shift cannot be used to move the appointment
  to another time or reopen a closed request; unchanged active bookings remain
  valid. A no-op patient update no longer resets an approved request to pending.
  Eight synthetic route tests pass, and the full backend suite passes 216 tests.
  Staging connectivity remains unavailable, so live race behavior is unverified.
- The clinic calendar now requests its selected month from the API and follows
  paged results instead of showing only the first 100 appointments globally.
  The month query remains staff-only and doctor-scoped. Five synthetic API
  tests passed. Staging still fails its connection preflight; the calendar has
  not been verified against live clinic data.
- Requests and Appointments now load 20 records per page from the API, with
  messages and signed documents restricted to that page. The staff views remain
  role-scoped, and page changes and sign-out invalidate stale loads. Five
  synthetic pagination tests, 17 appointment frontend tests, the production
  frontend build, and the full 226-test backend suite passed. This is a local
  verification only; live data, concurrent changes, and the deployment schema
  preflight still need checking before release.
- Archive now pages patients, appointments, doctors, availability, and staff
  independently, retaining the existing clinic-manager and super-admin role
  boundaries. Patient Records already had 20-row paging; its name ordering is
  now stable, and newer search/profile requests supersede older responses.
  Synthetic archive tests and the full 255-test backend suite, 17 appointment
  frontend tests, and production frontend build pass locally. The archive UI
  has not been exercised against a live clinic database. These changes are not
  pushed; verify the active-slot index required by schema preflight first.
- On 2026-09-27, the user confirmed the approved staging project is paused and
  chose not to use staging. The local backend has no database URL. The direct-
  API role matrix now includes paged archive and appointment routes; all 10
  matrix tests and the full 256-test backend suite pass. No live RLS, role, or
  booking-index check was performed. `DEPLOYMENT.md` has the read-only SQL to
  inspect the deployment index before pushing the stricter startup preflight.
- The clinic calendar now builds its day timeline from selected-month doctor
  shifts instead of fixed 8 AM-6 PM hours. It keeps booked appointments visible
  outside current shifts, and its month-schedule API is staff-only and scoped
  to the assigned doctor. Eight focused calendar API tests, 20 appointment
  frontend tests, a production frontend build, and the full 259-test backend
  suite passed locally. A live clinic-data/UI check is still outstanding.
- The calendar now has a doctor filter and direct date picker. Filtering uses
  only the role-scoped month data already returned by the API, and applies to
  both month appointment counts and the selected-day shift timeline. A chosen
  doctor stays selected across month changes. All 21 appointment frontend tests
  and the production frontend build passed locally. Authenticated live UI and
  actual clinic-data behavior remain unverified; nothing was pushed.
- The release-gate follow-up added a read-only duplicate-slot query to
  `DEPLOYMENT.md` and synthetic direct-API checks for forged doctor calendar
  filters and unlinked doctors. All 261 backend tests passed locally. The
  active-slot predicate check now also rejects indexes that include any status
  outside `pending`, `approved`, and `confirmed`. All 21 appointment frontend
  tests and the production frontend build pass after this review. The
  production index was initially not inspectable from the checkout because it
  has no configured database URL or SQL client.
- On 2026-09-27, the production index was verified through the signed-in
  Supabase SQL editor using the documented read-only query. It returned one row
  with `is_unique`, `is_valid`, and `is_ready` all true; key columns exactly
  `doctor_id`, `preferred_date`, `preferred_time`; and a predicate containing
  only `pending`, `approved`, and `confirmed`. The stricter startup-preflight
  release gate is therefore cleared. Supabase also reported informational
  missing foreign-key indexes on several relations; treat those as measured
  performance follow-ups, not blockers, and review them before any database
  migration.
- Patient appointment cards now show an in-app reminder for approved or
  confirmed visits occurring within seven days. Patients can download a
  privacy-conscious calendar event with 24-hour and 1-hour device alerts; the
  event includes clinic logistics and doctor name but excludes the complaint
  and symptom details. All 23 appointment frontend tests and the production
  build pass. This is not server-sent email or SMS and should not be described
  as an automatic clinic notification.
- The patient appointment lookup now gives its contact number and private
  access-code inputs accessible names, provides a show/hide code button that
  remains masked by default, and labels rescheduling, conversation, and
  icon-only send controls for assistive technology. The conversation is exposed
  as a polite live log, and schedule choices report their selected state. All
  23 appointment frontend tests, the production build, and `git diff --check`
  pass. Browser automation could not start on this machine, so keyboard and
  screen-reader behavior still needs a real-browser check before release.
- Appointment lookup and patient messaging now expose an immediate busy state
  and disable duplicate submissions while a request is running. Lookup commits
  only the newest response, so an older slow request cannot replace a newer
  appointment list. Message drafts are cleared only when unchanged after send,
  and a successful send is reported separately if the follow-up conversation
  refresh fails. All 23 appointment frontend tests, the production build, and
  `git diff --check` pass; slow-network behavior still needs a real-browser and
  live-API check.
- Patient and staff pages now load as route-level chunks while the shared app
  shell and navigation stay visible behind an accessible loading state. The
  production entry JavaScript fell from about 565 kB to 190 kB before gzip;
  the largest deferred route is Map at about 163 kB. All 161 chat tests, 23
  appointment tests, 5 admin-session tests, 5 security-config tests, the
  production build, and `git diff --check` pass. The service worker caches a
  route chunk after first use; a route never opened on that installation still
  requires network access the first time.
- The React crash fallback no longer relies on inline style attributes that the
  production CSP blocks. It now uses app stylesheet classes, an alert landmark,
  readable diagnostic overflow, visible keyboard focus, and a clear reload
  action. All 5 security-config tests, the production build, and
  `git diff --check` pass.
- A 2026-09-27 isolated Brave/CDP smoke test exercised the deployed public
  site at 1440x900 and 390x844. Home, Chat, Appointments, Map, and Staff Access
  rendered without app errors, console errors, failed requests, or page-level
  overflow. The staff-login password eye switched text/password correctly. A
  consented, non-identifying live Chat UI turn (`Masakit ang kanang tuhod ko.`)
  recognized the right knee, retained Filipino, and asked for severity without
  diagnosing. Anonymous patient, staff, staff-request, and archived-appointment
  API reads were rejected. This was a public smoke test, not authenticated role
  or clinical-accuracy evidence.
- The same live check found no future available schedules as of 2026-09-27, so
  the deployed booking form cannot offer a time until authorized staff create
  a future shift. The live deployment still has the older public schedule
  behavior; the pending local month-calendar endpoint is staff-only but is not
  deployed. The pending local UI rendered all five routes at desktop/mobile
  without overflow or React errors, and its appointment access-code eye toggled
  correctly. Local API calls were unavailable because no local backend/database
  is configured.
- Release commit `426365b1` was pushed to `origin/master` and deployed on
  2026-09-27 after the production index check passed. Render remained healthy
  and the new startup preflight completed; anonymous month-calendar access now
  returns 401. A signed-in super-admin read-only sweep returned 200 for paged
  requests, appointments, month appointments, month schedules, patients, and
  every archive category. No records or accounts were changed.
- A fresh post-deploy frontend tab loaded entry asset `index-BBlZZ86Y.js` and
  passed Home, Chat, Appointments, Map, and Staff Access at 1440x900 and 390x844
  with correct headings, no app error boundary, and no document overflow. The
  new appointment access-code eye switched password/text/password with matching
  accessible labels. After refreshing to the newest deployed asset
  `index-CUTlAMBK.js` and signing in again, a read-only super-admin walkthrough
  passed Calendar, Requests, Appointments, Patient Records, Doctors, Staff,
  Chatbot Insights, and Archive at 1440x900 and 390x844. Every section retained
  the authenticated session and expected heading, with no page-level overflow,
  failed request, console error, runtime exception, or app error boundary. No
  state-changing control was used and no record or account was changed.
- A fresh private browser context then exercised Home, Chat, Appointments, Map,
  and Staff Access at 390x844 with the browser cache disabled, the service
  worker bypassed, and a simulated cellular 3G profile (400 ms latency, 500
  Kbit/s download, 250 Kbit/s upload). Expected route content appeared in about
  3.5-5.8 seconds. All five routes had no page-level overflow, failed request,
  console error, runtime exception, or app error boundary. This is a measured
  navigation smoke test under one throttling profile, not a general guarantee
  for every device or network.
- A follow-up accessibility-tree audit found decorative Lucide SVGs exposed as
  unnamed images even though buttons, links, and form controls were named. The
  frontend now marks those icons `aria-hidden` while preserving the surrounding
  accessible names. A new source regression rejects future Lucide icons without
  `aria-hidden` or an explicit `aria-label`. The local production preview passed
  Home, Chat, Appointments, Map, and Staff Access at 390x844 with zero unnamed
  interactive controls, zero exposed unnamed SVG images, no page-level
  overflow, and no app error boundary. All 161 chat tests, 23 appointment tests,
  6 insights tests, 5 admin-session tests, 5 security-config tests, the new
  accessibility test, the production build, and `git diff --check` pass. Commit
  `31e51edd` deployed to production, and a fresh cache-disabled production
  accessibility-tree check repeated the five routes with zero unnamed controls
  or SVG images, no overflow or app error, and no failed request, console error,
  or runtime exception.
- An automated real-Tab traversal then checked 12 focus steps per public route
  at 390 px. Standard links, buttons, selects, inputs, and textareas retained
  meaningful accessible names and visible focus styling. Chrome exposed the
  Leaflet map container with a long inherited name and the clinic marker only
  as `Marker`, so the local follow-up explicitly names the map region and both
  clinic/user markers. The rebuilt preview exposes `AIC Health Hub San Pablo
  location map` and `AIC Health Hub San Pablo City location` in Chrome's
  accessibility tree. Both accessibility source tests and the production build
  pass. Commit `6df4dd30` deployed to production; a fresh cache-disabled check
  confirmed both names on the live map with no failed request, runtime error,
  app error boundary, or page-level overflow.
- Staff password sign-in now goes through a backend endpoint with generic
  credential errors and supplementary failure throttling: five failed attempts
  per normalized email/client and 20 failed attempts per client IP in ten
  minutes. The sixth account attempt returns `429` with `Retry-After`; the UI
  disables sign-in and displays a countdown, while a successful sign-in clears
  that account/client bucket. Supabase Auth keeps its own provider-side abuse
  controls; the app limiter is process-local defense in depth, not a replacement
  for provider controls. Workspace success notices now clear immediately on
  section changes and automatically after five seconds. All 267 backend tests,
  161 chat tests, 23 appointment tests, 6 insights tests, 8 admin-session tests,
  5 security-config tests, 2 accessibility tests, the production frontend build,
  and `git diff --check` pass locally. Commit `3fffbb03` deployed to production.
  A reserved nonexistent email returned five generic `401` responses followed
  by `429` with a 597-second `Retry-After`; the deployed UI then displayed the
  generic warning and a disabled `Try again in 8:36` countdown. No real account,
  credential, or clinic record was used or changed. Notice clearing remains
  locally tested and should be observed during the next legitimate staff edit.
- The synthetic direct bearer-token matrix now covers cross-doctor private
  upload authorization plus staff decline, archive, and restore boundaries.
  Its 12 matrix tests and five read-only-probe safety tests pass; the complete
  backend suite passes 273 tests. `backend/live_readonly_access_probe.py`
  provides an interactive production check that keeps credentials/tokens out
  of output, calls no application mutation routes, rejects service-role keys,
  and skips cross-doctor checks instead of creating fixtures when safe target
  records do not exist.
- On 2026-09-29, that probe ran against two existing production doctor
  accounts and passed 62 read-only checks with no record changes. Both accounts
  resolved authoritatively as doctors; application role boundaries passed;
  cross-doctor conversation, appointment-document, and patient reads returned
  404 in both directions; and direct Supabase REST/Storage access exposed no
  rows through either doctor token. The probe was corrected to use `select=*`
  because staff tables use `user_id` instead of `id`; its five safety tests
  pass. Live secretary, clinic-admin, and super-admin runs remain open.
- The 2026-09-30 review tightened direct-access evidence: the earlier probe
  accepted invalid-token, missing-resource, and malformed-request errors as
  successful RLS denials. Its 28 direct Supabase results need a stricter rerun;
  the 34 application role and cross-doctor checks remain valid. The probe now
  verifies each token through Supabase Auth before testing tables, accepts only
  empty successful reads or recognized permission-denial responses, and rejects
  privileged legacy JWT keys even without a configured service-role variable.
  Twelve probe tests and the 12-test authorization matrix pass. The full backend
  suite passes 280 tests on 2026-10-03 with temporary-file access.
- On 2026-10-03, the stricter production rerun passed 64 read-only checks:
  28 application role checks, 6 cross-doctor reads, 2 verified Supabase Auth
  sessions, 26 direct table reads, and 2 private Storage listings. This replaces
  the provisional doctor direct-access evidence. The initial attempt timed out;
  a public API health check returned 200 before one successful controlled rerun.
  All accounts and clinic records were preserved. Live secretary, clinic-admin,
  and super-admin direct checks and production write paths remain unverified.
- A production super-admin session passed a read-only browser walkthrough on
  2026-09-30 across Calendar, Requests, Appointments, Patient Records, Doctors,
  Staff, Chatbot Insights, and Archive, with no visible errors or page overflow.
  Settled 390-pixel checks cover Calendar, Requests, and Appointments; the other
  five mobile views remain pending. Staff showed two active doctors and two
  active super admins at that time, with no active secretary or clinic-admin
  account available. No signed-in browser tab was available on 2026-10-03 to
  refresh those observations. Independent super-admin API/RLS checks remain
  pending
  because the browser connection cannot transfer its token to the terminal
  probe. No account or clinic record was changed.

## Next work, in priority order

Chatbot UX checkpoint (2026-10-03): explicit English/Filipino language-only
requests no longer consume severity/duration/safety clarification attempts or
alter symptom text in either engine. Filipino fallback location buttons are
localized and usable. Typed language requests synchronize the visible selector
and persist across mixed-language replies; the selector is locked while a
response is pending. That UI flow was verified in the local browser.
All 164 browser chat tests, 282 backend tests, the
141-conversation / 225-turn development benchmark, and the frontend build pass.
The local browser flow and 320/390/1280-pixel layouts were checked without
horizontal overflow. No frozen clinician packets were changed. Neither this checkpoint
nor passing regressions establish clinical accuracy or a deployed smoke test.

The next October 3 checkpoint fixes the week-exclusive duration label in both
engines, chips, and booking review, and adds duration to fallback guidance.
Filipino fallback priority advice now reflects severity with translations of
the existing English copy. Both engines load their priority text from a shared
catalog; their urgency/routing rules are unchanged. The new guidance packet is
`chatbot_guidance_review_packet_v2.csv`, version `2026-10-03-v2`, with 58 pending
rows including 16 backend/fallback priority messages. Frozen v1 and blinded
holdout files remain byte-for-byte unchanged, with no approvals transferred.
All 167 chat tests, 288 backend tests, 23 appointment tests, 2 accessibility
source tests, the unchanged 141-conversation / 225-turn benchmark, and the build
pass. The all-in-one English example, booking duration, and Filipino priority
advice were verified in the local fallback UI, with 320/390/1280-pixel layout
checks showing no horizontal overflow. Next: keyboard and assistive-
technology chatbot UX checks; real screen-reader and clinical review remain open.

The user then prioritized IT expert feedback about repetitive out-of-scope
replies. Both engines now give a brief initial scope explanation and a shorter
English/Filipino invitation on subsequent unrelated prompts, with localized
starter buttons. A transient strict boolean `scope_redirected` is compatible
across engine handoffs; valid assessment input and reset clear it. Completed
assessments retain their context while repeated unrelated follow-ups stop
repeating the long assessment menu. Safety and missing-detail questions are
unchanged. All 170 chat tests, 291 backend tests, the unchanged 141-conversation
/ 225-turn development benchmark, and the production build pass;
the Filipino redirect and return to orthopedic guidance were verified in the
local fallback browser. No review packet, account, or medical triage rule was
changed. Next remains chatbot keyboard/focus and accessible-response testing.

1. Release `426365b1` is deployed and its public, read-only API, and responsive
   super-admin UI smoke checks pass. Authorized clinic staff must add a real
   future shift before patient booking can be tested end to end; do not invent
   clinic hours. The user chose not to use the paused staging project. Do not
   substitute destructive production fixtures for staging; real separate-
   account/RLS testing remains unverified. Preserve Test Doctor, super-admin,
   and all other accounts until the user explicitly requests otherwise.
   The 2026-09-29 login limiter is deployed and verified with a nonexistent
   email. Verify notice clearing only during a legitimate staff edit, not by
   creating production test records. The doctor A/B application and stricter
   direct Supabase checks pass as of 2026-10-03. The dated super-admin browser
   walkthrough passes; five mobile views remain unchecked. Independent super-admin API/RLS
   checks need a terminal-authenticated session; the browser's existing session
   cannot be transferred through the current browser tool. Secretary and
   clinic-admin live checks await active accounts. Preserve the current roles
   and accounts. Continue the chatbot UX audit while these prerequisites and
   clinician review remain unavailable.
2. Arrange two independent blinded clinician reviews of the frozen 40-case
   conversation packet, then adjudication. After Phase 1 is locked, obtain
   qualified review of the current 58 v2 guidance, priority, and escalation
   items (the original 42-row v1 is historical evidence). These are human
   review tasks; do not manufacture approvals or unblind the holdout during
   development. Use `SPECIALIST_REVIEW_HANDOFF.md`.
3. Once independent labels exist, report language-specific outcomes, dangerous
   false negatives, disagreement, and rule-only / model-only / hybrid results.
   Improve training data without tuning on the frozen holdout. Update thesis
   claims to match the actual evidence.
4. Finish the remaining chat and booking UX audit: concise guidance with one
   useful question at a time, broader mobile and assistive-technology testing,
   and clear status feedback across all flows. HMO/follow-up cleanup,
   lost-code guidance, keyboard focus, and contrast were improved in code on
   2026-09-26, and the appointment lookup gained accessible control names and a
   show/hide access-code control and duplicate-submit feedback on 2026-09-27.
   There is no self-service code reset; verify keyboard, screen-reader,
   slow-network, and live behavior before marking the workflow complete.
   Route-level loading reduces the initial production bundle, and the deployed
   public routes pass one fresh, cache-disabled cellular-3G navigation check.
   The five public routes pass deployed accessibility-tree checks for control
   names and decorative icons plus an automated keyboard-focus traversal. A
   real screen-reader session and manual keyboard review remain open.
5. Verify calendar and booking reliability: actual shift-derived timeline,
   doctor/day views, concurrent booking protection, rescheduling rules,
   reminders, and pagination for any other growing operational lists. Request,
   appointment, archive, patient, and month-calendar pagination pass synthetic
   tests but are not live-verified. The shift-derived timeline and doctor/day
   filtering and patient device-calendar reminders pass local tests; concurrent
   live booking and server-sent email/SMS reminders remain. Authorized staff
   must also add a future production shift before patient booking can be tested
   end to end. Update user and thesis docs after the behavior is verified.

## Start on another computer

1. Clone `https://github.com/Rnzyyya/MediGuide.git`, open the folder in Codex,
   and read this file with `AGENTS.md`.
2. Check `git status`, branch, and latest commit. Reconcile newer commits with
   this dated handoff instead of assuming its status is current.
3. Install project dependencies for the work being done. See `package.json`,
   `backend/requirements.txt`, and `.env.example`. Local `.env` files and
   credentials are intentionally not tracked; configure them on the laptop or
   in the cloud environment, never commit them.
4. For backend regression tests, run `python -m unittest discover -p "test_*.py"`
   from `backend/`. For chatbot/frontend checks, see `CHATBOT.md` and
   `package.json`.

This handoff is a project checkpoint, not a substitute for the full task
conversation. Keep it short and update it after a milestone changes the next
action or the evidence that can be claimed.
