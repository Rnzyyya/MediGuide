# Mixed assessment follow-ups

Recorded: 2026-10-12. Researcher-authored regression evidence, not clinical
validation, diagnostic accuracy or complete bilingual understanding.

## Behavior

Subsequent scope work supports up to three recognized question clauses and
qualified body references. See `CHATBOT_QUESTION_SCOPE.md` for current behavior;
the single-question description and results below record this earlier checkpoint.

Both engines recognize more bounded English/Filipino/Taglish self-care, avoidance
and care-timing questions, including polite wording. Question-only "for now"
and "sa ngayon" no longer replace stored onset. Exactly one recognized question
can accompany factual corrections, a new symptom or a pending detail/safety
answer, for example "Correction: it is 2/10, not 4/10. What should I avoid?"
or "Nope po. How can I look after it now?" after a safety question.

The full original input and applicable stored complaint undergo the existing
warning check before splitting. Only recognized facts enter the normal state
machine. Missing details, safety questions and warnings take precedence over
answering the follow-up. Completed clear answers return GUIDANCE rather than
leaving an answered detail/safety stage active. Urgent/uncertain outcomes and
legacy re-screening remain intact. Short numeric/word scores remain valid only
while severity is pending; uncertainty never becomes a mild score.

The pipeline runs once, with no recursive recheck of shortened facts: removing
question text could shrink the chest/breathing pairing bound and invent a warning.
No warning thresholds, advice lists, reply wrappers, diagnosis policies or model
training data changed. Replies reuse the existing sourced copy documented in
`CHATBOT_FOLLOWUPS.md`; independent clinical approval remains pending. Follow-up
answers do not append questions to the complaint or add another feedback form.

Routing allows at most 2,000 characters and eight sentence clauses with exactly
one full-string recognized question. Decimal dots are not sentence boundaries.
Multiple questions, arbitrary body-qualified questions, unrecognized instructions
and unpunctuated mixed requests remain in the existing scope/clarification/
assessment pipeline. This is not general natural-language question answering.

## First-run evidence

`backend/data/chat_mixed_followup_challenge_v1.json` contains 18 synthetic
conversations / 39 turns. Each initial English/Filipino/Taglish cohort has six
conversations / 13 turns: two paraphrases, two mixed updates and two mixed
warnings. All turns explicitly check language and emergency state. Labels were
authored before baseline execution against `5b90243e` and never changed afterward.
No patient information was used. Schema 5 adds scenarios without changing schemas
1-4 or their files. SHA-256:
`c77756ba906ec2bd09f4c70cf66d794d940c2957f9eb78d613c6d62afa696cc7`.
No normalized exact-text overlap occurs with the six development conversation
files; this does not establish semantic or training independence.

| Engine | Initial input | Baseline conversations | Baseline turns | After conversations | After turns |
| --- | --- | --- | --- | --- | --- |
| Backend | English | 2/6 | 9/13 | 6/6 | 13/13 |
| Backend | Filipino | 2/6 | 9/13 | 6/6 | 13/13 |
| Backend | Taglish | 2/6 | 9/13 | 6/6 | 13/13 |
| Browser fallback | English | 2/6 | 9/13 | 6/6 | 13/13 |
| Browser fallback | Filipino | 2/6 | 9/13 | 6/6 | 13/13 |
| Browser fallback | Taglish | 2/6 | 9/13 | 6/6 | 13/13 |

Both warning conversations per cohort already passed at baseline. Improvements
address phrasing, question-only onset contamination, corrected-score answers
and mixed safety acknowledgments. This now-used set is regression evidence,
not an unseen holdout. Six passing conversations have a descriptive Wilson 95%
interval of 60.97-100%; turns are dependent. Only three positive emergency turns
and three urgent-warning turns occur in this set, insufficient for real-world
sensitivity claims.

## Verification

From the repository root:

```powershell
rtk proxy backend\venv\Scripts\python.exe -B backend\evaluate_language_challenge.py --cases backend/data/chat_mixed_followup_challenge_v1.json
rtk proxy node --test scripts/test-chat-language-challenge.mjs scripts/test-chat.mjs
```

Local reports: `output/chat-mixed-followup-baseline-2026-10-12.*` and
`output/chat-mixed-followup-current-2026-10-12.*`. Output is ignored; this table
preserves the first-run comparison. The strict evaluator rejects incompatible
versions, invalid/unbalanced metadata and missing expectations before inference.

361 focused frontend checks, 395 backend tests and production build pass.
The unchanged development evaluation passes 150 conversations / 250 turns;
earlier language challenge suites also pass. Guards cover parser bounds,
question order, decimal text preservation (not decimal-score support), source
immutability, pending details, screening outcomes, warnings/denials, unchanged
pairing bounds and local network bypass. Local browser checks use only the
delayed database-free fixture and verify English/Taglish correction questions
with targeted replies. Hosted smoke and independent bilingual/clinical review
remain open. Accounts, hosted records, schema and frozen packets are untouched.

Next: bounded handling of multiple follow-up questions and explicit body-part
references without silently mixing concerns. Preserve test accounts and do not
repeat consumed live reply-test approvals.
