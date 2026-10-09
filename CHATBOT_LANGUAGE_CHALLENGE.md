# Input-language chatbot challenge v1

Recorded: 2026-10-09. This is researcher-authored software evaluation, not
independent clinical validation, diagnostic accuracy or proof of complete
English/Filipino understanding. After inspecting failures and changing rules,
this set is a regression set, not an unseen holdout.

## Design and provenance

`backend/data/chat_language_challenge_v1.json` contains 30 synthetic conversations
and 36 turns: 10 conversations / 12 turns for each of English, Filipino and
Taglish input. Each cohort has three all-in-one descriptions, two body-part
typos, two two-turn ambiguity cases, one denied warning and two affirmed urgent
warnings. No patient data was used. Supported replies remain English/Filipino;
Taglish describes input, not a third response-language enum.

The labels were authored before running either engine, using the existing
conversation contract. The first execution used app code at `e43484c8`. A
normalized exact-text audit found no overlapping turns in the six existing
development conversation files. That is NOT a semantic-independence or
training-data audit. Frozen clinician-review packets were neither read nor
edited. Challenge SHA-256:
`90aafd687a94b6afa9bcdbba2c7e5106a4e12ec905f74cf9499b9299dea208e7`.

Expected urgent routing is grounded in public NHS guidance on
[chest pain with breathlessness](https://www.nhs.uk/symptoms/chest-pain/) and
[exposed bone after a leg injury](https://www.nhs.uk/conditions/broken-leg/).
Filipino/Taglish paraphrases and expected conversational labels are authored by
the developer and still need independent language and clinician review. This
work expands wording coverage, not medical treatment advice or triage policy.

## First-run and post-fix results

Primary unit: a conversation passes only when every asserted turn check passes.

| Engine | Input | First-run conversations | Post-fix conversations | Post-fix turns |
| --- | --- | --- | --- | --- |
| Backend | English | 6/10 | 10/10 | 12/12 |
| Backend | Filipino | 3/10 | 10/10 | 12/12 |
| Backend | Taglish | 6/10 | 10/10 | 12/12 |
| Browser fallback | English | 5/10 | 10/10 | 12/12 |
| Browser fallback | Filipino | 3/10 | 10/10 | 12/12 |
| Browser fallback | Taglish | 6/10 | 10/10 | 12/12 |

The first run missed both Filipino urgent cases and one Taglish urgent case in
each engine. After bounded rule fixes, all six urgent cases and all denied
warnings pass in both engines. Six synthetic positive examples are insufficient
to establish emergency sensitivity in real use. The first failures also exposed
unknown body-part typos, missing pain morphology, missing "this morning" onset,
and "dalawang araw" being incorrectly treated as bilateral symptoms.

Changes add four explicit typo aliases, pain forms "hurting", "painful" and
"sakit", and recent-onset "this morning". "Dalawang" only signals bilateral
symptoms when followed by a supported body part, not a time unit or frequency.
Chest wording and exposed-bone variants share bounded JS/Python rules with
denial handling. Targeted tests preserve ordering, the existing 90-character
chest/breathing pairing bound, separately affirmed warnings, missing-detail
clarification and local emergency routing before network requests.

The 10/10 post-fix cohort score has a descriptive Wilson 95% interval of
72.25-100%; a small, selected synthetic sample cannot support population
accuracy claims. Turns within one conversation are dependent. The tests check
specified extracted fields and selected reply fragments, not complete language
fluency, diagnosis, disease accuracy, or all clinically correct advice.

## Reproduce

From the repository root, with Node.js and the backend environment installed:

```powershell
rtk proxy backend\venv\Scripts\python.exe -B backend\evaluate_language_challenge.py
rtk proxy node --test scripts/test-chat-language-challenge.mjs
```

The evaluator validates metadata, equal cohort/scenario distributions, unique
case names, explicit language/emergency expectations and exact-text overlap
before inference. It runs offline Flask conversation logic and Node fallback
logic separately, using the same strict existing field checker. Failures return
a nonzero exit code. `--engine backend` or `--engine fallback` isolates one path.
`--json-output` and `--markdown-output` save complete per-engine/cohort reports;
the parent output directory must already exist. Fallback latency measures Node
inference, not Python replay; neither engine measurement includes network or
service cold starts.

First-run JSON/Markdown are retained locally under
`output/chat-language-challenge-baseline-2026-10-09.*`; final reports are under
`output/chat-language-challenge-current-2026-10-09.*`. `output/` is intentionally
ignored. The first-run table above preserves the baseline in Git; labels and the
challenge fingerprint did not change after first execution.

Verification: 288 focused frontend checks, 375 backend tests, production build,
and the unchanged 150-conversation / 250-turn development evaluation passed.
The local browser verified the typo/duration case and immediate Filipino urgent
routing after a completed assessment. No live records or accounts changed;
hosted deployment smoke tests remain pending.

## Next chatbot work

Multi-turn correction/conflict/language-switch work is now recorded separately
in `CHATBOT_MULTITURN_CHALLENGE.md`; this baseline and labels were preserved.
Next: multiple-body-part and negated/corrected onset robustness. Independent authors should
prepare a fresh English/Filipino/Taglish set before any further claim about
generalization. Clinicians must independently assess guidance and urgency using
the existing blinded review process; do not tune against their frozen packets.
