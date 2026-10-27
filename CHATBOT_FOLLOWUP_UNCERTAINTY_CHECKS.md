# Ongoing Assessment Uncertainty Checks

Date: 2026-10-26. Local researcher-authored development evidence, not clinical
or independent English/Filipino accuracy.

## Implemented Scope

After a known single-body assessment, selected later corrections can make its
score, onset, or both unknown. For example, after a right-wrist mild/days report:

```text
Actually my pain is around 6/10 and it started two days or maybe two weeks
Actually my pain is around 6/10
Actually for two days or maybe two weeks
```

The first example now asks intensity, then still asks onset after `3/10`.
The score-only example preserves the affirmed onset; the onset-only example
preserves the affirmed score. A previously supplied score/onset is removed from
history when invalidated, so later inference cannot silently restore it.
Affirmed body, side and symptoms, including stiffness, remain available.

The two `chat_followup_uncertainty` helpers reuse existing score/onset grammars
and add a shared finite correction-prefix/connector policy. Candidate history
uses only recognized affirmed facts; callers require the same one specific
orthopedic body part and no separately scoped details. Eligibility is limited
to GUIDANCE, ASK_SEVERITY and ASK_DURATION, messages up to 320 characters and
history up to 480 characters. Missing context, unresolved focus/reference,
pending safety and urgent/uncertain safety outcomes reject the new helper.
Unknown or explicitly uncertain fields cannot contribute obsolete history.

Clear whole score/onset corrections must stay with their original parsers.
Suffix candidates containing another affirmed value of the same field are
rejected. This guard was added after the broad suite exposed 41 regressions in
an intermediate implementation; those original tests/expectations were not
weakened. No primary fixture was edited to accommodate runtime results.

Raw warnings retain priority. A prior negative safety screen is invalidated
after an accepted update and reconsidered when later answers require screening.
Unknown answers, separate retry budgets, language requests and queued second-
area reports retain their existing behavior. No new state schema, medical
copy/thresholds, vocabulary, anatomy, model, training or approved CSV changes.

## Fixed Baseline

`backend/data/chat_followup_uncertainty_challenge.json` was fixed and hashed
before runtime edits: 24 related right-wrist dialogues, eight phrase families
across English, Filipino and Taglish with explicit reply-language preferences.
There are 84 turns per engine, 28 per input cohort. Families cover partial and
full same-concern updates, score-only and onset-only uncertainty, doubly denied
values, retained stiffness, an ongoing intensity/onset collection, and clear
answer controls. These are related synthetic cases, not independent clinical
samples, every orthopedic region, or automatic language detection validation.

Baseline correction-entry checks passed 3/24 in each engine, all clear-answer
controls. This baseline measured the first update after its seed, not the entire
84-turn sequence. After the fix, all 24 complete conversations / 84 turns pass
in both engines. Messages, expected fields and primary bytes remain unchanged.
Passing requires correct stage/fields/language/side, retained symptoms, absence
of invalidated history, response contract and no premature assessment/action.

Separate guards cover helper stage/type/length/history bounds, safety warning
interruptions, later severe/recent screening, previous negative-screen
invalidation, unknown answers and language/retry behavior, new-body isolation,
queued second-report preservation, malformed expectations and stale-state/
history mutations. These are compatibility checks, not new medical rules.

## Verification

- Dedicated Node command: 57/57, comprising 31 new direct/guard tests, nineteen
  existing shared transport checks and seven new ongoing transport checks.
  There are 38 added tests, not 57 independent clinical cases.
- Dedicated backend: 31/31 in the final focused rerun (50.299 seconds), including
  all 84 Flask test-client turns with database and external HTTP forbidden.
- Full backend chatbot-only suite: 1,308/1,308 in 832.242 seconds, not the entire
  backend or a clinical score. Display-state fingerprint remains unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- All Node: 2,114/2,114 after the clear-correction regression fix.
- Build passes: 1,502 modules. No frontend presentation change is intended.
- New real loopback suite: 24/24 conversations, 84/84 main turns plus three
  separate emergency-bypass checks. Totals: 75 requests, 60 actual Flask replies,
  fifteen injected failures (nine unavailable/six malformed), nine cooldown
  bypasses and fifteen recovery transitions. Each fresh cohort has eight
  conversations, 28 main turns and 25 requests, below the fixture's 30-request
  limit. Warnings bypass HTTP immediately after a failed correction request.
- All thirteen real local HTTP suites pass: general 87, boundaries 27,
  ambiguity 60, scope 72, scores 96, durations 108, initial-durations 108,
  area-reports 30, partial-reports 90, internal-durations 36,
  unpunctuated-durations 36, initial-uncertainty 66 and followup-uncertainty 84.
  Total 900 main compatibility turns plus eighteen separate warning checks.
  New report: `output/chat-transport/followup-uncertainty-d2d82a1ca21a4a6fbe393daf6f4b48d9.json`.
- Replay selectors/counts remain allowlisted and strict. Previous counts and
  real deadlines remain unchanged. API mutation tests reject guessed fields
  or stale onset history. Ignored reports preserve per-cohort diagnostics.
- Browser QA against the isolated synthetic Flask API confirms known mild/days
  -> uncertain update -> intensity question -> `3/10` -> onset question ->
  Filipino preference -> `dalawang araw` -> mild/days right-wrist summary.
  Browser warning/error logs are empty. Screenshots in the thread visualization
  folder: `followup-uncertainty-questions.png` and
  `followup-uncertainty-filipino.png`. Temporary tab and both QA servers closed.

Local only. No deployment, live accounts/records/schema/auth changes, external
AI calls/credentials, Groq changes, frozen review access or manuscript-code
snapshot refresh. Earlier limited physician feedback does not approve this
later interpretation change; future versioned review remains separate.

## Remaining Gaps And Next Task

Historical note: the selected mixed updates and sequential standalone answers
below are now covered by `CHATBOT_MIXED_UPDATE_CHECKS.md`, with a separate fixed
baseline. Follow-up policy is now version 2. The version 1 hash below records
this earlier task, not the current policy; no broad prose coverage is implied.

Mixed updates that replace the other field with a new clear value remain
outside this finite change. Separate browser-engine probes after the known
mild/days seed:

```text
Actually my right wrist hurts around 6/10 for one week
Actually my right wrist hurts 6/10 for two days or maybe two weeks
```

Both still guide with definite moderate/chronic values rather than clarifying
the uncertain field. An additional score-change turn can leave several scores
in history, causing this bounded helper to reject it and the old path to infer
a qualified score. These probes are excluded from all positive counts above.
Helper rejection is not proof of safe handling for arbitrary unsupported prose.

Next: fix/baseline mixed clear-plus-uncertain follow-ups and competing historical
values, preserving only the latest independently affirmed detail. Keep existing
clear-correction and safety tests intact before broadening eligibility.

## Reproduction And Hashes

```powershell
rtk npm run test:chat-followup-uncertainty
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_followup_uncertainty.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite followup-uncertainty
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

Loopback permission is required for local HTTP tests; no production keys.
For filtered PowerShell output, capture and return the child exit code.

```text
new primary       e272657f8f4f6b0de34e5bbbd7ffd6c09e5a4f46bd6cd2ea118d54a14ebff2f4
new finite policy 93ad07f7434586d078967f2130c11cb57224c78e5d4025cfde073861688bd055
onset policy      ed6c1bf49827784ee345e038fe13fc8e7216f40d2ed59b0f0e9d688ac2a0c359
score statements  da73584a3fe742a998dbca32c03a8c7c41c42573091f6e27f6405f0905e3900c
medical rules     e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
approved CSV      a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6
```
