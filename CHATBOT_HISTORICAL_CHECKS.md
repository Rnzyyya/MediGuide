# Historical-Only Conversation Checks

Date: 2026-10-16. Researcher-authored development evidence, not independent
clinical, diagnostic or bilingual accuracy.

## Behavior And Boundaries

Both engines reuse the existing resolution flow for a bounded grammar: a known
body part, an explicit symptom in the remote past, and an affirmative report that
it is resolved now. Instead of asking intensity of that old symptom, the bot asks
about symptoms now, clears old assessment details, preserves the language choice,
and states that this is not medical clearance or permission to resume activity.
An explicitly separated current remainder is processed as a fresh complaint,
without inheriting the resolved body part, score, onset or laterality.

Existing medical warnings and leg-warning rules run first. Historical wording
cannot dismiss a pending safety screen, a retained urgent/uncertain warning or
new emergency facts. This is a conversation change, not a clinical reassessment
of whether a previously raised warning has resolved. No new treatment or medical
recommendations were added, and no new clinical source is claimed for the grammar.

The grammar uses the shared anatomy catalog and finite English/Filipino/Taglish
expressions in `backend/data/chat_resolution_copy.json`. Questions with `?`,
hypothetical prefixes, uncertain/negated resolution, recent reports and incomplete
history do not receive the new historical-only acknowledgment. This is not
general temporal understanding: unseen paraphrases, question wording without a
question mark, recurrence, complex references and multiple mixed histories may
still need clarification. No-match is not proof of current illness or resolution.

Model training/data/artifact, numeric thresholds, anatomy catalog, leg-warning
policy and old `chat_rules.json` patterns remain unchanged. Frozen clinician
packets were not read, changed, unblinded or used to tune these checks. Independent
clinical and language review remains pending; do not overwrite frozen packets.

## Fixed Challenge

`backend/data/chat_historical_challenge.json` was written before the implementation
changes. Its 24 original messages and expectations were not weakened.

| Cohort | Baseline per engine | After fix per engine |
| --- | --- | --- |
| Explicit historical-only, 12 cases | 0/12 | 12/12 |
| Current/ongoing/uncertain/warning controls, 12 cases | 11/12 | 12/12 |
| Total | 11/24 | 24/24 |

There are 8 English, 8 Filipino and 8 Taglish cases (4 historical-only and 4
controls per language). Baselines were 4/8, 4/8 and 3/8 respectively. Output
language is explicitly selected (English for Taglish), not automatically scored.
The additional baseline failure was an old wrist/current elbow report that
unnecessarily required choosing between both body parts. These cases informed
the implementation and cannot be described as unseen or independent data.

Six later guard groups are separate from the 24-case denominator: bounded
grammar; source immutability and fresh details; retained safety screens; current
remainders; questions/new warnings; and Flask round-trip or API-failure fallback.
Each dedicated runner has 30 tests/methods. Retained generic uncertain-screen
guards check the existing outcome and visible same-day advice, not a flag that
the existing generic uncertain response does not provide.

## Verification

- Dedicated frontend challenge/guards: 30/30; with prior leg checks: 70/70.
- Dedicated final backend challenge/guards: 30/30.
- All tracked `scripts/test-*.mjs` plus the new historical runner: 1,056/1,056.
  This is a broader selection than the preceding 784-test selected suite.
  The first sandboxed run hit localhost EACCES; the permitted-local-network
  rerun passed. No application change was made to bypass those test restrictions.
- Production build passed: 1,463 modules.
- Final full backend discovery: 729/729 in 467.971 seconds. Expected mocked
  provider/preflight failures are not live database changes or production outages.

Run `npm run test:chat-historical`, or from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_historical`.

SHA-256 fingerprints:

| File | SHA-256 |
| --- | --- |
| `backend/data/chat_historical_challenge.json` | `924de5979539f3d857d7cb8f8f227e3de6a1ae20ddd2c4bea34f38d7887dcddb` |
| `backend/data/chat_resolution_copy.json` | `21eb441ed3e346f70931ba6b6919c32b4640c0dfd1c5baab662777467cd0fc3f` |
| Unchanged `backend/data/chat_leg_warning.json` | `7bbcd812056bf1d9d1b01ca82524a19361d75da5d3e44012cb01ee14d3269eca` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Browser Evidence

Eight synthetic local turns verified English historical-only acknowledgment,
fresh elbow details afterward, separated current elbow assessment, Filipino
historical-only acknowledgment, new leg-warning escalation, retained warning
despite a historical update, historical fallback during an injected outage and
immediate Filipino emergency escalation during that outage.

Fixture counters: five API requests, four healthy Flask responses, one injected
HTTP-503 and three immediate local warning turns. Historical handling uses the
normal API path; warning bypasses are local. New Flask routes are also checked
with the test client. No hosted chatbot POST, feedback, booking, clinic reply,
account, record, credential, provider-setting or schema write was performed.

Screenshots `historical-current-concern-english.jpg` and
`historical-current-concern-filipino.jpg` were saved and visually inspected in the
local visualization folder. Text and controls fit at the measured 1280 x 720
viewport; no new mobile claim. The fixture was reset healthy, synthetic history
cleared, temporary tabs closed and both exact verified helper processes stopped.
The signed-in hosted tab and all accounts/records remain untouched.

## Next Task And Release

Next: audit consistent transport flags for existing urgent/uncertain safety-screen
replies. Generic uncertain-screen copy retains same-day advice but currently lacks
`isUrgent`/`is_urgent`, unlike uncertain leg warnings. Test paired response metadata
and API-independent handling before changing that separate behavior. Do not use
this development result as clinical approval. Afterward, test recurrence and
changing-current-symptom conversations without reusing old intensity or onset.

Implementation `d292397072e4d1d6b74157ce6271f9dcef801d5d` is pushed. The first
public two-GET verifier accepted frontend identity but rejected the older backend.
After a bounded wait, the next verifier passed both exact component identities
and API `status: ok`. No hosted chatbot POST or clinic write was made. Reported
identity/current health is not hosted behavior, permanent uptime, cryptographic
attestation or clinical correctness. A later docs-only checkpoint may advance
frontend identity while Render retains this runtime SHA. All commands completed
and the working tree was clean before this documentation checkpoint.
