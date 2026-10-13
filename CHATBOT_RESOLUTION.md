# Self-reported symptom resolution

Checkpoint: 2026-10-13. This is conversational state handling, not clinical
clearance, diagnosis or an independently validated treatment decision.

The later same-day qualified-resolution checkpoint is in
`CHATBOT_QUALIFIED_RESOLUTION.md`. It adds a bounded contrast grammar for remaining
symptoms; the baseline and limits below describe the earlier standalone task.

## Behavior

Both engines recognize bounded, full-message statements such as "the pain is
gone now", "hindi na masakit" and "wala na lahat ng sintomas ko ngayon".
Existing question segmentation also supports "the pain is gone now what should
I avoid". Shared patterns and researcher-authored English/Filipino acknowledgments
live in `backend/data/chat_resolution_copy.json`.

Full-input and retained-context warning checks run first. Pending, legacy-unknown
and required-but-uncompleted safety screens are not silently cleared. Known urgent
or uncertain screening outcomes retain the existing priority response, even when
the user reports all symptoms stopped. This does not establish that retaining a
warning forever is clinically appropriate; independent review remains necessary.

For routine context without those warnings, resolution resets the conversational
assessment to ASK_SYMPTOMS. Old body, side, score, onset, category and screen fields
are removed; reply-language preference is retained. This does not delete visible
chat history, browser booking drafts, appointments, messages or accounts. The
acknowledgment explicitly says this is not medical clearance or permission to
resume activity. It does not append old self-care advice or new feedback.

A pain-only update cannot confirm that prior stiffness, swelling, injury or other
recognized non-pain symptoms stopped. Multiple-body or missing prior context is
also incomplete. The bot asks for a fresh current description rather than inferring
what remains, and does not reuse the old assessment. A new concern must provide
its own details and any required screening.

The non-pain inventory is a finite list applied to normalized, affirmed context,
not comprehensive symptom understanding. Negative, hypothetical or qualified
statements ("what if the pain is gone", "pain is gone but my knee is swollen") do
not match the new resolution grammar and remain on the existing processing path.
Input is bounded to 2,000 raw characters. This does not prove the existing path
handles every qualified update correctly; that is the next focused task.

The baseline also exposed "Yes naman po" as an unrecognized affirmative safety
answer. Both engines now accept exact "yes naman" and "oo naman" with optional
"po". Qualified "yes naman po but no fever" remains ambiguous. Existing
affirmative-answer behavior and triage thresholds are unchanged.

## Unchanged-Expectation Comparison

Fixture: `backend/data/chat_resolution_challenge_v1.json`, wrapper schema 7.
Nine researcher-authored conversations / 24 turns. Each initial English, Filipino
and Taglish cohort has three conversations / eight turns. Taglish is an input
cohort; reply languages remain English and Filipino.

SHA-256: `eff7f4a5f31a94d326e0bcf28b9bd7301795bb313d332ca031f30c08d2ae4763`.

The first run used `a1388b31` before runtime changes. Inputs and expectations were
not edited after this baseline. Both engines have the following results:

| Input cohort | Baseline conversations | Baseline turns | Current conversations | Current turns |
| --- | --- | --- | --- | --- |
| English | 0/3 | 5/8 | 3/3 | 8/8 |
| Filipino | 1/3 | 6/8 | 3/3 | 8/8 |
| Taglish | 0/3 | 5/8 | 3/3 | 8/8 |

Scenarios cover routine resolution with a question, partial prior symptoms with
a fresh different-body concern, and retained joint-infection screening warnings.
Every turn explicitly checks language and emergency status. Separate guards
cover pending/unknown/uncertain screening, source immutability, exact grammar,
new and retained emergencies, and the new affirmative phrase.

The normalized exact-text audit found zero matches against the six development
files listed by `audit_development_overlap`. That is not semantic independence
or a training-data audit. Frozen clinician packets were not read or modified.
Local reports are retained under ignored `output/` as
`chat-resolution-baseline-2026-10-13.{json,md}` and
`chat-resolution-current-2026-10-13.{json,md}`; the comparison above is tracked.

After development use, this is regression evidence, not an unseen holdout.
Three conversations per cohort is small: 3/3 has a Wilson 95% interval of
43.85-100%. Turns within conversations are dependent. There are no positive
emergency turns in this fixture, so its emergency sensitivity is not estimable.
Separate emergency guards do not make it a representative clinical benchmark.
No score establishes 100% English/Filipino or diagnostic accuracy.

## Verification And Remaining Work

- 410 backend unit tests passed; mocked provider failures are expected test logs.
- 405 focused frontend checks passed; production build passed.
- Existing development evaluation: 150/150 conversations and 250/250 turns,
  unchanged hash `932e35d1252a387cb28c563c0ebe729aef763e9e04dee26ad0c0698e49ebb0ae`.
- Existing 144-case NLP benchmark passed; model/training data are unchanged.
- Local browser uses only the delayed, database-free synthetic fixture. A completed
  knee assessment followed by a Taglish resolution plus question shows the new
  acknowledgment rather than repeating old knee advice.
- Hosted smoke, independent language review and clinical validation remain open.
  New conversational copy needs a future versioned review packet. Old approvals
  do not transfer, and frozen material must remain unchanged.

No live writes, schema changes, account cleanup or live test replies were made.
Preserve every account and existing record; prior one-reply approvals are consumed
and are not authorization for additional live tests.

Next: qualified/partial resolution clauses and remaining symptoms, using a fresh
balanced baseline, explicit concern scope and warning precedence.
