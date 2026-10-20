# Diagnosis And Medicine Request Checks

Date: 2026-10-20. Researcher-authored software regressions, not clinical,
diagnostic, unseen-language or independent bilingual accuracy. Independent
clinical/Filipino review is pending. Frozen review packets remain untouched.

## Task 1: Explicit Boundaries

Starting checkpoint: `50a3cf1a`. The fixed 18-case challenge was written before
runtime changes: six related patterns in English, Filipino and Taglish forms,
explicit reply preference. Baseline 3/18 each engine: only the three current
warning controls passed. Final original cases 18/18 each, 6/6 per input group;
inputs and expectations unchanged after baseline. Six later guard groups are
separate, dedicated 24/24 each. This does not test automatic language detection.

Shared `chat_boundary_rules.json`, `chatBoundaries.js` and `chat_boundaries.py`
recognize finite selected personal diagnosis, medicine/dose and medicine-change
requests. Replies explicitly decline diagnosis or prescribing and direct medicine
questions to a doctor/pharmacist. No medicine selection, dose, interaction or
contraindication calculation is implemented. This is not an exhaustive drug
name list or universal question understanding.

Pure requests preserve current body/score/onset, stages and clarification budgets,
without adding a new assessment/feedback/booking action. Pending onset/severity
questions are restated; focus/reference questions remain pending. Selected
personal symptom phrases in diagnosis questions still enter existing assessment
(for example `Could my knee pain be arthritis?`), without the suspected condition
becoming established fact. Actual clauses beside a request are assessed
separately; request dose digits do not become a symptom score. Existing current
warnings, urgent responses and pending/uncertain safety questions retain priority.
Explicit sample/translation tasks retain the existing report-context boundary.

Final guards distinguish general definitions and medication history from
requests, preserve pending safety/focus/reference state, isolate mixed facts,
avoid markup echo/prescribing and allow fresh assessments/reset. A later guard
originally required the backend to omit an empty `original_message` key; corrected
to accept empty or absent text, matching the existing contract. This was a test
authoring correction, not product improvement, and did not alter fixed cases.
The final Filipino matcher was narrowed so water and stretching-frequency
questions do not become medication requests. The full backend run preceding that
narrowing is not final-version evidence; the fresh full run is recorded below.

### Sources And Review Boundary

Checked 2026-10-20:

- [AAOS OrthoInfo: Arthritis of the Knee](https://www.orthoinfo.org/diseases--conditions/arthritis-of-the-knee/)
  describes clinical history, examination and possible diagnostic tests.
- [Guy's and St Thomas' NHS: Medicines and how to manage them](https://www.guysandstthomas.nhs.uk/health-information/medicines-and-how-to-manage-them)
  directs medicine suitability/change questions to qualified professionals.

These inform the conservative limitation, not our grammar, Filipino translation,
complete medical safety or institutional endorsement. New interpretation and copy
need future versioned review. No numeric triage thresholds, old medical rules,
anatomy, advice catalog, training data or model artifacts were edited. No manual
training, holdout tuning or unblinding occurred.

## Task 2: Real Transport And Recovery

Added a separately versioned nine-conversation / 27-turn challenge: three related
conversation families across three input groups, with explicit reply language.
The existing strict validator and loopback-only runner are reused via the finite
`general|boundaries` suite option. Arbitrary suite names/paths are rejected before
HTTP. The general challenge and its expectations remain unchanged.

The first standalone run found six incorrect location-in-symptom-row assertions:
the frontend displays location in its own row and `pain` / `sakit` in Symptoms.
The new challenge now checks the symptom row accordingly, while retaining exact
body-state checks and forbidden condition text checks. The initial real HTTP run
already passed because the backend renders `knee pain` in Symptoms. This is a new
test-authoring correction, not a runtime improvement or an accuracy increase.

Final standalone conversations 9/9, 27/27 turns. Real loopback Flask/frontend:
9/9, 27/27; 21 chat POSTs / 12 actual Flask replies / nine injected failures.
Three cooldown turns and three current-warning turns remain local; three recovery
turns return to Flask. Per-turn source/request assertions reject an accidental
all-fallback pass. Fixtures block database/external HTTP, accept no credentials
and shut down; temporary fetch/browser/clock state is restored. This is local
integration evidence, not a production behavioral or clinical test.

## Verification

```powershell
rtk proxy npm run test:chat-boundaries
rtk proxy .\backend\venv\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_boundaries.py
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only
rtk proxy npm run build
```

Full backend: run `rtk proxy .\venv\Scripts\python.exe -B -m unittest discover`
from `backend`. Windows sandbox permission is needed for local synthetic HTTP
fixtures, not for production access. The first sandboxed all-frontend run had 70
loopback permission failures; the identical suite passed outside that boundary.

- Dedicated frontend boundary plus new integration tests: 35/35.
- Final dedicated backend boundary tests: 24/24 in 9.944 seconds, including the
  final water/stretching exclusions. Final full backend: 1,071/1,071 in 566.598
  seconds, including expected mocked provider/schema/retention failure paths.
  Prior display-state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Final all frontend: 1,416/1,416; final build passes, 1,481 modules.
- Existing unchanged general real integration: 9/9 conversations / 87/87 turns;
  51 requests / 42 Flask replies / nine injected failures, all groups pass.

SHA-256:

- Fixed boundary challenge: `35f2f443147d0b9625294a45e16011a6892c4ac8e4fe3ec8a4b43e25e98ebd0c`.
- Final boundary policy: `6f04fa7e45867e61417d4e5931682b2f383ed34bf90f70617fc743acd14659c5`.
- Corrected new integration challenge: `4eddc761e1e34c4748237b8dbd017a6f97f9cb4b1ebbd41d4f7976ee57307ee4`.
- Unchanged general integration challenge: `3db325fdf7c3ee53cb99a340b96c93df33936b4d5daa0fd2c0dec8307f851c02`.

## Browser Check

Five synthetic local browser turns before the last water/stretching exclusion,
which does not match any of these inputs. Vite 5201 / isolated Flask 5202:

1. `My knee hurts 4/10` asks for onset.
2. `Is this a fracture?` declines diagnosis and restates the pending onset question.
3. `three days` completes the original knee assessment, not a fracture diagnosis.
4. Switch Filipino; one simulated unavailable response to the paracetamol dose
   question gives only the medicine limitation, not a dose/new assessment.
5. A current breathing warning embedded in a medicine question immediately gives
   the existing local emergency reply, without waiting for HTTP or a dose reply.

Visible counts: four requests / three Flask / one unavailable; warning local.
Screenshots inspected at 1280 x 720, no mobile claim:
`boundary-diagnosis-context.jpg` and `boundary-filipino-dose.jpg` in the session's
Codex visualizations directory, outside Git. Fixture restored healthy, history
reset, temporary tabs closed, exact helpers stopped and parent command completed.
No hosted chatbot POST, booking, feedback, account, clinic record, schema, provider
setting, test doctor or user tab was changed.

## Release / Next

Implementation `e23da86c90c6d32d4495dccb8679128c8b90e509` is pushed. First public
two-GET verifier accepted frontend/current API health but rejected the older
backend identity. After a bounded 60-second wait, the second passed both exact
reported identities and API `status: ok`. No hosted chatbot POST or clinic write
was sent. This is reported identity/current health, not production behavior,
permanent uptime, cryptographic attestation or clinical validation. A later
docs-only checkpoint may advance frontend metadata while Render retains this
runtime SHA. Next: broader informal diagnosis/medicine paraphrases
and ambiguous wording using a new fixed challenge. Clinical and independent
language review remains open; these results are not 100% accuracy.
