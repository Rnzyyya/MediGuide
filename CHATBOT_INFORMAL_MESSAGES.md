# Informal mixed messages

Recorded: 2026-10-13. Researcher-authored software regression evidence, not
clinical validation, diagnostic accuracy or complete bilingual understanding.

## Behavior and limits

Both engines can separate recognized follow-up questions from symptoms and
pending answers without requiring punctuation. Examples:

- "My right knee hurts 4/10 for six days what can I do and what should I avoid"
- "2/10 pala hindi 4/10 ano ang puwede kong gawin ngayon"
- "wala naman po how can I care for it ngayon po" after a safety question.

Shared, bounded question-start and connector patterns supplement the existing
full-string question grammar. Every candidate must match a complete known
question, including any supported body suffix. A partial match does not turn an
unknown question into a recognized request. Only terminal connectors and/at/
then/tapos are removed at a question boundary; symptom text and denials are not
rewritten. Decimal dots remain intact, without claiming decimal-score support.

The raw input is bounded to 2,000 characters before whitespace trimming. There
may be at most eight expanded clauses and three recognized questions. Four
questions, arbitrary unknown suffixes, diagnosis/dosing requests and unrelated
questions are not supported as general question answering. Facts after an
unpunctuated question are not automatically inferred; ambiguity stays in the
existing clarification/scope/assessment pipeline. This is a finite grammar, not
a generative model or complete natural-language understanding.

The original full input undergoes existing warning checks before extracted facts
are used. The ordinary assessment runs once; no recursive warning check shortens
the input or changes pairing bounds. Known factual corrections retain unrelated
details, and question-only now/ngayon does not replace onset. A new concern gets
its own safety screen rather than inheriting another body's side or cleared
screen. Missing details and separate-body focus still take precedence over
answering questions. Urgent/uncertain screening outcomes cannot become routine
self-care. Existing body-reference restrictions remain intact.

No clinical advice/priority text, triage thresholds, model training data, database
schema, hosted records, accounts or frozen clinician packets changed. Existing
reply wrappers remain pending independent language/clinical review; no approval
is implied for the expanded routing behavior.

## First-run evidence

`backend/data/chat_informal_challenge_v1.json` contains 12 synthetic conversations
/ 24 turns: four conversations / eight turns per initial English, Filipino and
Taglish cohort. Each covers combined symptoms/questions, a correction, a changed
concern with safety follow-up, and emergency precedence. Every turn has explicit
language/emergency expectations. Authored before execution against `5d63f04d`,
all input text and expectations remain unchanged after first execution.

Wrapper schema 6 adds these scenarios without modifying earlier schemas or case
files. SHA-256:
`8dd1538dcfc54f50cc56d4e456aea766feddbe43130d6bb5257d32b5859deeae`.
The normalized exact-text audit finds no overlap with the six development files;
that is not semantic/training independence. No patient information was used.

| Engine | Initial input | Baseline conversations | Baseline turns | After conversations | After turns |
| --- | --- | --- | --- | --- | --- |
| Backend | English | 1/4 | 5/8 | 4/4 | 8/8 |
| Backend | Filipino | 1/4 | 5/8 | 4/4 | 8/8 |
| Backend | Taglish | 1/4 | 5/8 | 4/4 | 8/8 |
| Browser fallback | English | 1/4 | 5/8 | 4/4 | 8/8 |
| Browser fallback | Filipino | 1/4 | 5/8 | 4/4 | 8/8 |
| Browser fallback | Taglish | 1/4 | 5/8 | 4/4 | 8/8 |

Warning cases already passed at baseline. Failures were missed targeted answers,
question-only time modifiers replacing onset and mixed safety acknowledgments.
After development this is a regression set, not an unseen holdout. Four passing
conversations have a descriptive Wilson 95% interval of 51.01-100%; turns are
dependent. The three positive emergency turns are insufficient for real-world
sensitivity claims. Independent bilingual and blinded clinician review remain open.

## Reproduce and verification

From the repository root:

```powershell
rtk proxy backend\venv\Scripts\python.exe -B backend\evaluate_language_challenge.py --cases backend/data/chat_informal_challenge_v1.json
rtk proxy node --test scripts/test-chat-language-challenge.mjs scripts/test-chat.mjs
```

Local ignored reports: `output/chat-informal-baseline-2026-10-13.*` and
`output/chat-informal-current-2026-10-13.*`. This tracked table preserves the
first-run comparison. The strict evaluator rejects incompatible schemas,
unbalanced metadata and missing expectations before inference. Unlike the prior
question-scope task, no expectation correction was needed in this set.

405 backend tests, 391 focused frontend checks and the production build pass.
The unchanged development evaluation passes 150 conversations / 250 turns, and
the existing 144-case NLP benchmark and earlier language suites pass. Guards cover
parser bounds, unknown/partial questions, denied scores, onset preservation,
source immutability, pending details, body focus/references, new-concern screening,
retained urgent outcomes, denials and local emergency network bypass.

Local browser checks use only a delayed, database-free fixture: an unpunctuated
all-in-one Taglish message gets a Filipino answer, new wrist numbness gets its
own safety question, and a mixed denial/question finishes the follow-up.
Hosted deployment smoke and independent clinical/language review remain pending.

Next: resolved-symptom updates and stale-context handling, with a fresh balanced
baseline and no automatic dismissal of retained urgent warnings. Preserve all
test accounts and do not repeat consumed live reply-test approvals.
