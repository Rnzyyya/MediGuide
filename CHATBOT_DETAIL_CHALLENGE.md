# Body-part and onset challenge v1

Recorded: 2026-10-12. Researcher-authored software tests, not independent
language validation, clinical safety or diagnostic accuracy. After inspecting
failures and implementing fixes, this is a regression set, not an unseen holdout.

## Design

`backend/data/chat_detail_challenge_v1.json` contains 12 synthetic conversations
/ 24 turns, with four conversations / eight turns per initial input cohort:
English, Filipino and Taglish. Each cohort has a shared multiple-body-part
description, a separate-detail description followed by one focused complaint,
an onset correction that denies the old value, and an onset retraction followed
by a definite replacement. Every turn asserts language and emergency status
along with body, severity, duration and stage; applicable turns also check side
and selected reply fragments. No patient information was used.

Labels were written before the baseline run against `5066aead` and were not
edited afterward. SHA-256:
`e6b06c44bdb61609e8db01325c287d0ec9c0fee2ba4355a05f0ce2cf3b5e2ced`.
The evaluator's schema version 3 enables these scenario types; schemas 1 and 2
and the earlier fixtures remain unchanged. The normalized exact-text audit
checks six development files, not semantic/training independence or all prior
language challenges. Frozen clinician packets were not read or changed.

## Results

A conversation passes only when all asserted checks on all its turns pass.

| Engine | Input | Baseline conversations | Baseline turns | After conversations | After turns |
| --- | --- | --- | --- | --- | --- |
| Backend | English | 1/4 | 4/8 | 4/4 | 8/8 |
| Backend | Filipino | 1/4 | 4/8 | 4/4 | 8/8 |
| Backend | Taglish | 1/4 | 4/8 | 4/4 | 8/8 |
| Browser fallback | English | 1/4 | 4/8 | 4/4 | 8/8 |
| Browser fallback | Filipino | 1/4 | 4/8 | 4/4 | 8/8 |
| Browser fallback | Taglish | 1/4 | 4/8 | 4/4 | 8/8 |

Both engines incorrectly combined separate complaints and retained a denied
onset. Fixes isolate onset negation to known time expressions and clear the
stored duration when it is explicitly retracted without a replacement. Other
confirmed details stay intact. Unknown onset still follows the existing bounded
clarification and uncertainty flow; a later definite answer replaces uncertainty.

When more than one specific body part has different recognized scores, times
or sides, the bot asks for one concern instead of assigning a single last value
to all parts. Shared descriptions still work. Generic tissue labels such as
muscle/bone alongside one body part do not count as separate anatomical regions.
The focus prompt uses existing ASK_SYMPTOMS plus transient focus_required and a
bounded focus_clarifications counter; neither is stored in a database. Selecting
one body part starts a fresh assessment without inventing its symptoms or copying
another region's score, onset or completed safety screen. Language changes do
not consume the retry budget. Warnings run first. Repeated unresolvable answers
end with an explicit limitation and a fresh symptom state, not guessed guidance.

The backend also now understands an explicit anatomical phrase followed by
"it hurts". This does not infer orthopedic symptoms from "it hurts" alone or
from a denial. The additional extraction runs only when that phrase is present.

## Limits

The state still represents one assessment, not independent structured records
for every region. Rules detect explicit recognized differences; they do not
resolve every grammatical attachment, synonym, evolving symptom or time phrase.
The 4/4 cohort result has a descriptive Wilson 95% interval of 51.01-100%.
Turns within a conversation are dependent. No positive emergencies are in this
new set, so its emergency sensitivity is not estimable; existing warning tests
and added precedence checks remain separate regression evidence. No clinical
guidance or triage thresholds were changed. Independent review remains pending.

## Reproduce and verification

From the repository root:

```powershell
rtk proxy backend\venv\Scripts\python.exe -B backend\evaluate_language_challenge.py --cases backend/data/chat_detail_challenge_v1.json
rtk proxy node --test scripts/test-chat-language-challenge.mjs scripts/test-chat.mjs
```

The strict evaluator rejects incomplete/unbalanced metadata and invalid
expectations before inference. First-run reports are retained locally under
`output/chat-detail-baseline-2026-10-12.*`, final reports under
`output/chat-detail-current-2026-10-12.*`. The output directory is ignored; the
tracked table preserves the baseline comparison. Earlier fixtures were not
relabeled to obtain passing scores.

Verification: 325 focused frontend checks, 385 backend tests, production build,
the unchanged 150-conversation / 250-turn evaluation, the 144-case NLP benchmark,
and both earlier language challenge sets pass. Local browser checks use only a
delayed, database-free synthetic fixture and verify mixed-detail clarification,
the selected knee-only assessment and a denied old onset correction. Hosted
deployment smoke testing remains pending. All live accounts/records are preserved.

Next: context-aware follow-up questions about an existing assessment rather than
a generic menu, with bilingual regressions and researched non-diagnostic wording.
Fresh independently authored language testing and blinded specialist review
remain required before generalization or clinical claims.
