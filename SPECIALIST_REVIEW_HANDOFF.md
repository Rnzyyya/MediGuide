# Specialist Review Handoff

This checklist is for the research coordinator. It keeps behavioral labeling
blinded from the chatbot output and separates that work from clinical content
approval.

## Phase 1: Independent Blinded Labeling

1. Give Reviewer A only the contents of
   `phase-1-blinded-holdout/reviewer-a`.
2. Give Reviewer B only the contents of
   `phase-1-blinded-holdout/reviewer-b`.
3. Do not provide the chatbot, source code, Phase 2 folder, manifest, or the
   other reviewer's file during Phase 1.
4. Ask both reviewers to work independently and return every required field.
5. Lock read-only copies of both returned CSV files before comparing them.
6. Validate both files and calculate agreement with
   `backend/clinician_holdout_agreement.py`.
7. Have the clinicians adjudicate disagreements into a separate file. Never
   overwrite either independent review.

Do not start Phase 2 until both Phase 1 files are returned and locked.

The latest 2026-10-16 breathing-warning task adds new routing and bilingual copy
in `backend/data/chat_breathing_warning.json`, unlike the prior metadata-only
task. Future versioned Phase 2 review must include its source interpretation,
translation, finite denial/question scope, warning retention and reset limits.
See `CHATBOT_BREATHING_CHECKS.md`. The original browser failure is fixed in the
covered path, not independently clinically validated. Preserve frozen packets
and do not inherit previous approvals or start Phase 2 before locked Phase 1.

The later warning-metadata task does not change medical text or rules, but its
browser session exposed an open standalone Filipino breathing/context failure:
`Hirap akong huminga` after uncertain nerve screening entered a generic scope
reply, not emergency escalation. The known chest/breathing combination worked.
See `CHATBOT_WARNING_TRANSPORT_CHECKS.md`; resolve and independently review this
before broad clinical/language claims. Keep frozen packets and Phase 1 separation.

The later 2026-10-16 historical-only dialogue task adds a non-clearance
acknowledgment/current-concern question for finite explicit remote/resolved
reports, and fresh collection of a current remainder. Future versioned Phase 2
review must cover the selection, translation, retained safety precautions and
limits in `CHATBOT_HISTORICAL_CHECKS.md`. Its 24/24 development result is not
independent accuracy. Do not alter frozen packets or inherit earlier approvals.

The 2026-10-16 leg-scope update adds finite uncertain/remote-resolved/shared-body
handling and visible uncertainty while retaining urgent precautions. Its 24/24
development result is not independent clinical or translation validation. Future
versioned Phase 2 review must include these choices and historical-only dialogue
limitations documented in `CHATBOT_LEG_SCOPE_CHECKS.md`. Frozen packets were not
read or edited for this task; never overwrite them or inherit old approvals.

The later 2026-10-15 leg-warning task introduces a new shared routing/copy policy
in `backend/data/chat_leg_warning.json`. Future versioned Phase 2 review must
cover same-day escalation without fever, leg plus chest/breathing emergency
combinations, denials, uncertainty/temporal limits, mixed-body scope and retained
urgent follow-ups. These are conservative researcher-authored rules, not a DVT
diagnostic/exclusion instrument. See `CHATBOT_LEG_WARNING_CHECKS.md`. Preserve
the frozen Phase 1/Phase 2 separation and do not inherit old approvals.

The 2026-10-15 region-care task adds `backend/data/chat_region_care.json`, generic
non-joint display labels, conditional visible safety notes and retained follow-up
advice. Include all of these in a new versioned Phase 2 packet only after Phase 1
is closed. Primary NHS references do not validate the full policy, Filipino
wording or screening. Calf/thigh non-musculoskeletal warning screening remains
open. See `CHATBOT_REGION_CARE_CHECKS.md`; do not edit or unblind frozen packets.

## Phase 2: Guidance And Escalation Review

1. Give the qualified specialist the contents of
   `phase-2-guidance-review` only after Phase 1 is closed.
