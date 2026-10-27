# Body-Part And Side Transition Checks

Date: 2026-10-26. Local researcher-authored development evidence, not clinical
or independent English/Filipino accuracy.

## Implemented Scope

Selected explicit symptom reports with a different body part or opposite named
side now re-enter fresh intake. For example, after right-wrist mild/days:

```text
My left knee hurts around 6/10 for one week
My left knee hurts 6/10 for two days or maybe two weeks
Actually my left wrist hurts around 6/10 for one week
```

Fresh intake asks the uncertain detail, retains only the newly affirmed detail,
and does not inherit old intensity/onset, side, symptoms, uncertainty flags or
retry counters. The existing intake parsers and state schema are reused; no
parallel clinical assessment or new medical advice is introduced.

The shared transition policy caps messages at 320 characters and original
history at 480. Eligibility requires a recognized active assessment/safety
stage, one specific old and new body part, an affirmed orthopedic signal and
explicit assessment-detail evidence from the existing rule patterns. Same-part
side changes require two different known left/right sides. Focus/reference
selection stays ahead of the new path. A fresh state has no old history, so
re-entry is bounded to one reset rather than a recursive loop.

This is intentionally not a replacement for bare-complaint or location-only
correction behavior. Those routes remain unchanged. In particular, a distinct
bare routine concern has its existing fresh-start behavior even after a retained
warning; this task does not redefine that medical/product contract. Within the
new detail-bearing route, pending, urgent, uncertain and legacy unresolved
safety screens retain priority. A previously negative screen is not copied to
the new location; new concerning details can trigger its own safety question.
Raw emergency handling remains ahead of the transition check.

Three Filipino primary cases also exposed a fresh-intake limitation with
`isang linggo na`. Initial-score policy v3 permits an optional whole `ago`/`na`
suffix on its existing finite trailing-onset vocabulary, retaining that marker
in affirmed facts. No time unit, medical threshold or approved dataset changed.
The reset alone passed 21/24; this bounded suffix fix completes the three
Filipino cases without modifying their sentences or expectations.

An intermediate broad reset changed five older bare/correction-route tests.
Adding the assessment-detail gate restored their original expectations. One
additional safety guard initially assumed a positive nerve screen retained an
urgent state; inspection confirmed the existing emergency-and-reset behavior.
The guard now explicitly checks that emergency response and separately checks
retained urgent/uncertain joint-screen outcomes. No medical rule or fixed
primary expectation was changed to make these checks pass.

## Fixed Baseline

`backend/data/chat_concern_transition_challenge.json` was saved and hashed before
runtime edits. Primary bytes, messages and expected fields remain unchanged.
Twenty-four related dialogues comprise eight families across English, Filipino
and Taglish with explicit output-language preferences: 81 turns per engine,
27 per cohort. All start at a right wrist, then cover knee, opposite wrist,
shoulder or ankle reports. Cases include score-only/onset-only uncertainty,
both unknown, a new location during an old retry, and clear-answer controls.

Before edits only 3/24 complete-dialogue assertions passed in each engine, all
clear H controls. Each failing conversation stopped at its first failed turn;
this is not a baseline score for every individual turn. After edits all 24
conversations / 81 turns pass in both engines. Expectations cover location,
side, language/preference, fields, counters, retained/removed history, response
contract and no premature assessment/action. Related synthetic dialogues are
not independent clinical cases, every orthopedic region, or automatic-language
detection validation.

## Verification

- Dedicated Node: 70/70, comprising 30 new direct/guard tests, 33 older shared
  transport checks and seven new transport checks. This adds 37 tests, not
  70 independent clinical cases.
- Focused backend: 31/31 in 43.500 seconds, including 81 Flask test-client turns
  with database and external HTTP forbidden.
- Full backend chatbot-only suite: 1,370/1,370 in 674.783 seconds, not the entire
  backend or a clinical score. Display-state fingerprint remains unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
  Dedicated display-summary checks also pass 32/32.
- All Node: 2,188/2,188. Build: 1,504 modules. Whitespace checks pass.
  No layout change is intended.
