# Chatbot continuity and cancellation checks

Observed: 2026-10-13. Synthetic software verification, not clinical, diagnostic
or population bilingual accuracy. No frozen reviewer packet was changed.

## Baseline And Fix

The nine-check development suite initially passed 6/9. English-to-Filipino and
Filipino-to-English side corrections, new-concern isolation and retained warning
checks already passed under simulated failure/recovery. The three cancellation
checks failed: an already-canceled request still ran, a reset cancellation could
be treated as an API failure, and cancellation during parsing could still deliver
the abandoned result. The same nine inputs and expectations now pass 9/9.

Test-file SHA-256:
`eac9374b4182af8c36d881c1c331e89fa18a9408b1add7992f5182fb63689e3f`.

`sendMessageToAPI` accepts an optional caller AbortSignal. Already-canceled calls
stop before assessment/network activity. In-flight cancellation aborts the fetch,
rejects the abandoned turn and removes the signal listener/deadline on completion.
It does not log a failure or arm the backend-unavailable cooldown. Real timeouts
and API errors still use the existing 3.5-second deadline and 30-second cooldown.

The chat page owns the current controller. Reset, consent withdrawal and unmount
invalidate the request version and abort it. Existing version checks still prevent
old success/error/finally callbacks from replacing state or unlocking another turn.
No medical classification, advice, warning rule, language wording, training data,
storage policy or numeric threshold changed. Language/correction behavior was
verified, not rewritten to improve a score.

Canceling a browser request cannot undo processing or logging already performed
by a server. This is not remote transcript deletion or a new retention policy.
The separate health wake-up GET is not part of this symptom-turn cancellation;
it contains no symptom message. No request is automatically resent.

## Browser Evidence

The existing opt-in, loopback-only fixture delegated healthy requests to the real
Flask chat handler, with database/external HTTP access blocked and no clinic routes.
Only synthetic text was used. Thirteen browser turns exercised:

| Scenario | Observed result |
| --- | --- |
| Reset while a delayed request is visibly pending | Old knee history is cleared; a new elbow conversation reaches Flask without an artificial cooldown. |
| Navigate away while a delayed request is pending | Home renders; returning to chat creates a fresh conversation and Flask handles a Filipino shoulder description. |
| Withdraw consent while a request is pending | Consent gate stays visible after the delay; no late answer appears. Reaccepting for the synthetic test permits a fresh wrist conversation. |
| Correct side, switch English to Filipino, introduce elbow pain | Filipino follow-up remains usable; the new elbow requires its own severity and onset, not the knee's existing score/duration. |
| Switch back to English and recover transport | A new onset is collected as Today or recent; after cooldown, real Flask gives an elbow-specific follow-up. |

Final local fixture totals: 11 chat requests, five real backend responses and six
injected/delayed failures. Three delayed requests were canceled. The remaining
failed calls were new eligible user turns, not automatic resends; cooldown was
allowed to expire naturally, without resetting its clock or rotating identities.
DOM snapshots, counters and the absence of chat-error logs distinguish the paths.
Exact side/state values in the continuity suite are unit assertions; the browser
proof is not a claim that every internal field is visible in the rendered summary.

Normal desktop screenshots were saved and visually inspected:

- `chat-withdrawal-race-2026-10-13.jpg`
- `chat-language-new-concern-2026-10-13.jpg`
- `chat-correction-recovery-2026-10-13.jpg`

They are in the local Codex visualization directory, not a patient-record store.
The helpers were stopped after verification. No mobile/landscape pass, measured
latency distribution, unseen bilingual holdout or clinician approval is claimed.
Forced failures were LOCAL only; the production API was not disrupted or redirected.
Hosted accounts, doctors, appointments, messages, uploads, feedback and schema are
unchanged. Existing consumed live-write approvals were not reused.

## Repeat And Limits

From the repository root:

```powershell
rtk proxy npm.cmd run test:chat-continuity
rtk proxy npm.cmd run test:chat-transport
rtk proxy npm.cmd run test:chat
rtk proxy npm.cmd run test:privacy
rtk proxy npm.cmd run test:accessibility
rtk proxy npm.cmd run build
```

Use the fixture startup commands in `CHATBOT_FALLBACK_CHECKS.md` for the manual
browser steps. Set delayed mode, send synthetic text, then use the real reset,
navigation or consent controls while the typing state is visible. Restore healthy
mode before starting the new conversation. Never sign in or submit appointments
or feedback through this local fixture; stop both helpers afterward.

Current results: nine continuity checks, 21 earlier transport checks, 375 existing
frontend chatbot checks, six privacy checks, 17 accessibility checks, 18 release
checks, 432 backend tests and production build pass. Transport success in unit
tests uses API-shaped synthetic replies; real Flask interchange is separate manual
browser evidence. Passing these tests does not establish clinical accuracy or
complete safety against every race/network/language condition.

## Next Task

Verify the patient-reviewed chatbot-to-booking summary in English and Filipino,
including corrected side, new concern, current severity/onset and fallback state.
Confirm only the selected, reviewed concern transfers; do not submit synthetic
appointments or change any existing records/accounts. Independent clinical and
language review remain pending, and frozen packets must stay unchanged.
