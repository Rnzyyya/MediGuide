# Polite Short Pain-Score Answers

Date: 2026-10-24. Base checkout: `207e14b25f9e24afbc04ffec82a128371d5defb1`,
with the preceding local scope-transport work preserved. Researcher-authored
software tests, not independent clinical, diagnostic or language accuracy.

## Change

Both original chatbot engines now recognize a bounded whole-answer score while
the conversation is at `ASK_SEVERITY`. Examples: `2 po`, `lima po`, `five please`,
`opo 7` and `please two`. The shared policy in
`backend/data/chat_short_score.json` contains the existing English/Filipino
zero-through-ten word map plus a finite grammar. Optional `po`, `opo` or `please`
can surround the single number/word, with terminal periods/exclamation marks.
Input is case-insensitive, at most 80 characters and must match the whole answer.

The result is passed to the existing score-to-severity rules as an explicit
`n/10`; clinical thresholds and medical wording are unchanged. Zero is retained
as a valid score, not treated as missing or proof that a concern has resolved.
Ordinary explicit scores such as `4/10 po` continue through the existing parser.

The same helper is used for supported mixed fact/follow-up questions, so
`two po; what can I do?` records the score but still asks for missing onset.
It does not add arbitrary question understanding or free-form number extraction.
Warnings and safety screens retain their earlier routing priority.

## Bounds And Guards

- No bare-score conversion outside the pending severity question. A polite
  number cannot overwrite an existing score while asking onset or after guidance.
- Whole-answer guards reject covered ages, doses, duration statements, negation,
  questions, competing numbers, decimals, signs, percentages and out-of-range
  values. This is not a claim that every existing explicit-score grammar rejects
  every possible age/dose phrase; the new short-answer path does no such extraction.
- Only the finite existing number words are accepted. Unknown tokens and inherited
  JavaScript object properties are not scores. No fuzzy number matching.
- Side, body part, known onset, reply preference and bounded clarification remain
  intact. A valid answer clears the pending severity clarification/uncertainty.
- Tests cover zero through ten, all existing English/Filipino number words,
  invalid input types, the length bound, supported mixed follow-up facts, current
  warnings, safety screens and failed-HTTP/cooldown/recovery behavior.

Unlisted polite particles, approximate/ranged answers and arbitrary sentence
forms can still require clarification. These have not been validated as a new
capability. The dataset/model/anatomy and frozen review packets are unchanged.

## Fixed Development Challenge

The 24 cases in `backend/data/chat_short_score_challenge.json` were saved and run
on both engines before runtime edits. Original messages and expectations remain
unchanged. There are eight related groups across English, Filipino and Taglish
input cohorts with explicit reply preferences, not 24 independent clinical cases
or an automatic-language test. Six are existing bare/explicit-score controls.

- Before: 6/24 per engine, 2/8 in each input cohort.
- After: 24/24 per engine, 8/8 in each input cohort.
- Seven later guard groups are separate from the fixed challenge. Node adds one
  mocked HTTP recovery check; Python adds one Flask test-client check that replays
  the 24 cases with setup, 48 endpoint requests. Dedicated suites: 32/32 each.
- The endpoint check initially hit the shared test-process rate limit. Independent
  synthetic dialogues now reset only that test-process budget per case. The live
  rate limiter and its configuration were not changed. The early recovery mock
  also lacked the required emergency boolean; its response fixture was corrected.
  Neither correction changed the fixed challenge or weakened the response contract.

## Verification

- All Node tests: 1,637/1,637 with loopback access for synthetic fixtures.
- Final backend chatbot-only regression: 877/877 in 276.015 seconds. An earlier
  full chatbot run had only the synthetic endpoint-budget failure described above;
  the corrected full run was repeated, not inferred from the focused result.
  Existing display-state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- Production build: success, 1,485 modules.
- Existing actual local Flask/Node suites: general 87/87, boundary 27/27,
  ambiguity 60/60 and scope 72/72 transport turns, with unchanged fixture hashes.
- Local browser: nine invented turns, default viewport. Actual Flask accepts
  `2 po` after Filipino wrist pain, asks onset and produces the existing mild/
  recent summary. An independent restarted concern rejects `2 mg po`, accepts
  `five po` during an injected outage, completes moderate/recent guidance during
  cooldown, then bypasses HTTP for a current emergency. Seven chat requests:
  six actual Flask replies and one injected failure; two local bypass turns.
  No warning/error console logs. Fixture restored healthy; temporary tabs and
  both preview helpers closed. Screenshot inspected and saved in thread artifacts.

No hosted chatbot POST, Groq request, key use, clinic/account/schema/authentication
setting change or deployment. No new full-backend or clinical-validation claim.
The independent clinician/Filipino review process remains pending.

SHA-256 (exact bytes):

- Fixed challenge: `1b7d9ec487577e31a964212bdd8a1f73baed022470758a253360b694dbe99b74`.
- New short-answer policy: `336dd14c5026b2aa3ebd23b1e7a7f5f674f5c3d48fc71205e478502978f27863`.
- Existing medical rules, unchanged: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.
- Anatomy, unchanged: `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb`.
- Both approved-CSV copies, unchanged: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`.

## Reproduce

From repository root, PowerShell:

```powershell
rtk npm run test:chat-short-score
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_short_score.py
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite scope
rtk npm run build
```

## Next

The approximate/conflicting-score follow-up below is now implemented; see
`CHATBOT_SCORE_AMBIGUITY_CHECKS.md` for the separately fixed set and exact limits.

Use a separately fixed challenge for approximate or conflicting pain-score
answers, including Filipino/Taglish forms. Prefer concise bounded clarification
over silently choosing one score or mapping an ambiguous range to a category.
Keep independent clinical/Filipino review separate from development scores;
the Groq lab remains synthetic-only and outside production chat.
