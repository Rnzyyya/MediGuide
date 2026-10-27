# Initial Messages With Uncertain Pain Scores

Date: 2026-10-24. Base checkout: `207e14b25f9e24afbc04ffec82a128371d5defb1`,
with preceding local chatbot/prototype work preserved. Researcher-authored
software regression evidence, not independent clinical or language accuracy.

## Change

Fresh all-in-one complaints can retain their clear body, side and onset while
selected uncertain score suffixes prompt severity collection. Examples:

- `My right wrist hurts today, around 5/10` retains the right wrist and today,
  without assigning the estimated score.
- `Masakit ang kaliwang siko ko ilang araw at sa tingin ko 5/10` retains the
  left elbow and days, without assigning the qualified score.
- `My left wrist hurts for three days; 3/10, not about 7/10` stores only the
  affirmed score alongside the clear complaint, not the denied clause.

The small Python/JS helpers share `backend/data/chat_initial_score.json` and
reuse existing score-statement/ambiguity grammars and number words. At most
320 characters, only absent/`ASK_SYMPTOMS` stage and no previous complaint text
or symptom-list history. Supported boundaries are comma, semicolon, colon,
`and` and `at`. The whole remaining suffix must match an existing finite score
grammar; this is not general free-form number extraction.

Candidate splitting is not anatomical validation. Each engine requires the
preceding facts to identify exactly one specific body part with an affirmed
orthopedic symptom, no already-detectable severity and no separate conflicting
details. Only then are unclear score words excluded from collected context, or
the affirmed correction added as a canonical score. Raw warnings and existing
scope/safety/focus routing still run first. Selected mixed fact/follow-up
questions reuse the same initial collection. No medical wording, severity
threshold, model, training, anatomy or approved CSV changes.

The initial question does not count as an invalid answer to a pending question.
The existing one-extra-attempt budget applies to later replies, survives language
changes and records continued uncertainty without a guessed severity. A clear
answer can complete the original assessment without repeating its body or onset.

## Fixed Challenge And Baseline

`backend/data/chat_initial_score_challenge.json` was saved and run on both engines
before runtime edits. Its original messages, expectations and byte hash are
unchanged. There are 24 cases, eight related groups across English, Filipino and
Taglish input cohorts with explicit reply preferences, not 24 independent
clinical cases or an automatic-language test. Four location types and three
existing onset categories are exercised, not an exhaustive anatomy evaluation.

- Strict state/routing/context result: 6/24 before, 24/24 after per engine,
  2/8 to 8/8 per cohort. No new clinical wording is included in this metric.
- State/category result excluding rejected-context hygiene: 9/24 before,
  24/24 after. Twelve uncertain/denied cases wrongly accepted definite scores;
  three affirmative-first corrections chose the denied category. Three
  denial-first corrections had correct categories but retained rejected text.
  Six exact-score controls passed throughout.
- Fixed dialogues cover 36 turns: 24 initial messages and twelve clear-score
  recoveries. Eight later guard groups plus transport/endpoint check per engine
  are separate from the before/after denominator. Dedicated Node 33/33; Python
  33/33 in 19.521 seconds.
- The endpoint replay uses Flask test-client requests for all 36 turns with
  database/external HTTP forbidden. Per-case synthetic budget clearing does not
  change any live limiter. The Node transport test mocks failure, cooldown and
  recovery; it is not itself actual HTTP to Flask.

Two later guard assumptions were corrected without runtime changes: existing
duration aliases support `3 hrs`, not `3d`, and a different body's fresh symptom
can start a new concern during screening. The safety guard now supplies an
unclear score answer to the existing pending screen. These guard corrections
are not accuracy improvements; the primary fixed challenge was unchanged.

## Verification

- All Node tests: 1,736/1,736.
- Backend chatbot-only regression: 976/976 in 433.795 seconds. Existing display-
  state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Production build: success, 1,491 modules.
- Existing real local Flask/Node transport suites: general 87/87, boundaries
  27/27, ambiguity 60/60 and scope 72/72; prior fixture hashes unchanged.
- Five synthetic local browser turns, default desktop viewport. Actual Flask
  clarifies the English all-in-one estimate, then accepts `2 po` while retaining
  right-wrist/recent details. After a UI reset, a Taglish initial qualified score
  during an injected outage uses the fallback; `2 po` during cooldown completes
  Filipino mild/days guidance for the left elbow. A current warning bypasses HTTP.
  Three chat requests: two actual Flask responses and one injected failure; two
  local bypass turns. No captured warning/error console logs. Screenshot inspected,
  no new mobile-layout or hosted-browser claim. Fixture restored healthy, temporary
  tabs/servers closed, both preview ports verified no longer listening.
- `git diff --check` passes.

This is not a new full-backend, clinical, diagnostic or independent bilingual
accuracy result.
No hosted chatbot POST, provider/key use, deployment, accounts, clinic records,
schema or authentication-setting changes. Frozen review packets were not opened
or modified; independent review remains pending.

## Limits And Next Task

This only supports selected suffix forms on fresh single-concern descriptions.
Other sentence positions, trailing symptom/onset clauses, arbitrary punctuation,
unsupported estimates, longer text, decimals and out-of-range values are not
covered. A candidate/helper rejection is not proof that all other existing
parsers handle an input safely. Existing exact-score and follow-up paths remain
separate; do not generalize these 24 cases to all symptom messages.

Next: separately fix and measure score qualifiers inside a symptom sentence,
including onset after the score, while retaining all clear details and warning
priority. Keep independent clinician/Filipino review separate from development
pass rates; the Groq lab remains synthetic-only and outside live chat.

That sentence-internal follow-up is now recorded in
`CHATBOT_INLINE_SCORE_CHECKS.md`. It extends the same policy to version 2. The
results and version-1 policy hash recorded here are historical; that hash is not
the current policy hash. The original fixed initial-message challenge is unchanged.

## Reproduce

From repository root, PowerShell:

```powershell
rtk npm run test:chat-initial-score
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_initial_score.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite ambiguity
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scope
rtk npm run build
```

Exact-byte SHA-256:

- Fixed initial challenge: `10a3df044dda72988a74a2d7a160265bc33cfede40c706d4cf7b5f337a1d2314`.
- New initial-boundary policy: `b99446a67d1b2774eea0f05a110f4a542c990bde6a247c2714ba4f8d5ec33196`.
- Prior statement policy: `da73584a3fe742a998dbca32c03a8c7c41c42573091f6e27f6405f0905e3900c`.
- Prior ambiguity policy/copy: `07ace31762346b319ca2acae142c7af5060af2c695dc4f4d6d0d7b76aa462b55`.
- Prior short-score policy: `336dd14c5026b2aa3ebd23b1e7a7f5f674f5c3d48fc71205e478502978f27863`.
- Medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved-CSV copies: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