- Guards cover stage/type/size/part bounds, bare/correction preservation,
  whole onset suffixes, raw emergencies, pending and retained safety, negative-
  screen invalidation, inherited symptom/unknown/retry removal, language changes,
  absent-side handling, zero without resolution, strict expectations and old-
  location/guessed-field/counter mutations.
- New real loopback suite: 24/24 conversations, 81/81 main turns plus three
  separate warning-bypass checks. Totals: 75 requests, 60 actual Flask replies,
  fifteen injected failures (nine unavailable/six malformed), six cooldown
  bypasses and nine recovery transitions. Each fresh cohort has eight dialogues,
  27 turns and 25 requests, below the existing 30-request fixture cap. API
  mutations with guessed details or polluted onset history must fail. Exact
  old counts, selectors, deadlines and reporting remain strict and unchanged.
- All fifteen real local HTTP suites pass: general 87, boundaries 27,
  ambiguity 60, scope 72, scores 96, durations 108, initial-durations 108,
  area-reports 30, partial-reports 90, internal-durations 36,
  unpunctuated-durations 36, initial-uncertainty 66, followup-uncertainty 84,
  mixed-updates 87 and concern-transitions 81. Total 1,068 main compatibility
  turns plus 24 separate warning checks. New complete report:
  `output/chat-transport/concern-transitions-3abfe784222a4187a3c96f5d33f6c864.json`.
- Browser QA through isolated synthetic Flask: known right-wrist mild/days ->
  left-knee uncertain score/new week -> intensity question -> Filipino switch
  -> `3/10` -> left-knee mild/week-or-longer summary. A subsequent explicit right-
  knee `6/10` with uncertain onset asks onset; `dalawang araw` completes right-
  knee moderate/days. No browser warnings/errors. Screenshots in this thread's
  visualization folder: `concern-transition-question.png`,
  `concern-transition-side-question.png` and `concern-transition-final.png`.
  Temporary tab and both QA servers closed; no hosted verification is claimed.

Local only, not deployed. No live accounts/records/schema/auth changes,
external AI calls/credentials, Groq changes, frozen-review access or manuscript
snapshot refresh. Medical wording/rules, anatomy/model/training and approved CSV
stay unchanged. Earlier limited user-reported physician feedback does not
approve this later interpretation change; versioned review remains separate.

## Remaining Gaps And Next Task

Historical probes below motivated the later bounded confirmation extension in
`CHATBOT_LOCATION_REFERENCE_CHECKS.md`. That extension covers the selected
detail-bearing templates, not every implicit or bare location statement.

Implicit location statements without a newly affirmed symptom are outside this
gate. Separate browser-engine probes after the right-wrist mild/days seed:

```text
It moved to my left knee and is around 6/10 for one week
Sa kaliwang tuhod naman, mga 6/10 isang linggo na
```

Both still merge wrist/knee history and produce definite moderate/chronic
guidance despite the uncertain score. These probes are excluded from positive
results above. `My left knee also hurts around 6/10 for one week` asks intensity
for the knee, but does not explicitly queue/clarify the earlier wrist concern.
Addition versus replacement also needs separate evaluation; no multi-region
or arbitrary-prose guarantee follows from helper rejection.

Next: fixed/baselined implicit location references and additional-versus-
replacement concerns. Clarify ambiguous attribution rather than merging prior
answers, while preserving existing safety, bare/correction and queue behavior.

## Reproduction And Hashes

```powershell
rtk npm run test:chat-concern-transitions
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_concern_transitions.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite concern-transitions
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

Local HTTP tests need loopback permission, not production credentials. Capture
and return child exit codes when filtering PowerShell output.

```text
fixed primary       27f912e6fcec0c2cc40c37ad21cd0f8154ff60451b7ac40579d9858a8162b010
transition policy   ae031fe715014afea7f2aba1cf9fb451de7365fd5be7bb1e962d3238aca67524
initial score v3    412b9e42f5b179c935de8ad384a6e51d50a5befbe1c93cfd2238ce163164154e
onset policy        ed6c1bf49827784ee345e038fe13fc8e7216f40d2ed59b0f0e9d688ac2a0c359
medical rules       e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
approved CSV        a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6
```
