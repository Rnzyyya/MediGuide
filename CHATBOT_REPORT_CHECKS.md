# Current Report And Sample-Text Checks

Date: 2026-10-18. Researcher-authored development regressions, not clinical,
diagnostic, unseen-language or independent bilingual accuracy. Clinical and
Filipino-language review remains pending. Frozen review packets are unchanged.

## Fixed Challenge

Starting checkpoint: `a984b7a6`. Before runtime edits, the shared challenge
declared 24 cases: eight related pattern groups in English, Filipino and Taglish,
eight cases per cohort, explicit reply preference. These are not 24 independent
clinical cases. Each checks stage, location, intensity, onset, language and both
warning flags. Clarification cases additionally require original patient text
to remain unchanged, no assessment row and a current-symptom clarification.
Mixed reports require hypothetical body/score/onset details to stay out of state.

Baseline: 9/24 each engine, 3/8 per cohort. Only the current warning controls
passed. Final original challenge: 24/24 each, 8/8 per cohort. Inputs and declared
expectations were not changed after baseline. Eight later guard groups per
engine are separate; dedicated tests pass 32/32 each. Reply language is supplied,
so this does not evaluate automatic language detection.

SHA-256:

- Challenge: `9fd653e6598c5de1356e8c0cfa5b0124e7fefe30f53e14fc35cdb3dac1c5f138`.
- New policy: `31286a2df18bcd0c0f310e46654b0ed28f51fc28e723f7733a2ad32c7635cb8a`.
- Unchanged shared medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.

## Runtime Scope

`chatReport.js` / `chat_report.py` share `chat_report_rules.json`. They recognize
selected clause-initial `what if`, `suppose`, `paano kung`, and `kung masakit` /
`kung namamaga` forms, plus explicit bounded quoted translation/sentence tasks.
Only those non-report fragments are excluded from the new turn. Actual facts
outside the fragment still enter the existing engine. No blanket removal of
quotes or all questions, and no inference that an unknown construction is safe.
Generic `if`, `kung` and `kapag` were deliberately not enabled: preambles such
as `If possible help me, I cannot breathe` must retain warning checks.

Selected family/friend/child phrases are recognized as third-person reports.
Routine reports ask for current one-person clarification instead of replacing
the user's existing body, intensity or onset. This is a boundary, not a complete
caregiver or multi-patient assessment workflow. Current warning text from another
person still passes through the existing warning checks before clarification.
Bare quoted actual reports and uncertainty remain on the warning path.

The reply explains that sample/other-person details were not added. A recognized
excluded emergency example also gets a conditional reminder: if that warning is
actually happening to anyone now, seek emergency care and do not wait for chat.
It is not marked as an established current emergency. Existing pending/uncertain
safety screens and focus/reference budgets are preserved. The new reply does not
echo sample markup or request names. There is no new persisted speaker identity.

This changes report interpretation and adds conditional safety wording; it is
not merely a display change. No numeric triage thresholds, model artifacts,
training data, advice catalog, schema, records, accounts or provider settings
were edited. No manual training or holdout tuning was performed.

### Source Basis And Review Boundary

[NHS: how 111 online works](https://www.nhs.uk/nhs-services/urgent-and-emergency-care-services/when-to-use-111/how-nhs-111-online-works/)
allows asking for oneself or on behalf of someone else. [NHS: acute respiratory
distress syndrome](https://www.nhs.uk/conditions/acute-respiratory-distress-syndrome/)
includes severe breathing difficulty in oneself or someone else as an emergency.
These support retaining warning priority for caregiver reports, not our grammar,
Filipino wording, complete clinical safety or a diagnosis. UK service numbers
were not copied; the existing app's 911 convention is retained. New exclusion
rules and conditional wording need future versioned clinical/language review.
Do not alter or unblind the frozen Phase 1 material to review these changes.

## Verification

```powershell
rtk proxy npm run test:chat-report
rtk proxy .\backend\venv\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_report.py
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only
rtk proxy npm run build
```

For all backend tests, run `rtk proxy .\venv\Scripts\python.exe -B -m unittest
discover` from `backend`. Loopback frontend/transport fixtures need permission
outside this Windows sandbox; they do not use production services.

- Dedicated 32/32 each. Later guards cover bounded quotation tasks, warning
  positions/uncertainty/preambles, real-detail isolation, pending safety and
  focus/reference budgets, fresh personal reports/reset, no markup echo and
  actual endpoint/transport contracts. Backend API tests block DB/external HTTP.
- A new mocked transport test initially returned fallback because Node lacked
  an online browser value. Existing `t.mock.getter` online setup corrected that
  test environment, not product logic; request counts now assert actual dispatch
  and current-warning bypass. The mock is automatically restored.
- Final all frontend: 1,349/1,349; build passes, 1,477 modules.
- Existing real loopback integration: 9/9 conversations, 87/87 turns; 51 chat
  POSTs, 42 actual Flask replies, nine injected failures. Sources/counts asserted;
  temporary server/browser/clock/fetch state cleaned by the harness. This older
  challenge is regression coverage, not a new report-scope clinical evaluation.
- Intermediate full backend runs were stopped when later guards/rules changed;
  they are not recorded as passes. Final full backend: 1,015/1,015 in 424.541
  seconds, including expected mocked provider/schema/retention failure paths.
  Earlier display-state fingerprint remains
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.

## Release Checkpoint

Implementation `69a65ed6cd866ca590c14ada03860a082fc4af29` is pushed. First public
two-GET verifier accepted the new frontend identity and current API health but
rejected the older backend identity. After a bounded 60-second wait, the second
verifier passed both exact reported identities and API `status: ok`. No hosted
chatbot POST, booking, feedback or clinic write was sent. This verifies reported
identity/current health, not deployed behavior, permanent uptime, cryptographic
attestation or clinical accuracy. A later docs-only checkpoint can advance the
frontend metadata while Render retains this runtime SHA.

## Manual Local Browser Check

Five synthetic turns through Vite 5201 and isolated Flask 5202 (DB/external HTTP
blocked). No actual patient, account, booking, feedback or hosted chat write:

1. English quoted translation task asks whether symptoms are happening currently,
   without creating an assessment.
2. Actual knee 4/10 / three days plus hypothetical wrist 9/10 / two weeks gives
   only knee / moderate / days in the real Flask assessment summary.
3. Mother's wrist report asks for clarification rather than producing her details
   as a replacement assessment.
4. Switch to Filipino, inject one unavailable response: hypothetical breathing
   question gets fallback clarification plus conditional emergency reminder.
5. Current report `Hindi makahinga ang nanay ko ngayon` takes the local emergency
   path, bypassing network failure/delay.

Visible counts: four requests, three actual Flask responses, one injected failure;
last warning is local. Screenshots inspected 1280 x 720, no new mobile claim:
`report-person-separation.jpg` and `report-warning-priority.jpg` in the session's
Codex visualizations directory, outside Git. Fixture restored healthy, history
reset, temporary tabs closed, exact helpers stopped, parent commands completed.
All existing accounts, test doctors, records, schemas and user tabs preserved.

## Limits / Next

Finite clauses, family terms and quoted-task grammar are not universal speaker,
tense, semantic, multilingual or quotation understanding. Unmatched/ambiguous
forms can still over-trigger warnings or be misread; source support does not
clinically validate this filter. A real concern phrased hypothetically needs
the conditional reminder and prompt, never reassurance that it is safe.
Independent review and a genuinely unseen clinician-labeled evaluation remain
open. Next: a fixed challenge for educational orthopedic questions versus
personal symptom reports, without turning definitions into assessments.
