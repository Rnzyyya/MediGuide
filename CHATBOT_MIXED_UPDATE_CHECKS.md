# Mixed Follow-Up And Sequential History Checks

Date: 2026-10-26. Local development evidence, not clinical or independent
English/Filipino accuracy.

## Implemented Scope

Within an ongoing single-body assessment, selected updates can now replace one
detail with a newly affirmed value while leaving the other unknown:

```text
Actually my right wrist hurts around 6/10 for one week
Actually my right wrist hurts 6/10 for two days or maybe two weeks
Actually my pain is around 6/10 and it started one week ago
```

The first and third ask intensity but retain the newly supplied week, rather
than the earlier days. The second retains 6/10 and asks onset, rather than
inferring a definite duration from the alternatives. The new known detail stays
available through a language request, clarification, explicit unknown answer
and subsequent correction. No general generative understanding is claimed.

The existing follow-up helpers reuse the initial score/onset grammars and the
existing temporal atom vocabulary. A finite trailing onset or recognized onset
connector can separate the two fields; recognized uncertain score wording
cannot become a clear score. An uncertain onset candidate must contain exactly
one clear score reference before being treated as a mixed update. Candidate
facts still require the same single specific orthopedic body part, no separate
detail scopes and existing raw/pending safety priority.

Shared follow-up policy v2 also permits a bounded history collapse: the first
clause must not contain conflicting details, and every later clause must be a
whole recognized standalone score or onset answer. At most six period-separated
clauses are allowed within the unchanged 480-character history bound. Retain
only the last independently confirmed score/onset, then remove the invalidated
field. A numeric scale answer can be normalized to its explicit `/10` form;
no category is converted into an invented numerical score. Arbitrary complaint
clauses, uncertain answer clauses, multiple sides and over-limit histories do
not receive this collapse. Message bound stays 320 characters. Ordinary clear
updates retain their existing behavior; normalization is only used when an
eligible uncertainty correction is accepted.

Existing clear whole corrections remain ahead of uncertain-suffix parsing.
Affirmed symptoms, side and the saved second-area report are preserved. A prior
negative safety screen is not reused after an accepted changed assessment;
later severe/recent confirmation still invokes the existing safety question.
No new medical wording/rules/thresholds, anatomy, model/training, state schema
or approved CSV change. No new chatbot provider or production AI integration.

## Fixed Baseline

`backend/data/chat_mixed_update_challenge.json` was saved and hashed before
runtime edits. Original messages, expectations and bytes remain unchanged.
Twenty-four related right-wrist dialogues represent eight families across
English, Filipino and Taglish with explicit language preferences: 87 turns per
engine, 29 per input cohort. Families A-D cover full and contextual mixed
updates, E-F sequential score/onset history including retained stiffness, G
both unknown after successive clear answers, and H clear-answer controls.

Before the fix, only 3/24 complete-conversation assertions passed in each
engine, all H controls. Each failing conversation stopped at its first failed
turn; this is not a baseline score for all 87 individual turns. After the fix,
24/24 conversations and all 87 turns pass in each engine. This measures strict
state/routing/history compatibility, not medical or independent language
accuracy, unseen-patient performance, or every orthopedic region.

The existing follow-up contract is reused with this fixture's own fixed family
expectations, without mutating module-global expectations. Original validator
defaults remain 84 turns/four family turns; the new explicit validator uses
87/six. Its known-onset preservation check is applied only when onset is
expected known; forbidden onset inference/history checks still apply when
unknown. Earlier fixed fixture bytes and expectations remain unchanged.

## Verification

- Dedicated Node command: 63/63, consisting of 30 new direct/guard tests,
  26 older shared transport tests and seven new transport checks. This adds
  37 tests, not 63 independent clinical cases.
- Focused backend: 31/31 in 65.971 seconds, including 87 Flask test-client turns
  with database and external HTTP forbidden.
- Full backend chatbot-only suite: 1,339/1,339 in 850.596 seconds, not the entire
  backend or a clinical score. Display-state fingerprint remains unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- All Node: 2,151/2,151. Build: 1,502 modules. Whitespace checks pass.
  No UI layout change is intended.
