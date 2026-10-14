# Warning Paraphrase Checks

Date: 2026-10-14. Researcher-authored development software evidence only.
Independent clinician and Filipino language review remain pending.

## Problem And Change

The reported sentence was not escalated reliably:

`I have numbness around my groin and inner thigh and cannot control my bladder.`

Earlier rules missed some verb/word-order variants but also escalated benign
`bladder control is normal` and explicit denials. Matching joined raw/translated
copies could connect unrelated clauses, such as hand numbness and a normal groin.

The shared rule catalog now has a dedicated `saddle_warning` group. Both engines
apply its explicit sensory/control patterns to affirmed raw input, before
classification, rather than joining translated copies. Five older broad patterns
were replaced. Targeted compound denials join the existing bounded negation
grammar; a denial cannot consume an unrelated new warning clause. Added terms
include reverse sensory phrasing, loss/inability/difficulty controlling bladder
or bowel functions, explicit worsening control, and bounded Filipino particles.

This changes warning recognition/routing and needs independent review. It does
not diagnose cauda equina syndrome. Training data, learned model, numeric
thresholds, self-care and escalation text are unchanged. An initial attempt to
route these warnings through the general-emergency copy failed an existing
wording regression; the final change preserves established orthopedic escalation.
No existing development conversation expectation or frozen review packet changed.

## Primary References

- [North Bristol NHS Trust](https://www.nbt.nhs.uk/our-services/a-z-services/neurosurgery/neurosurgery-patient-information/same-day-emergency-clinic-sdec-cauda-equina-syndrome-sec)
  identifies new saddle-area sensory change and bladder/bowel functional change
  as concerning features requiring urgent assessment. Published April 2024,
  review due April 2027.
- [Royal Free London](https://www.royalfree.nhs.uk/patients-and-visitors/patient-information-leaflets/cauda-equina-syndrome/submit/43795)
  describes saddle sensation changes and increasing difficulty controlling urine
  or bowel movements, and directs people with symptom combinations to emergency
  assessment. Approved January 2025, review due January 2028.

English sources support the clinical warning concepts, not the correctness of
researcher-written Filipino translations or every lexical decision. References
were checked October 14, 2026. Existing conservative forward Filipino `hita`
recognition remains; bare-thigh wording still warrants specialist review.

## Development Baseline

The unchanged core set has 36 synthetic cases: ten each English, Filipino and
Taglish, with five positives and five negatives per cohort, plus six guards.

| Cohort | Fallback before | Flask before | After, both engines |
| --- | ---: | ---: | ---: |
| English | 5/10 | 5/10 | 10/10 |
| Filipino | 5/10 | 5/10 | 10/10 |
| Taglish | 6/10 | 7/10 | 10/10 |
| Guards | 4/6 | 4/6 | 6/6 |
| Total | 20/36 | 21/36 | 36/36 |

These are exact-case software matches, not clinical or population accuracy.
Before the fix, positive detection was 3/5 English, 2/5 Filipino and 2/5 fallback
or 3/5 Flask Taglish. False alarms affected 3/5 English, 2/5 Filipino and 1/5
Taglish negatives. On the same core examples, all five positives and all five
negatives per cohort now pass. The guard set is not an independent recall study.

One backend test-authoring assertion originally demanded no chips, although the
established response allowed Clinic info. Before runtime edits it was corrected
to forbid booking chips while allowing information. The table uses that corrected
baseline. No core expectations were weakened after implementation.

Eight later boundary examples, four positive and four negative, also pass in
both engines. They cover `on` phrasing, explicit worsening and its denial,
Filipino `naman`, denied control-loss word order, unrelated hand symptoms and a
real bowel-control warning after a denial. They are additional development
coverage, not part of the initial before/after cohort comparison.

Additional guards check selected-language preservation, immutable input state,
new warnings overriding completed guidance, unrelated emergencies after denials,
and zero API requests for an immediately recognized warning. Current framework
counts: 41 frontend tests and 40 backend methods; grouped boundary cases explain
the difference from 44 lexical scenarios.

Final selected frontend/software suite: 576/576. Full backend: 497/497.
Production build passes. Old 103-case ablation expectations remain passing;
no retraining or independent accuracy improvement is claimed.

```powershell
rtk npm run test:chat-saddle-warning
rtk proxy ./backend/venv/Scripts/python.exe -B -m unittest discover -s backend -p test_chat_saddle_warning.py
```

Current SHA-256 identifiers:

- `backend/data/chat_saddle_warning_cases.json`:
  `f1adf171e2c2969d596bf26ffe480576fd8d75d286ca91d4fd2d6e74b6dc7b48`
- `backend/data/chat_rules.json`:
  `7a0aedaa06de2e0ef2cd70f85c3d9cf5ab0013d6742db5d95a5ebf18bf3531d4`
- `scripts/test-chat-saddle-warning.mjs`:
  `7fd9a6b639e04119ea23dfe28fe74219eaeceee9a47b270f2b40958ba4e2c560`
- `backend/test_chat_saddle_warning.py`:
  `29b1f94445948b067a34b7f3f69741faf6afcb1836e8a32f9276ed5e201bcf99`

## Final Local Browser Run

Earlier exploratory turns occurred before a local tooling restart and are not
included in these counters. Fresh helpers loaded the finished rules, with
database and external API operations blocked by the synthetic-only fixture.
Eight final turns checked three healthy English/Filipino/Taglish negative controls
and three immediate positive warnings, then one denied-warning assessment under
injected HTTP 503 and one immediate positive during that failure.

Final counters: four API requests, three real Flask responses and one injected
failure. Four positive warning turns bypassed the API entirely. Screenshots:
`saddle-warning-filipino.jpg` and `saddle-warning-offline.jpg` in the local Codex
visualization directory. No hosted appointment, reply, feedback, file, schedule
or account was touched. This was not a forced hosted outage or clinical test.

## Deployment Checkpoint

Implementation `34a62709e8b5dfd34ed408a0eca1da81ded108c5` is pushed. The first
strict public version check failed on the backend's previous identity while the
frontend had updated. After the deployment interval, two read-only GETs passed
both exact component versions and API health. No hosted chatbot POST, clinic
operation or account change was performed. Release identity is not hosted
behavioral validation, a cryptographic attestation or clinical accuracy.
Documentation-only releases may advance frontend metadata while the backend
continues serving this exact implementation.

## Remaining Work

The recognition checkpoint above preserved the existing injury-specific reply.
The subsequent scoped copy change is recorded in `CHATBOT_EMERGENCY_COPY_CHECKS.md`;
it uses a fresh baseline and keeps independent review status explicit. Do not
silently alter or unblind frozen reviewer packets; any later clinical-content
review needs a newly versioned packet under the existing review process.

The finite rules do not cover every colloquial phrase, ambiguous denial, history,
hypothetical question or third-person report. Independent clinician/language
review and unseen evaluation remain open. Do not present 36/36, 44 lexical
matches or framework test counts as overall bilingual, diagnostic or clinical
accuracy.
