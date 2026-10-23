# Multi-Concern Paraphrase Checks

Date: 2026-10-23. Base: `96d7450964d9fe5a762a7ad32e29cb0b8c57fdab`.
Researcher-authored development tests, not independent language, diagnostic or
clinical accuracy. No clinician approval is implied.

## Changes

Both engines now recognize selected independently named symptom clauses joined
by commas, sentences, exclamation marks, line breaks, or `whereas`, `while`,
`habang`, and `samantalang`, in addition to existing separators. Every selected
clause still needs exactly one recognized specific location and a symptom
remaining after the existing finite denial filters. Empty punctuation fragments
are ignored; decimal points followed by a
digit are not sentence separators. The existing 2-4 clause and 2,000-character
bounds, denial exclusions and non-report checks remain in place.

These complaints ask for one concern first. The bot does not silently assign
one body's side, severity or onset to another. Shared-predicate complaints such
as `My knee and elbow hurt 4/10 for three days` keep their existing behavior.

A second fix closes a pending-clarification loophole: naming one body type is
not enough to select it when the same message still contains separate sides or
conflicting details. The existing one-extra-attempt limit remains. An explicit
single-concern restatement can still supply its own details or be asked for
missing details; a language-only switch does not consume the attempt.

This is finite clarification, not arbitrary clause understanding or a new
multi-patient/multi-body clinical assessment. Uncovered paraphrases can still
need clarification. Safety routing runs before these focus checks.

## Fixed Development Challenge

`backend/data/chat_scope_paraphrase_challenge.json` was saved and both runners
executed before runtime edits. The original messages/expectations are unchanged.
It has 24 cases: eight related groups across English, Filipino and Taglish
inputs with explicit output preference, not 24 independent clinical cases or
an automatic-language-detection test.

- Before: 6/24 per engine, 2/8 in each input cohort.
- After: 24/24 per engine, 8/8 in each input cohort.
- Groups: comma, sentence, newline and conjunction variants; repeated conflicting
  sides and details during focus; explicit correction; shared-predicate control.
- Eight later guard groups are separate from the challenge. Frontend adds one
  failed-HTTP/cooldown test; backend adds one Flask test-client check covering
  all 24 cases / 33 endpoint turns including setup. Dedicated runners: 33/33
  each. Reused endpoint/guard checks are not extra unique cases.

No expectations were relaxed after a failure. The baseline failures motivated
finite separator coverage and rejection of still-conflicting selections.

## Verification

- All frontend: 1,579/1,579, using localhost access for synthetic fixtures.
- Full backend: 1,228/1,228 in 304.447 seconds, normal temporary-file access.
- Existing display-state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Build: 1,483 modules, success.
- Existing real local Flask/Node transport suites: general 87/87, boundaries
  27/27 and ambiguity 60/60 turns. These are not all-new-case recovery tests.
- Local browser: ten synthetic turns, 1280x720. English comma-separated facts
  trigger focus; a corrected left wrist collects its own score and onset, then
  summarizes mild/recent wrist pain without the old knee/elbow details. Filipino
  repeated left/right knee facts stay in focus; selecting a left wrist during an
  injected outage asks for fresh details and completes through cooldown. The
  final current warning bypasses the network. Seven chat requests: six actual
  Flask replies, one injected failure; two cooldown and one local emergency turn.
  Screenshots inspected, no new mobile-layout claim.
- Conversation reset, fixture restored healthy, temporary tabs closed and both
  preview helpers stopped; ports checked for no remaining listeners.

Screenshots are local thread artifacts in `chat-scope-paraphrase-checks/`, not
committed clinical records. No hosted chatbot POST, clinic writes, account,
schema or provider-setting changes. No medical response wording, clinical
threshold, anatomy, checked-in model or training-pipeline edits. Frozen review
packets were not opened or modified.

## Reproduce

From repository root (PowerShell):

```powershell
rtk npm run test:chat-scope-paraphrases
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_scope_paraphrases.py
rtk proxy node --test --test-reporter=spec "scripts/test-*.mjs"
rtk npm run build
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite ambiguity
```

Full backend, from `backend/`:
`rtk proxy .\flask_env\Scripts\python.exe -B -m unittest discover -q`.

Exact-byte SHA-256:

- New challenge: `9fec8dbf3338321d2d1eabbc1aa72e78b12e514d469d782aee73f8ff899d8a31`
- Updated scope policy: `a2c5f6db610518a5a30c8f3da8c7d00871a6be4a6d79ace881661269286f44a5`
- Medical rules (unchanged): `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`
- Anatomy (unchanged): `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`

## Next

Add a separately fixed multi-turn real-HTTP suite for these new paraphrases,
including malformed responses and recovery after a corrected concern. Continue
to keep independent clinical/Filipino review separate from developer tests.
Public release-version/health checks verify reported deployment identity only,
not hosted chat behavior or clinical correctness.
