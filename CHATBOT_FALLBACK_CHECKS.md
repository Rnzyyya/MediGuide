# Controlled chatbot fallback checks

Observed: 2026-10-13. Synthetic software verification only; not clinical,
diagnostic, emergency sensitivity or population bilingual accuracy.

## Scope And Fix

The browser computes a local reply before requesting the optional Flask API.
Recognized emergency/urgent outputs still bypass the network. Ordinary network
failure, HTTP errors and invalid JSON already used that local result, a 3.5-second
deadline and a 30-second cooldown. These timings, warning logic, medical advice,
training datasets and frozen review packets are unchanged.

The new transport tests found that malformed HTTP 200 responses were returned as
successful Flask replies. They could contain no reply, unusable state, an unknown
stage/schema/language, incorrectly typed warning flags/chips or an unsafe route.
That could break the page instead of continuing the local assessment.

`src/services/chatEngine.js` now accepts only a nonblank string reply, a schema-1
object state with a recognized stage/language, a boolean emergency flag, optional
string-array chips and an optional supported local navigation destination.
Expired responses are rejected. Failure keeps the locally computed reply/state
for the current user turn and enters the existing cooldown; there is no automatic
resend. Diagnostic logging no longer echoes raw transport/JSON error details.
This is structural validation, not proof that an API's valid-shaped medical advice
or semantic interpretation is correct. The existing page's stale-response guard
and explicit booking/clinic actions are unchanged.

## Development Baseline

Before changing runtime behavior, the corrected 19-check transport harness passed
8/19. All 11 malformed-success cases failed by being accepted as Flask output.
After the scoped response validation, the same 19 checks passed without changing
their expectations. Two subsequent tests cover late-body rejection and diagnostic
privacy, for 21/21 current checks. These are not new unseen language cases.

The first harness attempt was invalid: Node's navigator has no browser onLine
value, so the browser-offline branch skipped transport. The harness was corrected
to explicitly mock an online browser before recording the 8/19 behavior baseline.
No production behavior was changed to accommodate that harness issue.

Final transport-test SHA-256:
`46baa2e8d880d4f02099bf3c71668b2ac00e71c9d5eccd31dae824f0af9b6a61`.

Checks cover English/Filipino context, body/side/onset/severity, preference,
pending/retained warning screens, raw warnings bypassing apparently healthy API,
HTTP 429/503, invalid JSON, malformed successful responses, timeout/abort,
cooldown, deliberate browser offline, and recovery back to an API-shaped response.
Unit transport success uses a synthetic API-shaped local reply; it does not by
itself prove real Flask interchange. The browser verification below supplies that
separate evidence.

## Real Local Browser Verification

`backend/chat_transport_fixture.py` is an opt-in, loopback-only helper. Healthy
requests delegate to the actual Flask `/api/chat` handler; injected modes return
503, malformed HTTP 200, or a five-second delayed failure. It has no clinic routes,
blocks database and external HTTP calls in the delegated handler, rejects remote
hosts/origins and credentials, and caps chat requests at 30 without resetting that
cap when mode changes. It records only counters/mode, not transcripts. It is not
imported or enabled by the production application.

The real React browser made 12 synthetic turns across these flows:

| Flow | Verified result |
| --- | --- |
| English knee description, API loss, improvement, new score, recovery | Knee/side context and original onset survive; current score is recollected; real Flask accepts fallback state after cooldown. |
| Filipino knee description, malformed successful response, improvement and dalawa | No generic chat error; Filipino selection survives; Banayad and Ilang araw remain visible. |
| Filipino swollen knee with an affirmative warning, then less pain | Retained urgent advice remains; the two warning turns do not request the API. |
| English shoulder description with delayed API | Fallback completes and the composer is usable; no duplicate reply observed. |
| Raw Filipino chest/breathing warning while delay mode remains active | Immediate local emergency output; local API counter remains unchanged. |

Fixture totals: seven chat requests, four real-backend responses and three injected
failures. No retry was observed on the immediately following cooldown turns. DOM
snapshots, fixture counters and sanitized browser logs distinguish the real API
and fallback paths. Screenshots were visually inspected at the normal desktop
viewport. No mobile/landscape pass or measured latency distribution is claimed.
Proof files are in the local Codex visualization directory:
`chat-fallback-english-2026-10-13.jpg`,
`chat-fallback-filipino-2026-10-13.jpg`, and
`chat-fallback-retained-warning-2026-10-13.jpg`.

These failures were injected only into a local fixture. The live API was NOT
disabled, redirected, fault-injected or tested under a forced outage. No hosted
appointment, clinic message, upload, feedback, account or schema was changed.
Local browser chat state is synthetic and ephemeral; ordinary local logs can
record requests. Do not relabel local fallback evidence as hosted fallback proof.

## Repeat Commands

From the repository root:

```powershell
rtk proxy npm.cmd run test:chat-transport
rtk proxy npm.cmd run test:chat
rtk proxy npm.cmd run test:accessibility
rtk proxy npm.cmd run build
```

From `backend`:

```powershell
rtk proxy .\venv\Scripts\python.exe -B -m unittest discover -p test_*.py -q
rtk proxy .\venv\Scripts\python.exe -B chat_transport_fixture.py --synthetic-only --port 5202
```

In a separate terminal at the repository root, point the local app only at the
fixture; do not edit a production environment file:

```powershell
$env:VITE_API_URL = 'http://127.0.0.1:5202'
rtk proxy npm.cmd run dev -- --host 127.0.0.1 --port 5201 --strictPort
```

Use `http://127.0.0.1:5201/chat` for synthetic messages and
`http://127.0.0.1:5202/_fixture` to switch modes and inspect counters. Restore
healthy mode after each failure case; cooldown expires naturally after 30 seconds.
Use synthetic inputs only, never sign in or submit feedback/bookings in this
fixture. Stop both helpers when verification finishes.

Final checks: 432 backend regressions (including four fixture contract/boundary
checks), 375 existing frontend chatbot checks, 21 transport checks, 17 accessibility
checks, seven existing live-verifier tests and production build pass.

## Next Task

Expand controlled transport checks to language switches, symptom corrections and
reset/late-response races. Test that neither an old reply nor another body part's
details can replace the current conversation while switching between engines.
Independent language/clinical review remains pending; preserve all accounts,
existing records, frozen packets and consumed live-write approval boundaries.
