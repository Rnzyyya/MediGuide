# Partial Body And Side References

Date: 2026-10-17. Researcher-authored conversational software evidence, not
clinical, diagnostic, unseen-case or independent language accuracy.

## Explicit Confirmation, Not Opposite-Side Inference

Selected `the other knee`, `the other one`, `opposite side`, `yung kabila` and
`kabilang` reports now ask for the actual body part and side. Previously these
could update the earlier complaint while retaining its score/onset, or consume
a generic clarification without identifying the reference. The bot does not
infer left from an earlier right, or identify an unnamed region from context.

Shared finite rules match normalized known body names and selected reference
words, bounded to 2,000 characters. Selected idioms (`on the other hand`, `sa
kabilang banda`), selected denials and unrelated `other` uses are excluded.
These exclusions do not prove all unmatched messages route correctly. This is
not unrestricted pronoun resolution, a complete anatomical atlas, or support
for every reference, idiom, quotation, correction or contradictory narrative.

The new `reference_required` state stores canonical body hints only, plus
language and a bounded clarification counter. No prior side, score, onset,
symptom list, care category or negative screen is carried into that state.
Explicitly named current parts replace old hints; otherwise earlier parts are
choices, not confirmed locations. A single hint offers left/right body chips;
both sides can be stated in text. Hint labels use the existing catalog and are
not independently clinically/language validated for every anatomical region.

Progress requires one explicit specific body part and explicit left/right/both
side, without detected separate-detail alternatives. A body-only or side-only
answer does not silently confirm the missing field. Once confirmed, a fresh
assessment asks its symptoms/intensity/onset, or accepts explicit new details in
that restatement. A later named body may differ from the earlier hint. Repeated
ambiguous answers have one retry then the bounded inability/clinic response;
language-only changes do not consume this budget. Restart clears it. Selected
recurrence, trend and resolution paths cannot bypass pending confirmation.

Existing pending, urgent and uncertain screens and matched medical/leg warning
routes take precedence. Full current input is checked before clarification.
No old medical copy, thresholds, anatomy catalog, model artifacts, training data,
frozen clinician packets, holdouts or clinical CSVs changed. New clarification
copy/routing still need independent review. This does not establish clinical
safety or correctness for all possible inputs.

## Fixed Challenge

Twenty-four cases were fixed and run before runtime edits: eight English,
eight Filipino and eight Taglish, explicit reply language. Each cohort covers
named/unnamed references, missing context, multi-body context, a different named
body, an unspecified opposite side, an explicit-location control and retained
uncertain-warning control. Baseline 6/24 per engine (2/8 each cohort); final
24/24 each, original messages and expectations unchanged. Modes: 18 reference /
3 explicit / 3 warning. These cases informed implementation, not unseen review.

Eight later guard groups per runner are separate: finite grammar; fresh symptom/
score/onset after selection; language and incomplete answers; repeat/malformed
budget/restart; no implicit recurrence/trend/resolution escape; warning priority;
explicit details and conflicting sides; and local API round-trip or outage
transport. Dedicated runners 32/32 each. A later guard caught missing backend
rejection of `left or right knee`; the backend gate was corrected, not its
expectation. Another later language test initially reused the pre-switch state;
its setup was corrected to pass the returned Filipino state. The fixed original
24-case challenge was not changed for either issue.

All frontend 1,270/1,270, full backend discovery 941/941 in 317.181 seconds and
production build 1,475 modules pass. Prior display-only state fingerprint checks
remain part of these regressions; backend reports the unchanged
`aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
Do not treat this as state equivalence for every input. Expected mocked provider,
retention and preflight errors are not live outages.

Run `npm run test:chat-reference` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_reference`.

| Evidence | SHA-256 |
| --- | --- |
| `backend/data/chat_reference_challenge.json` | `579f191d51e2fb448009ed7b88b346cce8fd03085c7bb5f8a6c76380d891cc09` |
| `backend/data/chat_reference_rules.json` | `73409f0a34fb747a05a4bfeabff9db47878a4ee5fc23cd5c84bbe444c968c2b5` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Twelve synthetic turns: English right-knee assessment, `My other knee hurts`,
left-knee chip, pain chip, score 3, and today. Confirmation started fresh symptom,
intensity and onset collection; final summary showed left knee / mild / today,
not right knee / old moderate / old days. After local reset, a Filipino right-
knee assessment preceded injected 503. `Yung kabila masakit` asked for an explicit
location/side; `kaliwa` alone repeated clarification. An explicit left-wrist pain
statement asked fresh intensity. Subsequent leg swelling received warning advice,
which remained visible through `Yung kabila` rather than starting routine detail
collection. No additional failure observed in this finite browser session.

Fixture counters: eight requests / seven real Flask / one injected 503; four
later local turns. These counters alone do not distinguish warning bypass from
cooldown; automated transport tests separately assert zero fetches for retained
uncertain warnings before the first outage. Screenshots
`reference-english-fresh.jpg` and `reference-filipino-fresh.jpg` were saved and
visually inspected at 1280 x 720. No new mobile or hosted-behavior claim.

Fixture restored healthy, local synthetic history cleared, both agent-created
tabs closed, helper command lines verified, exact PIDs stopped and parent
command completed. User tabs, accounts/test doctors, clinic records, schemas
and provider settings untouched. No hosted chatbot POST, feedback, booking or
clinic reply. Frozen independent-review materials untouched.

## Release And Next Task

Implementation `34c65521ffc7afe46a11e6c5ebaf4c8e7b132ac1` is pushed. The first
two-public-GET verifier accepted frontend but rejected the older backend. After
a bounded wait, the second check passed both exact reported commit identities
and API `status: ok`. This is reported identity/current health, not hosted
chatbot behavior, permanent uptime, cryptographic attestation or clinical
correctness. No hosted chatbot POST or clinic write. All test/helper commands
completed and the tree was clean before this docs-only checkpoint. A subsequent
docs-only checkpoint may advance frontend identity while Render retains this
runtime SHA.

Next: a fixed end-to-end mixed-language conversation challenge combining body
switches, corrections, references and warning signs across API/fallback transport.
Keep independent clinical/language review separate from development pass rates.
