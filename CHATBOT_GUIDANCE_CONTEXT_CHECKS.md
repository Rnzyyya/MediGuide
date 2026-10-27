# Guidance Context And Follow-Up Actions

Date: 2026-10-27. Researcher-authored software checks, not clinical accuracy.

## Scope

The user asked for improvements after confirming that different severity and
duration inputs can produce the same basic self-care list. This change makes
confirmed context and existing priority advice harder to lose in follow-ups;
it does not manufacture different medical advice just to vary the wording.

- Self-care and activity-avoidance follow-ups now start with the existing
  assessment-priority instruction. Multi-topic replies deduplicate it.
- Confirmed severity and onset category are repeated above the follow-up. The
  labels are the existing English/Filipino labels, not inferred exact dates.
  Uncertain details do not gain a confident summary or a self-care plan.
- A completed, single-region assessment suggests an existing supported question:
  `When should I see a doctor?` for severe or week-or-longer/recurring reports;
  otherwise `What can I do?`. The same policy is localized in Filipino.
  This selects an interface action, not a new urgency or diagnosis rule.
- The booking action stays first. A question is not suggested immediately after
  it has been answered. Existing navigation/reset actions remain available.
- Pending safety screens, urgent/uncertain outcomes, unresolved references,
  multi-region focus and unknown details do not gain the ordinary question.

The shared follow-up copy is version 5. The added question strings already
match the existing bounded follow-up grammar. No new free-form parsing, state
field, endpoint, external AI provider, database migration or record write.

## Tests

The initial fixed Node set had 20 tests: 19 failed and the existing safety-screen
control passed. The 18 severity/onset/language combinations did not offer the
expected contextual question; ordinary duration follow-ups were identical.
The later three guard tests were added after that baseline, not counted in it.

Final focused checks: Node 23/23 and Python 24/24. The matrix covers both
English and Filipino, mild/moderate/severe and recent/few-days/week-or-longer
categories. Each combination checks self-care, avoidance and seek-care replies.
Assertions include exact preserved state/body/side/history, priority-first
ordering, uncertainty, warning precedence, deduplication, HTML escaping and
suppression of the just-answered suggestion. One Python method exercises the
actual Flask chat route with database and external HTTP blocked.

All production Node tests pass 2,317/2,317 after the final suppression fix,
excluding the unpublished Groq prototype. The first broader Python run was
intentionally stopped when the UI check identified the repeated suggestion;
it is not counted as a completed pass. The final broader chatbot/language Python
run passes 1,531/1,531 in 1380.942 seconds, including the new checks. The existing
display-state fingerprint stays
`aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
The final production build passes with 1,508 modules after the action-suppression
edit. Final responsive/fallback browser checks pass as recorded below. All five
preserved-content hashes were checked again after the broader run and match.

```powershell
rtk proxy node --test scripts/test-chat-guidance-context.mjs
# From backend:
rtk proxy ./venv/Scripts/python.exe -B -m unittest test_chat_guidance_context
```

These cases are generated from researcher-selected combinations of existing
categories. They are not independent patient cases, new unseen-language
validation or a measured clinical improvement.

## Local Browser Verification

The loopback Flask transport fixture blocks database and external HTTP access,
rejects credentials and permits no clinic-record operations. The UI uses only
invented symptom messages. These checks are not a forced production outage.

- Healthy Filipino recent-onset assessment offers its supported self-care
  question. The actual button keeps the confirmed Filipino context and existing
  priority advice in the reply, and disappears after that question is answered.
- Severe recent knee symptoms still ask the existing safety question before
  general guidance. After a synthetic negative answer, an ordinary self-care
  question retains the existing high-priority instruction first. An invented
  breathing warning still gives immediate emergency guidance, not ordinary tips.
- A controlled local HTTP503 invokes fallback. The ongoing-symptom report and
  its suggested seek-care question preserve severity/onset and priority; the
  just-answered question disappears. A later healthy reply verifies recovery.
  A clean reset was separately verified before repeating that recovery case.
- Chat fits 1280x720, 390x844, 320x700 and 844x390 without page horizontal overflow.
  History and composer do not overlap in the narrow/landscape measurements.
  PageUp moves history scrollTop 888->560; landscape resize preserves 560 rather
  than jumping to the end. Reset clears user messages and focuses Message input.
- Screenshots in the thread visualization folder:
  `guidance-context-local-english.jpg`, `guidance-context-local-filipino.jpg`,
  `guidance-context-local-severe.jpg`. The first mobile capture was taken before
  resize painting settled and was replaced by the verified settled capture.

No booking, feedback, upload, clinic message, schedule, account or schema action.
No physical-phone/screen-reader, clinical accuracy or exhaustive-language claim.
The final-code browser phase has 12 synthetic UI turns: nine healthy backend
responses, one injected failed request handled by fallback, one cooldown-local
follow-up and one immediate client warning. Fixture counters are chat_requests10,
backend_responses9, injected_failures1, final mode healthy. The recovery phase
includes a retained-context replay and a separate verified-clean-reset replay.
Earlier exploratory checks before the final fixture restart are not counted.
Observed browser warning/error logs are empty. Temporary local tabs were closed,
viewport sizing restored, and both local servers stopped. Deployment verification
is recorded separately below; these are not hosted outage or live clinic checks.

## Deployment Verification

Runtime release `9c92aec232d596d3def68fa680b2749a2cc4d0a2` was committed and
pushed. Two credential-free, no-store public GETs confirm the exact frontend
and healthy backend commit at `https://orthoguide.tech` and
`https://orthoguide-api.onrender.com`. A prior check saw the backend still on
the earlier release; only the subsequent exact-match check counts as complete.
Public release metadata is not cryptographic attestation or clinical evidence.

