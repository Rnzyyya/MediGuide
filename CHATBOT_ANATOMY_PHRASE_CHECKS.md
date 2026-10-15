# Anatomy Phrase Checks

Updated: 2026-10-15. Researcher-authored development evidence, not independent
language, diagnostic or clinical accuracy.

## Fixed Challenge

The 48 distinct cases in `backend/data/chat_anatomy_phrase_cases.json` were
written after the exact catalog tests, before the phrase-normalization fixes.
They are additional development examples, not an unseen independent holdout.
Each language cohort has 12 positive-location cases, two ambiguous-location
cases and two non-anatomical controls. Cohort labels describe the intended
phrasing, not independently adjudicated linguistic purity. The runners explicitly
select English or Filipino output; these results do not establish automatic
language-detection accuracy.

| Cohort | Browser fallback before | Flask before | Each engine after |
| --- | --- | --- | --- |
| English | 6/16 | 9/16 | 16/16 |
| Filipino | 7/16 | 7/16 | 16/16 |
| Taglish | 4/16 | 7/16 | 16/16 |
| Total | 17/48 | 23/48 | 48/48 |

The same core inputs and expected locations/questions were retained. Initial
runner counts included one passing integrity check: 18/49 frontend and 24/49
backend methods. Four later grouped guards are separate from this comparison.
Current focused runners each have 53 tests/methods: 48 cases, one integrity check
and four boundary groups. Exact-term anatomy tests remain separate.

## Changes

- Fold repeated whitespace and hyphens only inside known anatomy phrases, not
  throughout the input. Numeric ranges such as `3-4/10` and `2-3 days` stay intact.
- Handle repeated side/possessive words inside a compound location, including
  `back-of-my-right-knee` and `likod ng aking kanang binti`.
- Add three literal variants for lower-back and palm descriptions. The shared
  catalog now has 83 location/structure groups and 378 distinct literal terms;
  no new anatomy group was added in this phrase task.
- Use one shared symptom-expression list when deciding whether an ambiguous
  location needs a question, including aching, stiffness and Filipino numbness.
  Existing clarification wording and choices are unchanged.
- Keep hyphenated non-anatomical `sole-purpose` and `thumb-drive` excluded.

Both engines use the shared catalog. Existing model feature preprocessing,
trained artifact/data, numeric urgency thresholds, warning rules and advice
text are unchanged. Assessment parsing/clarification routing did change and still
needs independent review. Frozen reviewer packets were not read, edited or used
for tuning. Existing comparison-test expectations were not weakened.

## Verification

The fixed cases assert exact recognized locations. Positive cases also verify
full conversation state; ambiguous cases verify the exact question, targeted
choices and absence of a guessed location. Later guards check separator alias
collisions, normalization idempotence, non-anatomical compounds, numeric ranges,
all-in-one details, state immutability, corrections/new concerns, reviewed booking
labels and preservation of existing warning overrides/negative controls.

Selected frontend/software suite: **722/722**. Combined phrase and exact-catalog
checks: **143 frontend tests and 142 backend methods**. Full backend suite:
**642/642**. Production build passes. Expected mocked-provider failures are
exercised by the backend suite; its final result is OK.

Local synthetic browser verification: nine user turns, six API requests, five
real Flask responses and one injected HTTP-503 failure. Three local-only turns
cover cooldown ambiguity/resolution and an immediate breathing warning. The run
checks English shoulder-blade details and booking review, Filipino calf wording,
Filipino little-finger clarification/resolution, Taglish thumb fallback and English
radius clarification/resolution. The reviewed booking was not submitted. The
fixture blocks database and external requests; no hosted chat POST, feedback,
booking, reply, account, schedule or schema operation occurred. Synthetic history
was cleared and verification tabs closed; the user's live signed-in tab stayed
untouched. Both temporary helper processes were stopped only after verifying
their process IDs, command lines and loopback ports.

The screenshot `anatomy-phrase-review.jpg` in the local Codex visualization
directory was captured after the review dialog was ready and visually inspected.
It shows the precise shoulder-blade location, mild severity and a few days'
duration. This is local UI evidence, not hosted or clinical verification.

SHA-256:

- Fixed 48-case fixture: `ad8f82acf29319ef5240c2412850e037f08fa97c56727b5c43f4f4f74d3d5ec6`
- Anatomy catalog: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`
- Unchanged warning/text rules: `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c`

```powershell
rtk npm run test:chat-anatomy-phrases
rtk npm run test:chat-anatomy
# From backend:
rtk proxy ./venv/Scripts/python.exe -B -m unittest test_chat_anatomy_phrases test_chat_anatomy
```

Implementation `396a63b692280cbdcf52225323ad05fd06a88fa6` is pushed. The initial
public release check rejected the older backend identity while deployment was
pending. After a bounded wait, the final two-read-only-GET check passed both
component identities and API health on `orthoguide.tech` and the existing Render
API. This is reported release identity/health, not hosted behavioral verification,
cryptographic attestation or clinical accuracy. No hosted chat or clinic write
was used. A later documentation-only commit can advance the frontend identity
while Render retains this backend implementation; check the explicitly expected
component versions separately.

## Remaining Work

This closes the observed formatting/clarification gaps in this development set,
not all possible orthopedic language. Spelling/dialect variants, unrecognized
locations, non-musculoskeletal causes and clinical correctness remain open.
There is no defensible 100% bilingual or clinical accuracy claim.

Next: audit response/advice quality for recognized locations, starting with the
already observed non-injury limb-warning wording and empty/general guidance
presentation. Preserve warning sensitivity and do not invent location-specific
medical advice merely because vocabulary is recognized. Obtain qualified clinical
and Filipino-language review through a future versioned packet after blinded
Phase 1 closes; do not modify/unblind the frozen packets.
