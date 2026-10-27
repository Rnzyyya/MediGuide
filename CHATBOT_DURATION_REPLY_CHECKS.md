# Pending-Duration Reply Checks

Date: 2026-10-25. Local development evidence, not clinical accuracy or deployment.

## Behavior

The original deterministic chatbot now clarifies selected whole temporal replies
while waiting at `ASK_DURATION`. The shared finite grammar is limited to 160
characters and uses each engine's existing duration detector and coarse categories.
It does not change medical wording, thresholds, the model, anatomy or approved CSV.

- `two days or maybe two weeks` stays uncertain and asks for clarification.
- `not about three days` supplies no affirmed onset and does not become three days.
- `two days, not about a week` and the reversed correction collect only two days.
- An uncertain replacement inside a correction still needs clarification.
- A single estimate such as `about three days` remains usable. Alternatives in
  the same existing coarse category retain their original wording; no exact
  onset is invented from them.
- Clear body part, side, severity and reply preference survive clarification.
  The existing attempt budget, safety/focus priority and new-concern reset remain.

`chat_duration_reply.py` and `chatDurationReply.js` consume one shared policy.
Context collection stores only affirmed correction text. Supported mixed
fact/self-care questions use the same path. No generative provider is called.

## Fixed Challenge

`backend/data/chat_duration_reply_challenge.json` was saved and hashed before
runtime edits: 24 researcher-authored cases, eight related groups across English,
Filipino and Taglish inputs with explicit reply preferences. There are 60 turns
including setup and twelve clear-onset recoveries. All original messages,
expectations and the exact-byte hash stayed unchanged.

Strict state/routing/context results improved from 6/24 to 24/24 in each engine.
The six controls passed before and after. The strict failures include history
hygiene: some corrections already selected the correct category but retained
denied text. This is not a state-category-only or clinical-accuracy increase.
The three cohorts contain related forms, not 24 independent clinical scenarios
or an automatic language-detection evaluation.

Eight later guard groups are separate from that fixed challenge. They check
stage/type/length/whole-answer bounds, same-category estimates, denied values,
uncertain replacements, bounded clarification/language changes, mixed questions,
warnings/safety/focus, severe recent routing and new-concern resets. Guards
exposed ambiguous replacements and unknown detector results being accepted as
clear; the helpers now clarify both. A test-only import path was also corrected,
not counted as a chatbot behavior improvement.

## Verification

- Dedicated Node tests: 33/33, including mock HTTP failure/cooldown/recovery.
- Dedicated backend tests: 33/33 in 27.087 seconds, including 60 Flask test-client
  requests with database and external HTTP forbidden.
- Full Node regression: 1,819/1,819. A restricted-sandbox run could not connect to
  loopback fixtures; the rerun with local connection access passed.
- Full backend chatbot-only regression: 1,055/1,055 in 416.589 seconds, not the
  entire backend suite. Existing display-state fingerprint remains
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Existing real local Node/Flask suites: general 87/87, boundaries 27/27,
  ambiguity 60/60, scope 72/72 and scores 96/96. Fixture hashes stayed unchanged.
  These are regression checks, not a new duration-specific recovery suite.
- Production build passes: 1,493 modules. Whitespace check passes.
- Six invented browser turns verify actual Flask clarification, a Filipino
  switch, correction during an injected outage, cooldown self-care and immediate
  emergency routing. Fixture counters: four chat requests, three actual Flask
  responses and one injected failure; follow-up and warning bypassed HTTP.
  Captured warning/error logs were empty. Fixture health was restored, only the
  temporary tabs were closed, and both temporary servers were verified stopped.

Browser proof is saved locally as `duration-clarification.png` in this chat's
visualizations folder. No live appointments, accounts, messages, auth settings,
schema, external AI, keys or production deployment were used or changed.

## Review Status And Limits

The user reports that an orthopedic doctor reviewed a limited sample of actual
chatbot replies in both English and Filipino and found those replies accurate.
This is preliminary, user-reported physician feedback. No case count, consultation
date, reviewer identity or written ratings were supplied. It is not a measured
system-wide 100% score, independent blinded validation, or approval of later code.
Preserve the frozen review packets and their independent review process.

The new grammar only handles selected pending-duration answers. It does not
claim coverage of every paraphrase or conflicting duration in initial/all-in-one
complaints. Helper rejection alone is not proof that the complete parser is safe.
Medical correctness and general bilingual performance require broader evaluation.

Next: add fixed, multi-turn duration conversations through real local HTTP,
outage/cooldown and recovery, with explicit duration counters and history checks.
Then investigate initial/all-in-one duration ambiguity using a separate challenge.

## Reproduce

From the repository root in PowerShell:

```powershell
rtk npm run test:chat-duration-reply
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_duration_reply.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scores
rtk npm run build
```

Exact-byte SHA-256:

- Fixed challenge: `adfacbc1a2c10bcf59a0896245d4535e896e4052bc40ef99f466a2bd6906986c`.
- New duration policy: `fec83b677bf56a5ff834580fe0a8ce43d980e94415d254f560221498df4c3d86`.
- Initial/inline policy unchanged: `8d6f7f7bf621e1703299d4c6c5c64d5b400c287c1087dacd29a8ad92e5248b5d`.
- Medical rules unchanged: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy unchanged: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved CSV copies unchanged: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