- Extra guards cover finite standalone history, unsupported/uncertain history,
  raw warning interruption, later severe/recent screening, negative-screen
  invalidation, language/retry/unknown behavior, queued second-area isolation,
  malformed expectations and stale known/guessed unknown field mutations.
- New real loopback suite: 24/24 conversations, 87/87 main turns plus three
  separate warning-bypass checks. Totals: 81 requests, 66 actual Flask replies,
  fifteen injected failures (nine unavailable/six malformed), six cooldown
  bypasses and nine recovery transitions. Each fresh cohort has eight dialogues,
  29 turns and 27 requests, below the existing 30-request fixture cap. API
  mutation checks fail on guessed fields or stale onset history. Exact suite
  selectors/counts, deadlines and old replay plans stay strict and unchanged.
- All fourteen real local HTTP suites pass: general 87, boundaries 27,
  ambiguity 60, scope 72, scores 96, durations 108, initial-durations 108,
  area-reports 30, partial-reports 90, internal-durations 36,
  unpunctuated-durations 36, initial-uncertainty 66, followup-uncertainty 84 and
  mixed-updates 87. Total 987 main compatibility turns plus 21 separate warning
  checks. New complete report:
  `output/chat-transport/mixed-updates-59086c1f0ff4437096660f6c8ff36d6c.json`.
- Browser QA with synthetic local Flask confirms known mild/days -> uncertain
  score/new week -> intensity question -> Filipino switch -> `3/10` -> mild/
  week-or-longer summary. Then a clear `6/10` with uncertain onset asks onset;
  `dalawang araw` completes moderate/days without losing the new score. No
  browser warnings/errors. Screenshots in this thread's visualization folder:
  `mixed-update-known-onset.png`, `mixed-update-onset-question.png` and
  `mixed-update-final-summary.png`. Temporary tab and both QA servers closed.

Local only, not deployed. No live accounts, records, schema/auth changes,
external AI calls/credentials, Groq changes, frozen-review access or manuscript
snapshot refresh. The earlier limited user-reported physician feedback does not
approve these later interpretation changes; future versioned review remains
separate.

## Remaining Gaps And Next Task

Historical note: the selected explicit, detail-bearing new-location examples
below are now covered by `CHATBOT_CONCERN_TRANSITION_CHECKS.md`, with a separate
fixed baseline. Implicit/no-symptom references and addition-vs-replacement remain
excluded; the new gate does not redefine bare correction/concern contracts.

This path deliberately does not merge a newly mentioned different body region
or contradictory side into the old complaint. Its rejection is not proof of
an ideal response by the older downstream path. Separate browser-engine probes
after the right-wrist mild/days seed still produce definite guidance for:

```text
Actually my left wrist hurts around 6/10 for one week
My left knee hurts around 6/10 for one week
My left knee hurts 6/10 for two days or maybe two weeks
```

These three probes still contain an unconfirmed field and are excluded from
positive results above. Arbitrary temporal prose, additional episodes, long
histories or automatic language detection are not validated by this fixture.

Next: baseline and fix safe transitions to a different body part or side,
reapplying missing/uncertain-detail parsing without carrying obsolete answers
or bypassing retained warning/safety outcomes. Keep all current fixed cases.

## Reproduction And Hashes

```powershell
rtk npm run test:chat-mixed-updates
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_mixed_updates.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite mixed-updates
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

Loopback permission is needed for local HTTP tests, not production credentials.
For filtered PowerShell output, capture and return the child exit code.

```text
new fixed primary  133144e4e1c43cbe751f4784e4629ab9401216ad3aa63370c705867be5109607
follow-up policy 2 db2f8f0cd3e97d6aa4fe6ddc4b44a58c9c1dcae1adbfe92ba75c91d2aa167e6a
old primary       e272657f8f4f6b0de34e5bbbd7ffd6c09e5a4f46bd6cd2ea118d54a14ebff2f4
onset policy      ed6c1bf49827784ee345e038fe13fc8e7216f40d2ed59b0f0e9d688ac2a0c359
medical rules     e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
approved CSV      a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6
```
