# Patient-Visible Symptom Summary

Date: 2026-10-17. This is researcher-authored display/software evidence, not
clinical, diagnostic, unseen-case or independent language accuracy.

## Display-Only Fix

The earlier recurrence browser session found a summary showing only `knee pain`
after reported swelling and a negative safety answer. Flask rendered the short
`state.symptoms` list; the existing vocabulary extractor can return its first
matches without adding other descriptors. The fallback rendered no symptom row.
Neither problem required changing classification or safety routing.

Both renderers now use a display-only union of existing symptom labels and
missing selected affirmative types from the current source complaint: pain,
swelling, stiffness, numbness, tingling and weakness. Existing Filipino display
labels are reused. The fallback gains `Your symptoms` / `Mga sintomas` rows.
New display labels never feed classification, urgency, conversation state,
booking drafts or model features. Existing backend urgency still uses the old
assessment fields. The original narrative and state are not rewritten.

Selected denial/list/body-reference forms and selected definition/hypothetical
clauses are filtered for display only. A comma-separated denial list requires a
final conjunction, so `No swelling, numbness started yesterday` does not suppress
the new numbness report. Existing labels are retained for compatibility unless
a selected denial/non-report leaves no affirmative mention of that type. Unknown
labels are preserved, bounded and HTML-escaped, not interpreted as diagnoses.
Duplicate types are not appended when an existing body-specific label represents
them. These are finite grammar rules, not unrestricted language understanding.

No old medical rules/advice/thresholds, model artifacts/training data, anatomy
catalog, state parser, frozen review packets, holdouts or clinical CSVs changed.
This does not validate all legacy labels, contradictory narratives, arbitrary
negation/quotation scope or symptom-to-body attachment in multi-body reports.
Booking handoff still uses its existing state fields; this display task does not
expand that separate contract. Independent clinical/language review stays open.

## Fixed Challenge

Twenty-four scenarios were added and run before runtime edits: eight English,
eight Filipino, eight Taglish, explicit output language. Synthetic `no` answers
are supplied only when the engine asks its safety screen. Baseline fallback
0/24 (missing row), Flask 19/24 (English 7/8, Filipino 5/8, Taglish 7/8). Final
24/24 each, original messages/expectations unchanged. Cases cover the original
recurrence failure, multiple symptoms, explicit denial, correction, numbness
without pain, stiffness/tingling, numbness/weakness and a single-pain control.
These cases informed implementation and are not unseen or independent evidence.

Pre-edit state fingerprints include every message and synthetic screen answer,
canonical JSON with sorted object keys. They remain identical after display edits:

| Engine | SHA-256 of challenge state sequence |
| --- | --- |
| Frontend fallback | `08c87196b35d0e1cddfc5559b4466f890002fd6ae2469c414dd0f7a7e067e148` |
| Flask | `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924` |

These establish unchanged states on this finite set, not equivalence for every
possible input. Eight later guard groups per engine are separate: fingerprints;
immutability/deduplication; denial scope; definition/hypothetical scope; bounds,
escaping and compatibility; warning precedence; rendered localization/correction;
and API round-trip or injected outage. Dedicated runners 32/32 each. With existing
display tests: frontend 42/42, backend 43/43. All frontend 1,206/1,206 and build
1,471 modules pass. Full backend discovery: 877/877 in 231.954 seconds, with the
same pre-edit state fingerprint. Expected mocked provider/retention/preflight
failures are not live outages.

Run `npm run test:chat-symptom-summary` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_symptom_summary`.

| Evidence | SHA-256 |
| --- | --- |
| `backend/data/chat_symptom_summary_challenge.json` | `91ab0dfa4de1ad239a6c81c86740eb63c9c6b917b83056a2a63771f74a92a526` |
| `backend/data/chat_symptom_summary_rules.json` | `e3924f4a8950d17314b1a1b9ff55633d757a81c97cd79d21acd65badf35b6bbf` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Eight synthetic turns: English knee assessment, returning pain/swelling with new
details, negative safety answer, explicit swelling correction; local reset and
Filipino wrist pain/stiffness/numbness, negative safety answer during injected
503, explicit numbness correction, and calf swelling warning. English healthy
Flask row showed `knee pain, swelling`, then only `knee pain` after correction.
Filipino outage fallback row showed `sakit, paninigas, pamamanhid`, then only
`sakit, paninigas`. The calf warning did not gain a routine summary row. No
additional failure observed in this finite browser session; not clinical proof.

Fixture counters: six requests / five real Flask responses / one injected 503,
two subsequent local turns. Browser counters alone do not prove warning bypass
independently of cooldown; existing automated transport checks cover that.
Screenshots `summary-english-swelling.jpg` and `summary-filipino-fallback.jpg`
were saved and visually inspected at 1280 x 720. No new mobile claim.

Fixture restored healthy, local synthetic history cleared, both temporary tabs
closed, helper command lines verified, exact PIDs stopped and parent command
completed. User tabs, all accounts/test doctors, clinic records, schemas and
provider settings untouched. No hosted chatbot POST/feedback/booking/clinic
reply. No frozen independent-review material read, unblinded or used for tuning.

## Release And Next Task

Implementation `d39d3864c931f00d368f3087b5f529feeb0a0ae3` is pushed. The first
two-public-GET verifier accepted frontend but rejected the older backend. After
a bounded wait, the second check passed both exact reported commit identities
and API `status: ok`. This is reported identity/current health, not hosted
chatbot behavior, permanent uptime, cryptographic attestation or clinical
correctness. No hosted chatbot POST or clinic write. All test/helper commands
completed and the tree was clean before this docs-only checkpoint. A subsequent
docs-only checkpoint may advance frontend identity while Render retains this
runtime SHA.

Next: fixed compound multi-body/reference challenge so symptoms and details do
not get assigned to the wrong location. Keep current symptom-summary regressions
and independent-review boundaries; do not convert passing display tests into
claims of clinical or bilingual accuracy.
