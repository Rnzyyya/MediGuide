# Short Moved And Additional Pain: Development Checks

Date: 2026-10-26. Local only, not deployed. Researcher-authored synthetic
regression evidence, not clinical, diagnostic or independent bilingual accuracy.
Earlier limited user-reported physician feedback does not approve this extension.
Frozen review packets and manuscript snapshots were not opened or refreshed.

## Change And Bounds

The shared location-reference policy is now version 2. Six explicit anchored
bare forms run before the existing detail-bearing forms:

```text
It moved to my left knee
Lumipat sa kaliwang tuhod ko
At my left knee now.
Sa kaliwang tuhod naman.
My left knee also hurts
Masakit din ang kaliwang tuhod ko
```

An optional terminal period/exclamation mark is accepted. Anatomy aliases are
normalized by the existing catalog, so selected mixed-language forms also work.
The complete body expression includes optional Filipino `ko`; it is no longer
accidentally treated as a trailing assessment detail by a longer-form pattern.
The canonical candidate has `hurts` but no fabricated score, onset or side.
Pain is still unconfirmed in the main assessment until an explicit moved/both
choice. This is a parser extension, not a change to medical content.

Both engines reuse the existing confirmation, strict pending metadata validation,
finite retry, language handling, fresh intake and independent report queue.
The 240-character message and 200-character saved-report caps, supported groups,
distinct part/group requirement and simple explicit-pain history restriction
remain. Existing focus/reference/area queues are excluded. No new state field,
schema version, API endpoint or database object is added. No score/onset from
the wrist is borrowed by an unscored/undated knee. Candidate/raw/retained safety
and later safety screening retain their priority. A mode cannot be inferred
from an ambiguous yes or a navigation request.

Hypothetical/quoted questions, extra regions, same-group transitions, arbitrary
clauses and old multi-symptom histories are not added to the supported grammar.
Helper rejection is not a promise that every unsupported sentence is handled
correctly by the rest of the chatbot. No new warning rule, threshold, medical
wording, anatomy catalog, model/training, approved CSV or external AI is used.

## Fixed Primary And Baseline

`backend/data/chat_bare_location_challenge.json` was fixed before runtime edits.
It contains 24 related conversations, eight families each in English, Filipino
and Taglish with explicit reply preferences. There are 117 turns per engine,
39 per cohort. Most start with right-wrist pain, 3/10 for two days; family E
starts while the wrist's score/onset are unknown.

- A/C/E: bare moved or implicit new-location phrase, explicit mode, then the
  new region's score and onset collected independently.
- B/D: bare additional pain, explicit both mode, independent fields and a
  separate saved wrist report; B returns to the original wrist assessment.
- F: one ambiguous mode answer followed by explicit moved confirmation.
- G: second ambiguous mode answer ends the finite clarification loop.
- H: ordinary clear new-body report and score update controls.

Baseline complete dialogues: 6/24 in each engine, comprising EN-H, FIL-A,
FIL-F, FIL-G, FIL-H and MIX-H. Three clear controls and three accidental
Filipino longer-pattern matches are not consistent coverage. Python's baseline
25 tests had 19 failures: 18 dialogue failures plus the Flask replay. A failed
dialogue stops at its first failed turn, so this is not a 117-turn baseline
score. After the extension all 24 complete dialogues / 117 turns pass in both
engines; the primary bytes and expectations stay unchanged.

The shared test validator now accepts explicit fixture dimensions for this
new set. Its defaults still strictly require the original 16-state/102-turn/
five-message location-reference set; the old fixture is untouched. The failure
checker and Python assertions are reused, covering independent state/history,
pending metadata, queue, language, side and absence of premature assessment.
The new test set is related synthetic development data, not held-out clinical
ground truth or automatic language-detection validation.

## Verification

- Dedicated Node: 84/84, comprising 30 new direct/guard tests, 47 older shared
  transport checks and seven new transport checks. Adds 37 Node tests, not 84
  independent medical cases.
- Focused Python: 31/31 in 63.039 seconds, including 117 Flask test-client turns
  with database and external HTTP forbidden.
- Full chatbot-only Python: 1,433/1,433 in 837.317 seconds, not the entire
  backend or a clinical score. Separate display-summary checks pass 32/32 with
  unchanged fingerprint
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- All Node: 2,263/2,263. Build: 1,506 modules. Whitespace checks pass.
- Guards cover complete `ko` bodies, punctuation/case, quoted/hypothetical and
  multi-area rejection, message bounds, excluded source contexts, raw and
  retained safety, unknown fields, unspecified side, old negative-screen
  removal, later numbness screening, language/retry, fresh complaints and reset.
