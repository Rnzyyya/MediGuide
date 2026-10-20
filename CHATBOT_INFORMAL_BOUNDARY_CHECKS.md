# Informal Diagnosis And Medicine Question Checks

Date: 2026-10-20. Researcher-authored software regression evidence, not clinical,
diagnostic, automatic-language or independent bilingual accuracy. Clinical and
Filipino-language review remains pending; frozen review packets are untouched.

## Fixed Challenge

Starting checkpoint: `c9b3a4da`. Before implementation, 24 cases were declared:
eight related patterns across English, Filipino and Taglish inputs, explicit
reply preference. They are not 24 independent clinical cases. Baseline 6/24 per
engine, 2/8 per input group: only non-medical controls and current warnings passed.
Final original challenge 24/24 each, 8/8 per group. Inputs and expectations stayed
unchanged after baseline. Eight later guard groups separate, dedicated 32/32 each.

Cases require stage, body, severity, onset, language, urgent/emergency flags and
nonempty response-content checks. Pure requests preserve original details and
have no new assessment/feedback/booking actions. Mixed factual clauses retain
their own details, not a suspected condition or requested dosage. Caller state
must remain unchanged. Exclusion-only controls still require a valid nonempty
reply and all declared state/flag checks; they cannot pass on an empty response.

## Finite Scope

`chat_boundary_rules.json` version 2 expands selected whole-clause diagnosis
questions (`Could I have arthritis?`, `Baka arthritis na ito?`, `Arthritis kaya
ito?`) and medicine/dose/change requests (`Any meds para sa knee pain?`, `Anong
pwedeng inumin para sa sakit?`, `Can I stop my medication?`). Multiple bounded
medicine patterns replace the previous single pattern; both helpers match any
declared pattern. Existing limits remain 2,000 characters and eight clauses.
This is not fuzzy spelling correction, general medical reasoning, an exhaustive
drug/condition vocabulary or a prescribing engine.

The earlier limitation copy, prompts and source references are unchanged. Their
shared serialization fingerprint is checked in both test suites:
`ed55dbd47e2b6911fb7218ac5d01649ce75cb57821be603fb10d2c4e4f7ca65e`.
Source basis remains in `CHATBOT_BOUNDARY_CHECKS.md`; no new treatment, dose,
interaction, clinical clearance or diagnostic advice was added. New interpretation
still needs independent review; unchanged wording is not clinical validation.

Questions about water, buses, exams and stretching, medication-history statements,
and general definitions are not automatically personal medicine requests. The
`ilang beses uminom` form now needs an explicit selected medicine term, excluding
water. Actual symptoms alongside selected requests pass through the existing
engine. Questions about what to take for pain alone do not establish a personal
symptom score or diagnosis. Pending safety, uncertainty, focus/reference budgets,
actual warnings and existing report-task handling retain priority.

No new persistent state fields, numeric triage thresholds, old medical rules,
anatomy, advice catalog, training rows or model artifacts were changed. No manual
training, holdout tuning or frozen packet access occurred.

## Verification

```powershell
rtk proxy npm run test:chat-informal-boundaries
rtk proxy .\backend\venv\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_informal_boundaries.py
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only
rtk proxy npm run build
```

For full backend tests, run `rtk proxy .\venv\Scripts\python.exe -B -m unittest
discover` from `backend`. Windows permission is needed for loopback-only synthetic
HTTP fixtures; these checks do not access production services.

- Dedicated 32/32 each engine. Later guards cover nonmedical/history exclusions,
  decimal mixed facts/deduplication, warning positions/caregivers, pending safety
  and clarification budgets, report-task scope, unchanged copy, education/fresh
  assessment/reset and endpoint/transport contracts. Backend API checks block
  database/external HTTP. Mocked frontend source/request counts cover healthy,
  unavailable, cooldown and warning bypass; temporary mocks are restored.
- All frontend: 1,448/1,448. Build passes, 1,481 modules.
- Existing boundary real transport: 9/9 conversations / 27/27 turns; 21 requests /
  12 actual Flask replies / nine injected failures, three cooldown and three local
  warning turns, three recoveries. General suite: 9/9 conversations / 87/87 turns,
  51 requests / 42 Flask replies / nine injected failures. Existing case sets are
  unchanged. These are regression checks, not a new all-case informal HTTP or
  clinical evaluation. Fixtures shut down and temporary browser/fetch/clock state
  is restored.
- Final full backend: 1,103/1,103 in 556.983 seconds, including expected mocked
  provider/schema/retention failure paths. Earlier display-state fingerprint
  remains `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.

SHA-256:

- Fixed challenge: `6a83d876d3192c7feb4357df0bac00d37cc59d1faef2c05404281a7c9b558287`.
- Updated boundary policy: `bede7f3789dd1101f69e28ffb6214340cd1be44c48e555e0e197960af15cd3a3`.
- Unchanged medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.

## Browser / Release

Seven synthetic local browser turns through Vite 5201 / isolated Flask 5202:

1. Filipino `Anong pwedeng inumin para sa sakit?` receives a medicine limitation,
   without inventing a personal assessment.
2. Knee pain 4/10 starts normal onset collection.
3. `Ilang miligramo ang dapat kong inumin?` gives the limitation and preserves the
   pending onset question.
4. `tatlong araw` completes the original knee summary, with no requested drug or
   dose in the assessment.
5. Switch English and inject outage: `Arthritis kaya ito?` gets the diagnosis
   limitation only, without a new summary or guessed arthritis diagnosis.
6. An informal medicine question with current breathing difficulty takes the
   existing local emergency path, with no HTTP delay or dosage reply.
7. `Can I drink water?` receives the existing scope reply, not a medicine boundary.

Visible fixture totals: six requests / four actual Flask replies / two injected
unavailable responses. Water also reached the unavailable fixture; do not call
that turn a manual cooldown test. The warning was local. Screenshots inspected
1280 x 720, no mobile claim: `informal-dose-context.jpg` and
`informal-diagnosis-fallback.jpg` in the session's Codex visualizations directory,
outside Git. Fixture healthy, synthetic history reset, temporary tabs closed,
exact helpers stopped and parent command completed. Database/external HTTP were
blocked; no patient/account/clinic data or user tabs were used or changed.

Implementation `0140bba487e7c052f7a3ce3298f24fe937109e7f` is pushed. First public
two-GET verifier accepted the new frontend identity/current API health but
rejected the older backend identity. After a bounded 60-second wait, the second
passed both exact reported identities and API `status: ok`. This is reported
identity/current health, not hosted chat behavior, permanent uptime,
cryptographic attestation or clinical validation. A later docs-only checkpoint
may advance frontend metadata while Render retains this runtime SHA. No hosted
chatbot POST, booking, feedback, account, clinic record, schema or provider
setting change was made; test doctors, accounts and user tabs were preserved.

## Next

Clarify ambiguous follow-up references such as `pwede ba ito?` without guessing
which medicine, action or symptom the person means. Use a new fixed challenge;
do not treat development results as 100% clinical or bilingual accuracy.
