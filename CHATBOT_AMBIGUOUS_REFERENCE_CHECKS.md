# Ambiguous Follow-Up Clarification

Date: 2026-10-22. Implemented, locally verified and deployed; release checks below.
Researcher-authored software evidence, not clinical, diagnostic, automatic
language-detection or independent bilingual accuracy. Frozen review material
was not accessed. Independent clinical and Filipino-language review is pending.

## Fixed Challenge

Before changing runtime behavior, 24 inputs/expectations were fixed in
`backend/data/chat_ambiguous_reference_challenge.json`: eight related patterns
across English, Filipino and Taglish inputs, with explicit output preference.
These are not 24 independent clinical cases. Starting runtime checkpoint:
`1038db05` plus the local doctor-capacity work, which did not alter chat behavior.

Baseline: 9/24 each engine, 3/8 each input group. Only current warnings and
nonmedical/named-medicine controls passed. After implementation: 24/24 each,
8/8 each group. The original inputs and expectations were not edited after
baseline. Eight later guard groups are separate: dedicated totals 32/32 each.

Required checks include a nonempty response, schema, stage, body, severity,
duration, explicit language, urgent/emergency flags and content. Pure requests
must preserve original symptoms, avoid assessment/feedback/booking actions and
not mutate caller state. Mixed facts must exclude the vague question from the
stored symptom description.

## Finite Behavior

Selected whole-clause requests such as `Is this safe?`, `Can I take that?`,
`Pwede ba ito?`, `Pwede ko bang inumin iyan?` and `Safe ba yan?` ask the person
to name the item or describe the activity or symptom they mean. The bot does
not infer that a pronoun means a particular medicine, activity or diagnosis,
even after earlier guidance. This is not general pronoun resolution.

The new shared policy is `backend/data/chat_ambiguous_reference_rules.json`.
Both boundary helpers consume it and reuse the existing conversation routing.
Pure requests preserve pending onset/severity questions, focus/reference budgets
and uncertainty. Mixed actual symptoms pass through the ordinary assessment
path. Current warnings and pending/uncertain safety screens retain priority.
Definitions and quotation tasks retain their existing nonreport handling.
Known medicine requests retain the existing medicine limitation.

Matching is bounded to 2,000 characters and eight clauses. Named activities,
history statements, unknown phrasing, dosage-bearing strings and markup are
not automatically vague requests. There are no new state fields or medical
recommendations. Existing medical copy, rules, anatomy, numeric thresholds,
training rows and model artifacts were not changed or retrained. Existing
limitation copy/prompts/sources retain their fingerprint in the old tests.
New clarification wording still needs independent language review.

## Verification

```powershell
rtk npm run test:chat-ambiguous-references
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_ambiguous_references.py
rtk proxy node --test "scripts/test-*.mjs"
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite boundaries
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only
rtk npm run build
```

Full backend command, from `backend`:
`rtk proxy .\flask_env\Scripts\python.exe -B -m unittest discover`.
Local network permission is needed for loopback fixtures; no hosted records
or accounts are used.

- Dedicated 32/32 each: fixed cases plus bounded grammar, repeated budget
  preservation, pending safety, caregiver/current warnings, quotation/reset,
  resumed onset, educational definitions and API/transport contracts. Backend
  endpoint checks block database/external HTTP. Frontend healthy/unavailable/
  cooldown checks mock fetch and restore temporary globals.
- Full backend 1,140/1,140 in 306.213 seconds, including capacity regressions.
  Expected mocked-provider/schema/retention errors are exercised failure paths.
  Previous display-state fingerprint unchanged:
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
- All frontend 1,487/1,487. Build passes, 1,482 modules.
- Existing real loopback transport suites unchanged: boundary 9/9 conversations,
  27/27 turns (21 requests, 12 Flask replies, nine injected failures); general
  9/9 conversations, 87/87 turns (51 requests, 42 Flask replies, nine failures).
  These are regressions, not an all-case real-HTTP challenge for the new grammar.

Five synthetic browser turns through isolated Flask 5202 / Vite 5201:

1. Filipino right-knee pain 4/10 asks for onset.
2. `Pwede ba ito?` clarifies and retains that onset question.
3. `tatlong araw` resumes the original knee summary.
4. English `Can I take that?` during an injected outage clarifies without a new
   summary or guessed medicine.
5. A current breathing warning overrides clarification locally, without HTTP.

Fixture totals: four chat requests, three actual Flask replies, one injected
failure. No manual browser cooldown claim. Screenshot inspected at the existing
browser viewport; no new responsive-layout claim. Artifact outside Git:
`doctor-capacity/chat-clarification.jpg` under this session's visualizations.
Fixture restored healthy, synthetic conversation reset, temporary tabs closed,
and both helper sessions stopped. Existing user tabs and capacity preview remain.
No production schema, accounts, doctor profiles, schedules or appointments were
changed; no hosted chatbot POST was made.

SHA-256:

- Fixed challenge: `4d6f7c50bdf07eaba603b857b451f588a6015730fe72dc83fb69c7de5632e76d`.
- New policy: `3adbbb6b6d441648b2376c5d7c9d7afe6beda417e11060c11e241c31494a756e`.
- Unchanged medical rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`.

## Rollout / Next

User authorized rollout and signed in manually. Production capacity migration is
now applied and the actual local preflight validators accept read-only dashboard
metadata for all 15 required tables, indexes, receipts and triggers. Nine separate
preservation/default/bounds/search-path checks pass; see
`DOCTOR_DAILY_CAPACITY.md`. No account, appointment or message was deleted or
reassigned, and no hosted chat request was made.

Implementation `84fe054cff08f9e4a776bde4558db57ab3feadf3` is pushed. The first public
two-GET release verifier accepted frontend/current API health but rejected the
older backend identity. After a bounded 60-second wait, the second verified both
exact implementation identities and API `status: ok`. Two additional read-only
doctor/schedule GETs verified the capacity response fields. This is release
identity/current health and finite public booking metadata, not hosted chatbot
behavior, permanent uptime or clinical validation. No hosted chatbot POST, live
test appointment, manager edit or account change was performed. A later docs-only
checkpoint may advance frontend metadata while Render keeps this runtime SHA.
Preserve all test accounts and records.

The subsequent multi-turn real-HTTP challenge is complete; see
`CHATBOT_AMBIGUOUS_INTEGRATION_CHECKS.md` for 60-turn results, finite scope and
test-authoring corrections. Next: fresh multi-body/correction paraphrases. Keep
development pass rates separate from independent clinical validation.
