# Punctuation-Free Duration Checks

Date: 2026-10-26. Researcher-authored local evidence, not clinical accuracy.

Historical single-uncertainty revision below. The later fresh-intake composition
in `CHATBOT_INITIAL_UNCERTAINTY_CHECKS.md` covers supported simultaneous score/
onset uncertainty, including the next-task probes recorded here. Uncertainty
introduced later during an ongoing assessment remains a separate task.

## Implemented Scope

Supported fresh single-concern reports no longer need commas around uncertain,
denied or corrected onset. Examples:

```text
My right wrist hurts for two days or maybe two weeks pain score is 3/10
Not a week I mean two days my right wrist hurts 3/10
Masakit ang kanang pulso ko hindi isang linggo dalawang araw pala pain score ay 3/10
My right wrist hurts two days not a week pain score is 3/10
```

Uncertain/denied onset retains the affected part, side, symptoms and supplied
intensity, but asks when it started without recording a guessed duration.
Supported corrections retain only the affirmed time phrase. Estimates and
same-category alternatives keep their original coarse-category behavior and
wording; no exact date is invented.

The shared initial-duration policy is version 3. The old suffix and bounded
comma/semicolon paths run first. The additional punctuation-free path matches
finite temporal spans built from the existing pending-duration vocabulary. It
recognizes alternatives, denial, and corrections with `I mean`, `I meant`,
`ibig kong sabihin`, trailing `pala`, or affirmed-time-before-denied-time order.
Only a comma is inserted between captured correction fragments before passing
them to the existing duration-reply interpreter. No time phrase is invented.

Both Python and JavaScript now expose the same pattern-source expansion used by
their existing compiler; the pending-answer grammar JSON is byte-identical.
The new initial path is bounded to 320 message characters, 160 answer characters
and twelve raw temporal matches. Word boundaries protect neighboring words.
Nested matches are accepted only when one complete span contains all of them;
separate onset spans are not silently discarded. Known onset outside the span
and recognized ambiguous/qualified score statements refuse this path. Commas,
semicolons and line breaks are left to the existing paths. The original temporal
answer length cap also applies after correction-fragment normalization.

Callers still require a fresh assessment, one specific affirmed orthopedic
concern and no separately scoped details. Multi-area focus/report selection,
raw warnings and pending safety retain priority; severe recent corrected onset
still uses the existing safety screen. Ongoing-assessment corrections are not
newly supported by this initial-only helper. Stage/type/length checks and reset,
privacy, retention and page-memory/API context behavior remain unchanged.

This is a finite parsing extension, not arbitrary natural-language understanding.
Unknown correction markers, multiple episodes, malformed durations, all body
regions or simultaneous score-plus-onset uncertainty are not claimed as solved.
Helper rejection alone does not guarantee an ideal whole-parser reply.

## Fixed Baseline

`backend/data/chat_unpunctuated_duration_challenge.json` was saved and hashed
before runtime edits. Original messages, expected fields and bytes stayed fixed.
There are 24 related right-wrist cases: eight phrase families across English,
Filipino and Taglish, with explicit reply preferences and a clear 3/10 score.
Four unclear/denied families, three correction families and a single-estimate
control cover 36 turns per engine, including twelve clear-onset follow-ups.
These are not 24 independent clinical patients or automatic-language validation.

Strict baseline: 3/24 passed in each engine, all three estimate controls.
Afterward: 24/24 cases and 36/36 turns pass in each engine. Some baseline
corrections already had the correct coarse category but retained rejected time
wording, so this metric includes history hygiene and state/routing, not medical
accuracy. No primary fixture-authoring corrections were needed.

Later guards are separate from that primary score. They cover competing onsets,
conflicting scores, wrong stages/types, size/match caps, whole-word boundaries,
raw warning interruption, severe-recent screening, missing intensity, multi-area
focus, same-category wording, uncertain correction replacements, language/retry
budgets, later clear answers, reset, mixed self-care and repeatability. Mutated
results must fail, including an inferred onset or polluted rejected-time history.

## Verification