2. Review every English and Filipino self-care message, safety question, and
   escalation message.
3. Preserve all source and hash columns. Record a decision and the required
   review metadata on every row.
4. Save each completed review under a new filename. Keep the blank source
   packet unchanged.
5. If wording needs revision, update the runtime, add regression tests, and
   generate a new versioned packet. Old approval does not transfer to changed
   content.

The 2026-10-12 assessment follow-ups introduce new reply wrappers and activity
limitations in `backend/data/chat_followup_copy.json`. A future versioned Phase 2
packet must include these answers and retained-screening responses. They are not
covered by old packets or approvals. Do not edit the frozen packet to add them.

The 2026-10-15 anatomy task adds location labels, ambiguous-term questions and
targeted location choices in `backend/data/chat_anatomy.json`, plus expanded
assessment and warning routing. Include these in a future versioned review after
Phase 1 is closed. Catalog-derived vocabulary tests do not approve clinical
coverage or Filipino terminology. Preserve all frozen packets and old reviews.

The later 2026-10-15 phrase task adds three literal variants, formatting/possessive
normalization and broader symptom-triggered clarification routing without changing
question/advice wording. The fixed 48-case development results do not establish
independent language or clinical accuracy. Include this behavior in future review,
after Phase 1 is closed, without modifying or unblinding the frozen packets.

The later question-scope task also introduces a bilingual clarification prompt
for unknown/mismatched body references and combines existing follow-up answers.
Include these presentations in a future versioned review; language/usability
review remains pending. Existing packets and approvals must not be overwritten.

## Coordinator Archive

The 2026-10-15 non-injury limb-response task reuses neutral medical-emergency
wording where an injury is not affirmed, preserving existing warning decisions.
The injury-context wording selector, denials and conversation-history scope need
future versioned clinical/language review. Existing self-care lists were verified
to expand, not clinically approved for every recognized region. Include these
findings after Phase 1 closes without modifying or unblinding frozen packets.

The 2026-10-13 trend task adds bounded comparative symptom updates, current
severity recollection and repeating previously clear screening after worsening.
Include these behaviors, scope refusals, pending-score retention and bounded
uncertainty handling in a future versioned review. Existing questions/advice are
reused, but old approvals do not establish the new routing's clinical correctness.
Do not modify or tune against frozen independent-review packets.

The later 2026-10-13 qualified-resolution task reuses existing questions/advice
with a fresh remaining-symptom assessment and a bounded implicit-body reference.
Include this behavior, lexical swelling recognition and new presentations in a
future versioned review. No existing approval establishes clinical correctness
for these changes; preserve frozen packets and independent review boundaries.

The 2026-10-13 resolution task adds English/Filipino conversational acknowledgments
and partial-update clarifications in `backend/data/chat_resolution_copy.json`.
Include these, the not-medical-clearance limitation and retained-warning behavior
in a future versioned review. This wording is researcher-authored, not covered by
existing approvals; do not read, tune on or modify frozen clinician material.

Keep these items in protected study records outside the public repository:

- Reviewer identity, qualifications, consent, and signatures
- Both independent Phase 1 files and their hashes
- Agreement report and disagreement file
- Clinician-adjudicated holdout labels
- Completed Phase 2 review and any requested revisions
- Bundle manifest, application commit, and final evaluation reports

Use synthetic scenarios only. Do not enter patient identifiers or medical
records in any review file. Report the final result as clinician-adjudicated
conversational performance, not diagnostic accuracy.

## Create A Fresh Bundle

From the repository root:

```powershell
python -B backend/prepare_specialist_review.py --output-dir output/specialist-review-2026-10-03-v2
```

The command refuses to overwrite an existing directory and fails if either
source packet is stale, already labeled, incomplete, or inconsistent with the
current runtime content.

The current bundle uses the unchanged blinded holdout and the 58-row
`2026-10-03-v2` guidance packet. The manifest records the guidance version as
well as both fingerprints. Existing v1 packets and distributed bundles remain
unchanged; do not transfer their approval to revised content.
