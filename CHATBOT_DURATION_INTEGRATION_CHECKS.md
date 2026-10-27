# Duration Transport Conversation Checks

Date: 2026-10-25. Local researcher-authored regression evidence, not deployment
or a clinical-accuracy measurement.

## Scope

Nine fixed conversations contain 108 turns: three related conversation families
across English, Filipino and Taglish inputs, with explicit reply preferences and
language changes. They are not 108 independent clinical cases or an automatic
language-detection evaluation. The fixture was saved and hashed before direct
replay; original messages, expectations and hash remained unchanged. No fixture
authoring corrections or chatbot runtime fixes were needed in this task.

The families cover:

- A: incompatible duration alternatives, language change during clarification,
  affirmed-first correction, failure/cooldown/recovery, new concern and warning.
- B: denied onset, a second uncertain replacement reaching the existing bounded
  clarification limit, later clear onset, reversed correction and warning.
- C: same-category alternatives retaining their wording, severe recent correction,
  a language switch during screening, uncertain/retained safety outcomes and reset.

Body part, side, severity, duration, duration clarification count/uncertainty,
collected history, assessment/feedback/navigation and warning routing are checked.
The shared fixture contract now supports `duration_clarifications` and
`duration_uncertain`. Negative tests reject misspellings, bool/string/fractional
counters, invalid booleans and malformed history lists. Mutation checks detect
dropped/reused budgets, missing affirmed onset and retained denied duration.
The browser checker rejects a present non-boolean duration uncertainty flag;
the Python test assertion rejects boolean-as-integer counter equivalence.
These are test assertions, not new production assessment rules.

## Real Local HTTP Results

| Cohort | Conversations | Passed Turns | Requests | Flask Responses | Injected Failures |
|---|---:|---:|---:|---:|---:|
| English | 3/3 | 36/36 | 26 | 18 | 8 |
| Filipino | 3/3 | 36/36 | 26 | 18 | 8 |
| Taglish | 3/3 | 36/36 | 26 | 18 | 8 |
| Total | 9/9 | 108/108 | 78 | 54 | 24 |

The 24 injected failures comprise 15 unavailable responses and nine malformed
responses. Fifteen cooldown turns and fifteen local warning/safety turns bypass
chat HTTP; 36 recovery turns receive actual Flask responses. The test advances
only the Node clock to exercise cooldown recovery, not the production timeout.
Database and external HTTP access are forbidden in the synthetic Flask fixture.
The runner restores temporary globals/fixture health and shuts down each local
server. No hosted API, account, appointment, clinic message or provider is used.

## Regression Verification

- Dedicated Node suite: 17/17, including all nine fallback dialogues, negative
  assertions and all three mock-transport replays with global-state restoration.
- Dedicated backend suite: 13/13 in 10.011 seconds, including 108 Flask test-client
  turns. These do not inject network failures; the actual HTTP runner does that.
- Final backend integration subset: 59/59 in 45.021 seconds, including the new
  thirteen tests. This is not a new full-backend/chatbot-suite total.
- All Node tests: 1,836/1,836. Production build: 1,493 modules. Whitespace passes.
- Five older real local suites pass unchanged: general 87/87, boundaries 27/27,
  ambiguity 60/60, scope 72/72 and scores 96/96, with original fixture hashes.

No new medical copy/thresholds, model/training, anatomy, approved CSV, duration
grammar or chatbot runtime changes. No browser/UI/hosted verification or deployment
claim. The earlier preliminary physician feedback remains limited to the sample
reported by the user; this development suite is not independent clinical review.
Frozen review material, production accounts, schema and auth settings were untouched.

## Next Task

Save a separate fixed challenge for conflicting or denied duration clauses in
initial/all-in-one complaints. Measure the current complete routing before
changing parsing; preserve clear body/side/severity and existing warning priority.
Do not generalize helper rejection or these related fixtures to full-parser safety.

## Reproduce

From the repository root in PowerShell:

```powershell
rtk npm run test:chat-duration-integration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_duration_integration.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite durations
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*integration.py
rtk proxy node --test scripts/test-*.mjs
rtk npm run build
```

Exact-byte SHA-256:

- New fixed conversations: `4c18317b349b60527b525e91a24ba2b6500ffaf43bb1d709c952c2a65c56b6bc`.
- Duration policy unchanged: `fec83b677bf56a5ff834580fe0a8ce43d980e94415d254f560221498df4c3d86`.
- Earlier duration challenge unchanged: `adfacbc1a2c10bcf59a0896245d4535e896e4052bc40ef99f466a2bd6906986c`.
- Medical rules unchanged: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy unchanged: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved CSV copies unchanged: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
