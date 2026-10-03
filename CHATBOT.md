# OrthoGuide Chatbot

OrthoGuide provides non-diagnostic orthopedic guidance in English and Filipino.
It combines a Flask NLP service with a browser fallback; it is not a Rasa or
generative-LLM chatbot. Clinical validation remains pending.

## Architecture

- `src/pages/Chat.jsx`: consent, language selection, starter prompts, transient
  conversation state, accessible message log, and explicit booking/map actions.
- `src/services/chatEngine.js`: 3.5-second request timeout, 30-second failure
  cooldown, and local conversation fallback. Recognized warnings bypass network
  waiting. Reset invalidates pending responses.
- `backend/app.py`: chat API, conversational orchestration, and guidance.
- `backend/nlp_engine.py`: TF-IDF/logistic-regression model, broad concern
  routing, and warning checks. Disease labels and model confidence are not sent
  as patient-facing conversation state.
- `backend/chat_conversation.py`: context extraction and missing-field questions.
- `backend/data/chat_rules.json`: shared typo aliases, bounded negation rules,
  and warning patterns consumed by Python and JavaScript.
- `backend/data/chat_priority_copy.json`: shared priority wording under versioned review
  for each engine and language, without changing either engine's triage rules.

## Conversation Contract

Both engines accept schema version 1 with `original_message`, `stage`,
`language`, optional `preferred_language`, `affected_body_parts`, `side`,
`severity`, and `duration`. Explicit uncertainty is recorded separately rather
than assumed mild. Legacy `originalMessage`/symptom state is migrated on input.
The backend and browser can continue each other's conversations.

An explicit language-only request repeats the current severity, duration, or
safety question in the requested language. It does not append to the symptom
description, consume a clarification attempt, or manufacture uncertainty.
Emergency checks still run before language handling. Filipino fallback location
questions offer Filipino body-part buttons that continue the same assessment.
Typed language requests also synchronize the visible reply-language selector,
so the UI does not discard that preference before the next reply. The selector
is disabled while a reply is pending to prevent conflicting preference changes.

The bot extracts supplied details before asking for missing ones. Vague
body-part messages receive clarification, corrections update context, and a new
complaint clears unrelated severity/duration details. Guidance retains context
for corrections. Context is bounded; this is not unlimited memory.

Example: `Masakit tuhod ko, 6/10, ilang araw na` identifies knee pain,
moderate reported severity, and a duration of days without asking again for
those details. It does not diagnose the cause of knee pain.

`my legs hurts and its been a week since it happened and its kinda moderate`
also reaches guidance without asking again for supplied details. Week-based
and recurring descriptions retain the legacy `chronic` enum but are displayed
as "A week or longer, or recurring" / "Isang linggo o higit pa, o paulit-ulit".
This is a coarse software duration bucket, not a clinical chronic-pain label.
The fallback now displays duration in the assessment and booking summaries.

The IT expert's scope-redirect feedback is implemented in both engines: the
first unrelated prompt briefly states the orthopedic-only scope, while later
unrelated prompts use a short invitation, such as "Tanungin mo ako tungkol sa
orthopedia, gaya ng masakit na tuhod o napilay na bukong-bukong." Localized
symptom buttons provide a way back into the assessment. A transient boolean
`scope_redirected` prevents repeating the full explanation; a reset or resumed
assessment clears it. Unrelated initial prompts are not saved as symptoms.
After completed guidance, the first unrelated follow-up retains the existing
assessment menu; subsequent follow-ups use the short invitation without losing
the symptom context. Missing-detail and safety questions are unchanged, and
emergency handling still takes precedence. This is UX feedback, not clinician
approval of the medical content.

Messages remain in React state, not persistent chat-history storage. Normal
messages can be sent to the configured backend after consent. Avoid identifiable
patient information in development fixtures or logs.

## Current Evidence

As of September 20, 2026, the researcher-authored development suites report:

- 144/144 unique single-turn routing, scope, warning, severity, and duration
  checks passing.
- 141/141 conversations and 225/225 turns passing in the multi-turn benchmark.
- 160/160 browser fallback tests and 168/168 backend tests passing.

These are regression results, not diagnostic or clinical accuracy. The
model-only baseline performs materially worse than the rule-only and deployed
hybrid paths, so broad routing and warning results must not be attributed to the
disease classifier alone.

Two frozen specialist-review artifacts are ready but remain unlabeled:

- `backend/data/clinician_holdout_review_packet.csv`: 40 conversations and 55
  turns for two independent blinded reviewers.
- `backend/data/chatbot_guidance_review_packet.csv`: 42 English and Filipino
  guidance, safety-question, and escalation items.

On October 3, 2026, the language-switch UX regressions pass alongside all
164 browser chatbot tests and 282 backend tests. The unchanged development
conversation set still passes 141 conversations / 225 turns. A local browser
walkthrough verified Filipino location buttons, repeated language switches
after an unclear answer, and progression to a completed assessment. It also
verified that `English please` selects English and a subsequent `ilang araw na`
still receives English guidance, with Auto selectable again. Screenshots
and DOM checks at 320, 390, and 1280 pixels showed no horizontal page overflow.
The production frontend build passes. These checks do not establish clinical
accuracy, a real screen-reader result, or production deployment verification.

The October 3 priority-copy update replaces the generic Filipino fallback
sentence with severity-specific translations of the existing English advice.
Backend priority text and both engines' emergency-first routing are unchanged.
The current guidance packet is `backend/data/chatbot_guidance_review_packet_v2.csv`:
58 pending rows, including 16 priority messages across both engines and
languages, version `2026-10-03-v2`. The original v1 and blinded holdout remain
byte-for-byte unchanged. Automated checks pass: 167 chat tests, 288 backend
tests, 23 appointment tests, 2 accessibility-source tests, the unchanged
141-conversation / 225-turn benchmark, and the frontend build. Local browser
verification covers the all-in-one message, booking duration, and Filipino
priority responses. Screenshots and DOM checks at 320/390/1280 pixels show no
horizontal page overflow. This is not clinician approval or a deployed smoke test.

Do not report real-world effectiveness until qualified reviewers complete and
adjudicate these packets. See `NLP_EVALUATION.md` for the precise scope and
limitations of each result.

Create the ordered, two-phase handoff without exposing chatbot output during
blinded labeling:

```powershell
python -B backend/prepare_specialist_review.py --output-dir output/specialist-review-2026-10-03-v2
```

The generated coordinator checklist keeps the holdout and content-review phases
separate and records SHA-256 fingerprints for every distributed artifact.

## Verification

From the repository root:

```powershell
npm run test:chat
npm run build
cd backend
.\venv\Scripts\python.exe -B -m unittest discover -p "test_*.py" -q
.\venv\Scripts\python.exe -B nlp_evaluation.py
.\venv\Scripts\python.exe -B evaluate_conversations.py
```

See `NLP_EVALUATION.md` for results, limitations, independently authored test-file
support, and the clinician review needed before real-world accuracy claims.
No passing regression score establishes diagnostic accuracy.
