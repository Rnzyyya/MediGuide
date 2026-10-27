# Moved Versus Additional Pain: Development Checks

Date: 2026-10-26. Local only, not deployed. Researcher-authored synthetic
regression evidence, not clinical, diagnostic or independent bilingual accuracy.
The earlier limited user-reported physician feedback does not approve these
new interpretation rules. Frozen review packets and manuscript snapshots were
not opened or refreshed.

## Behavior And Bounds

The Flask service and browser fallback now clarify selected implicit location
references and additional-pain statements before attributing their details:

```text
It moved to my left knee and is around 6/10 for one week
Sa kaliwang tuhod naman, mga 6/10 isang linggo na
My left knee also hurts around 6/10 for one week
```

The new question offers `Pain moved` / `Both areas hurt`, or the Filipino
equivalents `Lumipat ang sakit` / `Parehong masakit`. Neither option is inferred
from a generic yes. A moved concern reuses fresh intake; the old symptom,
intensity, onset, side, negative safety answer and retry budgets are not reused.
Both mode reuses the existing two-report queue with the new region active and
the old report available separately. Only independently affirmed new details
are put in that queue. An uncertain score is not silently converted to 6/10;
an uncertain onset is not copied from the previous report.

The shared policy recognizes six anchored EN/FIL/Taglish cue templates. The
message cap is 240 characters; each saved report is capped at 200. It uses the
existing anatomy normalization, existing simple-report parser and existing
supported hand/arm/shoulder/knee/leg/foot groups. Before/after must be distinct
parts from distinct groups. Previous history must be one simple explicit pain
report, not stiffness or an arbitrary multi-symptom history. Existing focus,
reference and two-area queues are excluded; there is no third-area queue.

One new optional in-memory state field, `location_reference`, has exactly
`before`, `candidate`, `attempts`. Its reports and integer attempt budget are
revalidated every turn. The overall state version remains 1; no database
migration or API endpoint is added. While asking, the main state has no
affirmed symptoms, original-message history, intensity, onset, side or care
category. The candidate pain is confirmed only by an explicit mode choice.
Language-only requests preserve the pending question and budget. One ambiguous
reply gets a retry; a second exits to fresh intake rather than looping.
Reset, navigation, a fresh complaint and raw warnings keep their existing paths.

Safety is checked before attribution: raw warnings take priority, retained
pending/urgent/uncertain/legacy screens are held, and the candidate is checked
with fresh intake before either a question or resolution. Candidate warning
signs cannot be hidden in serialized pending state or bypassed with a language
request. Medical wording, warning thresholds, anatomy catalog, model/training
and the approved CSV remain unchanged. This is conversation routing, not a
new diagnosis rule or use of external AI.

## Fixed Primary And Baseline

`backend/data/chat_location_reference_challenge.json` was fixed before runtime
edits: 24 related dialogues, eight families each in English, Filipino and
Taglish with explicit language preferences. There are 102 turns per engine,
34 in each cohort. All start with right-wrist pain, 3/10 for two days.

- A/B: moved knee with uncertain score/clear onset or clear score/uncertain onset.
- C: implicit new-location statement, followed by explicit moved confirmation.
- D/E: additional knee pain, both confirmation, independent details and return
  to the original wrist report.
- F: moved knee with both details uncertain, clarified independently.
- G: ambiguous mode replies, bounded retry and cancellation.
- H: clear ordinary new-body report controls that retain existing behavior.

Baseline: 3/24 complete dialogues passed in each engine, the H controls only.
Python ran 25 tests with 22 failures: 21 primary dialogue failures and the Flask
replay failure. Each failing dialogue stopped at its first failing turn, so
this is not a 102-turn baseline score. After implementation all 24 complete
dialogues / 102 turns pass in both engines; the primary bytes and expectations
are unchanged. Checks include stage, fields, language, side, affirmed history,
pending metadata, independent queue, reply contract and absence of premature
assessment/action. Related cases do not measure arbitrary language accuracy.

## Verification

- Dedicated Node: 78/78, comprising 31 new direct/guard checks, 40 older shared
  transport checks and seven new transport checks. This adds 38 Node tests,
  not 78 independent medical cases.
- Focused backend: 32/32 in 50.321 seconds, including all 102 Flask test-client
  turns with database and external HTTP forbidden.
