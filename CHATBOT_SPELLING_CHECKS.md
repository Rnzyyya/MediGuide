# Finite Spelling And Short-Text Checks

Date: 2026-10-18. Development regressions only, not clinical, diagnostic,
unseen-language or population bilingual accuracy. Independent clinician and
Filipino-language review remains pending. Frozen review packets are unchanged.

## Scope

The previous checkpoint was `0bef63ca`. Before runtime edits, the new shared
`backend/data/chat_spelling_challenge.json` declared 24 cases: eight pattern
groups across English, Filipino and Taglish cohorts, eight cases each. These
are related authored patterns, not 24 independent clinical cases. Every case
explicitly checks reply language, stage, location, intensity, onset and warning
flags. Preferred reply language is supplied, so this does not measure automatic
language detection. Runners reject unexpected fields, missing expectations,
invalid declared values and duplicate IDs; both check input-state immutability.

Initial baseline: 10/24 each engine. Two expectations incorrectly required
valid intensity/onset details to be erased when the body name was unknown.
Those assertions were corrected before runtime edits: retain recognized details,
ask for the missing body, and do not produce guidance. Corrected fixed baseline:
12/24 each engine (4/8 per cohort). After implementation: 24/24 each (8/8 per
cohort). No original input or expectation changed after runtime implementation.
Eight later guard groups per engine are reported separately: dedicated 32/32
each. These scores describe this finite software challenge only.

## Implementation

- Extend the existing whole-token aliases with exactly `elbo`, `herts`, `tuhd`,
  `msakit`, `modrate`, `katamtamn`, `sweling` and `namamga`.
- Expand only positive integer counts 1-999 followed by `hr`, `hrs`, `wk` or
  `wks`, with optional space/tab. Reject decimal, attached-sign, fraction, zero,
  oversized or embedded counts. No fuzzy/edit-distance correction. Unknown
  body names and ambiguous `3m`, bare `hrs`, `3h` or `q` are not inferred.
- Shared alias normalization precedes symptom/detail negation and explicit
  symptom corrections, so selected misspelled denials remain denials.
- Assessment-only known-body predicates accept optional Filipino possessive
  `ko` before English `hurts`. The fixed challenge exposed a backend gap for
  `Yung elbo ko hurts`; this narrow grammar now matches the fallback.
- A later guard exposed fallback acceptance of `elbow ko does not hurt` as
  positive pain. Selected known-body `does not hurt` / `doesn't hurt` clauses
  now retain the location without counting that predicate as pain. Warning
  checks still receive raw affirmed input. This is not universal negation.

The helper is reused by both affirmation and explicit correction paths rather
than duplicating aliases. This changes inference preprocessing for the selected
inputs, including existing safety consumers; the safety regressions below are
therefore necessary. No advice copy, triage thresholds, training data, model
artifacts, anatomy catalog, authentication, clinic records or settings edited.
No manual training or holdout tuning was performed.

## Reproduce

From the repository root, PowerShell:

```powershell
rtk proxy npm run test:chat-spelling
rtk proxy .\backend\venv\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_spelling.py
rtk proxy .\backend\venv\Scripts\python.exe -B .\backend\verify_chat_integration.py --synthetic-only
rtk proxy npm run build
```

For the full backend suite, run `rtk proxy .\venv\Scripts\python.exe -B -m
unittest discover` inside `backend`. Some synthetic frontend/transport tests
need permission to bind/connect to loopback outside the Windows sandbox.

## Verification

SHA-256 evidence identities:

- Challenge: `fef27d6d3b5fdc250e8493c913e58fb42302f99de21e7fdcab6c27ec34e59d25`.
- Shared rules before: `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c`.
- Shared rules after: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.

- Dedicated fixed cases 24/24 and eight later guard groups each engine.
  Guards cover token boundaries/idempotence, numeric-unit bounds, denial order,
  safety-screen/emergency precedence, short answers, fresh-body resets,
  ambiguous-time clarification and possessive/denied-predicate boundaries.
- All frontend tests: 1,317/1,317. Initial sandbox run failed 70 localhost
  fixture tests; rerun with loopback permitted passed all. No tests weakened.
- Existing real Flask/frontend integration: 9/9 conversations, 87/87 turns,
  51 chat POSTs, 42 actual Flask responses, nine injected failures. All three
  cohorts pass; request/source assertions and cleanup remain in effect.
- Full backend suite: 983/983 in 444.470 seconds, including expected mocked
  provider/schema/retention failure paths. Earlier display state fingerprint
  remains `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Production build passes, 1,475 modules.

## Release Checkpoint

Implementation `71561ec36cab913830203fa690b9f0a1b5a15340` is pushed. The first
public two-GET verifier accepted the new frontend identity and current health
but rejected the older backend identity. After a bounded 60-second wait, the
second verifier passed both exact reported identities and API `status: ok`.
No hosted chatbot POST, feedback or clinic write was sent. This checks reported
release identity and current health, not deployed behavior, permanent uptime,
cryptographic attestation or clinical accuracy. A later documentation-only
checkpoint can advance frontend metadata while Render retains this runtime SHA.

## Manual Local Browser Check

Five synthetic turns through Vite 5201 and isolated Flask fixture 5202:

1. English `My elbo herts modrate for 3hrs` produces elbow / pain / moderate /
   recent summary through Flask.
2. Switch reply preference to Filipino; `Msakit ang tuhd ko katamtamn 3m na`
   changes to knee and asks when it started instead of reusing the elbow onset.
3. Inject one unavailable response; `3hrs` completes the Filipino knee summary
   through fallback with moderate/recent details.
4. `Namamga ang binti ko` takes the same-day leg-warning path locally.
5. `Hindi ako makahinga` takes the emergency path locally without API dispatch.

Visible fixture counts: three requests, two actual Flask responses, one injected
failure; the last two warning turns are local. Screenshots inspected at
1280 x 720; no new mobile claim. Evidence outside the repository:
`spelling-english-summary.jpg` and `spelling-filipino-fallback.jpg` under the
session's Codex visualizations directory. No booking, feedback or hosted chat
POST was made. Fixture restored healthy, conversation reset, temporary tabs
closed; exact verified helper processes stopped and parent command completed.
Existing accounts, test doctors, records, schemas and user tabs were preserved.

## Remaining Limits / Next

This finite allowlist does not understand every misspelling, shorthand, language
or body reference. Warning misspellings beyond these selected inputs can still
be missed. Passing related authored examples is not real-world sensitivity or
clinical approval. Next: a fixed question/quotation/third-person-report challenge
to distinguish a patient's current symptoms from non-current or hypothetical
text, while preserving warning priority. Independent blinded review remains open.
