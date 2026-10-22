# Conservative Typo Tolerance

Date: 2026-10-22. Base: `72cf549c9e69c43ea7863909c31b9d8429ed7f0a`.
Researcher-authored development checks, not diagnostic accuracy, independent
language evaluation, or clinician approval.

## Behavior

Both engines read the same 19 additional whole-token spelling variants from
`backend/data/chat_typo_rules.json`, before existing alias/denial handling.
Examples: `wirst` -> wrist, `tuohd` -> tuhod, `masakt` -> masakit, `moerate` ->
moderate, `swellling` -> swelling. Selected `brethe` / `makahnga` variants retain
existing emergency routing. The user's displayed message is not rewritten.

There is no general fuzzy matching or repeated-letter collapse. `leg`, `leeg`
and `paa` remain distinct. Unknown words, medicine names, numbers, units, sides
and negation words are not spelling-corrected by the new policy. Embedded
letters/digits/underscore tokens are not partially repaired. Old duration
abbreviation bounds remain unchanged; ambiguous `3m` still needs clarification.
This is not universal typo-proofing; unlisted misspellings can still be missed.

Later guards exposed an existing assessment bug: denied Filipino severity
(`hindi katamtaman`, also banayad/malubha) could be treated as an affirmed score.
Both assessment parsers now remove denied values using the existing finite
severity vocabulary and denial prefix. No clinical thresholds were changed.
Explicit positive severity after a denial remains usable. This correction is
separate from the fixed challenge; no expected result was relaxed to pass it.

## Fixed Challenge

`backend/data/chat_typo_challenge.json` was saved and both runners executed
before runtime edits. Original messages and expectations remain unchanged.
There are 36 cases: twelve related groups across English, Filipino and Taglish
inputs, with explicit reply-language preference. They are not 36 independent
clinical cases or a test of automatic language detection.

| Engine | Before | After |
| --- | --- | --- |
| Browser fallback | 9/36 (EN 2, FIL 4, MIX 3) | 36/36 (12 per cohort) |
| Flask process | 8/36 (EN 2, FIL 3, MIX 3) | 36/36 (12 per cohort) |

Groups cover wrist, elbow, shoulder, ankle and knee spelling; pain and severity
spellings; swelling screening; selected breathing warnings; denied swelling;
unknown anatomy; and ambiguous onset. Nine additional tests per engine are
reported separately: eight guard groups plus a frontend failed-HTTP/cooldown
test or a backend Flask test-client endpoint test covering all 36 cases.
Dedicated runners pass 45/45 each. Endpoint and guard checks reuse cases and
must not be added to the number of unique development cases.

## Verification

- All frontend tests: 1,546/1,546. Initial sandbox run could not connect to its
  localhost fixtures; rerun with localhost access passed without code changes.
- Full backend: 1,195/1,195 in 264.430 seconds with normal temp access. First
  sandbox run executed 1,195 tests in 271.970 seconds with seven temporary-file
  permission errors, no assertion failures. No product/test edits between runs.
  Display-state fingerprint stayed unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Build: 1,483 modules, success.
- Existing real local Flask/Node suites: general 87/87, boundaries 27/27,
  ambiguity 60/60 turns. Each fixture stops its temporary server after the run.
- Local browser: eight synthetic turns at 1280x720. Combined English typos
  produced a wrist/moderate/days summary. Filipino knee/pain typos retained
  denied swelling. Five outage-conversation turns preserved wrist, rejected
  denied misspelled severity, then accepted moderate and onset. A final warning
  bypassed the network. Counts: three requests, two actual Flask responses,
  one injected failure, four cooldown turns and one local emergency turn.
  Screenshots inspected; no new mobile-layout claim. Fixture restored healthy,
  conversation reset, verification tabs closed and both local helpers stopped.

Screenshots are local artifacts under the current thread's
`chat-typo-checks/` visualization directory, not committed patient records.
No production chatbot POST, clinic record/account/schema/provider-setting
changes, training run, model-artifact edits or frozen-review packet access.
No new clinical response copy or anatomy definitions were added.

## Reproduce

From repository root (Windows PowerShell):

```powershell
rtk npm run test:chat-typos
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_typos.py
rtk proxy node --test --test-reporter=spec "scripts/test-*.mjs"
rtk npm run build
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite ambiguity
```

Run full backend tests from `backend/` with
`rtk proxy .\flask_env\Scripts\python.exe -B -m unittest discover -q`.
Localhost and normal temporary-file access are required for the full suites.

SHA-256, exact bytes:

- New challenge: `39ef3c92025daf409264303c810e40c2f7d38ea837a73eb3ac894c140ec43613`
- New typo policy: `82e0ef52fe0531c7536b92d365e26fbd4e217341f3362cfcf3510371b86dffb1`
- Old medical rules (unchanged): `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`
- Anatomy catalog (unchanged): `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`

## Remaining Work

Next: a fresh fixed multi-body-part/correction paraphrase challenge, keeping
each body's side, score and onset separate without inferred facts. Independently
review the new spelling interpretations and Filipino labels with qualified
reviewers; these development scores do not establish real-world accuracy.
Public release-identity/health verification is separate from hosted-chat
behavior and must not be described as clinical or full end-to-end validation.
