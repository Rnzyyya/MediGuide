# Recurring Pain Dialogue Checks

Date: 2026-10-16. This is conversational software evidence, not clinical,
diagnostic, unseen-case, or independent bilingual accuracy.

## Behavior And Boundaries

Selected affirmative recurrence reports such as `It came back`, `Masakit ulit`,
and explicit named-body equivalents start fresh detail collection. Only an
unambiguous prior specific location and its side can be reused for an implicit
reference. Explicit location replaces it; a missing side is not borrowed for an
explicit reference. Old intensity, onset, uncertainty/clarification budgets,
symptoms, and negative safety answers are not reused for the fresh episode.
New scores/onset explicitly provided in the selected report remain usable.

An unknown, multi-part, resolved or restarted location is not guessed. The bot
asks which body part is affected; `back` in `came back` is not a body location.
It does not restore location after an explicit resolution or restart. Continuous
relative trends such as `Less painful now` still preserve onset; they are not
treated as a fresh episode.

Emergency/urgent matching and pending/urgent/uncertain safety screens precede
recurrence routing. An earlier uncertain warning remains visible even when the
new wording says the pain is back. A prior negative spine screen cannot clear a
fresh episode. Explicit `Ulit`, `Simula ulit`, and `Start over` remain restart
commands, but a complaint containing `ulit` no longer automatically restarts.
Restart remains conversation management, not medical clearance.

The new JSON grammar is finite, bounded to 2,000 characters and anchored to the
whole message. It accepts selected pain recurrence statements and optional
selected scores/onset, not arbitrary compound reports, questions, hypothetical
reports, uncertain reports or denials. Unmatched statements still use existing
routing; a parser-boundary test is not proof that every unmatched statement is
handled correctly. No new clinical advice or urgency thresholds were authored.
No model retraining, artifact, anatomy catalog, old rules, frozen review packet,
holdout, clinician CSV, account, schema or clinic record was changed.

## Fixed Development Challenge

The original 18 cases and their expectations were added and run before runtime
edits: 4/18 frontend and 4/18 Flask passed. They now pass 18/18 in each engine
without changing original expectations. Six cases per input-language cohort:
English initially 1/6, Filipino 2/6, Taglish 1/6; final 6/6 each. Output language
is explicitly selected, so these are not automatic language-detection scores.

Each cohort covers implicit location, explicit same location with fresh score,
different explicit location with fresh score/onset, missing location, ambiguous
multi-part context and retained uncertain warning. Cases informed implementation
and are not independent evidence. Later eight guard groups per runner are
separate: grammar boundaries; reset scope; fresh multi-turn detail collection and
immutability; cleared locations; retained warnings/emergency precedence; fresh
negative screening; continuous trend versus recurrence; API round-trip or local
outage transport. Dedicated runners pass 26/26 each.

All frontend checks: 1,142/1,142. Production build: 1,467 modules, passed.
Full backend discovery: 813/813 in 237.447 seconds. Expected mocked provider,
retention and preflight error logs are not live outages.

Run `npm run test:chat-recurrence` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_recurrence`.

| Evidence | SHA-256 |
| --- | --- |
| `backend/data/chat_recurrence_challenge.json` | `098c04a3effa922d0011c1ccb0dcc22c04097f48f1be2c15fa65b06ec797f31f` |
| `backend/data/chat_recurrence_rules.json` | `4fe5c481c6887ea38ccbe6d97e80982fd8d688636658e4a3aa0394f6ca898aec` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Nine synthetic turns: Filipino right-knee starting assessment, `Masakit ulit`,
fresh score `2`, fresh onset `ngayon lang`; then selected English output with
`It came back` during an injected 503, fresh intensity, a current swelling report,
uncertain safety answer, and `The pain is back`. All intended observations were
present: fresh questions without old onset, preserved known location, and visible
warning retention. No additional browser failure observed in this finite session.

Fixture counters: five API requests, four real Flask responses, one injected 503;
four local fallback turns after that failure (cooldown or warning path). Browser
counts alone do not prove zero-request warning bypass independently of cooldown;
the automated transport guard checks that separately. New Flask recurrence
routes were exercised by the first healthy sequence, not only fallback.

Screenshots `recurrence-fresh-onset.jpg` and `recurrence-warning-retained.jpg`
were saved and visually inspected at 1280 x 720. No new mobile claim. Fixture
restored healthy, local synthetic history cleared, both temporary tabs closed,
exact helper command lines verified and both helper PIDs stopped; parent command
completed. User's signed-in hosted tab was untouched. No hosted chatbot POST,
feedback, booking, clinic reply, account, provider-setting or schema write.

## Release And Next Task

Implementation `aa764a6953cea387a0ffea9ea83733bce2801c6e` is pushed. The first
two-public-GET verifier accepted the frontend but rejected the older backend.
After a bounded wait, the second check passed both exact reported commit
identities and API `status: ok`. This confirms reported identity/current health,
not hosted chatbot behavior, permanent uptime, cryptographic attestation or
clinical correctness. No hosted chatbot POST or clinic write. All test/helper
commands completed and the tree was clean before this docs-only checkpoint.
A later docs-only checkpoint may advance the frontend identity while Render
retains this runtime SHA.

Expand to compound recurrence/correction messages with additional symptoms and
explicit negations, while keeping warning precedence and fresh episode details.
Use another fixed development challenge before runtime edits; preserve the
frozen independent-review process. Clinical and language review remain pending.
