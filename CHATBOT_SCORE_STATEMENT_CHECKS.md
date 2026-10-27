# Negated And Qualified Pain-Score Replies

Date: 2026-10-24. Base checkout: `207e14b25f9e24afbc04ffec82a128371d5defb1`,
with earlier local chatbot/prototype work preserved. Researcher-authored software
regression evidence, not independent clinical, diagnostic or language accuracy.

## Change

During a pending `ASK_SEVERITY` question, selected whole replies such as
`not around 5/10`, `hindi 4-6/10` and `I think 5/10` now clarify instead of
accepting a definite score. Selected two-clause corrections work in either order:
`not about 7/10, I mean 3/10` and `3/10, not about 7/10` retain only `3/10`.
An uncertain replacement, or two denied values, still needs clarification.

Both engines share `backend/data/chat_score_statement.json`, the existing score
word map and the finite estimate/range patterns. This is whole-statement parsing,
at most 160 characters and only at pending severity. Supported denial, report and
qualification prefixes, comma-separated correction forms and polite particles
are enumerated in the policy. It is not free-form number extraction.

Recognized unclear replies do not enter the original symptom context or assign
a score. Supported positive corrections store the affirmed score alone, not the
denied clause. Body part, side, onset and reply preference survive; zero is not
lost. The existing one-extra-attempt clarification budget remains bounded.
Selected mixed fact/follow-up questions use the same collection path. Raw current
warnings, pending safety questions and multi-body focus keep priority before
score collection. High affirmed corrections still enter the existing safety flow.

This reuses the existing generic clarification/uncertainty text and severity
thresholds. No new medical copy, training, model, anatomy or approved CSV changes.
Parsing and dialogue behavior still need independent clinical/Filipino review.

## Fixed Challenge And Baseline

`backend/data/chat_score_statement_challenge.json` was saved and run against both
engines before runtime edits. Its messages, expectations and exact-byte hash did
not change. It has 24 cases: eight related groups across English, Filipino and
Taglish input cohorts, with explicit reply preferences. These are not 24
independent clinical cases or an automatic-language evaluation.

- Strict state/routing/context result: 6/24 before, 24/24 after per engine,
  2/8 to 8/8 per input cohort.
- State/category result excluding rejected-text hygiene: 9/24 before, 24/24
  after. Twelve denied/qualified cases wrongly accepted a definite score; three
  affirmative-first corrections selected the denied category. Three denial-first
  corrections already got the category right but retained rejected text. Six
  exact-score controls passed before and after.
- The final fixed dialogue checks cover 60 turns, including setup and twelve
  clear-score recoveries. Eight later guard groups plus one transport/endpoint
  test per engine are separate, not added to the fixed before/after denominator.
- Dedicated Node 33/33; Python 33/33 in 37.464 seconds. Guards exposed unsupported
  uncertain replacements with `I mean` / `pala` and doubly denied values. The
  shared parsing policy was extended; the primary challenge was not rewritten.
- The Python endpoint test replays the fixed cases through Flask, 60 requests,
  with database/external HTTP forbidden. Per-case request-budget clearing affects
  only that isolated synthetic process; live rate limits were not changed.

Do not present these development pass rates as real-world or clinical accuracy.

## Verification

- All Node tests: 1,703/1,703.
- Backend chatbot-only regression: 943/943 in 444.145 seconds. This is not a new
  full-backend-suite result. Existing display-state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Production build: success, 1,489 modules.
- Existing actual local Flask/Node transport suites: general 87/87, boundary
  27/27, ambiguity 60/60 and scope 72/72, with their fixture hashes unchanged.
- Six local browser turns at the default desktop viewport: actual Flask collects
  right-wrist pain today, clarifies a denied estimate and switches reply language.
  An injected outage then uses the fallback for an affirmative-first correction;
  Filipino mild/recent guidance appears, not the denied higher score. A supported
  self-care follow-up during cooldown and a current emergency warning bypass HTTP.
  Four chat requests: three actual Flask responses and one injected failure.
  No captured warning/error console logs. Screenshot inspected; no new mobile-
  layout or hosted-browser claim. Fixture restored healthy; temporary tabs and
  both preview servers closed, ports verified no longer listening.
- `git diff --check` passes.

No hosted chatbot POST, Groq/provider/key use, account, clinic-record, schema,
authentication setting or deployment changes. Frozen clinician/holdout packets
were not opened or modified. Independent review remains pending.

## Limits And Next Task

This does not cover every negation, qualifier, punctuation form, third clause,
hypothetical, decimal, out-of-range value or longer sentence. Helper rejection is
not proof that other existing parsers handle unsupported inputs safely. The fix
is limited to the pending severity question, including selected mixed follow-ups.

Next: a separately fixed full-dialogue challenge for initial all-in-one symptom
descriptions containing body, onset and denied/qualified scores. Check which
details can be retained without guessing the score, and preserve warning priority.
Keep independent clinical/Filipino review and any later synthetic Groq wording
review separate from development metrics.

That initial-message suffix follow-up is now recorded in
`CHATBOT_INITIAL_SCORE_CHECKS.md`. The results above remain historical statement-
task results; arbitrary sentence positions still require separate work.

## Reproduce

From repository root, PowerShell:

```powershell
rtk npm run test:chat-score-statement
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_score_statement.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite ambiguity
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scope
rtk npm run build
```

Exact-byte SHA-256:

- Fixed challenge: `6c6e450cd63cef4868fdf48a07ef5ed1a9e406ae2fd0cbffe9df3a588eb9995e`.
- New statement policy: `da73584a3fe742a998dbca32c03a8c7c41c42573091f6e27f6405f0905e3900c`.
- Existing short-score policy: `336dd14c5026b2aa3ebd23b1e7a7f5f674f5c3d48fc71205e478502978f27863`.
- Existing ambiguity policy/copy: `07ace31762346b319ca2acae142c7af5060af2c695dc4f4d6d0d7b76aa462b55`.
- Medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved-CSV copies: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
