# Follow-up question scope

Recorded: 2026-10-12. Researcher-authored software regression evidence, not
independent bilingual testing, clinical validation or diagnostic accuracy.

## Behavior and limits

Subsequent informal-message routing accepts bounded unpunctuated questions.
See `CHATBOT_INFORMAL_MESSAGES.md` for current behavior; the punctuation constraint
below records the earlier question-scope checkpoint.

Both engines accept up to three recognized follow-up question clauses in one
message. Self-care, avoidance and care-timing answers reuse existing advice and
priority wording. Repeated topics/items are deduplicated, with at most six items,
one heading and one disclaimer, and no extra assessment-feedback form. Factual
updates still run through the ordinary state machine once; questions never become
facts merely because they mention "ngayon" or a body part.

Bounded body suffixes such as "for my right elbow" and "sa kanang siko ko" must
match the actual single-body assessment and its known side. A different body,
different side, unknown requested side or a request selecting only one part of
a combined assessment receives clarification instead of borrowed severity/onset.
Pure reference questions preserve prior details. Mixed factual corrections may
still update their own assessment; the clarification does not claim to undo them.
The new bilingual clarification prompt requires independent language review.

Full-input warnings run before extraction. Urgent/uncertain screens and legacy
re-screening remain higher priority than combined or qualified follow-ups. Pending
questions do not invent a symptom from a body name. A shared bounded alias maps
"pananakit" to existing "sakit" recognition, preserving denials and separately
affirmed warnings. No model training data, clinical advice lists, priority copy,
triage thresholds or frozen clinician packets changed.

The parser still allows at most eight clauses and 2,000 characters. It requires
punctuation-separated recognized questions, not arbitrary conjunction parsing.
Four or more questions, diagnosis/dosing questions, unknown bodies, plurals and
unrecognized body-reference constructions are not covered as general question
answering. It does not clear a person for exercise or replace a consultation.

## First-run results and expectation correction

The original `backend/data/chat_question_scope_challenge_v1.json` has nine
synthetic conversations / 21 turns: three conversations / seven turns per initial
English, Filipino and Taglish cohort. Each cohort covers multiple questions,
matching/mismatched body references and emergency precedence. Every turn has
explicit language/emergency expectations. Authored before baseline execution
against `e448047f`, this original file remains unchanged. Its SHA-256:
`085f65db9b8ea25f693ef32bf3e89f641828dbb9d9c5c32675d721d7078b2208`.

| Engine | Initial input | Original baseline conversations | Original baseline turns | Original post-fix conversations | Original post-fix turns |
| --- | --- | --- | --- | --- | --- |
| Backend | English | 1/3 | 4/7 | 2/3 | 6/7 |
| Backend | Filipino | 1/3 | 2/7 | 2/3 | 6/7 |
| Backend | Taglish | 1/3 | 4/7 | 2/3 | 6/7 |
| Browser fallback | English | 1/3 | 4/7 | 3/3 | 7/7 |
| Browser fallback | Filipino | 1/3 | 2/7 | 3/3 | 7/7 |
| Browser fallback | Taglish | 1/3 | 4/7 | 3/3 | 7/7 |

The remaining original backend failure per cohort is a flawed content expectation:
it demands the word "clinic", although the existing LOW priority copy says
"consult a doctor" / "kumonsulta sa doktor". Clinical wording was not rewritten
to force this test to pass. Version 2 changes only that fragment to "persist"
(English) or "lumalala" (Filipino/Taglish), matching the existing deterioration/
persistence criteria. All input text, state and other content labels are unchanged.
A guard asserts this exact revision, while other tests assert the complete
existing priority message is present, rather than just the replacement keyword.

Version 2: `backend/data/chat_question_scope_challenge_v2.json`, SHA-256:
`8fd994fc9af749d375b1de229028abbd20495964ad383207456cfb46a01b63fe`.
Both engines pass its nine conversations / 21 turns, 3/3 and 7/7 in each cohort.
No first-run v2 baseline was collected before changes; do not present the v1
baseline and v2 result as an unchanged-label before/after comparison. Wrapper
schema 5 is unchanged. No normalized exact-text overlap occurs with the six
development files, which does not prove semantic/training independence.

These now-used fixtures are regression evidence, not unseen holdouts. A 3/3
cohort has a descriptive Wilson 95% interval of 43.85-100%; turns are dependent.
Only three positive emergency turns occur in the new set. Real-world language
accuracy, warning sensitivity and clinical safety are not established.

## Reproduce and verification

From the repository root:

```powershell
rtk proxy backend\venv\Scripts\python.exe -B backend\evaluate_language_challenge.py --cases backend/data/chat_question_scope_challenge_v2.json
rtk proxy node --test scripts/test-chat-language-challenge.mjs scripts/test-chat.mjs
```

The original v1 evaluator intentionally exits nonzero on the retained flawed
keyword expectation. Local ignored reports preserve its first run and current
audit: `output/chat-question-scope-baseline-2026-10-12.*` and
`output/chat-question-scope-original-current-2026-10-12.*`. Corrected results use
`output/chat-question-scope-current-v2-2026-10-12.*`; this tracked document retains
the comparison and correction provenance. No patient information was used.

400 backend tests, 374 focused frontend checks and the production build pass.
The unchanged development set passes 150 conversations / 250 turns; the existing
144-case NLP benchmark and earlier language suites pass. Guards cover combined
corrections, priority content, deduplication, source immutability, unknown/conflicting
references, pending details, retained urgent screens and negation-aware aliases.
Local browser proof uses only a delayed database-free fixture and verifies
pananakit recognition, three Taglish questions answered in Filipino and a different
body reference receiving clarification rather than borrowed advice. Hosted deployment
smoke and independent language/clinical review remain open. All accounts, hosted
records, database schema and frozen review packets are untouched.

Next: informal and unpunctuated symptom/follow-up messages, with a fresh balanced
baseline before changes and checks for ambiguous or changing symptom context.
Preserve all test accounts and do not repeat consumed live reply-test approvals.
