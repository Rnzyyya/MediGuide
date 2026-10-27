# Combined Intake Uncertainty Checks

Date: 2026-10-26. Researcher-authored local evidence, not clinical accuracy.

## Implemented Scope

Fresh single-concern intake can preserve both unknowns when the existing finite
grammars recognize an uncertain score and uncertain/denied onset together:

```text
My right wrist hurts for two days or maybe two weeks my pain is around 3/10
My right wrist hurts 3/10 or 6/10 for two days or maybe two weeks
Masakit ang kanang pulso ko hindi 7/10 hindi mga isang linggo
```

The bot retains the affirmed complaint/side, asks intensity first, and still asks
onset after a clear score. It does not turn the candidate score or proposed week
into a fact. Explicit `I don't know` answers retain the existing uncertainty
flags and non-diagnostic uncertainty response; later clear answers replace only
their own unknown field. The new path adds no combined medical assessment.

New `chat_initial_uncertainty` helpers compose the existing initial-duration and
initial-score parsers. Only this composition opts into score-bearing temporal
facts and whitespace-delimited score clauses; old helper guards remain default.
Literal boolean options are internal function arguments, never client-state
permissions. The composition returns a candidate only if both parsed details
are uncertain. Callers still require a fresh context, one specific affirmed
orthopedic concern, no collected score/onset in its facts and no separately
scoped details. Both fields are then left unset in the existing schema; no new
persisted state or metadata is needed.

Existing bounds remain: 320 message characters, the temporal answer/span/clause
caps, 160-character score statements and 80-character score alternatives. The
pending-score, onset and correction vocabularies/JSON remain unchanged. Raw
warnings, multi-area focus and pending safety keep priority. A subsequently
confirmed severe recent complaint or numb wrist still reaches its existing
safety screen. Reset, language preferences and separate retry budgets remain.

This does not cover arbitrary prose, unrecognized qualifiers, multiple episodes,
all body regions or newly uncertain details during an ongoing assessment. Helper
rejection alone is not a guarantee of an ideal response on unsupported inputs.
No medical advice/copy, triage thresholds, anatomy, model/training, approved CSV,
external provider, storage, feedback or clinic-workflow changes were made.

## Fixed Baseline

`backend/data/chat_initial_uncertainty_challenge.json` was fixed and hashed before
runtime edits. Original messages, expected fields and bytes stayed unchanged.
Twenty-four right-wrist cases comprise eight related phrase families across
English, Filipino and Taglish with explicit reply preferences. Six families
combine uncertainty in both details; two control families leave only one unknown.
The full primary replay is 66 turns per engine (22 per input cohort), not 66
unseen or independent clinical cases or automatic-language validation.

Baseline initial checks passed 6/24 in each engine: all six single-uncertainty
controls. The 18 combined entries retained or inferred an uncertain detail or
its history. After edits, all 24 cases / 66 turns pass in both engines, including
the transition from clear intensity to still-unknown onset. The strict metric
includes state/routing/history hygiene, not diagnosis or clinical accuracy.
There were no primary expectation corrections.

Separate guards cover stage/type/size limits, known or competing onsets, default
helper options, raw warnings, later severe/recent and nerve screening, explicit
unknown answers and later corrections, separate retry/language behavior,
multi-area focus, mixed self-care and fresh reset. Missing/misspelled expectations
and mutated inferred scores/onsets, premature flags/counters or polluted history
must fail. First-turn uncertainty is not prematurely marked as an exhausted
clarification budget or an explicit user `I don't know` answer.

## Verification

- Dedicated Node command: 50/50, consisting of 31 new direct/guard tests, twelve
  existing shared transport tests and seven new combined-uncertainty transport
  tests. That is 38 added checks, not 50 new independent cases.
- Dedicated backend: 31/31 in 20.898 seconds, including all 66 fixed Flask
  test-client turns with database and external HTTP forbidden.
