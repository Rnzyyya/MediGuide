# Multi-Body And Reference Clarification

Date: 2026-10-17. Researcher-authored conversational software evidence, not
clinical, diagnostic, unseen-case or independent language accuracy.

## Focused Restatement

The previous detail-conflict gate caught different scores/onsets but missed
selected independent body clauses with equal or absent details. Returning pain
followed by another named concern could also mix the previous concern with the
new one. These paths now request one focused restatement, not a parallel set of
per-body assessments.

Shared finite policy and paired parsers recognize selected 2-4 clause reports,
bounded to 2,000 characters. Each ordinary clause needs one specific known body
part and selected symptom. Different parts, opposite sides or separate details
trigger clarification. A recognized recurrence head plus named symptom clause
also clarifies; a reliable earlier location is only a choice hint. `It came back`
does not introduce the anatomical `back`. Generic joint/muscle/bone keys are not
specific choices. Selected questions, hypothetical forms and denials are outside
the new parser's match, not proof that every unmatched message routes correctly.

Clarification retains canonical location hints, language and its bounded budget,
not the prior score, onset, side, symptom list or care category. A `scope_focus`
marker also supports one-key ambiguity such as opposite knees or an unknown
returning concern plus wrist symptoms. Selecting a named body starts fresh
symptom/detail collection; an explicit restatement may supply its own details.
Language-only changes do not use the clarification budget; repeated unknown
answers have the existing bounded fallback. The full user narrative remains in
the visible conversation, not as reusable assessment detail in this focus state.

Existing pending/urgent/uncertain screens and matched medical warning routes
take precedence. Shared-predicate reports such as `My knee and wrist hurt 4/10
for three days` retain existing combined behavior. This does not establish that
all shared, contradictory, denied, quoted or multi-body reports are interpreted
correctly. No old medical advice/threshold, anatomy catalog, trained model,
training dataset, frozen review packet, holdout or clinical CSV changed. The new
grammar and clarification copy still need independent language/clinical review.

## Fixed Challenge And Regression Checks

Twenty-four scenarios were fixed and run before runtime edits: eight English,
eight Filipino, eight Taglish, explicit output language. Each cohort covers
equal-detail clauses, different symptoms without scores, implicit and explicit
recurrence plus another location, opposite sides, recurrence without remembered
location, a shared-predicate control and a retained uncertain-warning control.
Baseline 6/24 per engine (2/8 each cohort); final 24/24 each, original inputs and
expectations unchanged. Final modes: 18 focus / 3 shared / 3 warning. These cases
informed implementation and are not unseen or independently labeled evidence.

Eight later guard groups per runner are separate: grammar/denial/bounds;
immutability/fresh chosen details; opposite sides; language/budget; warning
precedence; explicit fresh restatement; restart/malformed budget; and local API
round-trip or outage transport. Dedicated runners 32/32 each. An old frontend
prompt-contract test caught incompatible wording; the new copy was corrected to
retain `one concern` / `isang concern`, without weakening the old tests.

All frontend 1,238/1,238, full backend discovery 909/909 in 430.615 seconds and
production build 1,473 modules pass. The preceding display-only challenge state
fingerprints still pass; backend reports the unchanged
`aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
Expected mocked provider/retention/preflight errors are not live outages.

Run `npm run test:chat-scope` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_scope`.

| Evidence | SHA-256 |
| --- | --- |
| `backend/data/chat_scope_challenge.json` | `317d0c964804c36dda9fe072a670d68e17eccf9d21d22f131a95b893495bffec` |
| `backend/data/chat_scope_rules.json` | `34942e243fb7103881b5188afb31f183831082774d0039cd35efba0d1a0704ad` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Nine synthetic turns at 1280 x 720: English knee assessment, `It came back and
my left wrist is numb`, wrist restatement, fresh score, fresh onset, uncertain
nerve-screen answer, and another multi-body update. The selected wrist started
fresh intensity and timing collection without knee detail reuse; warning advice
remained visible on the later update. After local reset, a Filipino equal-detail
knee/wrist report during injected 503 asked for one concern; a left-knee
restatement asked fresh intensity rather than using the earlier 4/10/onset.

Fixture counters: seven requests / five real Flask responses / two injected 503
failures; two warning turns returned locally before outage injection. Automated
transport checks separately assert zero fetches for the retained warning. No new
failure observed in this finite session. Screenshots `scope-english-focus.jpg`
and `scope-filipino-fresh.jpg` were saved and visually inspected. No new mobile
or hosted-behavior claim.

Fixture restored healthy, local synthetic history cleared, both agent-created
tabs closed, helper command lines verified, exact PIDs stopped and parent
command completed. User tabs, all accounts/test doctors, clinic records,
schemas and provider settings untouched. No hosted chatbot POST, feedback,
booking or clinic reply. Frozen independent-review materials untouched.

## Release And Next Task

Implementation `eee31e6550c33980e15d46fa85994c553cc795f5` is pushed. The first
two-public-GET verifier accepted frontend but rejected the older backend. After
a bounded wait, the second check passed both exact reported commit identities
and API `status: ok`. This is reported identity/current health, not hosted
chatbot behavior, permanent uptime, cryptographic attestation or clinical
correctness. No hosted chatbot POST or clinic write. All test/helper commands
completed and the tree was clean before this docs-only checkpoint. A subsequent
docs-only checkpoint may advance frontend identity while Render retains this
runtime SHA.

Next: a fixed partial-body/laterality reference challenge (`the other knee`,
`yung kabila` and similar selected follow-ups). Clarify missing references
without guessing a side, body part or details. Preserve warning precedence and
the current summary/focus regressions. Independent clinician review remains open.
