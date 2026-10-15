# Non-Injury Warning Replies

Updated: 2026-10-15. Development software evidence, not clinical validation.

## Observed Issue And Scope

Cold/pale limbs and loss-of-feeling warnings were already recognized as emergencies
but received instructions to keep an injured area still and not straighten it,
even when the person had not described an injury. Both engines now reuse the
existing bilingual neutral medical-emergency text in `chat_emergency_copy.json`
when no affirmative injury context is found. The historical `saddle_control`
key contains this generic text; its text is unchanged and remains used for that
warning family too. There is no new diagnosis claim or medication advice.

A shared, bounded-vocabulary injury-context selector controls wording only,
after the existing emergency decision. It removes immediate injury denials and
does not count `fell asleep` as an injury. Explicit injury examples keep their
previous instructions. Completed unrelated injury history cannot relabel a new
limb warning; pending injury context is retained under the existing conversation
scope rule. This is a finite heuristic, not clinical evidence that an injury did
or did not occur. Unusual wording and historical/conditional statements still
need independent review.

Warning-recognition patterns, urgency thresholds, anatomy terms, model feature
preprocessing, trained artifact/data and self-care text are unchanged. Backend
neutral emergency replies suppress clinic-action chips, matching the browser.
General breathing warnings, saddle/control priority and mental-health controls
are preserved in the focused checks. Frozen independent-review packets were
not read, edited or used for tuning. No hosted accounts or clinic records changed.

## Self-Care Display Finding

The suspected empty-care display was a closed native `details` element, not a
missing list in the cases inspected. Both engines produce four nonempty care
items in the tested category across the 83 catalog locations and both selected
languages. English Flask and Filipino fallback lists were expanded in the real
local UI and all four items became visible. No self-care or UI change was made
to disguise that finding. These availability checks do not establish that the
existing generic category advice is appropriate for every location or condition.
Condition/region-aware advice quality remains a separate open audit.
For example, the current fallback probe `My calf hurts 3/10 for three days`
recognizes `calf` but selects `joint_pain` and begins with joint-specific rest
advice. That observed selection remains unresolved in this response-copy task;
it is the first concrete case for the next advice audit, not a clinically
validated recommendation for calf symptoms.

## References And Limits

Primary sources checked October 15, 2026:

- [NHS London: peripheral arterial disease](https://www.myhealthlondon.nhs.uk/cvd-prevention/know-more/conditions/peripheral-arterial-disease/understanding-peripheral-arterial-disease/)
  describes coldness, sensory/colour changes and acute limb ischaemia as a medical
  emergency without requiring a preceding injury. This supports avoiding an
  assumed injury in the response, not every automated trigger in this chatbot.
- [NHS: sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/)
  directs emergency assessment for injury deformity and concerning sensation,
  colour or temperature changes. Injury-specific instructions remain distinct.

The emergency recommendation was already present; this task does not broaden or
validate recognition thresholds. UK sources do not validate the local emergency
number, every phrase, Filipino translation or the complete response policy.
Qualified clinical and Filipino-language review are still pending. Include this
routing in a future versioned Phase 2 packet after blinded Phase 1 closes; do not
alter or unblind frozen packets or transfer old approvals to new behavior.

## Regression Evidence

Before runtime changes, the nine frontend checks passed 5/9. The six backend
methods passed 3/6, with 14 failure reports from the copy checks, API path and
guidance override. The initial neutral-copy group contains six input sentences
tested with each selected output language. Injury, existing-care and precedence
controls passed before the change. The same initial expectations now pass.
Two later groups add denied/idiomatic injury and completed-versus-pending history
guards. Current focused runners: 11 frontend tests / 8 backend methods.
These are researcher-authored development checks, not independent holdout scores
or overall bilingual/clinical accuracy.

The final selected frontend/software suite passes 733 checks, the full backend
suite passes 650 tests and the production build passes, including the final
idiom boundary. Combined limb/saddle checks contain 55 frontend tests and 51
backend methods. The focused
copy checks include the actual Flask `/api/chat` path, unavailable-API bypass,
state immutability, language selection and preservation of existing urgency.

Six synthetic browser turns verified English and Filipino neutral copy, retained
Filipino injury instructions, unchanged general breathing instructions, healthy
English care expansion and Filipino care expansion during an injected HTTP 503.
Counters: two API requests, one real Flask response and one injected failure;
four raw-warning turns bypassed the API. Final idiomatic wording guards are
covered by automated tests, not an additional browser run. The local fixture
blocks database and external requests. No hosted chatbot POST, booking, reply,
feedback, schedule, account or schema operation was performed. Synthetic history
was reset and verification tabs closed; the live signed-in tab was untouched.
Both temporary helper processes were stopped after verifying their exact IDs,
command lines and ports.

Visually inspected screenshots in the local Codex visualization directory:
`limb-care-expanded.jpg` and `limb-neutral-filipino.jpg`. These establish local
display behavior, not hosted behavior or clinical validity.

SHA-256:

- Emergency copy/wording selector: `bb8ad6fb924562bb9caeabc779f50faa1b91a0c7f024ccfc48e96cbbbad9aa47`
- Unchanged warning/text rules: `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c`
- Unchanged anatomy catalog: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`

```powershell
rtk npm run test:chat-limb-reply
# From backend:
rtk proxy ./venv/Scripts/python.exe -B -m unittest test_chat_limb_reply test_chat_saddle_warning
```

## Next

Implementation `e7ad07f0954ac2ae129a6316eea81ace0765903b` is pushed. The initial
public version check rejected the prior backend identity during deployment;
after a bounded wait the final two-read-only-GET check passed both exact component
identities and API health on `orthoguide.tech` and the existing Render API. This
is reported release identity/health, not hosted chatbot behavior, cryptographic
attestation or clinical verification. No hosted chat or clinic write was used.
A docs-only checkpoint can advance frontend identity while Render retains this
backend implementation; verify explicitly expected component SHAs separately.

Audit category/region-aware advice selection, especially nonspecific pain in
newly recognized locations currently receiving broad joint guidance. Use primary
references and paired bilingual safety controls before changing care content;
recognizing a location is not a diagnosis. Independent clinical and language
review, open-ended coverage and hosted behavioral testing remain separate work.
