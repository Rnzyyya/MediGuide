# Ambiguous Conversation Transport Checks

Date: 2026-10-22. This task adds tests and evaluation checks, not new chatbot
responses or medical rules. Starting checkpoint: `9ba8da67`. Independent clinical
and Filipino-language review remains pending. Frozen review packets were not
accessed or modified.

## Declared Scope

`backend/data/chat_ambiguous_reference_integration.json` contains nine
conversations / 60 turns: three related conversation families across English,
Filipino and Taglish inputs, 20 turns per cohort, with explicit reply preference.
These are not nine independent clinical cases or an automatic-language test.

1. Repeated vague questions before symptoms do not seed a complaint. Actual knee
   pain then starts normal detail collection, and a later onset answer completes
   the original summary.
2. A partial body/side reference first uses its one clarification attempt. Vague
   questions preserve that counter through malformed HTTP and cooldown, without
   spending another attempt. A named right knee resolves the reference; later
   onset and post-guidance questions preserve the correct case.
3. An outstanding safety question outranks a vague request during an outage.
   Uncertain warning signs remain an immediate local priority even after cooldown
   expires, current breathing warnings take priority, and reset can reach the API
   again without carrying the old complaint.

The runner accepts the finite `ambiguity` suite in addition to the existing
`general` and `boundaries` suites. It still requires an explicit loopback fixture,
omits credentials, caps requests at 30 per cohort and forbids database/external
HTTP through the fixture. Synthetic clock advancement affects only cooldown;
actual HTTP and production timeouts remain intact. Fixtures, clock, fetch and
test browser globals are restored or shut down after checks.

## Evaluation Checks

The shared strict fixture validators now recognize boolean `assessment`,
`feedback` and `navigation` expectations, a bounded `reference_clarifications`
value, and a nonempty, whitelisted `preserves` list. Unknown names, duplicate or
empty preservation lists, invalid booleans and unsupported counters are rejected.
Missing prior state fails a preservation check. The real runner uses the actual
frontend feedback-context function; it does not submit feedback.

Preservation compares counters, uncertainty and nonempty symptom text without
coercion. Only the existing empty `original_message` representation is normalized:
omitted and `""` mean no symptom text. Null, new text and lost nonempty symptoms
are not treated as equivalent. New negative tests cover these distinctions and
ensure that empty replies cannot pass merely by having no assessment marker.

Two test-authoring corrections occurred before the final run:

- The first mocked run mislabeled an uncertain safety follow-up as API recovery.
  Existing urgent replies correctly bypass HTTP. The three C-family copies now
  label uncertainty and retained urgency as local warning turns; recovery is
  checked after reset. Messages and clinical expectations were unchanged.
- The first real-HTTP run passed 57/60 but flagged three empty-field preservation
  differences: Flask emits `original_message: ""`, while fallback omits it.
  The evaluator now recognizes that existing equivalence without allowing lost
  actual symptoms. Inputs and expected symptoms/urgency remained unchanged.

These were evaluator/fixture corrections, not improved clinical accuracy. No
production symptom parser, response copy, triage threshold, model, training row,
anatomy catalog or deployed conversation state was changed by this task.

## Results

- New real-HTTP suite: 9/9 conversations, 60/60 turns, 20/20 per cohort. Total 45
  chat requests, 36 actual Flask replies and nine injected failures (six 503 and
  three malformed). Six cooldown turns and nine urgent/emergency turns bypass
  HTTP. Nine later recovery turns receive actual Flask replies.
- New frontend unit suite: 14/14, including nine fallback conversations and five
  validator/negative-check/runner groups. Mocked transport is not real HTTP.
- New backend endpoint suite: 10/10, including the nine complete conversations
  through the local Flask test client. Those endpoint tests use healthy responses;
  failure/cooldown behavior is covered separately by the real-HTTP runner.
- Focused backend: 154/154 in 42.206 seconds across ambiguity, general integration,
  reference, boundaries, informal requests, conversation evaluation and fixture
  checks. This is not a new full-backend-suite run.
- All frontend: 1,501/1,501. Build passes, 1,482 modules.
- Unchanged real transport regressions pass: boundary 9/9 conversations / 27/27
  turns; general 9/9 conversations / 87/87 turns. Their inputs are unchanged.
- No browser/UI changes or new visual QA were necessary. No hosted chatbot POST,
  clinic write, account change, schema mutation or provider-setting change was
  made. Existing real/test records and accounts were preserved.

SHA-256:

- Final integration cases: `62278d85ca9555566e164b85e444b61a88da3349ec8eddc23580716b990db20c`.
- Unchanged clarification policy: `3adbbb6b6d441648b2376c5d7c9d7afe6beda417e11060c11e241c31494a756e`.
- Unchanged medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Unchanged anatomy: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.

## Reproduce

From the repository root:

```powershell
rtk npm run test:chat-ambiguous-integration
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_ambiguous_integration.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite ambiguity
rtk proxy node --test "scripts/test-*.mjs"
rtk npm run build
```

Local network permission is required for the real loopback runner. It never
accepts a hosted API URL. The existing general/boundary commands are in
`CHATBOT_AMBIGUOUS_REFERENCE_CHECKS.md`.

## Next

Declare a fresh development paraphrase challenge for multiple body parts and
corrections in conversational English, Filipino and Taglish. Check that each
body's side, intensity and onset stay separate and that unresolved details ask
for clarification rather than being guessed. Keep the frozen independent
clinician holdout separate and do not call development pass rates clinical or
100% bilingual accuracy.