- Full chatbot-only backend: 1,402/1,402 in 673.485 seconds, not the entire
  backend or a clinical score. Separate display-summary checks pass 32/32 with
  unchanged state fingerprint
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- All Node: 2,226/2,226. Build: 1,506 modules. Whitespace checks pass.
- Guards reject malformed types, extra keys, boolean/out-of-range budgets,
  long/HTML/hypothetical/nonindependent reports; exercise language, retry,
  reset/navigation, raw/candidate/retained safety, negative-screen invalidation,
  unspecified-side isolation, fresh complaints and queue preservation.
- Evaluator mutation tests reject missing expectations, guessed score/onset,
  old history, missing metadata and incorrect locations. During negative-control
  testing the checker was hardened to report a missing queue as a failed check,
  rather than throwing; primary expectations were not loosened.
- Two guard expectations were corrected to the existing rules: an uncertain
  nerve screen requires prompt assessment (`is_urgent`), not an automatic
  emergency; a severe score alone is not assumed to trigger a screen at every
  onset. Explicit numbness with independently supplied details tests the new
  screen. `Clinic info` keeps the existing `/map` destination.
- New real loopback replay: 24/24 dialogues, 102/102 main turns plus three
  separate emergency/no-HTTP checks after an injected clarification failure.
  Each cohort has exactly 28 requests: 22 actual Flask replies, six injected
  failures (three unavailable/three malformed), six cooldown bypasses and six
  recovery transitions. All remain below the unchanged 30-request fixture cap;
  existing deadlines are unchanged. Three cohorts total 84 requests, 66 Flask
  replies, 18 injected failures, 18 cooldown bypasses and 18 recoveries.
- All sixteen real local HTTP suites pass: the previous fifteen (1,068 main
  compatibility turns) plus the new 102 turns, totaling 1,170 main turns and
  27 separate warning checks. These are compatibility checks, not distinct
  clinical cases. The new complete ignored report is
  `output/chat-transport/location-references-f4b78e9c0d094af790074c615e1ab8af.json`.

- Browser QA uses isolated synthetic Flask and the real React chat UI: right
  wrist mild/two days -> moved left knee with uncertain score/one week -> mode
  confirmation -> score question -> 3/10 -> left-knee mild/week-or-longer summary.
  Separate reset and same seed -> additional knee -> Filipino language switch
  while pending -> `Parehong masakit` -> score -> knee summary with `Sunod:
  Pulso` -> right-wrist mild/few-days summary. No borrowed knee history on the
  returned wrist. Screenshots in this thread's visualization folder:
  `location-reference-question.png`, `location-reference-moved.png`,
  `location-reference-filipino.png`, `location-reference-both-knee.png`,
  `location-reference-wrist-return.png`. The temporary tab and both QA servers
  were closed; ports 5222/5223 have no listening service. No hosted verification
  or responsive-layout change is claimed.

No live accounts, appointments, messages, authentication settings or database
objects were changed. No provider/Groq calls or credentials were used.

## Remaining Gap And Next Task

Historical bare-phrase probes below motivated the later six-form extension in
`CHATBOT_BARE_LOCATION_CHECKS.md`. That new fixed set addresses selected short
forms, not arbitrary prose or multi-symptom previous histories.

Short bare English phrases are outside the evaluated cue templates. Separate
browser-engine probes after the same wrist seed still show:

- `It moved to my left knee`: merges wrist/knee history and retains the old
  mild/days values without a relationship question.
- `My left knee also hurts`: starts knee intake but does not queue/clarify the
  prior wrist report.

Some bare Filipino endings happen to match the finite pattern differently;
that is not consistent bilingual coverage. These probes are excluded from the
positive primary results. Same-group regions, multiple old symptoms, more than
two reports and arbitrary prose also remain outside the claim.

Next: fix and baseline short moved/additional-pain phrases without supplied
score/onset, consistently across English, Filipino and Taglish. Preserve
explicit confirmation, safety priority and independent report histories.

## Reproduction And Hashes

```powershell
rtk npm run test:chat-location-reference
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_location_reference.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend\verify_chat_integration.py --synthetic-only --suite location-references
rtk npm run build
rtk proxy git diff --check
```

SHA256:

- Primary challenge: `09eaa907152386c66154b7bb57cd58b4738329716f2ad5981b82d90621470fd3`.
- New cue policy: `de4f464116a894bf224d5ca17805e4bea2d74dc393f1a0cefec6c3a5cb066b78`.
- Unchanged medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged approved CSV: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
