# Approximate And Conflicting Pain Scores

Date: 2026-10-24. Base checkout: `207e14b25f9e24afbc04ffec82a128371d5defb1`,
with earlier local transport/short-score changes preserved. Researcher-authored
software regression, not independent clinical, diagnostic or language accuracy.

## Change

While the original chatbot is asking severity, selected whole answers such as
`around five`, `about 5/10`, `mga lima po` and `4-6/10` now prompt one-score
clarification rather than assigning a definite category. Both engines use
`backend/data/chat_score_ambiguity.json` and the existing short-score word map.

The finite grammar accepts selected estimate prefixes and two-to-four distinct
score alternatives, digits/known English or Filipino number words, optional
scale denominators and selected polite particles. Input must match the whole
grammar, be at most 80 characters and be at `ASK_SEVERITY`. Denominators are
removed before comparing alternatives: equivalent `4/10 or four/10` does not
create a new conflict. Exact short scores retain their earlier behavior.

Recognized ambiguous answers do not enter `original_message`, overwrite a score
or remove the existing body part, side, onset or reply preference. A supported
mixed fact/follow-up question can also clarify without treating its question as
a new symptom. A language-only change preserves the used attempt.

This reuses the existing one-extra-attempt severity budget. Repeated ambiguity
records severity as uncertain, collects missing onset if needed, then uses the
existing uncertainty guidance without a guessed category. A clear answer during
clarification clears the counter; an explicit score can correct an assessment
after uncertainty. Current warnings, safety questions and multi-body focus keep
priority. No medical urgency thresholds, training, model, dataset or anatomy
rules were changed. The new clarification text is researcher-authored and still
needs independent Filipino/clinical review; prior dataset approval does not
automatically approve it.

## Fixed Challenge And Baseline

`backend/data/chat_score_ambiguity_challenge.json` was saved and run on both
engines before runtime edits. All original messages/expectations remain unchanged.
It contains 24 cases: eight related groups across English, Filipino and Taglish
input cohorts with explicit reply preferences, not 24 independent clinical cases
or an automatic-language evaluation. Six cases are exact-score controls.

- Strict result, including the new targeted clarification wording: 6/24 before,
  24/24 after per engine, 2/8 to 8/8 per input cohort.
- State/routing result without the wording check: 18/24 before, 24/24 after per
  engine. Six estimate/range cases previously accepted a definite score. Twelve
  others already clarified with the generic prompt; their change is wording,
  not a newly fixed unsafe assignment. Six controls passed before and after.
- Eight later guard groups and one transport/endpoint check per engine are
  separate from the fixed challenge. Dedicated Node 33/33 and Python 33/33.
  The Flask endpoint check replays the 24 cases with setup, 48 requests, using
  only a cleared independent synthetic request budget. No live limiter change.

Do not report the strict 6/24-to-24/24 result as a clinical accuracy increase.

## Verification

- All Node tests: 1,670/1,670, loopback access for local synthetic fixtures.
- Backend chatbot-only regression: 910/910 in 357.012 seconds. Not a new
  full-backend-suite result. Existing display-state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Production build: success, 1,487 modules.
- Existing actual local Flask/Node transport suites: general 87/87, boundary
  27/27, ambiguity 60/60 and scope 72/72, with unchanged fixture hashes.
- Local browser: six invented turns, default desktop viewport. Actual Flask
  collects the wrist concern, clarifies an approximate explicit score, then
  changes language without resetting the attempt. A repeated range during an
  injected outage becomes uncertain rather than a definite category. A clear
  `3/10` correction completes the existing mild/recent guidance during cooldown;
  a current emergency bypasses HTTP. Four requests: three actual Flask replies
  and one injected fault; two local bypass turns. No captured console warnings/
  errors. Screenshot inspected; no new mobile-layout claim. Fixture restored
  healthy and temporary tabs/preview helpers closed.

No hosted chatbot POST, Groq/key use, account, clinic-record, schema,
authentication/provider setting or deployment changes. Frozen review packets
were not opened or modified. Independent review remains pending.

## Limits And Next Task

This is not general numeric language understanding. The new grammar does not
cover every negated, hypothetical, out-of-range, decimal, free-form or longer
sentence, nor score ranges outside the pending severity question. Tests showing
that those inputs do not activate this helper are not proof of their behavior
through every other existing parser. Recognition bounds are not clinical safety
validation. The next task is a separately fixed challenge for negated/qualified
score sentences and corrections, checking the complete dialogue rather than only
the helper. Keep independent clinician/Filipino review and any later synthetic
Groq wording review separate from development scores.

That pending-severity follow-up is now recorded in
`CHATBOT_SCORE_STATEMENT_CHECKS.md`; the results above remain the historical
ambiguity-task results. Initial all-in-one descriptions still need separate work.

## Reproduce

From repository root, PowerShell:

```powershell
rtk npm run test:chat-score-ambiguity
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_score_ambiguity.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scope
rtk npm run build
```

Exact-byte SHA-256:

- Fixed challenge: `8f76324097c5a4f8c90a5de1a45be41edfce9dbb6ff24fd30087528e1b2b5974`.
- New ambiguity policy/copy: `07ace31762346b319ca2acae142c7af5060af2c695dc4f4d6d0d7b76aa462b55`.
- Existing short-score policy, unchanged: `336dd14c5026b2aa3ebd23b1e7a7f5f674f5c3d48fc71205e478502978f27863`.
- Medical rules, unchanged: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy, unchanged: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved-CSV copies, unchanged: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
