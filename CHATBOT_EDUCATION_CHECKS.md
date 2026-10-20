# Educational Orthopedic Question Checks

Date: 2026-10-20. Researcher-authored development regressions, not clinical,
diagnostic, unseen-language or independent bilingual accuracy. Clinical and
Filipino-language review remains pending. Frozen review packets are unchanged.

## Fixed Challenge

Starting checkpoint: `70919534`. Before runtime edits, the shared challenge
declared 24 cases: eight related pattern groups across English, Filipino and
Taglish inputs, eight per cohort, explicit reply preference. These are not 24
independent clinical cases, nor a test of automatic language detection.

Baseline: 6/24 per engine, 2/8 per cohort. Only personal-question and warning
controls passed. Final original challenge: 24/24 each, 8/8 per cohort. Inputs and
declared expectations were unchanged after baseline. Eight later guard groups
per engine are separate; dedicated tests pass 32/32 each.

Checks declare stage, location, intensity, onset, language, both warning flags
and required response text. Pure definitions must preserve original patient
details, have no new assessment rows or navigation action, and produce no new
assessment-feedback context. Actual reports mixed with definitions must retain
only their own symptoms, not the definition's disease name.

SHA-256:

- Challenge: `0985e87db7323913a3a6270eb4fabd23c6322ad369b96d575a526f0bf00ab7a3`.
- New policy: `3df555c732df687eb43416d85b22c64e9b2363854152ce4df9e615a63cae8405`.
- Unchanged shared medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.

## Runtime Scope

`chatEducation.js` / `chat_education.py` share `chat_education_rules.json`.
Selected whole-clause definition questions such as `What is arthritis?`,
`Define sprain` and `Ano ang bali ng buto?` receive short general explanations.
The finite glossary covers arthritis, sprain, muscle/tendon strain and fracture.
It is not a search engine, treatment generator, exhaustive dictionary or personal
diagnostic service. Static text is escaped; source links use fixed HTTPS URLs
with `noopener noreferrer`. Raw unknown terms are not echoed.

Personal questions such as `Could my knee pain be arthritis?` remain on the
existing symptom-assessment path, not a confirmation of arthritis. Actual facts
beside a supported definition pass through the existing engine separately. Any
resulting urgent/emergency response or safety question takes priority, without
appending a definition. Prior pending or uncertain safety screens also retain
priority. Explicit sample/translation/hypothetical tasks retain the earlier
report-context boundary. A recognized excluded emergency example receives the
existing conditional reminder rather than a confirmed current-emergency state.

Parsing is capped at 2,000 characters, eight clauses and two matched definition
requests. Decimal symptom scores are preserved. Only four topic keys and three
selected unsupported terms (`bursitis`, `rayuma`, `pilay`) are intercepted; the
latter get an honest glossary limitation, not an assumed diagnosis or English
equivalent. Other unknown/unrelated questions retain existing behavior. The
first broader unknown-term matcher caused 12 old frontend regressions, including
Filipino care follow-ups and unrelated questions. Restricting the matcher repaired
those failures. No existing expectations were weakened or changed.

Definitions preserve current details and clarification budgets but do not create
new assessment/booking/feedback actions. No new persistent educational topic or
speaker state, numeric triage thresholds, training data, model artifacts, anatomy,
old medical rules, advice catalog, schema, accounts or clinic records were edited.
No manual training or holdout tuning was performed.

### Source Basis And Review Boundary

Sources checked 2026-10-20:

