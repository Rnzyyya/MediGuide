# Scores Before The Reported Onset

Date: 2026-10-24. Base checkout: `207e14b25f9e24afbc04ffec82a128371d5defb1`,
with earlier local chatbot/prototype changes preserved. Researcher-authored
software regression evidence, not independent clinical or language accuracy.

## Change

Selected fresh complaints such as `My right wrist hurts around 5/10 today` and
`Masakit ang kaliwang siko ko, sa tingin ko 5/10 ilang araw` retain their clear
body, side and onset without treating the uncertain score as definite. Selected
two-clause corrections before the onset retain only the affirmed value.

The existing Python/JS initial-message parser is extended, not replaced by a
separate clinical path. `chat_initial_score.json` version 2 adds a finite inline
boundary pattern and trailing-onset grammar. The old terminal-suffix path runs
first. The additional path requires the remainder to end with a supported onset
expression and the preceding score clause to match the existing finite score-
statement/ambiguity grammar in full. It moves the clear onset into the collected
facts without translating it, then reuses the existing body/symptom validation.

The 320-character limit, absent/`ASK_SYMPTOMS` stage, no prior complaint text or
symptom history, single specific affirmed orthopedic concern and no preceding
severity/separate conflicting details remain required. Selected whitespace,
punctuation and `and`/`at` forms are covered. Trailing onset forms are enumerated
in the shared policy, not arbitrary trailing text. Supported mixed fact/follow-up
questions use the same collection path. Raw warnings and existing scope/focus/
safety rules still precede collection; clarification remains bounded and retains
reply preference. No new medical copy, threshold, model, training, anatomy or
approved CSV changes. Prior approvals do not independently validate this parsing.

## Fixed Challenge And Baseline

`backend/data/chat_inline_score_challenge.json` was saved and run on both engines
before runtime edits. Original messages, expectations and exact-byte hash remain
unchanged: 24 cases, eight related groups across English, Filipino and Taglish
input cohorts, with explicit reply preferences. These are not 24 independent
clinical cases or an automatic-language evaluation.

- Strict state/routing/context: 6/24 before, 24/24 after per engine; 2/8 to 8/8
  per input cohort. No new wording expectation is included in this metric.
- State/category excluding rejected-context hygiene: 9/24 before, 24/24 after.
  Twelve uncertain/denied cases wrongly accepted definite scores, three
  affirmative-first corrections selected denied categories, and three denial-
  first corrections had correct categories but retained rejected text. Three
  exact-score and three previously supported uncertainty controls passed before
  and after. Do not describe all 18 strict failures as wrong clinical categories.
- Fixed full-dialogue replay: 39 turns, including fifteen clear-score recoveries.
  Eight later guard groups plus one transport/endpoint check per engine are
  separate from the fixed before/after denominator. Dedicated Node 33/33;
  Python 33/33 in 23.739 seconds.
- The Flask test-client endpoint check replays all 39 turns with database and
  external HTTP forbidden. Per-case synthetic budget clearing does not change a
  live limiter. The dedicated Node failure/cooldown/recovery check mocks HTTP;
  it is not actual Flask HTTP.

One later guard expectation was corrected: the existing joint safety-screen
condition distinguishes severe recent symptoms from several-day symptoms. The
guard now checks both existing paths with the affirmed high score and retained
onset. No runtime or medical threshold was changed for that correction, and it
does not validate the rule clinically. The primary challenge remained unchanged.

## Verification

- All Node tests: 1,769/1,769.
- Backend chatbot-only regression: 1,009/1,009 in 401.956 seconds. Existing display-
  state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Production build: success, 1,491 modules.
- Existing real local Flask/Node transport suites: general 87/87, boundary
  27/27, ambiguity 60/60 and scope 72/72, prior fixture hashes unchanged.
- Five local browser turns, default desktop viewport: actual Flask clarifies an
  English score before `today`, then `2 po` completes mild/recent wrist guidance.
  After a UI reset, the Filipino score-before-onset message during an injected
  outage uses the fallback; its `2 po` reply during cooldown completes mild/days
  elbow guidance. A current warning bypasses HTTP. Three chat requests: two actual
  Flask responses and one injected failure, two local bypass turns. No captured
  warning/error console logs. Screenshot inspected; no new mobile-layout or
  hosted-browser claim. Fixture restored healthy; temporary tabs/servers closed,
  both preview ports verified no longer listening.
- `git diff --check` passes.

This is not a new full-backend, independent bilingual, diagnostic or clinical-
accuracy result.
No hosted chatbot POST, provider/key use, deployment, accounts, clinic records,
schema/authentication changes or frozen review packet access. Independent
clinical/Filipino review remains pending; Groq remains synthetic-only and separate.

## Limits And Next Task

Only selected fresh single-concern forms ending in enumerated onset expressions
are covered. Arbitrary sentence order, unsupported onset language, additional
trailing symptoms, uncertain/denied onset, decimals, out-of-range scores, longer
text and later-stage sentence parsing remain outside this change. Helper
rejection is not proof that every other existing parser handles an input safely.
The prior fixed initial-message challenge and all its expectations remain intact.

Next: consolidate the new initial/inline and pending-score forms into multi-turn
real local HTTP failure/cooldown/recovery conversations with explicit language
switches and warning priority. Keep independent review and development pass rates
separate, without enabling Groq or writing live clinic data.

That combined real-HTTP score-conversation follow-up is now recorded in
`CHATBOT_SCORE_INTEGRATION_CHECKS.md`; the results here remain the historical
inline-parsing task results.

## Reproduce

From repository root, PowerShell:

```powershell
rtk npm run test:chat-inline-score
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_inline_score.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite ambiguity
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scope
rtk npm run build
```

Exact-byte SHA-256:

- Fixed inline challenge: `d37ba5a7f1d8d942b6d63db84b03c8b2e486413318c16eadd99394ebb5b49c1c`.
- Updated initial-boundary/onset policy: `8d6f7f7bf621e1703299d4c6c5c64d5b400c287c1087dacd29a8ad92e5248b5d`.
- Prior fixed initial challenge: `10a3df044dda72988a74a2d7a160265bc33cfede40c706d4cf7b5f337a1d2314`.
- Statement policy: `da73584a3fe742a998dbca32c03a8c7c41c42573091f6e27f6405f0905e3900c`.
- Ambiguity policy/copy: `07ace31762346b319ca2acae142c7af5060af2c695dc4f4d6d0d7b76aa462b55`.
- Short-score policy: `336dd14c5026b2aa3ebd23b1e7a7f5f674f5c3d48fc71205e478502978f27863`.
- Medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved-CSV copies: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
