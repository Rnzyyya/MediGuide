# Initial-Duration Transport Checks

Date: 2026-10-25. Local development regression evidence, not a deployment or
clinical-accuracy result.

## Fixed Conversations

Nine researcher-authored conversations contain 108 turns: three related families
across English, Filipino and Taglish inputs, with explicit reply preferences and
switches. The fixture was saved and hashed before its first replay. All original
messages, expectations and the hash stayed unchanged; no fixture corrections or
chatbot runtime fixes were needed in this task. These are not 108 unique clinical
cases, unseen examples or an automatic language-detection evaluation.

- Family A: fresh all-in-one duration uncertainty, later denial, language switch,
  affirmed correction, failure/cooldown/recovery, fresh same-category alternatives,
  retained wording, warning and reset.
- Family B: fresh denied estimate during a failed request, uncertain replacement
  and bounded clarification, later clear onset, a new complaint without a pain
  score, polite score completion, current onset, warning and reset.
- Family C: fresh affirmed correction during an outage, language switches,
  severe recent denied-first correction, safety-screen uncertainty and retention,
  emergency bypass, reset and a fresh single-estimate control.

Every turn checks body/side, severity/duration, duration and severity clarification
counters/uncertainty, language, warning flags and assessment/feedback/navigation.
Selected turns also check preserved state and collected-history inclusions and
exclusions. Negative/mutation checks exercise invalid counters/booleans, malformed
lists, missing onset and retained denied text. Existing strict expectation schemas
were reused; no new production assessment rules or shared schema changes.

## Real Local HTTP

| Input Cohort | Conversations | Passed Turns | Requests | Flask Responses | Injected Failures |
|---|---:|---:|---:|---:|---:|
| English | 3/3 | 36/36 | 25 | 17 | 8 |
| Filipino | 3/3 | 36/36 | 25 | 17 | 8 |
| Taglish | 3/3 | 36/36 | 25 | 17 | 8 |
| Total | 9/9 | 108/108 | 75 | 51 | 24 |

Failures comprise 15 unavailable and nine malformed responses. Eighteen cooldown
turns and fifteen local warning/safety turns bypass chat HTTP; 39 recovery turns
receive actual Flask replies. The runner advances only the Node test clock to
exercise recovery, not the production timeout. Each cohort stays within the
existing 30-request fixture cap. Database and external HTTP access are forbidden.
The runner restores temporary globals/fixture health and closes its local server.

The mock-transport tests separately verify request counts and restoration of
fetch, clock and navigator state. Flask test-client replays check all 108 turns,
but do not simulate actual network failures; the real local HTTP runner does.

## Verification

- Dedicated Node suite: 17/17, including nine fallback dialogues and three mock
  transport replays.
- Dedicated backend suite: 13/13 in 12.799 seconds, included in the final backend
  integration subset of 72/72 in 65.846 seconds. Not a new full-backend/chatbot-suite
  total.
- All Node tests: 1,886/1,886. Build passes with 1,495 modules. Whitespace passes.
- Six older actual local HTTP suites pass unchanged: general 87/87, boundaries
  27/27, ambiguity 60/60, scope 72/72, scores 96/96 and durations 108/108, with
  original fixture hashes.

No chatbot runtime, medical copy/threshold, trained model/features, anatomy,
approved CSV, duration grammar, provider/key use or deployment changes. No new
browser/UI/hosted verification claim. Accounts, clinic records, schema/auth
settings, paper code snapshots and frozen review material were untouched.
Preliminary limited physician feedback remains separate from formal independent
review. Passing these related development cases is not clinical or diagnostic
accuracy, nor evidence that every unsupported phrase is safe.

## Next Task

Save a separate fixed challenge for sentence-internal duration clauses followed
by symptom or score details, for example `My right wrist hurts for two days or
maybe two weeks, 3/10`. Measure complete current routing before widening parsing;
preserve clear facts, warning priority and bounded clarification. Combined
uncertainty and arbitrary word orders remain outside the current parsing claim.

## Reproduce

From the repository root in PowerShell:

```powershell
rtk npm run test:chat-initial-duration-integration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_initial_duration_integration.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite initial-durations
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*integration.py
rtk proxy node --test scripts/test-*.mjs
rtk npm run build
```

Exact-byte SHA-256:

- New fixed conversations: `6d5e38f479c1e03864b9cca78e59fb52c18bcfdde40d693abfa2b7d81224766d`.
- Initial-duration policy unchanged: `e2ce642a07ded4f78b50ce3bb37ca190dd7ee521df9e9dc8584362ca8fe971e9`.
- Earlier initial-duration challenge unchanged: `251d9bcbec00653852ce201ef32bf0c7af0216f46e79d902f81134c9884bdd83`.
- Pending-duration grammar unchanged: `fec83b677bf56a5ff834580fe0a8ce43d980e94415d254f560221498df4c3d86`.
- Medical rules unchanged: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy unchanged: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved CSV copies unchanged: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