- All Node: 2,076/2,076. Build: 1,500 modules. Whitespace checks pass.
- Full backend chatbot-only suite: 1,277/1,277 in 574.078 seconds, not the entire
  backend or a clinical score. Existing display-state fingerprint remains
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- New real local `initial-uncertainty` suite: 24/24 conversations, 66/66 main
  turns plus three separate emergency-bypass checks. Totals: 57 requests,
  42 actual Flask replies, fifteen injected failures (nine unavailable/six
  malformed), nine cooldown bypasses and twelve recovery transitions. Each fresh
  cohort has eight conversations, 22 main turns, nineteen requests and fourteen
  actual replies. Recovery checks fail if the API invents either detail or loses
  confirmed history. The original payload/caller state must not mutate.
- All twelve local HTTP suites pass: general 87, boundaries 27, ambiguity 60,
  scope 72, scores 96, durations 108, initial-durations 108, area-reports 30,
  partial-reports 90, internal-durations 36, unpunctuated-durations 36 and
  initial-uncertainty 66. Total 816 main turns plus fifteen separate warning
  checks. These are scripted compatibility turns, not 816 clinical cases.
- The existing replay runner now uses allowlisted suite-specific validators,
  messages, expectations and exact transport counts. Older fixtures/counts are
  unchanged; the new suite expects eight conversations. No generic expectation
  or batch-reporting contract was loosened. Real deadlines remain unchanged;
  only the test cooldown clock advances. Complete per-cohort reports remain in
  ignored `output/chat-transport/`, with content-free case/request diagnostics.
- Browser QA through the real local synthetic Flask API: the first English
  example asks intensity, `3/10` leads to an onset question, then a Filipino
  preference and `dalawang araw na` complete right-wrist/mild/days. No early
  assessment appears. Browser warning/error logs are empty. Screenshot:
  `combined-uncertainty-onset.png` in this thread's visualization folder. Only
  the temporary tab and two QA servers were closed; no hosted testing is claimed.

No deployment, production accounts/records/schema/auth changes, provider calls,
credentials, Groq changes, frozen-review access or manuscript-code snapshot edits.
Earlier limited user-reported physician feedback does not approve this later
interpretation change; future versioned review remains separate.

## Next Task

Historical next-task note: the finite later-turn examples below are now covered
by `CHATBOT_FOLLOWUP_UNCERTAINTY_CHECKS.md`. That extension has its own fixed
baseline and exclusions; it does not imply arbitrary ongoing prose is covered.

Fix and baseline uncertainty introduced during an ongoing assessment. Separate
probes after a known right-wrist mild/days assessment still expose that gap:
`Actually my pain is around 6/10 and it started two days or maybe two weeks`
returns guidance/moderate/chronic, while restating uncertain score alternatives
and onset asks intensity but retains chronic onset. These are outside this
fresh-intake change and excluded from positive counts above. Preserve only
still-affirmed facts when later corrections make either field uncertain.

## Reproduction And SHA-256

```powershell
rtk npm run test:chat-initial-uncertainty
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_initial_uncertainty.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite initial-uncertainty
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

Local fixtures need loopback permission, not production keys. For filtered
PowerShell output capture `$LASTEXITCODE` immediately and explicitly return it;
see `CHATBOT_TRANSPORT_DIAGNOSTICS.md`.

```text
new primary      f7125412c0c452fe91e749d7b009170040c94bb8ea864313be1709bcd6c8f4f9
onset policy     ed6c1bf49827784ee345e038fe13fc8e7216f40d2ed59b0f0e9d688ac2a0c359
score policy     8d6f7f7bf621e1703299d4c6c5c64d5b400c287c1087dacd29a8ad92e5248b5d
score ambiguity  07ace31762346b319ca2acae142c7af5060af2c695dc4f4d6d0d7b76aa462b55
score statements da73584a3fe742a998dbca32c03a8c7c41c42573091f6e27f6405f0905e3900c
onset grammar    fec83b677bf56a5ff834580fe0a8ce43d980e94415d254f560221498df4c3d86
medical rules    e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
approved CSV     a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6
```
