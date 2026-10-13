# Reviewed Chat-To-Booking Checks

Observed: 2026-10-13. Researcher-authored synthetic software checks, not clinical,
diagnostic or population bilingual accuracy. Frozen reviewer packets are unchanged.

## Baseline And Fixes

The initial corrected 12-check handoff baseline already passed: side corrections,
new-concern isolation, explicit severity/onset updates, reviewed edits, uncertainty,
transport failure and safe form initialization. Initial test-authoring assumptions
used an incorrect consent field and unsupported trend examples; those were corrected
before this baseline. They are not product fixes or evidence of improvement.

Real Flask browser verification exposed compound symptom labels such as `knee pain`
remaining English in Filipino booking review. Three targeted checks brought the
baseline to 13/15. The same 15 checks now pass 15/15. The handoff translator accepts
only exact recognized body/symptom pairs, using existing Filipino labels. Unknown
labels, English labels and the patient's original wording are preserved. No
assessment, triage, warning, advice, model or training-data changes were made.

The keyboard check also exposed an offscreen focus target when wrapping to the
bottom of a scrollable review dialog. The shared dialog helper previously used
`preventScroll: true`. Corrected forward/backward visibility expectations gave a
6/8 baseline; unchanged expectations now pass 8/8 with scrolling permitted on wrap.
Native modality, interior navigation, Escape and restoration behavior remain.
The helper is shared with the privacy dialog; this is not a change to chat-history
auto-scroll or focus restoration after closing a dialog.

SHA-256 fingerprints of the unchanged final expectations:

- `scripts/test-chat-booking-handoff.mjs`:
  `6b62beba3d0e752892523cc023dd5e042eca788a18604117938ecf7929f00d2d`
- `scripts/test-dialog-keyboard.mjs`:
  `22cb3797abbd0fbab6d7260a60e83bb4963ed3d03049341ae7bd375a13491dd0`

## Local Browser Evidence

The opt-in loopback fixture delegates healthy chat to the real Flask handler with
database and external HTTP blocked. Its optional `--booking-readonly` mode adds
only synthetic doctor/shift GETs; every other clinic operation is rejected and
counted. The default fixture still exposes no clinic routes. No real sign-in,
appointment submission, feedback, uploads, messages or account edits were performed.

Nineteen synthetic browser turns cover:

| Scenario | Observed result |
| --- | --- |
| English Flask side correction and review | Right knee replaces left in structured fields; review still exposes original wording and correction for patient editing. |
| Cancel after editing | Remains in chat, restores action focus, and reopening starts from the selected message's original draft. |
| Edit English review fields and continue | Edited complaint, symptoms, severity, duration and description reach booking; no automatic submission occurs. |
| Reload appointment page | Health summary and added-summary notice are absent; safe scheduling draft remains. |
| Filipino Flask correction after fix | Review displays `Kaliwang tuhod: sakit sa tuhod`; patient's source text is not silently translated or rewritten. |
| Filipino review edits, form edit, back and clear | Edits reach booking; form remains editable; returning from patient details retains the edit; Clear summary removes it. Identity fields remain blank. |
| New Filipino elbow during outage | Collects its own score/onset; review and booking show left elbow, Mild and A few days without old knee details. |
| English correction during outage | Corrected right knee, Moderate and A few days survive into review and booking. |
| Mobile review at 320x640 | Dialog stays within the viewport, vertically scrolls and has no horizontal overflow; Escape returns focus to its action. |
| Mobile booking at 390x844 | Preferred-time selection and continuation to blank patient fields work; no horizontal page overflow. |
| Landscape review at 844x390 | Dialog is 358px high within the viewport; after fix, wrapped booking button is visible at y=313.5-357.5 and wrapped close button at y=32-76. |

The first fixture was restarted to correct test-only schedule field names. Before
restart it handled three healthy chat requests. The final instance recorded ten
chat requests: seven real Flask responses and three injected failures, plus sixteen
synthetic public booking reads and zero blocked booking-operation attempts.
Thus all instances handled thirteen chat requests: ten healthy and three injected.
Remaining turns used the existing cooldown, without resetting clocks or resending.
Counts are local, not a measurement of production throughput or clinical outcomes.

Screenshots in the local Codex visualization directory:

- `handoff-english-edited.jpg`
- `handoff-filipino-review-320.jpg`
- `handoff-filipino-fallback-booking.jpg`
- `handoff-landscape-actions-fixed.jpg`

The pre-fix landscape action screenshot records the invisible focus problem;
`handoff-landscape-actions-fixed.jpg` records the visible action after the fix.
Temporary helpers were stopped and temporary tabs closed after verification.

## Repeat And Limits

```powershell
rtk proxy npm.cmd run test:chat-booking-handoff
rtk proxy npm.cmd run test:chat
rtk proxy npm.cmd run test:chat-transport
rtk proxy npm.cmd run test:chat-continuity
rtk proxy npm.cmd run test:appointments
rtk proxy npm.cmd run test:privacy
rtk proxy npm.cmd run test:accessibility
rtk proxy npm.cmd run build
```

For manual verification, run `backend/chat_transport_fixture.py --synthetic-only
--booking-readonly --port 5202` from `backend/` and a Vite preview whose process-local
`VITE_API_URL` is `http://127.0.0.1:5202`. Use synthetic text and the actual review
controls, then inspect the form without submitting. Stop both helpers afterward.
Five fixture boundary tests cover the optional read-only routes and rejected writes.

The combined frontend/software suite passes 501/501, 433 backend tests pass, and
the build passes. Four
loopback fixture tests initially hit sandbox EACCES; rerunning the same suite with
loopback network access passed. Unit API envelopes are mocked; actual Flask review
interchange is separate browser evidence. The booking form's main interface remains
English, even when the transferred summary is Filipino. Clinician/language review,
real screen-reader checks and exhaustive live handoff verification remain pending.
Original descriptions can retain superseded wording until the patient edits them;
these are patient-reviewed summaries, not validated clinical records or diagnoses.

Implementation commit `fa08565da89bca62bf956b007ef513b99d4c71ad` was pushed. The
read-only deployed-version verifier passed both frontend and API at that exact
commit using two public GETs, with no clinic calls. This proves reported release
identity/health, not hosted handoff behavior or cryptographic attestation. A later
documentation-only push may advance frontend metadata without redeploying Render;
recheck explicit component SHAs rather than assuming they remain identical.

## Next Task

Audit remaining Filipino assessment labels and follow-up prompts against English
and actual Flask/fallback output. Keep this scoped to chatbot presentation and
regressions; do not alter triage or claim clinical accuracy without review. Preserve
all hosted accounts/records and do not reuse consumed live-write approvals.
