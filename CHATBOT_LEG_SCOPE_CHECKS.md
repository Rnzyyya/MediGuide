# Leg Warning Scope Challenge

Date: 2026-10-16. Researcher-authored development checks, not independent
clinical, diagnostic or bilingual accuracy.

## Change And Limits

Both engines now distinguish selected uncertain leg-warning reports from
affirmative reports, suppress selected clearly remote and explicitly resolved
signs, and retain leg swelling in explicit two-body shared predicates such as
`My calf and wrist are swollen`. The shared policy remains finite, not a general
temporal or grammatical parser.

Uncertainty is visible in English and Filipino and retained through ordinary
follow-ups/language changes. It still receives same-day precautionary assessment
advice, not reassurance. A later explicit current warning can become affirmative.
Matched leg symptoms plus chest/breathing complaints still escalate immediately;
existing emergency rules run first. Recognized hypothetical clauses do not turn
into reported symptoms or erase a preceding factual report.

Historical suppression requires remote wording plus explicit resolution without
recognized ongoing wording. Recent unresolved and ongoing reports stay
conservative. A negative match cannot exclude a clot or any other condition.
Complex mixed scope, more than two coordinated parts, unseen dialects and
cross-sentence references remain limitations.

The [NHS DVT guidance](https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/)
was checked on 2026-10-16. It supports urgent assessment of concerning symptoms
and emergency attention with chest/breathing symptoms. It does not validate our
uncertainty, temporal parsing, mixed-body handling or Filipino translation.
Those are conservative implementation decisions requiring independent review.
No new treatment advice, model training, artifact, numeric threshold, anatomy
catalog or old `chat_rules.json` pattern was changed.

## Fixed Development Challenge

`backend/data/chat_leg_scope_challenge.json` was written after the earlier
leg-warning implementation but before this task's fixes. Both unchanged engines
initially passed 8/24. The original messages and expectations were not weakened.

| Cohort | Cases | Baseline per engine | After fix per engine |
| --- | --- | --- | --- |
| Uncertain | 8 | 0/8 | 8/8 |
| Historical | 8 | 3/8 | 8/8 |
| Mixed-body | 8 | 5/8 | 8/8 |
| Total | 24 | 8/24 | 24/24 |

Language cohorts are 9 English, 9 Filipino and 6 Taglish cases. Baselines were
3/9, 3/9 and 2/6 respectively; all fixed cases now pass. Each scope cohort has
3 English, 3 Filipino and 2 Taglish cases. Output language was explicitly selected
(English for Taglish), so this is not automatic language-detection accuracy.
These cases informed the fix and must not be called unseen or independent data.

Four later guard groups are reported separately: retained uncertainty/source
immutability; hypothetical coordination/factual prefixes; unresolved history/new
facts; and API emergency round-trip or browser network bypass. Each runner has
28 tests/methods total. They do not increase the unique core-case denominator.

## Verification

- Focused new frontend plus prior leg-warning checks: 40/40.
- Focused new backend plus prior warning/region-care/limb-reply checks: 55/55.
- Final selected frontend/software suite: 784/784.
- Final full backend discovery: 699/699 in 364.574 seconds. Expected mocked
  provider/preflight failures in logs do not indicate live changes or outages.
- Production build passed: 1,463 modules.

Run `npm run test:chat-leg-scope`. From `backend`, run
`venv\Scripts\python.exe -B -m unittest test_chat_leg_scope` or full discovery
with `venv\Scripts\python.exe -B -m unittest discover`.

Final SHA-256 fingerprints:

| File | SHA-256 |
| --- | --- |
| `backend/data/chat_leg_scope_challenge.json` | `26751bfee294ffa9299bbb676ebc66bfb8b5523cd55a289531b2c6bc0e97da0a` |
| `backend/data/chat_leg_warning.json` | `7bbcd812056bf1d9d1b01ca82524a19361d75da5d3e44012cb01ee14d3269eca` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Nine synthetic turns checked English/Filipino uncertainty, retained follow-ups,
chest-pain escalation, remote resolved history, English shared-body swelling,
routine fallback during an injected failure, and Filipino shared-body swelling
after that failure. Fixture counters: two requests, one real Flask response,
one injected HTTP-503, seven immediate local turns. New warnings intentionally
bypass the API; new Flask warning routes are automated, not browser/API evidence.

`leg-scope-uncertain-english.jpg` and `leg-scope-uncertain-filipino.jpg` were saved
and visually inspected in the local visualization folder. Text and controls fit
at the measured 1280 x 720 viewport. No mobile verification claim is made here.
Fixture reset healthy, synthetic history cleared, temporary tabs closed, exact
verified helper processes stopped and their parent command completed.

The signed-in live tab stayed untouched. No hosted chatbot POST, feedback,
booking, reply, account, record, schema or credential changes were performed.
Frozen clinician packets were not read, modified, unblinded or used for tuning.
Future versioned Phase 2 review must wait for locked Phase 1 returns; do not
overwrite frozen packets or inherit earlier content approvals.

## Known Conversation Issue And Next Task

`My calf was swollen last year but it is normal now` no longer creates a new
leg warning, but the full conversation still asks pain intensity. This task fixes
warning interpretation, not full temporal conversation behavior. Next: a separate
historical-only challenge so resolved-only reports ask about current concerns,
while new or ongoing warning facts retain immediate escalation. Do not present
historical suppression as medical clearance.

## Release

Implementation `f9de668493741232cf762b0a8d219f8b92b9a30b` is pushed. The first
two-GET verifier accepted the frontend identity but rejected the older backend.
After a bounded wait, the second verifier passed both exact component identities
and API `status: ok`. No hosted chatbot POST or clinic write was made. This is
reported release identity and current health, not hosted behavior, permanent
uptime, cryptographic attestation or clinical correctness. A later docs-only
checkpoint may advance the frontend SHA while Render keeps this runtime SHA.
