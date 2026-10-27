# Two-Area Pain Intake Checks

Date: 2026-10-25. Development software evidence, not clinical accuracy.

## Behavior

- Fresh, finite shared-pain pairs such as `My hand and toes hurt` now ask which
  area to discuss first. Each selected area uses the existing single-concern
  symptom, severity, duration, warning and guidance paths.
- Selected `finger(s) on/of [my/the] foot/feet` wording within those pairs asks
  whether the user means toes. It is not added as an automatic anatomy alias.
  Candidate keys stay in the pending confirmation only; no affirmed
  `affected_body_parts` or assessment details are recorded until confirmation.
- Clear/confirmed pairs retain recognized locations at the choice step, but
  have no shared intensity, onset, side, original symptom history or assessment.
  Choosing a location starts a pain assessment for that location alone.
- After the first assessment, a separate second-area chip starts from scratch.
  It never copies the first area's side, score, onset, safety clearance or
  uncertainty. The first reply remains in page-memory history, not in a second
  clinical record. No simultaneous two-assessment state is claimed.
- Warning checks run before the new routing. A pending safety screen cannot be
  skipped by selecting the queued area. Urgent/uncertain outcomes remove the
  queue and do not offer a second-area assessment in place of urgent advice.
- Confirmation/choice retries are bounded; language-only requests preserve the
  retry budget. Explicit refusal, reset, navigation and unrelated new complaints
  discard the pending flow. Early switching to the other exact location also
  starts fresh and abandons the unfinished first assessment.
- The client-supplied `area_flow` has exactly four fields: two known anatomy
  keys, phase, active key/null and an integer retry budget of zero or one.
  Extra fields, arbitrary text, duplicate/unknown keys, booleans and oversized
  lists are rejected. It contains no second symptom history or private ID.

## Deliberate Limits

This is not a universal multi-symptom parser. The whole shared-pain sentence
must match a finite English/Filipino/Taglish pattern within 240 characters,
with two different catalog groups. Same-group/overlapping locations, three or
more areas, added injury context, laterality, independently stated symptoms,
and supplied scores/onsets are not split automatically. They stay on existing
clarification/safety paths; not every unsupported form necessarily receives a
new dedicated clarification. Selection uses the location chips or an exact
recognized location. A fully described new complaint can cancel this queue.
Ambiguous single-location `finger on feet` is outside this selected pair flow.
The second assessment is not automatically summarized together with the first,
saved to a patient record, or combined into the booking handoff.

## Fixed Challenge And Regressions

`backend/data/chat_multi_area_challenge.json` was saved before runtime edits.
It contains nine related synthetic cases: three groups across English, Filipino
and Taglish inputs with explicit reply preferences. Entry routing was 0/9 in
each engine before the change. All nine now reach their expected confirm/choose
entry; full sequential replays cover 66 turns per engine, including distinct
first/second intensity and duration. Original challenge bytes stayed unchanged.
These are development regressions, not independent clinical, unseen-language or
automatic language-detection accuracy estimates.

Additional guards cover refusal, bounded uncertainty, language switches,
reversed order, early switching, reset, navigation, new concerns, invalid state,
raw emergency priority, pending safety, urgent retention, duplicate offers and
mock unavailable-API/cooldown recovery.

- Dedicated Node: 18/18, including mock transport (not real recovery HTTP).
- Dedicated backend: 17/17 in the final rerun (26.274 seconds), including 66 Flask
  test-client requests with database and external HTTP forbidden. Final safety
  guard and invalid-screen assertions are included.
- All Node: 1,904/1,904, including local HTTP fixtures.
- Full backend chatbot-only run: 1,131/1,131 in 506.132 seconds; unchanged display
  fingerprint `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
  This run preceded the final queue-only safety-selection guard. Dedicated
  backend/Node checks and the full Node run were repeated after that guard;
  it is not a second full-backend result at the final revision.
- Seven existing real local HTTP suites passed: general 87 turns, boundaries 27,
  ambiguity 60, scope 72, scores 96, durations 108 and initial-durations 108.
  These existing cases predate the new queue; they are compatibility evidence,
  not new two-area outage/recovery coverage. They also preceded the final guard.
- Production build: 1,497 modules. No deployment was performed.

Browser QA uses the loopback-only synthetic Flask fixture with external HTTP
and database access blocked. The exact user phrase visibly confirms hand/toes;
the first area receives its own questions and the second starts with a new
intensity question. Filipino switching is checked in the second assessment.
The final anatomy confirmation screenshot is `multi-area-confirmation.png`
under this thread's visualization directory. A Vite hot reload retained old
conversation state while replacing displayed history during development; the
final confirmation was therefore repeated after an explicit conversation reset.
No production account, clinic record or real patient message was used.
The temporary local browser tab and both synthetic QA servers were closed after
verification; the user's original live-site tab was left untouched.

## Files And Reproduction

Shared policy and Python/JavaScript helpers: `chat_multi_area.json`,
`backend/chat_multi_area.py`, `src/services/chatMultiArea.js`. Both public chat
entry points retain only validated active-location queue metadata around their
existing single-concern turns. New phrasing is researcher-authored and requires
future review; the limited physician feedback does not approve this change.
The anatomy catalog, medical rules, approved CSV, trained model, provider
settings, frozen review packets and manuscript code snapshots were not edited.

```powershell
rtk npm run test:chat-multi-area
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_multi_area.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

SHA-256:

```text
challenge 420ae72cf46ced4c898e33cc43391020cd876dc419001237e87825de687eff4d
policy    f12c00c7fdad6f448ac72c0bc95fc230e7b10e3b2f5b7d146cdc6db685da77b4
anatomy   ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb
rules     e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
```

Next: independently fix a small challenge for more natural two-area reports
with separately stated symptoms and details, including failure/recovery across
both engines, before expanding the finite grammar. The earlier sentence-internal
duration task remains queued after this user-prioritized multi-area work.
