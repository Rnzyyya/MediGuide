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
doctor. Existing test doctor profiles are not additional clinic physicians.
Do not rename, relink or remove those accounts from this clarification alone.
His clinic-confirmed future date and start/end hours have not been supplied;
do not invent them or publish assumed availability.

Public schedules currently contain six dates, all before 2026-10-27 (latest
2026-10-08). There are no upcoming available slots. The booking form correctly
shows no times for today, including with the existing Test Doctor selected.
Positive live preferred-time selection/booking was therefore not exercised.
Before demonstrating booking, clinic staff must add the doctor's confirmed
future availability. Do not invent clinic hours or make real test bookings.
No schedules or other records were changed by this release.

The runtime release is deployed. Keep functionality frozen and rehearse on the
actual presentation device/connection; availability setup remains a separate
clinic action. Evidence-only documentation commits may change the frontend
manifest SHA without changing runtime code or redeploying the backend.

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

- Check both release manifests against the approved full commit, not just the
  frontend. Do not present during a frontend/backend version mismatch.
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

Use the known deployed commits for each component; for an evidence-only
frontend update, the backend may remain at runtime commit
`d6875e1a964c453671361ab34100185c10705869`. Do not assume a docs-only commit
redeployed both services. The script uses two read-only GETs with no credentials or clinic operations.
Reported commit identity is not cryptographic attestation or clinical evidence.

If a deployed regression is confirmed, restore both services to the previously
healthy commit `207e14b25f9e24afbc04ffec82a128371d5defb1` using their existing
deployment controls. Do not change the database or delete records. Preserve
the failed release/logs for diagnosis instead of rewriting Git history.

## Evidence Hashes

- Final fixed cases: `c3080659a6f5a7dc56d8d9f462df59a83387fd4b261cdea5e0a16757bf2f060f`.
- Unchanged medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged approved CSV: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
