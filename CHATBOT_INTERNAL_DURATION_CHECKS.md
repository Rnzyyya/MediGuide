# Sentence-Internal Duration Checks

Date: 2026-10-26. Local researcher-authored regression evidence, not clinical accuracy.

Historical comma/semicolon extension below. The later punctuation-free follow-up
and its separate fixed challenge are in `CHATBOT_UNPUNCTUATED_DURATION_CHECKS.md`.
The remaining no-comma probes at this report's end describe the earlier revision;
their supported clear-score forms are now covered by that follow-up.

## Change And Limits

Fresh single-concern intake can now reuse the existing finite duration grammar
when its uncertain, denied or corrected onset is a comma/semicolon-delimited
clause before, inside or after the complaint. For example:

```text
My right wrist hurts, for two days or maybe two weeks, pain score is 3/10
For two days or maybe two weeks, my right wrist hurts 3/10
My right wrist, not a week, I mean two days, hurts 3/10
```

The first two retain right/wrist/mild and ask when it started, without recording
either proposed onset as a fact. The third keeps only `two days`, not the rejected
week. This is sentence interpretation, not a new diagnosis or urgency rule.

`chat_initial_duration.json` version 2 adds a finite internal separator and a
five-clause cap. Both engines try the existing suffix path first, then inspect
contiguous internal clauses using the unchanged `duration_reply` grammar. Full
corrections precede shorter denied fragments. Facts outside the matched span
are reassembled in their original order. Known onset in those remaining facts,
recognized conflicting/qualified score statements, empty clauses and more than
five clauses refuse the new path. Existing maximums remain 320 total characters
and 160 characters for a temporal answer. The original suffix path retains its
previous behavior and does not acquire the internal-clause cap.

Callers still require a fresh assessment, one specific affirmed orthopedic body
concern, no separate scoped details and no collected onset in the facts. Missing
intensity is still collected first. A successfully applied duration split cannot
then be overwritten by initial-score parsing of the original unsanitized input.
Multi-area complaints retain the focus/report paths; this does not attribute one
onset to multiple areas. Raw warning handling and pending safety precede routine
collection. Severe recent corrected onset still reaches the existing safety screen.

Single estimates and same-category alternatives keep their existing coarse
categories and wording; no exact onset is invented. This finite change does not
cover arbitrary prose, punctuation-free internal clauses, all word orders,
compound score-plus-duration uncertainty or ongoing-assessment restatements.
Helper rejection is not a promise of ideal behavior for every unsupported form.

No medical advice/copy, urgency thresholds, anatomy, training/model or approved
CSV changes. No new provider, persisted history, feedback field or clinic record.
All new text processing uses existing page-memory/API conversation context.

## Fixed Baseline

`backend/data/chat_internal_duration_challenge.json` was saved and hashed before
runtime edits. Its bytes, original messages and expected fields stayed unchanged.
Twenty-four cases comprise eight related phrase families across English, Filipino
and Taglish with explicit reply preferences. All use right-wrist complaints and
a 3/10 score; these are not 24 independent clinical cases or broad body-part/
automatic-language accuracy evidence. Four unclear/denied families, three
correction families and one single-estimate control family cover 36 turns per
engine, including twelve clear-onset follow-ups.

Before edits, 3/24 strict primary cases passed in each engine: all three simple
estimate controls. The other 21 failed routing/details/history checks. Several
corrections already had the right coarse duration but retained rejected wording;
the strict score measures history hygiene as well as state/routing, not clinical
accuracy. After edits, all 24 primary cases / 36 turns pass in each engine.
No primary expectation corrections were needed during implementation.

Additional guard groups are separate from those fixed primary cases. They cover
stage/type/size/clause limits, conflicting score or earlier onset rejection,
raw warnings, severe-recent safety, missing intensity, multi-area focus, unchanged
same-category wording, bounded attempts/language changes, later correction,
reset and mixed self-care questions. Malformed/missing expectations and mutated
results must fail validation, including inferred onset and rejected history.

