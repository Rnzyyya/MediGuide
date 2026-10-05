# Privacy notice verification

## IT expert improvement: 2026-10-05

The public `/privacy` page and an in-place Privacy & Data dialog share English
and Filipino content. Chat exposes it before and after consent; appointment
booking exposes it in the header and on Review. Opening the dialog does not
navigate away or discard a draft. Native modality, Escape, focus restoration,
a keyboard-scrollable region and a fixed withdrawal footer are implemented.

The notice describes the implemented data flows, not a legal certification:

- Chat text/context: hosted Flask processing, local safety/offline fallback,
  page-memory conversation, and the limits of clearing the interface.
- Booking: identity, health/scheduling fields, clinic messages, optional private
  uploads and the patient-reviewed chat summary.
- Access: clinic roles, assigned-doctor scope and patient contact/private code.
- Providers: Vercel, Render, Supabase, plus optional OpenRouteService directions
  and OpenStreetMap tiles. No claim of a fixed storage country or backup erasure.
- Device: consent preference versus scheduling-only drafts and tab lookup data.
- Feedback: optional structured health metadata, not a claim of anonymity.
- Retention: staff-triggered cleanup, archiving versus deletion, and limits of
  current cleanup coverage.
- Choices: stopping chat, privacy requests through existing clinic contacts,
  identity verification and applicable retention requirements.

Source review: `Chat.jsx`, `api.js`, `Appointments.jsx`, appointment draft/session
helpers, `appointmentService.js`, feedback helpers, backend chat/booking/access/
upload/feedback/retention routes and database schema. No schema or role changes.
New consent version is `2026-10-05` in both frontend and backend. Existing saved
consent records are not rewritten. Old local chat consent no longer skips review.
Unavailable browser storage cannot prevent in-memory consent or withdrawal.

## Verified locally

Six automated privacy checks cover versioning, unavailable storage (including a
throwing localStorage getter), bilingual coverage, backend version alignment,
persistent entry points, withdrawal reset and dialog focus/scroll handling.
All 259 frontend tests, 310 backend regression tests and the frontend build pass.
Backend tests use controlled doubles; they do not establish hosted database success.

Browser checks on the isolated loopback preview verify:

- Notice opens before consent with close-button focus; English/Filipino switch.
- Keyboard scrolling reaches the last section; Escape restores opener focus.
- Reopening/closing preserves an unsent draft.
- Withdrawal clears the draft and consent; after refresh the input is disabled
  behind the consent gate. A new choice to consent is possible.
- Standalone `/privacy` scrolls to contact/rights links.
- Booking Review can open/close the notice without losing patient/visit details.
- At 390x844 and 320x640, there is no horizontal overflow; at 320px the withdrawal
  footer remains inside the viewport. Desktop booking checked at 1280x800.

No actual screen reader, clinical validation, production record write or provider
backup deletion was tested. Requests already sent cannot be recalled by withdrawal.

## Publication

Application commit `6be3d117` was pushed to the existing master branch. Vercel
deployment `46e1Crz6ozeVsFWPZE8mFN8LU4kp` was Ready/current for the production alias;
the live public notice renders and switches to Filipino, and the chat privacy
button opens the notice. Render deployment `dep-db1for6q1p3s73f9bso0` became Live
and startup passed 14 required table/RLS/booking-index checks. Existing production
booking-protection flags were not changed. A subsequent CSS refinement explicitly
centers the native dialog; local desktop measurements confirm zero center offset.

## Clinic confirmation and follow-up

Existing clinic contacts are not represented as a confirmed designated privacy
officer. The clinic must confirm its operating policy, authorized privacy contact,
clinical-record retention requirements and handling of rights requests.

The retention audit now adds a super-admin-only, aggregate preview and explicit
confirmation, a bounded batch and stale-preview rejection. It also redacts the
missed previous-doctor name and archive reason on eligible bookings. Patient
profiles (including demographic/HMO details), clinical records, audit history,
provider backups and their links are deliberately retained. This is booking-data
cleanup, not full anonymization. See `RETENTION_CLEANUP_CHECKS.md` for verification
and limitations. No live cleanup was run.

Primary transparency guidance consulted:
[NPC: Right to be informed](https://privacy.gov.ph/the-right-to-be-informed/),
[NPC: Data subject rights](https://privacy.gov.ph/data-subject-rights/), and
[NPC: Data Privacy Act implementing rules](https://privacy.gov.ph/implementing-rules-regulations-data-privacy-act-2012/).
These sources guide transparency wording, not a conclusion of legal compliance.
