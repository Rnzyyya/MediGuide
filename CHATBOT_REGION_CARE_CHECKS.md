# Region-Aware Care Selection

Date: 2026-10-15. Researcher-authored development checks, not independent
clinical or bilingual accuracy. Independent clinical and Filipino review remains
pending. Frozen review packets were not read, edited or used for tuning.

## Problem And Scope

`My calf hurts 3/10 for three days` recognized the location but inherited generic
joint-care instructions. A location does not establish an injury, joint disorder
or muscle strain. Shared `backend/data/chat_region_care.json`, with Python and
JavaScript adapters, now selects conservative advice when a known location
outside the preserved broad joint-care sites inherits category `joint`.

The 13 preserved sites include hand, foot and heel: these are broad legacy
regions, not 13 literal anatomical joints. Empty/unknown locations do not trigger
the selector. Existing muscle, injury, nerve, bone and spine care is unchanged.
Known non-joint default assessments use the display label `Orthopedic concern`;
the internal category remains `joint`. Category classification, model features,
training data, model artifact, anatomy catalog and urgency thresholds are not
changed by this task.

The new advice avoids assigning temperature treatment, massage or an exercise
plan solely from location. Three routine tips are expandable. A conditional
safety note is always visible before those details and is retained exactly once
in ordinary completed self-care, activity and seek-care follow-ups, including
combined questions (at most six list items). Uncertain assessments retain their
existing uncertainty response, not an activity plan. Mixed calf/knee locations
retain the leg safety note; a new wrist concern starts without old details.

## Source Basis And Limits

- [NHS joint pain](https://www.nhs.uk/symptoms/joint-pain/) supports avoiding
  self-diagnosis and assessment for persistent or function-limiting symptoms.
- [NHS sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/)
  describes injury-specific care; recognition of a body location alone is not
  evidence of that injury.
- [NHS DVT](https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/) supports
  urgent assessment for concerning one-leg symptoms and emergency escalation
  when chest pain or breathing difficulty accompanies them.

These sources were checked on 2026-10-15. They support the concepts, not a
validation of this entire policy, its translations or its routing. This is not a
DVT detector, exclusion rule or complete screening instrument. The old mild/
monitor priority can still be computed; this task does not fix clot screening.
Next audit calf/thigh warning screening for non-musculoskeletal causes before
making broader safety or accuracy claims. Preserve existing emergency overrides.

## Automated Evidence

Before implementation, the original eight frontend checks passed 2/8. The
original six backend methods passed 2/6, with 15 failure reports (including
subtests). Those original expectations were not weakened. Later boundary groups
bring current focused totals to 11 frontend tests / 9 backend methods.

Final implementation results:

- Selected frontend/software suite: 744/744 passed, including new policy,
  follow-up, anatomy, warning, transport, booking, accessibility and security
  configuration checks.
- Full backend discovery: 659/659 passed on the final safety-markup version.
  Expected mocked unavailable-provider traces are not hosted outages.
- Production build passed (1,461 modules).
- New focused checks also verify finite policy keys, fresh return arrays,
  preserved other-category advice, unknown inputs, mixed locations, uncertainty,
  new-concern reset and the Flask `/api/chat` response path.

Run the narrow checks with `npm run test:chat-region-care` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_region_care`.
The broader frontend selection uses the existing chat, language, saddle-warning,
limb-reply, body-location, anatomy, anatomy-phrases, display, booking-handoff,
transport, continuity, appointments, privacy, accessibility-source,
dialog-keyboard, deployment-version, build-release, security-config and feedback
test runners as well as the new region-care runner.

SHA-256 fingerprints:

| File | SHA-256 |
| --- | --- |
| `backend/data/chat_region_care.json` | `bccea7398d4efe2dce99bb77248e960457d1ae81f9fa9b16508de9737a46185d` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Fresh verification after the interruption used ten synthetic user turns:
healthy English/Filipino calf assessment and follow-ups, an injected HTTP-503
with local follow-up, a cold/pale warning bypass, preserved knee care, and two
additional healthy English assessments. Final fixture counters were seven API
requests, six real Flask responses and one injected failure; three turns were
local-only. Earlier exploratory runs are excluded from these counters.

At 390 x 844, the Filipino follow-up fitted without horizontal page overflow
(client width and scroll width both 390). A fresh tab confirmed 1280-pixel
desktop width and expanded English care with the safety note above it.
`region-filipino-mobile.jpg` and `region-calf-guidance.jpg` were captured in the
local visualization output folder and visually inspected. No feedback or booking
was submitted. Synthetic history was reset; verified temporary helper processes
were stopped. A stale helper error tab could not be manually rebound under the
browser URL policy; temporary-tab cleanup is left to the tool for that tab.
The user's signed-in live tab was untouched.

No hosted chatbot POST, clinic message, booking, account, record or schema write
was performed. Implementation `a9f1743f9ffab7a3222c99cd0786a39838dcd648` is pushed.
The first public check rejected the old backend identity during deployment.
After a bounded wait, the two-read-only-GET verifier passed both exact component
identities and API health. This verifies reported release identity/health only,
not hosted conversation behavior or clinical correctness. A docs-only checkpoint
may advance frontend identity while Render retains that runtime SHA.

## Review Boundary

After Phase 1 is returned and locked, include this new wording, generic display
labels, mixed-location selection, visible safety note and retained follow-up
advice in a new versioned Phase 2 review. Do not overwrite old packets or transfer
old approvals to changed content. Clinician review, independent Filipino review,
open-ended language testing and the broader emergency-family audit remain open.
