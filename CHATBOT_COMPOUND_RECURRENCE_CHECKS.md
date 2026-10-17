# Compound Recurrence Checks

Date: 2026-10-17. Researcher-authored conversational software evidence only,
not clinical, diagnostic, unseen-case or independent translation accuracy.

## Changes And Limits

A selected affirmative recurrence head can now have one added clause reporting
swelling, stiffness or numbness, or a selected explicit denial of those symptoms.
The bounded shared grammar uses the existing standalone recurrence parser. It
keeps explicit fresh score/onset from either clause, but rejects details in both
clauses rather than choosing between them. Selected correction prefixes require
an explicit body part. Questions, hypothetical/uncertain heads, cross-body tails,
extra clauses and unrecognized symptom clauses are outside this grammar.

Selected added symptoms are carried into the fresh assessment rather than using
the prior intensity/onset or mistaking `came back` for a back location. `Now` or
`ngayon` introducing the added symptom is not an assertion of onset. The existing
reliable-location and missing/ambiguous/cleared-location rules still apply.
Fresh episode rules do not borrow a prior negative safety answer. Recognized
negative symptoms are omitted from the fresh affirmative assessment, not treated
as reported symptoms or as medical clearance. Full-input medical warnings and
existing pending/urgent/uncertain screens still precede this routing.

An added denial guard exposed that the older negation matcher does not remove
`no stiffness`. The new parser now records the selected denial explicitly and
omits that symptom from the fresh affirmative assessment. The old test expectation
and old negation rules were not weakened or expanded. This is a narrow solution,
not a claim that all denial wording elsewhere is handled correctly.

No new clinical advice, urgency threshold, model training/artifact, anatomy
catalog, old rules/standalone recurrence grammar, frozen clinician packet,
holdout or clinical CSV was changed. Unsupported messages still use existing
routing; parser rejection alone does not establish their behavioral correctness.
Independent clinician and language review remain pending.

## Fixed Development Challenge

Original 24 inputs and expectations were added and run before runtime edits.
Both engines passed 12/24: English 3/8, Filipino 4/8, Taglish 5/8. They now pass
24/24 each without changing original inputs or expectations. Each cohort covers
implicit added swelling, explicit denial with fresh details, named new location
with numbness, correction with stiffness, fresh swelling safety screening,
missing location, retained uncertain warning and medical emergency precedence.
Output language is explicitly selected, not automatically evaluated.

Eight later guard groups per runner are separate from the original denominator:
parser boundaries; denial/now handling; fresh swelling multi-turn collection;
cleared/ambiguous locations; retained warning/correction; apostrophe, language and
immutability; fresh spine screen; and API round-trip or injected outage transport.
Dedicated new runner 32/32 each, combined with prior recurrence runner 58/58 each.
These cases informed implementation and are not independent or unseen evidence.

Final all-frontend suite: 1,174/1,174. Build passed: 1,469 modules.
Final full backend discovery passed 845/845 in 363.471 seconds. Expected mocked
provider/retention/preflight errors are not live outages.

Run `npm run test:chat-compound-recurrence` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_compound_recurrence`.

| Evidence | SHA-256 |
| --- | --- |
| `backend/data/chat_compound_recurrence_challenge.json` | `ca512b7efa90d6b70c900368a76c1dca0f0522d983eb7f829e4974a32eba1599` |
| `backend/data/chat_compound_recurrence_rules.json` | `48a9a0027fadebfdef80b68c209bb41f1885eda774d1f43bed3535b1e26501f1` |
| Unchanged `backend/data/chat_recurrence_rules.json` | `4fe5c481c6887ea38ccbe6d97e80982fd8d688636658e4a3aa0394f6ca898aec` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Observations

Ten synthetic turns in a loopback-only fixture: English starting assessment,
recurrence with swelling and fresh details, negative safety answer, new recurrence
with explicit swelling denial/fresh mild score; local reset and Filipino starting
assessment, recurrence with added swelling during injected 503, fresh score,
fresh onset, uncertain safety answer and recurrence with a denial. Both healthy
Flask compound routing and browser outage handling were exercised. Counters:
six requests / five real Flask responses / one injected 503; four local turns
during cooldown or warnings. Counts alone do not distinguish warning bypass
from cooldown; the automated transport check separately verifies no request.

Core state/safety observations matched the selected expectations, but this browser
session is NOT an overall all-pass: after the English swelling screen was answered
`no`, guidance correctly showed fresh timing but `Your symptoms` said only `knee
pain`, omitting the reported swelling. State/screen tests do not cover that
patient-visible omission. NEXT PRIORITY is symptom-summary faithfulness, including
positive symptoms, explicit denials, corrections and fallback/API consistency.
Do not describe the display gap as fixed or hide it behind passing test totals.

`compound-filipino-screen.jpg` and `compound-warning-retained.jpg` were saved
and visually inspected at 1280 x 720. No new mobile claim. Fixture restored
healthy, local synthetic history cleared, both temporary tabs closed, exact
helper command lines verified, both helper PIDs stopped and parent command
completed. No hosted chatbot POST, feedback, booking or clinic reply. Existing
user tabs, accounts, test doctors, clinic records, schemas and provider settings
were not changed. Frozen review materials were not read, unblinded or tuned on.

## Release And Next Task

Implementation `d1818e86b1c2c2ac21a192db1cb1e3178f05fecb` is pushed. First public
two-GET verifier accepted frontend but rejected the older backend. After a
bounded wait, the second check passed both exact reported commit identities and
API `status: ok`. This is reported identity/current health, not hosted chatbot
behavior, permanent uptime, cryptographic attestation or clinical correctness.
No hosted chatbot POST or clinic write. All test/helper commands completed and
the tree was clean before this docs-only checkpoint. A subsequent docs-only
checkpoint may advance frontend identity while Render retains this runtime SHA.

Next: fixed patient-visible symptom-summary challenge first, then compound
multi-body/ambiguous-reference dialogue. Preserve independent review boundaries;
no inherited clinical approval for new conversational behavior.