- [AAOS OrthoInfo: Arthritis: An Overview](https://www.orthoinfo.org/diseases--conditions/arthritis-an-overview/).
- [AAOS OrthoInfo: Sprains, Strains, and Other Soft-Tissue Injuries](https://www.orthoinfo.org/diseases--conditions/sprains-strains-and-other-soft-tissue-injuries/).
- [AAOS OrthoInfo: Fractures (Broken Bones)](https://www.orthoinfo.org/diseases--conditions/fractures-broken-bones/).

These support the short basic definitions, not our Filipino translations,
question grammar, complete clinical safety, automatic language recognition or
institutional endorsement. No medication, dose or treatment protocol was added.
New educational copy and interpretation need future versioned clinical/language
review; do not alter or unblind the frozen Phase 1 material for this work.

## Verification

```powershell
rtk proxy npm run test:chat-education
rtk proxy .\backend\venv\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_education.py
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only
rtk proxy npm run build
```

For all backend tests, run `rtk proxy .\venv\Scripts\python.exe -B -m unittest
discover` from `backend`. Local loopback fixtures need permission outside this
Windows sandbox; they do not use production services.

- Dedicated tests: 32/32 each. Eight later guards cover grammar bounds,
  unsupported/ambiguous terms, unrelated follow-ups, all source links/locales,
  pending safety and clarification budgets, decimal/mixed fact isolation,
  report-task boundaries, fresh assessment/reset, no feedback/markup echo and
  actual mocked dispatch/API contracts. Backend API tests block DB/external HTTP.
- Final all frontend: 1,381/1,381; build passes, 1,479 modules.
- Existing real loopback integration: 9/9 conversations, 87/87 turns; 51 chat
  POSTs, 42 actual Flask replies, nine injected failures. Sources/counts asserted;
  temporary server/browser/clock/fetch state cleaned by the harness. This older
  challenge is regression coverage, not a new educational clinical evaluation.
- Final full backend: 1,047/1,047 in 560.647 seconds, including expected mocked
  provider/schema/retention failure paths. Earlier display-state fingerprint
  remains `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.

## Manual Local Browser Check

Six synthetic turns through Vite 5201 and isolated Flask 5202 (DB/external HTTP
blocked). No actual patient, account, booking, feedback or hosted chatbot write:

1. English `What is arthritis?` shows the definition, AAOS link and disclaimer,
   without assessment controls.
2. Knee pain 4/10 for three days plus `What is fracture?` gives the actual knee
   assessment and a separately headed definition, not a fracture diagnosis.
3. `What is muscle strain?` after that assessment gives only the definition;
   the prior knee summary stays in history, with no new feedback/booking action.
4. Switch to Filipino and inject one unavailable response: `Ano ang sprain?`
   receives the localized fallback definition, source and disclaimer.
5. `Ano ang bursitis?` during cooldown gives the localized glossary limitation.
6. `What is arthritis? Hindi ako makahinga ngayon` takes the local emergency
   path, without delaying it for educational content or an HTTP response.

Visible fixture counts: four requests, three actual Flask responses, one injected
failure; unsupported-term cooldown and current warning are local. Screenshots
inspected at 1280 x 720, no new mobile claim: `education-english-source.jpg` and
`education-filipino-fallback.jpg` in the session's Codex visualizations directory,
outside Git. Fixture restored healthy, synthetic history reset, temporary tabs
closed, exact helpers stopped and parent command completed. All existing
accounts, test doctors, records, schemas, provider settings and user tabs preserved.

## Release Checkpoint

Implementation `1be1419183b8e772cf920bf83b04ef87a41830e6` is pushed. First public
two-GET verifier accepted the new frontend identity and current API health but
rejected the older backend identity. After a bounded 60-second wait, the second
verifier passed both exact reported identities and API `status: ok`. No hosted
chatbot POST, booking, feedback or clinic write was sent. This verifies reported
identity/current health, not deployed behavior, permanent uptime, cryptographic
attestation or clinical accuracy. A later docs-only checkpoint can advance the
frontend metadata while Render retains this runtime SHA.

## Limits / Next

Only finite selected question forms/topics are supported; this is not complete
orthopedic knowledge or 100% response accuracy. Unsupported constructions can
still be misread. Independent review and genuinely unseen clinician-labeled
evaluation remain open. Next: a fixed challenge for personal diagnosis and
medication questions, with explicit uncertainty and no guessed diagnosis or doses.