Live browser spot checks on the matched release use four synthetic turns:

- English: `My right knee hurts 5/10 for two weeks`, then the actual suggested
  `When should I see a doctor?` button. The follow-up repeats Moderate and
  A week or longer, or recurring; existing priority advice is first, and the
  answered suggestion is removed while booking/navigation remain.
- Filipino: clean reset, `Masakit ang kanang tuhod ko 5/10 ngayon lang`, then
  `Ano ang pwede kong gawin?`. The reply repeats Katamtaman and Ngayon o
  kamakailan, puts existing priority before self-care, and removes that question.
- Both replies remain non-diagnostic. Screenshots in the thread visualization
  folder: `guidance-context-live-english.jpg` and
  `guidance-context-live-filipino.jpg`. Observed warning/error logs are empty.
  The temporary verification tab was closed; the user's original tab remains.

These four turns are limited hosted UI checks, not a forced live outage,
authenticated clinic-workflow test or independent clinical validation. No
feedback, booking, upload, clinic message, shift, account, auth or schema write.
Ordinary hosting/rate-limit logs may record synthetic request traffic. Later
evidence-only commits can change frontend metadata without changing the backend
runtime; verify those two identities separately.

## Preserved Medical Content

No edits to the approved CSV, trained model, medical safety rules, priority
messages, region-care catalog or frozen clinician-review packets. SHA-256:

- CSV: `a914934a0628375f0c90fc252110e5df4ec238a6f4cdd22b54d45f75bc97bda6`
- Model: `f3d3fcab49488db141f105a828ec3ef870184040d93df080b82938afaf2ec7f8`
- Safety rules: `e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e`
- Priority copy: `58e13f9119a90cb87280c12714de22b7d3e4536d8f7271faeaa31f6fd1b2b24a`
- Region care: `bccea7398d4efe2dce99bb77248e960457d1ae81f9fa9b16508de9737a46185d`

## Limits And Next Step

The self-care instructions can still be shared across onset categories. This
change does not claim a new clinician-approved severity-by-duration treatment
matrix, change deadlines for seeking care or independently validate the current
triage logic. Earlier limited physician feedback does not automatically approve
these new question choices or their presentation. Independent language and
clinical workflow review remain appropriate.

Next: obtain versioned qualified review of response relevance, escalation and
duration-specific guidance before changing medical recommendations. Keep the
frozen review process and its sequencing unchanged. For the presentation, use
synthetic examples and keep clinic accounts, appointments and messages intact.
