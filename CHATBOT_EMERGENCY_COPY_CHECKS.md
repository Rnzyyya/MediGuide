# Emergency Reply Copy Checks

Date: 2026-10-14. Researcher-authored software evidence, not clinical validation.

## Scope

Recognized saddle-area sensory and bladder/bowel-control warnings previously
received instructions to keep an injured area still and not straighten it, even
when no injury was described. Both engines now select the same bilingual medical
emergency copy from `backend/data/chat_emergency_copy.json`. It directs immediate
emergency-room assessment or 911, discourages waiting for a clinic appointment
or driving oneself, asks for nearby help, and makes no diagnosis.

This changes response wording, not warning recognition, numeric thresholds,
training data or the learned model. General breathing/chest warnings keep their
existing response precedence. Injury and mental-health replies retain their
own instructions. Backend sensory/control warnings no longer offer clinic chips;
the browser already suppressed emergency chips. All hosted accounts, clinic
records and frozen independent-review packets remain untouched.

## Reference And Review Boundary

[Royal Free London NHS](https://www.royalfree.nhs.uk/patients-and-visitors/patient-information-leaflets/cauda-equina-syndrome/submit/43795)
describes saddle sensation and bladder/bowel control changes, directing immediate
emergency assessment for concerning combinations. Checked October 14, 2026;
approved January 2025, review due January 2028. This supports the warning concept,
not every automated decision or the Filipino wording. Independent clinical and
Filipino-language review of the new copy remains pending. Do not modify or
unblind the frozen review packets; changed content needs a future versioned
packet under the existing independent-review process.

## Regression Evidence

Before implementation, the expanded focused frontend suite passed 42/44 tests:
the medical-copy and unavailable-API-copy checks failed on injury instructions.
The expanded backend suite ran 43 methods with two failing methods and five
failure reports (four bilingual subtests plus the API-path check). The injury
and general-warning controls passed before the fix.

After implementation, the unchanged copy checks pass in both languages, including
English input with selected Filipino output, direct Flask `/api/chat`, immediate
browser API bypass, and preserved input state. Later guards additionally check
general-warning precedence in a combined message and the existing mental-health
reply; these are not part of the original before/after comparison.

Final focused framework counts: 44 frontend checks and 43 backend methods.
Selected frontend/software suite: 579/579. Full backend suite: 500/500.
Production build passes. Existing conversation fixtures were not weakened or
edited to accommodate the reply. Test counts are not clinical, diagnostic or
overall bilingual accuracy.

SHA-256 identifiers (recognition fixtures/rules unchanged):

- `backend/data/chat_rules.json`:
  `7a0aedaa06de2e0ef2cd70f85c3d9cf5ab0013d6742db5d95a5ebf18bf3531d4`
- `backend/data/chat_saddle_warning_cases.json`:
  `f1adf171e2c2969d596bf26ffe480576fd8d75d286ca91d4fd2d6e74b6dc7b48`
- `backend/data/chat_emergency_copy.json`:
  `a5e33d7ab94f7cdacfac922c15fbfb1a457e364cff862b90bf4dc1538d56f8af`

## Local Browser Evidence

Six synthetic turns in the actual local chat UI checked English and Filipino
medical-warning copy, retained Filipino injury instructions, a benign healthy
Flask assessment, a denied-warning assessment during injected HTTP 503, and an
immediate new warning during that failure. Fixture counters: two API requests,
one real Flask response and one injected failure. Four warning turns bypassed
the API (three sensory/control warnings and one injury warning).

The loopback fixture blocks database and external API access. No hosted chatbot
POST, booking, reply, feedback, account or schema operation was performed.
Screenshots `saddle-medical-copy-filipino.jpg` and
`saddle-medical-copy-offline.jpg` are in the local Codex visualization directory.
This is local synthetic verification, not a forced hosted outage or clinical test.
The temporary fixture and preview processes were stopped after verifying their
exact process identities. Synthetic history was reset and temporary tabs closed;
the user's signed-in live tab was not changed.

## Deployment Checkpoint

Implementation `8f22383ea4ebb0760b15d1015a88ef0f185bd65b` is pushed. Early strict
version checks correctly rejected the backend's previous identity while Render
was updating. After a longer deployment interval, the two-read-only-GET verifier
passed both exact component versions and API health at that implementation SHA.
No hosted chatbot POST or clinic/account operation was performed. This verifies
reported release identity and health, not hosted behavior, clinical validation
or cryptographic attestation. A docs-only checkpoint can advance the frontend
metadata while Render continues serving this exact backend implementation;
check each explicitly expected component SHA rather than assuming equality.

## Next Task

Audit the remaining emergency response families for mismatched injury instructions,
starting with recognized loss of limb sensation without an injury. Use paired
bilingual copy checks and primary references before changing advice. Preserve
current recognition thresholds, frozen review packets and all hosted records.
Independent clinical and language review, unseen evaluation and live behavioral
verification remain separate open work.
