# Qualified symptom-resolution updates

Checkpoint: 2026-10-13. Software regression evidence, not clinical validation.

## Supported Behavior

Both engines recognize one bounded factual contrast after an exact supported
resolution statement: "the pain is gone but my knee is still swollen" or
"wala na ang sakit pero namamaga pa rin". Connectors are but/pero/kaso; optional
comma/semicolon separators are accepted. The full raw input is limited to 2,000
characters. Hypothetical/negative resolution prefixes, conditional remainders,
empty remainders and multiple contrast clauses do not match this new grammar.
Unsupported wording stays on the existing path, not a new clearance path.

Warnings are checked on the full input before splitting. Retained raw warnings
and pending, legacy-unknown, urgent or uncertain safety screens have priority
over resolution handling. A qualified update cannot turn those into routine
advice. When no retained warning blocks reassessment, only the remaining symptom
statement enters a fresh normal assessment. Missing intensity/onset are asked
again; previous pain scores, onset, laterality and completed screens are not copied.
New warning-prone symptoms must complete their own existing screening.

An explicitly named body part wins. A bounded implicit remainder ("it is still
swollen", "namamaga pa rin") can use the sole concrete body part derived from
the prior complaint, but no side or other assessment details. Multiple prior
body parts, no prior body or an unknown subject ("my other area") do not infer a
body part; the bot asks which part while preserving the remaining statement.
This is finite grammar, not comprehensive coreference understanding.

The affirmed/normalized remainder must contain a recognized symptom term.
Unrecognized or entirely negated remaining symptoms receive the existing partial
clarification, not a claim that all symptoms stopped. Questions accompanying
complete fresh facts still use the existing targeted follow-up path. Recursion
reuses that pipeline once; multiple contrast clauses are rejected by the parser.

The first run also exposed two lexical gaps. Both engines now map the Filipino
noun pamamaga to swelling and recognize English eight/nine/ten day counts.
The shared onset grammar includes these words for denial/conflict checks as well.
Duration categories, triage thresholds, clinical advice and training datasets
are unchanged. No new visible reply copy was added; new presentations of existing
copy and symptom handling still need independent language/clinical review.

## Unchanged-Expectation Baseline

`backend/data/chat_qualified_resolution_challenge_v1.json` has schema version 8,
12 researcher-authored conversations / 27 turns. Each initial English, Filipino
and Taglish cohort has four conversations / nine turns, covering same-body,
implicit-body, changed-body and retained-warning scenarios. Every turn has
explicit language and emergency expectations. Taglish is an input cohort, not
a third reply language.

SHA-256: `764b50cbd145f5281748fec2595a4fe7f14232108744dbee8f505341c75d3ef0`.
First run: runtime at `112d8300`, before parsing/lexical changes. No input or
expectation was changed after that baseline. Both engines have these results:

| Input cohort | Baseline conversations | Baseline turns | Current conversations | Current turns |
| --- | --- | --- | --- | --- |
| English | 0/4 | 1/9 | 4/4 | 9/9 |
| Filipino | 0/4 | 3/9 | 4/4 | 9/9 |
| Taglish | 0/4 | 0/9 | 4/4 | 9/9 |

Baseline failures include initial wording recognition and missing screening,
not only resolution routing. The comparison therefore measures the combined
parsing/lexical fix, not an isolated effect of one change. Exact-normalized-text
overlap is zero against the evaluator's six development files; this is not a
semantic independence or training-data audit. Frozen review material was untouched.
Ignored local baseline/current reports are retained in `output/` as
`chat-qualified-resolution-{baseline,current}-2026-10-13.{json,md}`.

Four conversations per cohort is small: 4/4 has a Wilson 95% interval of
51.01-100%. Turns within conversations are dependent. The fixture has no positive
emergency turns; emergency sensitivity is not estimable from it. Separate guards
test new/retained emergencies and API bypass, but do not establish clinical
safety. This used development set is not an unseen holdout or proof of 100%
English/Filipino, diagnostic or real-world accuracy.

## Verification And Next Task

- Both-engine challenge: 12/12 conversations and 27/27 turns.
- 417 backend tests, 423 focused frontend checks and production build passed.
  Frontend localhost fixtures required an unsandboxed rerun after EACCES;
  no hosted data was used. Mocked backend provider failures are expected logs.
- Existing development evaluation: 150/150 conversations / 250/250 turns;
  unchanged hash `932e35d1252a387cb28c563c0ebe729aef763e9e04dee26ad0c0698e49ebb0ae`.
- Existing 144-case NLP benchmark passed; earlier language challenge guards pass.
- Local browser uses only a delayed database-free fixture. A completed Filipino
  knee assessment followed by "wala na ang sakit ngayon pero namamaga pa rin"
  asks for fresh current intensity, rather than reusing 5/10 or old onset.

Hosted smoke and independent language/clinical review remain pending. No accounts,
records, schema, live replies or frozen review packets were changed. Preserve all
accounts and consumed live-test approval boundaries. New approval must be obtained
for any additional live record-writing test.

Next: scoped improvement/worsening updates such as "mas masakit ngayon" and
"less painful now", with a fresh balanced baseline and no guessed new score.