- Dedicated Node command: 44/44, comprising 32 new direct/guard tests and twelve
  transport tests across both internal-duration variants. Six of those transport
  tests already existed; 38 checks are newly added, not 44 new independent cases.
- Dedicated backend: 32/32 in 23.835 seconds, including all 36 fixed Flask
  test-client turns with database/external HTTP blocked, plus repeated replays.
- All Node: 2,038/2,038. Build: 1,499 modules. Whitespace checks pass.
- Full backend chatbot-only regression: 1,246/1,246 in 643.621 seconds, not the
  entire backend or a clinical score. Existing display-state fingerprint remains
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- New real local `unpunctuated-durations`: 24/24 conversations, 36/36 main turns
  plus three separate emergency-bypass checks. Totals: 33 requests, 21 actual
  Flask replies, twelve injected failures (nine unavailable/three malformed),
  three cooldown bypasses and three recovery transitions. Each fresh cohort has
  eight conversations, twelve main turns, eleven requests and seven actual replies.
- All eleven real local HTTP suites pass: general 87, boundaries 27, ambiguity
  60, scope 72, scores 96, durations 108, initial-durations 108, area-reports 30,
  partial-reports 90, internal-durations 36 and unpunctuated-durations 36.
  Total 750 main turns plus twelve separate warning checks. Complete cohort
  results are saved under ignored `output/chat-transport/`. These are scripted
  compatibility conversations, not 750 unique clinical cases.
- The two 24-case duration variants share the same strict replay/checker rather
  than duplicate it. The suite selector is allowlisted and picks its own primary
  file/hash and diagnostic label. Both expect eight conversations; older counts
  remain three, or six for partial-reports. Real request deadlines are unchanged;
  only the Node synthetic cooldown clock advances. Runner mutations verify
  that API-inferred onset or rejected-time pollution cannot pass.
- Browser QA through the real local synthetic Flask API: the English no-comma
  example asks onset; switching to Filipino and answering `dalawang araw na`
  produces right-wrist/mild/days. A fresh Filipino `hindi isang linggo dalawang
  araw pala` intake also completes with days rather than the denied week. Browser
  warning/error logs are empty. Proof: `unpunctuated-duration-clarification.png`
  in this thread's visualization folder. Temporary tab and both QA servers were
  closed. This is local, not hosted verification.

No deployment, live accounts/records/clinic/schema/auth changes, provider calls,
keys, Groq changes, model/training, medical copy/threshold, anatomy or approved
CSV changes. Frozen review packets and manuscript-code snapshots were untouched.
Earlier limited user-reported physician feedback does not approve this later
interpretation change; future versioned review remains required.

## Next Task

Baseline simultaneous score-plus-duration uncertainty before changing it. Two
separate probes still expose the gap: `My right wrist hurts for two days or maybe
two weeks my pain is around 3/10` returns guidance/mild/chronic, and `My right
wrist hurts 3/10 or 6/10 for two days or maybe two weeks` asks intensity but still
records chronic onset. These are excluded from the positive results above, not
claimed fixed. Preserve both unknowns and clarify without guessing or merging
separate concerns.

## Reproduction And SHA-256

```powershell
rtk npm run test:chat-unpunctuated-duration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_unpunctuated_duration.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite unpunctuated-durations
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

Loopback tests need local-network permission, not production keys. For filtered
PowerShell output capture `$LASTEXITCODE` immediately and explicitly return it;
see `CHATBOT_TRANSPORT_DIAGNOSTICS.md`.

```text
new primary      7fd398c48d87a12d6b8131afa951858808f19e8184344112a395e9ca683f9c7f
onset policy v3  ed6c1bf49827784ee345e038fe13fc8e7216f40d2ed59b0f0e9d688ac2a0c359
pending grammar  fec83b677bf56a5ff834580fe0a8ce43d980e94415d254f560221498df4c3d86
internal primary 489cc8438f82e6195bdb6399248892434346d29de70d1baa6b22068ab2efeabe
medical rules    e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
approved CSV     a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6
```
