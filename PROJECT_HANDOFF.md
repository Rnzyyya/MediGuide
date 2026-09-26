# MediGuide handoff

Updated: 2026-09-26. This document preserves the working plan for Codex tasks
started on another computer. Verify the repository state and any claims below
before continuing.

## Project goal

Build and evaluate OrthoGuide, a non-diagnostic bilingual orthopedic guidance
chatbot with clinic booking and role-based clinic workflows for AIC Health Hub
San Pablo. The chatbot and defensible thesis evidence are the highest priority.
The supported branch is San Pablo City. Physician and Orthopedic Specialist are
the current doctor specialties.

## Confirmed progress

- The booking and chatbot checkpoint `29a57bf7` was pushed to `origin/master`
  on 2026-09-26. Check the current branch and remote before new work.
- The chatbot now extracts supplied context, handles corrections and bounded
  negation, asks for missing details, and shares a conversation schema between
  backend and browser fallback. See `CHATBOT.md`.
- The development regression documented in `CHATBOT.md` passes 144 unique
  single-turn inputs and 141 conversations / 225 turns. These are researcher-
  authored tests, not clinical accuracy or proof of diagnosis.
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

## Next work, in priority order

1. Verify authenticated access with separate synthetic doctor, secretary, and
   clinic-admin accounts in a non-production test environment. Exercise direct
   API access and cross-doctor IDs for appointments, conversations, patient
   records, documents, staff, doctors, schedules, archives, and cleanup. Record
   the expected and actual status for each role. The code-level role suite
   passed; live role-specific verification remains. Avoid destructive tests
   against production data. If accounts are unavailable, improve the automated
   test matrix and record the live-test dependency, then continue with other
   independent work.
2. Arrange two independent blinded clinician reviews of the frozen 40-case
   conversation packet, then adjudication. After Phase 1 is locked, obtain
   qualified review of the 42 guidance and escalation items. These are human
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
   2026-09-26, but there is no self-service code reset; verify live behavior
   before marking the workflow complete.
5. Verify calendar and booking reliability: actual shift-derived timeline,
   doctor/day views, concurrent booking protection, rescheduling rules,
   reminders, and pagination for growing records. Update user and thesis docs
   after the behavior is verified.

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
