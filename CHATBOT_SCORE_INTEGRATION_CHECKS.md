# Score Conversation Recovery Checks

Date: 2026-10-25. Base checkout: `207e14b25f9e24afbc04ffec82a128371d5defb1`,
with earlier local chatbot/prototype changes preserved. This task adds software
regression coverage and stricter test assertions, not new clinical rules or
evidence of independent language/diagnostic accuracy.

## Scope

`backend/data/chat_score_integration.json` defines nine conversations / 96 turns:
three related families across English, Filipino and Taglish input cohorts, with
explicit reply preferences and language switches. The families cover:

- Inline uncertain score, pending negated reply, language change during cooldown,
  affirmed correction on API recovery, self-care follow-ups, warning/reset and a
  fresh initial-message correction for a different body part.
- Initial range, pending qualified/range answers, bounded uncertainty, explicit
  score after uncertainty, recovery and a fresh complaint without an onset.
- Polite short score, missing-onset collection, language change, reset, affirmed
  zero correction, severe recent correction, uncertain safety answer and a
  current breathing warning.

Every turn explicitly checks body, side, score category, duration, reply language,
severity clarification count, uncertainty, urgency/emergency flags, assessment,
feedback and navigation. Selected history checks ensure denied/uncertain score
text does not enter the collected complaint, and clear corrections remain there.
Preservation checks guard context through failures and language-only requests.

The existing loopback-only runner now accepts `--suite scores`. Its origin/suite
allowlists, 30-request-per-cohort cap, fresh fixture, database/external HTTP blocks,
production timeout and global restoration remain intact. Only the Node test clock
advances to exercise the existing cooldown/recovery interval; host time and live
rate limits do not change. The fixture restores healthy mode and shuts down.

The test contract now validates severity counters and uncertainty booleans, and
recognizes non-empty `original_contains` / `original_excludes` lists. Wrong names,
boolean/string counters, malformed lists and invalid values are rejected. The
Python assertion is type-sensitive so `True` cannot pass as a count of `1`.
Mutation checks prove that dropped counters, retained rejected scores and missing
clear scores fail the corresponding checks.

## Results

- The fixture was saved, validated and hashed before its initial direct replay.
  All 96 direct fallback turns passed. Messages/expectations/hash stayed unchanged;
  no fixture-authoring correction or chatbot runtime fix was needed.
- Real local Node-to-Flask HTTP: 32/32 turns and 3/3 conversations per cohort,
  total 96/96 turns and 9/9 conversations. There were 63 chat requests: 42 actual
  Flask responses, 21 injected failures (12 unavailable, nine malformed),
  21 cooldown turns and 12 local warning/safety bypasses. All 27 recovery turns
  received actual Flask responses. Explicit source/request counts were checked.
- Dedicated Node checks: 17/17, including three mocked-HTTP runner replays with
  global/fixture restoration checks. Mocked HTTP is not clinical validation or a
  substitute for the separate real local HTTP run.
- The 13 new backend checks replay all 96 turns through Flask test-client
  requests with database/external HTTP forbidden. Final backend integration
  subset: 46/46 in 30.137 seconds, including the new checks after type-sensitive
  counter assertions. This is not a new full-backend/chatbot-suite result.
- All Node tests: 1,786/1,786 after the final checker changes.
- Existing real local HTTP suites: general 87/87, boundaries 27/27, ambiguity
  60/60 and multi-concern 72/72, with their fixture hashes unchanged.
- Production build succeeds, 1,491 modules. `git diff --check` passes.

No chatbot runtime/medical wording, severity thresholds, model, training,
anatomy, approved CSV or score-policy changes in this task. No hosted chatbot
POST, provider/key use, deployment, accounts, clinic records, schema/authentication
changes or frozen review packet access. No new browser/UI or hosted validation
is claimed. Independent clinical/Filipino review remains pending, and Groq remains
separate, synthetic-only and outside live chat.

These are researcher-authored related development conversations, not 96 unique
clinical cases, unseen performance or automatic-language accuracy. No percentage
here should be presented as clinical accuracy or an accuracy increase.

## Next Task

Create a separate fixed full-dialogue challenge for uncertain or contradictory
duration answers, preserving clear body/side/severity and bounded clarification.
Check complete routing rather than treating helper rejection as proof of safety.
Keep medical thresholds/copy unchanged and independent clinical/language review
separate from development scores.

## Reproduce

From repository root, PowerShell:

```powershell
rtk npm run test:chat-score-integration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_score_integration.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scores
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*integration.py
rtk proxy node --test scripts/test-*.mjs
rtk npm run build
```

Exact-byte SHA-256:

- New fixed conversation set: `b6f04ed10e97ec1d8fd847f9718831c1ed38ea1a83324554a859369d1bc8eee4`.
- Initial/inline policy, unchanged: `8d6f7f7bf621e1703299d4c6c5c64d5b400c287c1087dacd29a8ad92e5248b5d`.
- Medical rules, unchanged: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy, unchanged: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved-CSV copies, unchanged: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