## Verification

- Dedicated Node: 38/38 (32 direct/guard checks and six transport-runner checks).
- Dedicated backend: 31/31 in 11.967 seconds, including all 36 fixed Flask
  test-client turns with database and external HTTP patched to fail if accessed.
- All Node: 2,000/2,000. Build: 1,499 modules. Whitespace checks pass.
- Full backend chatbot-only suite: 1,214/1,214 in 468.422 seconds. Existing
  display-state fingerprint remains
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
  This is not the entire backend suite or an independent clinical result.
- New real local `internal-durations` suite: 24/24 conversations, 36/36 main turns
  plus three separate emergency-bypass checks. Totals: 33 requests, 21 actual
  Flask replies, twelve injected failures (nine unavailable/three malformed),
  three cooldown bypasses and three recovery transitions. Each fresh cohort has
  eight conversations, twelve main turns, eleven requests and seven actual replies.
- All ten real local HTTP suites pass: general 87, boundaries 27, ambiguity 60,
  scope 72, scores 96, durations 108, initial-durations 108, area-reports 30,
  partial-reports 90 and internal-durations 36. Total 714 main turns plus nine
  separate warning checks in the three newer suites. Complete saved cohort
  reports and safe case/turn/request diagnostics remain in ignored
  `output/chat-transport/`; no request/reply/credential values in diagnostics.
- The parent reporter expects eight conversations only for this explicit suite.
  Old suites still expect three, or six for partial-reports. Negative tests prove
  an eight-conversation result cannot pass either older count. Real request
  deadlines are unchanged; only the test Node cooldown clock advances. Fresh
  per-conversation adapters prevent prior-run cooldown from leaking into replay.
- Browser QA through the real local synthetic Flask API: the first example asks
  only onset, instead of showing a guessed duration. Selecting Filipino and
  answering `dalawang araw na` produces a right-wrist/mild/days summary in
  Filipino. Warning/error logs are empty. Screenshot:
  `internal-duration-clarification.png` in this thread's visualization folder.
  The temporary tab and both QA servers were closed. This is local QA, not a
  hosted or clinical verification.

The doctor-approved dataset and medical rules are unchanged. Preliminary
user-reported physician feedback remains limited to the earlier actual reply
sample; this interpretation change needs versioned review. No deployment,
production accounts/appointments/messages/schema/auth writes, provider/key use,
Groq changes, frozen review-packet access or manuscript-code snapshot updates.

## Reproduction

```powershell
rtk npm run test:chat-internal-duration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_internal_duration.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite internal-durations
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

Local loopback fixtures need local-network permission, not production keys.
When filtering native output in PowerShell, capture `$LASTEXITCODE` immediately
and explicitly return it; see `CHATBOT_TRANSPORT_DIAGNOSTICS.md`.

## SHA-256

```text
internal primary 489cc8438f82e6195bdb6399248892434346d29de70d1baa6b22068ab2efeabe
onset policy v2  b9e0f66ee6a46a1944a127d272d743ff249188154d3d8db68da4c943af5e4475
suffix primary   251d9bcbec00653852ce201ef32bf0c7af0216f46e79d902f81134c9884bdd83
suffix transport 6d5e38f479c1e03864b9cca78e59fb52c18bcfdde40d693abfa2b7d81224766d
report policy v2 305263c80cb90f58077ccbaf5d05f1872601c8bf8d5e0391884e8a18a5f8f94e
medical rules    e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
approved CSV     a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6
```

Next: save and baseline punctuation-free uncertain/corrected internal-duration
cases before extending grammar. Retain per-area attribution, conflicting-score
guards and safety priority. Do not infer an exact onset from uncertain phrasing.

Two separate next-task probes without commas still return `GUIDANCE/chronic`
instead of asking onset: `My right wrist hurts for two days or maybe two weeks
pain score is 3/10` and its Filipino equivalent. These are a confirmed remaining
gap, excluded from this update's positive primary/transport counts, not a claim
that the whole broader duration problem is resolved.
