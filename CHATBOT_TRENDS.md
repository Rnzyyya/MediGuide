# Improvement and worsening updates

Checkpoint: 2026-10-13. This is bounded conversational routing, not clinical
validation or a diagnosis.

## Behavior And Scope

Both engines recognize full-match comparative phrases such as "less painful
now", "the pain is worse now", "mas mahina ang sakit ngayon" and "mas masakit
ngayon". Shared grammar is in `backend/data/chat_trend_rules.json`.

A comparison is not an absolute severity. In one established, concrete-body
assessment, the bot removes the stale severity and asks the existing intensity
question. Only a supplied integer score from 0/10 to 10/10 updates the existing
severity category directly. The suffix may follow a known body reference.
Now/ngayon is not appended to the complaint or treated as a new onset. Known or
uncertain onset, side and language preference remain intact for that same concern.

Body references reuse the existing bounded for-my/sa grammar. They must match
the canonical prior body and any explicitly named side. No prior assessment,
multiple bodies, generic bone/muscle/joint context or mismatched references
receive the existing separate-concern clarification instead of copied details.
References in accompanying recognized questions are checked as well.

Full-input and retained raw warnings run first. Pending or legacy-unknown safety
screens still ask their question; valid in-scope current severity details are
retained behind that question so the user's answer does not restore an old score.
Known urgent or uncertain outcomes keep their existing priority response without
being downgraded by improvement or a lower score.

Worsening after a previously clear screen invalidates only that clear completion;
normal routing asks current severity and then repeats any required screen. This
is a new re-screening trigger using existing questions and numeric thresholds,
not proof of clinical correctness. Improvement without new warning facts keeps
an existing clear completion. Both behaviors require independent review.

Recognized questions after an explicit current score use the existing targeted
follow-up path when assessment details are complete. Repeated comparative answers
without a score use the existing bounded severity clarification budget, eventually
marking severity uncertain rather than looping forever or guessing a value.
The patient's new explicit score is used as reported, not compared numerically
with an inferred previous score. Source state is not mutated.

The parser requires a full known phrase, optional known reference and optional
validated score suffix. Raw input is bounded to 2,000 characters. Hypothetical,
negated or question-form comparisons, unknown subjects, arbitrary extra clauses,
conflicting scores, decimals and unsupported score formats do not match the new
grammar and remain on the existing path. Body-first wording such as "my knee
hurts more now" is not covered by this grammar. This is finite interpretation,
not comprehensive bilingual NLP; unsupported paths are not claimed fixed.

No new visible medical copy, advice, numeric severity thresholds, training data,
schema or hosted records/accounts changed. Existing chat history and reviewed
booking drafts are not deleted. A future versioned clinical/language review must
include these new presentations and re-screening behavior; old approval does not
transfer. Frozen review material was neither read nor modified.

## Unchanged-Expectation Comparison

Fixture: `backend/data/chat_trend_challenge_v1.json`, wrapper schema 9.
12 researcher-authored conversations / 33 turns. Each initial English, Filipino
and Taglish cohort has four conversations / 11 turns. Every turn explicitly
checks reply language and emergency status. Taglish remains an input cohort;
supported reply languages are English and Filipino.

SHA-256: `835e81448d8bfbfa6005739e0f91b55fe9b46e7d744bfe713a0e213040b27e99`.
Baseline used runtime `fca57964`, before trend changes. Inputs and expectations
were not modified after the first execution. Both engines have these results:

| Input cohort | Baseline conversations | Baseline turns | Current conversations | Current turns |
| --- | --- | --- | --- | --- |
| English | 1/4 | 7/11 | 4/4 | 11/11 |
| Filipino | 0/4 | 6/11 | 4/4 | 11/11 |
| Taglish | 0/4 | 6/11 | 4/4 | 11/11 |

Failures exposed stale severity, overwritten onset, wrong-body borrowing and
missing repeated screening. The English retained-warning case already passed;
this work does not claim that every warning behavior was previously broken.
The six-file exact-normalized-text development overlap audit found zero matches.
That is not semantic independence or a training-data audit. Short acknowledgments
and parallel scenario structure limit independence. Ignored local reports remain
in `output/chat-trend-{baseline,current}-2026-10-13.{json,md}`; this table is tracked.

After development use, this is regression evidence, not an unseen holdout.
Four conversations per cohort is small: 4/4 has a Wilson 95% interval of
51.01-100%. Turns within conversations are dependent. There are no positive
emergency turns in the fixture, so its emergency sensitivity is not estimable.
Separate emergency/API-bypass guards do not establish representative clinical
safety, diagnostic accuracy or 100% English/Filipino accuracy.

## Verification

- Both-engine challenge: 12/12 conversations and 33/33 turns.
- 424 backend tests, 441 focused frontend checks and production build passed.
  Localhost frontend fixtures required localhost access; no hosted data was used.
  Mocked backend provider errors are intentional test logs.
- Existing development evaluation: 150/150 conversations / 250/250 turns, unchanged
  hash `932e35d1252a387cb28c563c0ebe729aef763e9e04dee26ad0c0698e49ebb0ae`.
- Existing 144-case NLP benchmark and earlier language challenge guards passed.
- Browser uses the delayed, database-free fixture. Starting with a cleared local
  conversation, a completed Filipino knee assessment followed by "mas mahina ang
  sakit ngayon" asks for current intensity; a new score preserves the earlier
  days-long onset instead of changing it to today.

Hosted smoke and independent review remain open. No live replies, schema edits,
account cleanup or hosted record writes were made. Preserve every account and
consumed live-test approval boundary.

Next: verify the latest deployed chatbot checkpoint with synthetic conversations
only, covering these state changes and both engines without changing clinic data.
