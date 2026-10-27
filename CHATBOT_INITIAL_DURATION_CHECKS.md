# Initial-Duration Conversation Checks

Date: 2026-10-25. Local development evidence, not a deployment or clinical score.

Historical suffix-only revision below. The later finite internal-clause
extension and its separate fixed challenge are recorded in
`CHATBOT_INTERNAL_DURATION_CHECKS.md`; old primary fixtures remain unchanged.

## Change

Fresh, single-concern messages can now use the existing pending-duration grammar
for selected uncertain/denied temporal suffixes and corrections. For example,
`My right wrist hurts 3/10 for two days or maybe two weeks` retains the wrist,
right side and mild intensity, but asks when it started instead of treating an
uncertain onset as definite. Supported corrections keep only affirmed duration
text. Same-category alternatives retain their wording rather than becoming an
invented exact onset; single estimates keep their existing behavior.

The splitter reuses the existing initial-score clause boundaries and pending-
duration detector. It is limited to 320 total characters and a complete supported
suffix within the existing 160-character grammar. Callers require no collected
complaint, one specific affirmed body concern, an orthopedic signal, no earlier
duration in the facts and no separately scoped details. Recognized score
statements/uncertainty are left on their existing path. Missing intensity is
still collected first. Raw warnings, safety/focus routing and the existing
clarification budget remain ahead of routine guidance.

No medical wording, urgency/category thresholds, trained model/features, anatomy,
approved dataset or existing duration/score grammar changed. This is not broader
initial/inline parsing for every possible word order or mixed uncertainty.

## Fixed Challenge

`backend/data/chat_initial_duration_challenge.json` was saved and hashed before
runtime changes. It contains 24 cases: eight related groups across English,
Filipino and Taglish inputs with explicit reply preferences. It is not an unseen
test set or automatic language-detection/independent clinical evaluation.

The groups cover cross-category alternatives, bounded ranges, denied estimates,
uncertain correction replacements, both correction orders, single estimates and
same-category alternatives. Strict state/routing/history checks improved from
3/24 to 24/24 in each engine. Three single-estimate controls passed throughout.
Some denied-first corrections already had the correct category but retained
rejected text; the strict score includes history hygiene, not only category.
All original messages, expectations and the fixture hash stayed unchanged.
The complete fixed dialogues cover 36 turns, including twelve clear-onset
recoveries. There were no primary fixture authoring corrections.

Eight later guard groups are separate from the fixed challenge. They cover
stage/type/length limits, recognized score clauses, one-body/focus gating,
affirmed and same-category wording, bounded attempts/language changes, raw
warnings/severe-recent screening, missing/verbal severity, mixed self-care
questions and fresh resets. The helper also refuses already-known onset in its
preceding facts. Helper rejection alone is not complete-parser safety evidence.

## Verification

- Dedicated Node suite: 33/33, including a mock HTTP failure/cooldown/recovery.
- Dedicated backend suite: 33/33 in 24.687 seconds, including all 36 Flask
  test-client turns with database and external HTTP forbidden.
- All Node regression tests: 1,869/1,869. Build passes with 1,495 modules.
- Full backend chatbot-only regression: 1,101/1,101 in 437.666 seconds, not the
  entire backend suite. Existing display-state fingerprint remains
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Six existing real local HTTP suites pass with unchanged fixtures: general
  87/87, boundaries 27/27, ambiguity 60/60, scope 72/72, scores 96/96 and durations
  108/108. They regress existing transport paths, not every new initial form.
- Five invented browser turns verify actual Flask initial clarification and a
  Filipino switch, correction during an injected outage, cooldown self-care and
  immediate emergency bypass. Counters show three chat requests: two actual
  Flask responses and one injected failure; follow-up and warning bypass HTTP.
  Captured warning/error logs were empty. Fixture health was restored, only the
  temporary tabs were closed, and both local servers were verified stopped.
- Whitespace checks pass. No hosted verification, provider use, production
  deployment, clinic/account/schema/auth writes or frozen-review access.

Browser proof: `initial-duration-clarification.png` in this chat's local
visualizations folder. Preliminary physician feedback remains limited to the
actual reply sample reported by the user; later parsing changes do not inherit
system-wide approval. Formal independent review remains separate.

## Next Task

Create fixed multi-turn transport conversations that combine initial-duration
clauses with later corrections, language changes and real local API recovery.
Then investigate sentence-internal duration clauses with trailing symptom/score
details using a separate challenge, before widening the grammar.

## Reproduce

From the repository root in PowerShell:

```powershell
rtk npm run test:chat-initial-duration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_initial_duration.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite durations
rtk npm run build
```

Exact-byte SHA-256:

- Fixed challenge: `251d9bcbec00653852ce201ef32bf0c7af0216f46e79d902f81134c9884bdd83`.
- New initial-duration policy: `e2ce642a07ded4f78b50ce3bb37ca190dd7ee521df9e9dc8584362ca8fe971e9`.
- Pending-duration policy unchanged: `fec83b677bf56a5ff834580fe0a8ce43d980e94415d254f560221498df4c3d86`.
- Initial-score policy unchanged: `8d6f7f7bf621e1703299d4c6c5c64d5b400c287c1087dacd29a8ad92e5248b5d`.
- Medical rules unchanged: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy unchanged: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved CSV copies unchanged: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
