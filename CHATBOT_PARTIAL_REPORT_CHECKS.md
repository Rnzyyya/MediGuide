# Incomplete Two-Area Report Checks

Date: 2026-10-26. Researcher-authored development evidence, not clinical accuracy.

## Implemented Scope

The finite two-report flow now accepts a missing score, onset, or both in either
report. For example, `My right hand hurts for two days and my left toes are stiff
6/10` asks which area to discuss first. Hand asks only for intensity; Toe asks
only for onset. Supplied symptoms and sides stay with their own report. Neither
the first area's history nor its later answers, corrections, uncertainty or
safety clearance supplies missing facts for the second area.

The shared `chat_area_reports.json` policy is version 2. Its optional-details
pattern is composed identically by Python and JavaScript. There is no new state
shape, medical copy, urgency threshold, anatomy catalogue, training or dataset
change. Existing single-concern questions collect missing details; no combined
medical assessment is produced. The second-area queue is removed immediately
when that area's assessment starts, even if follow-up questions remain.

Eligibility remains deliberately narrow: exactly two distinct known locations
in different supported limb groups (hand, arm, shoulder, knee, leg, foot), each
stating pain/aching or stiffness. When a numeric score is supplied in the initial
pair, the eligible range is still 1-6/10, before any onset. Duration uses the
existing finite vocabulary. Whole/report caps remain 480/200 characters. This
subset is not a new medical cutoff. Severe, ambiguous, denied or hypothetical
original clauses, swelling/numbness, same-group pairs, spine/pelvis/boundary
regions, three-plus areas and arbitrary extra text do not gain automatic report
capture. Unsupported forms retain the older paths, not a promise of ideal
handling. Raw warning checks and pending safety still precede switching areas.

The existing `area_reports` context stores exactly two normalized strings and an
active key/null. It is revalidated on each use and lives only in existing
page-memory/API context, with no new storage, records, roles or provider sharing.
Explicit language preferences apply; input cohorts are not evidence of automatic
language detection accuracy. The clinical interpretation of this extension still
needs versioned review; earlier limited physician feedback does not approve it.

## Fixed Primary Cases

`backend/data/chat_partial_reports_challenge.json` was saved before runtime edits.
Its original messages, expected fields and bytes remain unchanged. Eighteen
related cases comprise six families across English, Filipino and Taglish, with
90 turns per engine (30 per input cohort). Families cover score-only, onset-only,
neither detail, one complete/one incomplete, and reversed selection order. They
assert exact stage, part, side, severity, duration, language, symptom/history
scope, queue lifecycle and result contracts, rather than only matching reply text.

Before the runtime change, all 18 browser-fallback replays failed the intended
retention checks; all 18 backend entries lacked the saved report queue. The
post-change full primary replay passes 18/18 and 90/90 turns in each engine.
This is a development improvement on these related cases, not unseen-data,
diagnostic, clinical or system-wide bilingual accuracy.

Two extra guard assertions needed authoring corrections, reported separately
from runtime gains: the checker initially expected the queue to survive entry
into the second area, contrary to the established lifecycle; an uncertainty
guard initially expected a second knee report with no score to reach guidance.
That report correctly asks intensity. No primary fixture expectation was edited.
The previous negative test for an omitted score intentionally now uses `0/10`
instead, because omission is the feature being added; the older complete-report
primary fixture remains byte-identical.

## Verification

- Dedicated Node: 25/25 direct/guard checks plus 6/6 transport-runner checks.
- Dedicated backend: 24/24 in 34.482 seconds, including all 90 fixed Flask
  test-client turns with database and external HTTP patched to fail if used.
- Extra guards cover unknown answers, first-area corrections, later side/score
  answers, early switching, language changes, warning interruption, pending
  safety and unsupported original descriptions. Checker/runner mutations must
  detect a reused onset, wrong detail values, mixed history and malformed flags.
- All Node: 1,962/1,962. The initial sandboxed all-Node command was blocked by
  EACCES in existing local HTTP fixture tests; the permitted loopback rerun
  passed. Production build: 1,499 modules. `git diff --check` passes.
- Final full backend chatbot-only run: 1,182/1,182 in 501.674 seconds, including
  the final guards and suite-count reporting test. Existing display-state
  fingerprint remains
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
  This is not the entire backend, a clinical result or a hosted check. An earlier
  1,176-check pass preceded the final extra guards; it is not the final count.
- New real local HTTP suite `partial-reports`: 18/18 conversations, 90/90 main
  turns, plus three separate emergency-bypass checks. Totals: 72 requests,
  60 actual Flask replies, 12 injected failures (six unavailable/six malformed),
  18 cooldown bypasses and nine recovery transitions. Each fresh cohort has
  six conversations, 30 main turns, 24 requests and 20 actual replies.
- All nine real local HTTP suites pass their complete rerun: general 87 turns,
  boundaries 27, ambiguity 60, scope 72, scores 96, durations 108, initial-durations
  108, complete area-reports 30, partial-reports 90. Total 678 main turns plus six
  separate warning checks in the two area-report suites. Saved per-cohort
  results retain failures/timings in ignored `output/chat-transport/` reports.
- Real transport uses the production send/fallback adapter, strict loopback-only
  fixtures, no credentials/redirects, unchanged real request deadlines and a
  fake Node cooldown clock only. Diagnostics preserve case/turn/check and safe
  structural timing without message/reply/URL/credential values. Global state
  and fixture mode are restored; ephemeral HTTP servers are stopped.
- Browser QA with the real local synthetic Flask fixture: right hand retains
  days and asks only intensity; `3/10` completes mild/days. Choosing Toe asks
  only onset, retaining left/stiff/moderate. After selecting Filipino, `isang
  linggo na` completes the independent toe summary with chronic duration. No
  browser warnings/errors appeared. Screenshot: `partial-reports-browser.png`
  in this thread's visualization folder. This is local QA, not hosted QA. The
  agent-created tab and both QA servers were closed afterward.

The parent batch reporter now expects six conversations only for the explicit
new suite; older suites keep the strict three-conversation contract. A negative
test proves six cannot silently pass the older default, or vice versa. New
runner invocations use fresh per-conversation adapter modules so cooldown state
cannot leak between repeated tests.

No deployment, production DB/schema/auth/account/record changes, external model
calls, Groq changes, credentials, frozen review-packet access or thesis-code
snapshot changes were made. The doctor-approved CSV and existing medical rules
are unchanged. New interpretation is not independently clinically validated.

## Reproduction

```powershell
rtk npm run test:chat-partial-reports
rtk proxy node --test scripts/test-chat-partial-transport.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_partial_reports.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite partial-reports
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

For filtered PowerShell/native output, capture `$LASTEXITCODE` immediately after
the native process and explicitly return it. See `CHATBOT_TRANSPORT_DIAGNOSTICS.md`.
Loopback fixture tests need local-network permission; they never need production
keys or a clinician packet.

## SHA-256

```text
partial primary  ae9eb2818d11d7ecf10d6efdba43e78af71288dafb6218f311e65c54658fe10c
report policy v2 305263c80cb90f58077ccbaf5d05f1872601c8bf8d5e0391884e8a18a5f8f94e
complete primary d616483d3b9673f9b9fab28e683111515adf7ba798ff71b9160b8eb11b50054e
anatomy          ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb
medical rules    e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
approved CSV     a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6
```

Next: fix and baseline natural sentence-internal uncertain/corrected durations
before expanding their grammar. Preserve report attribution and safety priority;
do not guess onset or turn development pass rates into clinical accuracy.
