# Multi-turn chatbot challenge v1

Recorded: 2026-10-09. Researcher-authored software evaluation, not diagnostic
accuracy, clinical validation, or proof of complete bilingual understanding.
After the first run and fixes, this is a regression set, not an unseen holdout.

## Cases and provenance

`backend/data/chat_multiturn_challenge_v1.json` contains 18 synthetic
conversations / 48 turns. Each initial-input cohort (English, Filipino, Taglish)
has six conversations / 16 turns: two corrections, two conflicting-detail cases,
and two explicit language switches. Later turns deliberately change languages;
cohort membership describes the initial input, not every subsequent turn.
Replies still support only English and Filipino.

Expectations were authored before the first execution against `25133469`.
All turns assert language and emergency status, with additional expected
body, side, severity, duration, stage and selected reply fragments. Labels were
not changed after inspecting failures. SHA-256:
`0ac5b4af3759477f7666398fdc580ff973b0a6160aee5ccd99cad37e1231c1f4`.
The original input-language challenge and its fingerprint remain unchanged.
The wrapper uses schema version 2 to allow correction/conflict/language_switch
scenarios; the dataset's own revision is v1. Schema version 1 remains supported.

No patient data was used. Frozen clinician packets were not read or edited.
The normalized exact-text audit found no overlap with the six development
conversation files. This does not establish semantic or training independence.

## First-run and post-fix results

A conversation passes only if every asserted check on every turn passes.

| Engine | Initial input | Baseline conversations | Baseline turns | After conversations | After turns |
| --- | --- | --- | --- | --- | --- |
| Backend | English | 2/6 | 11/16 | 6/6 | 16/16 |
| Backend | Filipino | 2/6 | 12/16 | 6/6 | 16/16 |
| Backend | Taglish | 2/6 | 12/16 | 6/6 | 16/16 |
| Browser fallback | English | 2/6 | 11/16 | 6/6 | 16/16 |
| Browser fallback | Filipino | 2/6 | 12/16 | 6/6 | 16/16 |
| Browser fallback | Taglish | 2/6 | 12/16 | 6/6 | 16/16 |

The baseline exposed four behavioral gaps: a denied old score overwrote the
corrected score, alternatives were guessed rather than clarified, the phrase
"which score is right" overwrote left laterality, and a completed assessment
language request returned a menu instead of translated guidance. Shared bounded
detail rules and state updates now fix these cases in JS and Python. The English
backend assessment separates symptom severity and duration into labeled rows.

Conflicts clear only the affected structured detail; they do not erase the
complaint or other confirmed fields. Follow-up alternatives are not appended to
the complaint. An initial complaint with conflicting details remains assessable.
Existing retry budgets eventually mark persistent uncertainty rather than loop;
a later definite answer clears that uncertainty. Emergency checks still run
before conflict handling. Sequential updates such as "previously 8/10, now 4/10"
are not treated as alternatives. Explicit language requests preserve context.

The 6/6 per-cohort post-fix result has a descriptive Wilson 95% interval of
60.97-100%. Turns are dependent. These small selected synthetic samples cannot
establish population accuracy, full translation quality or clinically safe advice.
There are no positive emergency cases in this dataset, so emergency sensitivity
is not estimable here. Separate existing positive-warning regressions still pass.
Rules recognize bounded explicit alternatives, not arbitrary contradictory prose.

## Reproduce and verification

From the repository root:

```powershell
rtk proxy backend\venv\Scripts\python.exe -B backend\evaluate_language_challenge.py --cases backend/data/chat_multiturn_challenge_v1.json
rtk proxy node --test scripts/test-chat-language-challenge.mjs scripts/test-chat.mjs
```

`--json-output` and `--markdown-output` save per-engine/cohort reports. First-run
reports are retained locally as `output/chat-multiturn-baseline-2026-10-09.*`;
post-fix reports use `output/chat-multiturn-current-2026-10-09.*`. The ignored
output directory is not thesis-independent evidence; this tracked table retains
the first-run comparison. The strict evaluator rejects invalid metadata,
missing expectations, unbalanced cohorts and scenarios before inference.

310 focused frontend checks, 380 backend tests, the production build, and the
unchanged 150-conversation / 250-turn development evaluation pass. The original
30-conversation / 36-turn challenge also passes in both engines. Local browser
checks use a synthetic delayed loopback fixture, not the hosted backend, and
cover conflicting Filipino scores, an explicit score correction and English
language switching with onset retained. Hosted smoke verification remains open.
No accounts, live messages, appointments or database schema changed.

## Next

Expand all-in-one and follow-up tests for multiple affected body parts and
negated/corrected onset details. For generalization claims, obtain a fresh set
from independent bilingual authors; clinical guidance/urgency still needs the
existing blinded specialist review. Do not tune against frozen clinician packets.