- Mutation checks reject guessed intensity/onset, stale location/history,
  missing queue, missing/unknown expectations and duplicate case identifiers.
- A test-only navigation assumption was corrected, not a production behavior:
  Flask's existing `/map` navigation preserves the pending source state while
  browser fallback clears it. Both navigate without confirming the pain or
  converting the pending candidate into affirmed symptoms. The interrupted full
  Python run was restarted after correcting that assertion.
- New real local HTTP replay: 24/24 dialogues, 117/117 main turns plus three
  separate emergency/no-request checks immediately after a clarification outage.
  Each cohort has exactly 29 requests: 23 actual Flask replies, six injected
  failures (four unavailable/two malformed), ten cooldown bypasses and six
  recovery transitions. Totals: 87 requests, 69 Flask replies, 18 injected
  failures, 30 cooldown bypasses, 18 recoveries. The 30-request fixture cap and
  original deadlines remain unchanged. Complete ignored report:
  `output/chat-transport/bare-locations-713cc345339a44799b3ef8c11b42f44a.json`.

- All seventeen real local HTTP suites pass: the existing sixteen suites
  (1,170 main compatibility turns) plus the new 117, totaling 1,287 main turns
  and 30 separate warning checks. Not distinct clinical cases.

- Browser QA uses isolated synthetic Flask and the real React chat UI. Known
  wrist mild/two days -> `It moved to my left knee` -> explicit moved choice ->
  intensity question -> 6/10 -> separate onset question -> one week -> left-knee
  moderate/week-or-longer summary. Reset, Filipino wrist seed -> `Masakit din
  ang kaliwang tuhod ko` -> `Parehong masakit` -> independent 4/10 and today ->
  moderate/recent knee summary -> `Sunod: Pulso` -> original right-wrist mild/
  few-days summary. The saved wrist does not borrow the knee's latest details.
  No layout or broad automatic-language-detection validation is claimed.
  Screenshots in this thread's visualization folder: `bare-location-question.png`,
  `bare-location-own-onset.png`, `bare-location-moved-summary.png`,
  `bare-location-filipino.png`, `bare-location-both-knee.png` and
  `bare-location-wrist-return.png`. Temporary tab and both QA servers closed;
  no service is listening on ports 5224/5225. No hosted verification is claimed.

No live accounts, appointments, messages, authentication settings or database
objects changed. No provider/Groq calls or credentials were used.

## Remaining Gap And Next Task

Historical probes below motivated the conservative 2026-10-27 guard in
`PRESENTATION_RELEASE.md`. Selected complex histories now ask for current facts;
they are not converted into an inferred second report or broadened diagnosis.

The old-history gate intentionally still accepts only one simple pain report.
Separate browser-engine probes after `My right wrist hurts and is stiff 3/10
for two days` show:

- `It moved to my left knee` and `Lumipat sa kaliwang tuhod ko`: old wrist and
  new knee history are merged, retaining the old mild/days values without a
  confirmation question.
- `My left knee also hurts`: starts knee intake but does not queue/clarify the
  earlier multi-symptom wrist report.

These are known gaps excluded from the positive primary results. Other wording
such as `my knee hurts too`, same-group regions and more than two areas are
also outside this finite extension's evidence.

Next: baseline and safely clarify location changes/additional complaints after
a multi-symptom report, without assuming which symptom moved or silently
transferring stiffness, swelling, scores or onset to the new area.

## Reproduction And Hashes

```powershell
rtk npm run test:chat-bare-location
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_bare_location.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend\verify_chat_integration.py --synthetic-only --suite bare-locations
rtk npm run build
rtk proxy git diff --check
```

SHA256:

- New fixed primary: `aa5a02ea7512e8374449ca66dce0e8280d39df4c8c4b3aa6177efbc15073ef85`.
- Shared location policy v2: `046eaa2965289973aa13a58dfbbb95a73841628bf46e4cad06414b3ebc40d1de`.
- Unchanged previous primary: `09eaa907152386c66154b7bb57cd58b4738329716f2ad5981b82d90621470fd3`.
- Unchanged medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged approved CSV: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.
