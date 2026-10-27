# Multi-Concern Transport Checks

Date: 2026-10-24. Base: `207e14b25f9e24afbc04ffec82a128371d5defb1`.
Researcher-authored software regression, not independent clinical, diagnostic,
translation or bilingual accuracy. No new clinician approval is implied.

## Scope

This completes the multi-turn transport task following
`CHATBOT_SCOPE_PARAPHRASE_CHECKS.md`. The production Flask and browser-fallback
engines, dataset, model, anatomy and medical response rules are unchanged.
The separate Groq prototype is not used or enabled by this suite.

`backend/data/chat_scope_paraphrase_integration.json` contains nine conversations
and 72 turns. These are three related families across English, Filipino and
Taglish input cohorts, with explicit reply preferences and language switches.
They are not nine independent clinical cases or automatic-language tests.

- Mixed body-part clauses require focus without inheriting a side, score or
  onset. Selecting a different concern must collect its own missing details.
- Repeated contradictory details for one body type do not escape focus. The
  extra clarification attempt is bounded; language switches preserve its count.
- Shared-predicate complaints retain their existing behavior.
- A fresh correction works through failed or malformed responses and cooldown,
  and completes after the actual Flask service recovers.
- Current warnings and uncertain safety answers retain priority without an HTTP
  request, routine assessment, feedback offer or navigation.
- Every turn checks stage, body parts, side, severity, onset, language, focus
  markers/counter, urgency and the assessment/feedback/navigation boundaries.
  Selected turns additionally check summary exclusions and preserved context.

## Authoring Corrections

The initial fixture was saved before running the new checks. Its SHA-256 was
`0fff3894b053110ad18d644e36737a55d772d8728a0b3cc314e283b9a4a5b051`.
The first runs revealed fixture/evaluator issues, not demonstrated medical
accuracy gains:

1. Four Filipino/Taglish warning inputs used `Hirap akong huminga`, but expected
   the same emergency routing as `I cannot breathe`. Existing policy distinguishes
   reported difficulty from explicit inability. Those four inputs now say
   `Hindi ako makahinga`; the emergency expectations and medical rules did not
   change. This does not independently validate the existing urgency policy.
2. One input used the unsupported bare answer `2 po`. It now explicitly says
   `2/10 po`. No score parser was changed; bare polite-number handling remains a
   follow-up task, not a passed capability of this fixture.
3. Flask traversed preserved locations in a different order. The evaluator now
   compares body-part membership irrespective of order, without deduplicating.
   Separate mutation tests reject missing, replaced and duplicated locations.

These changes mean the initial and final fixtures differ. Do not present their
results as a before/after improvement in chatbot accuracy.

## Evaluator Changes

Both fixture validators now explicitly support `scope_focus` and
`focus_clarifications`, reject misspelled/ill-typed expectations and require
case IDs to agree with input-cohort labels. The clarification count allows only
absent/null or integer 1, not booleans, strings or a second attempt. Node also
checks the actual focus marker and counter rather than ignoring these fields.

The existing local runner accepts `--suite scope`. It uses a fresh loopback-only
Flask helper for each cohort and the real browser request/fallback code. Healthy
requests call the actual Flask `/api/chat` handler; database and external HTTP
access are forbidden. Failed responses are injected locally. Only the test
clock advances through cooldown. Helpers are shut down in `finally`.

## Verification

Final local HTTP results:

| Input cohort | Conversations | Turns | HTTP requests | Flask replies | Injected failures |
| --- | ---: | ---: | ---: | ---: | ---: |
| English | 3/3 | 24/24 | 15 | 10 | 5 |
| Filipino | 3/3 | 24/24 | 15 | 10 | 5 |
| Taglish | 3/3 | 24/24 | 15 | 10 | 5 |
| Total | 9/9 | 72/72 | 45 | 30 | 15 |

There are 15 cooldown turns, 12 local warning/safety bypass turns and 15
successful recovery turns. These counts are within the 72 turns, not additional
independent cases. The runner checks request counts and source on every turn.

- Dedicated Node: 17/17, including fallback replay and mocked transport checks.
- Dedicated Python: 13/13, including all 72 turns through the Flask test client.
- All Node tests: 1,605/1,605 with localhost access for synthetic fixtures.
- Backend chatbot-only regression: 845/845 in 214.684 seconds. Existing
  display-state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Existing real local transport suites: general 87/87, boundaries 27/27 and
  ambiguity 60/60 turns, with unchanged fixture hashes.
- Production build: success, 1,483 modules.

The sandbox initially blocked local HTTP; those runs failed with connectivity
errors. Repeating with local-network permission produced the results above.
No hosted chatbot POST, provider request, clinical record, account, schema,
authentication setting or deployment was changed. No new browser/UI verification
or full-backend-suite result is implied. Frozen review packets were not opened
or modified.

Final fixture SHA-256:
`61d23dc8ed6983f1c9fe8a4033aaecdf696443522200730c032fa0a452dbd17b`.
Verified unchanged:

- Medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Scope policy: `a2c5f6db610518a5a30c8f3da8c7d00871a6be4a6d79ace881661269286f44a5`.
- Both approved-CSV copies: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.

## Reproduce

From the repository root, PowerShell:

```powershell
rtk npm run test:chat-scope-integration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_scope_integration.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scope
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk npm run build
```

## Next

The short polite-score task below was subsequently implemented; see
`CHATBOT_SHORT_SCORE_CHECKS.md` for its separately fixed challenge and limits.

Create a separately fixed challenge for short polite pain-score answers such as
`2 po`, bounded to the pending severity question. Verify both engines accept
clear answers without treating doses, ages, durations, negated scores or
unrelated numbers as pain scores. Keep independent clinical/Filipino review and
any later Groq wording review separate from developer regressions.
