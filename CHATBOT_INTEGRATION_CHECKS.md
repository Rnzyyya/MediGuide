# Mixed-Language Conversation Integration

Date: 2026-10-18. Researcher-authored development evidence, not clinical,
diagnostic, unseen-case or independent bilingual accuracy.

## What Was Added

Nine conversations / 87 turns / 648 declared expectations combine recent
clarification, recurrence, correction, symptom-summary and warning behavior.
There are three translated scenario families, not nine independent clinical
cases: reference confirmation followed by fresh details and another body;
correction/resolution/recurrence followed by warning escalation; and multi-body
focus followed by new intensity and an uncertain warning screen. Each family
has English-led, Filipino-led and Taglish forms. These contain deliberate
cross-language turns; reply preference is explicit and checked on every turn.
This does not measure unrestricted language detection or translation quality.

Every turn declares stage, body parts, language and urgent/emergency expectations,
with selected score/onset/side, focus/reference, screen/outcome and text checks.
Missing expectations, misspelled fields, duplicate IDs and invalid types fail
validation. Empty replies and malformed warning metadata cannot pass on state
checks alone. Symptom checks require the actual `Your symptoms` / `Mga sintomas`
row; a missing row cannot pass an absence assertion.

The corrected standalone baseline already passed all nine conversations and
87 turns in both fallback and real Flask endpoint tests. No new product failure
was observed in this fixed set, so no production chatbot logic, medical copy,
threshold, anatomy catalog, training data or model artifact was edited. This
task adds tests and verification tooling; it is not an accuracy improvement
claim. Frozen clinician packets, holdouts and clinical CSVs were not read or
changed, and independent review remains pending.

## Real Transport, Not Frontend Responses Masquerading As Flask

`backend/verify_chat_integration.py --synthetic-only` creates a fresh existing
loopback fixture for each cohort, runs the real frontend transport in Node, then
shuts the server down and joins its thread. The fixture invokes Flask's actual
`/api/chat` endpoint while blocking database access and external HTTP. The
fixture cap of 30 chat requests and production limits are unchanged. Only the
helper process's local limiter is cleared between cohorts.

The Node driver accepts only an explicit `http://127.0.0.1:<port>` origin with no
credentials, path, query or fragment, verifies a fresh synthetic status, and
rewrites only chatbot POSTs to that fixture. No hosted-origin option. Credentials
are omitted and redirects rejected. Healthy API turns require a Flask source and
exactly one chat request; injected 503/malformed turns require fallback and one
request; cooldown and warning turns require fallback and zero requests. Recovery
requires Flask again. Warnings are checked against a healthy fixture outside
cooldown, so a cooldown alone cannot explain their zero-fetch result.

Only the standalone Node test clock advances through retry windows; real HTTP
and the production timeout remain intact. A synthetic online-browser descriptor
is supplied. Fetch, clock and navigator are restored in `finally`, along with the
healthy fixture mode. Success and forced-control-failure cleanup have unit guards.
This is engine/HTTP integration, not complete browser or production validation.

| Cohort | Conversations | Turns | Chat POSTs | Real Flask Replies | Injected Failures |
| --- | --- | --- | --- | --- | --- |
| English-led | 3/3 | 29/29 | 17 | 14 | 3 |
| Filipino-led | 3/3 | 29/29 | 17 | 14 | 3 |
| Taglish | 3/3 | 29/29 | 17 | 14 | 3 |
| Total | 9/9 | 87/87 | 51 | 42 | 9 |

Failures comprise six HTTP-503 and three malformed responses. The remaining
36 turns are local: 15 cooldown and 21 warning turns. Nine recovery turns use
Flask again. A final repeat with fail-closed response guards produced the same
counts. These are finite scripted assertions, not independent safety evidence.

Initial test-authoring corrections are not product fixes: whole-reply stiffness
exclusion failed three conversations in both engines because generic self-care
mentions stiffness, while the symptom row already correctly omitted it. Six
display assertions were scoped to that row before the baseline was recorded.
The first network-driver attempt made zero chat requests because Node did not
provide an online browser value; source/request assertions correctly rejected
it. The driver environment was corrected, not the expected product behavior.

## Reproduce And Regression Results

From the repository root on Windows:

```powershell
rtk proxy npm run test:chat-integration
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only
```

The second command needs the existing backend environment and Node. It prints
one JSON result per cohort, exits nonzero on failure, and closes its servers.
Add `--cohort english`, `--cohort filipino` or `--cohort taglish` to run one cohort.
It does not sign in, book, send feedback or touch clinic records.

Dedicated frontend 15/15 (nine conversations and six harness guards), backend
10/10 (nine conversations and strict-fixture guard). Final all frontend
1,285/1,285, full backend 951/951 in 554.439 seconds, production build 1,475
modules pass. Earlier display-state fingerprints still pass; backend reports
`aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
Expected mocked provider/retention/preflight errors are not live outages.

| Evidence | SHA-256 |
| --- | --- |
| `backend/data/chat_integration_challenge.json` | `3db325fdf7c3ee53cb99a340b96c93df33936b4d5daa0fd2c0dec8307f851c02` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Check

Nine synthetic turns adapted from MIX-B: initial knee pain/stiffness, stiffness
correction, all-symptom resolution, recurrence plus wrist numbness during malformed
API response, fresh wrist details during cooldown, negative nerve-screen answer
after a real retry-window wait, calf swelling, English language switch, and a
Filipino breathing report. The summary correction, fresh details, Flask recovery,
retained warning across language change and emergency escalation behaved as
expected. No additional failure observed in this finite session.

Browser fixture counters: five chat requests / four real Flask replies / one
injected malformed response, four local turns. This manual variant is separate
from the 87-turn denominator. Screenshots `integration-corrected-summary.jpg`
and `integration-warning-priority.jpg` were saved and visually inspected at
1280 x 720; no new mobile claim. Fixture healthy, local synthetic history cleared,
both temporary tabs closed, helper command lines checked, exact helper PIDs
stopped and parent command completed. Automatic harness servers also shut down.
All accounts/test doctors, clinic records, schemas, provider settings and user
tabs untouched. No hosted chatbot POST or clinic write.

## Release And Next Task

Tests/tooling checkpoint `6d12bbec77025d0c47fd45fdd6cffe4d8604a960` is pushed.
The first two-public-GET verifier accepted frontend but rejected the older
backend. After a bounded wait, the second check passed both exact reported
commit identities and API `status: ok`. This is reported identity/current health,
not hosted chatbot behavior, permanent uptime, cryptographic attestation or
clinical correctness. No new chatbot runtime behavior is introduced by this
checkpoint; no hosted chatbot POST or clinic write. All test/helper commands
completed and the tree was clean before this docs-only checkpoint. A subsequent
docs-only checkpoint may advance frontend identity while Render retains this SHA.

Next: a fixed spelling/informal Filipino and Taglish challenge, including body
names and intensity/onset wording. Clarify unclear input instead of silently
guessing; preserve the integration suite and independent-review boundaries.
