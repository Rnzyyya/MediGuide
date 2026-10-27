# OrthoGuide Chatbot

The 2026-10-27 guidance-context improvement keeps existing priority advice
first in self-care/activity follow-ups, repeats confirmed severity/onset labels
and offers a relevant supported question without immediately reoffering it after
an answer. It changes presentation/actions, not medical recommendations, urgency
thresholds or the approved dataset/model. Current validation and release status:
`CHATBOT_GUIDANCE_CONTEXT_CHECKS.md`. Do not treat this as duration-specific
clinical guidance or a newly measured accuracy improvement.
The runtime release `9c92aec232d596d3def68fa680b2749a2cc4d0a2` is deployed:
exact frontend/backend identities match and four live synthetic EN/FIL turns
verify the follow-up behavior. Later documentation commits may advance only
the frontend identity. No clinic record or authentication changes were made.

OrthoGuide provides non-diagnostic orthopedic guidance in English and Filipino.
It combines a Flask NLP service with a browser fallback; it is not a Rasa or
generative-LLM chatbot in production. System-wide clinical validation remains
pending. The user reports that an orthopedic doctor reviewed a limited sample
of actual English and Filipino replies and found them accurate. This preliminary
feedback has no supplied case count or written ratings; it is not a measured
100% score, independent blinded validation, or approval of later changes.

A separate Groq prototype remains an unpublished local experiment. Its code,
keys, lab and tests are excluded from this presentation release; it is not
imported by the website or exposed as a production route. Live replies continue
to use the existing approved dataset, NLP/rules and browser fallback.

The 2026-10-27 presentation release publishes the accumulated validated fixes
and adds conservative clarification after selected multi-symptom old histories.
No symptom, score or onset is silently transferred to another region. Existing
reference prompts, finite retries, language and safety checks are reused; no
new medical/dataset/model/API/database changes. New fixed 12 related dialogues /
36 turns pass in both engines, versus 0/12 complete baseline passes. Release
Node 2,270/2,270 excludes the unpublished prototype tests. Full chatbot-only
Python 1,450/1,450, unchanged display fingerprint; 17 local HTTP suites and
local browser checks pass. Deployment checks are recorded in `PRESENTATION_RELEASE.md`.
The approved runtime release `d6875e1a964c453671361ab34100185c10705869` is live;
both components matched its metadata, hosted 6-case/15-turn smoke and seven
synthetic UI turns pass. This is not clinical accuracy or forced hosted-fallback
validation. Updated 2026-10-27: the live booking page now has clinic-confirmed
Mannuel Alican shifts on October 28 and 31, 16:00-23:00 Manila time. Preferred
time uses manual minute entry with the existing 22:30 final-start cutoff and
daily limit of 30. Later booking/UI releases did not change the chatbot logic.
The final live rehearsal passed 12 synthetic UI turns and a no-submission
reviewed-summary booking handoff; this is a bounded behavior check, not clinical
accuracy. Keep the medical feature set frozen for the presentation. Earlier
evidence below remains historical. See `PRESENTATION_RELEASE.md` for scope.

The latest 2026-10-26 task adds six anchored short moved/additional pain forms
to the shared location policy (v2), including `It moved to my left knee` and
`Masakit din ang kaliwang tuhod ko`. Explicit moved/both confirmation, fresh
unknown fields and independent reports are reused. Full body phrases consume
Filipino `ko` correctly; no invented score/onset or new medical/CSV/model rules.
The new fixed 24 related EN/FIL/Taglish dialogues / 117 turns improve from six
complete baseline passes to 24/24 in both engines, unchanged primary bytes.
Dedicated Node 84/84 includes 47 older shared checks; 37 tests added. Focused
Python 31/31, all Node 2,263/2,263, build and seventeen real local HTTP suites
pass (1,287 main turns + 30 separate warnings). Full chatbot-only Python
1,433/1,433 with unchanged display-state fingerprint. Browser verifies short
English moved and Filipino additional-pain flows, new score/onset collection
and the independent saved wrist. Evidence: `CHATBOT_BARE_LOCATION_CHECKS.md`. Local only,
not deployed or clinical accuracy. Next: location/additional-pain clarification
after a multi-symptom previous report; separate probes still expose that gap.

The earlier 2026-10-26 task clarifies selected implicit moved-location and
additional-pain cues: `Pain moved` starts fresh; `Both areas hurt` preserves
independent old/new reports. Unconfirmed details stay outside affirmed history;
ambiguous mode replies have a bounded retry. Language-only requests preserve
the question. Raw/candidate/retained safety precedes attribution. Shared finite
grammar, optional version-1 state metadata, no medical/CSV/model edits. The
fixed 24 related EN/FIL/Taglish dialogues / 102 turns improve from only three
complete clear controls to 24/24 in both engines, unchanged primary bytes.
Node dedicated 78/78 (38 added tests), focused backend 32/32, all Node 2,226/2,226,
build and sixteen real local HTTP suites pass (1,170 main turns + 27 separate
warnings). Full chatbot-only Python 1,402/1,402 with unchanged display-state
fingerprint; browser confirms moved/both paths, Filipino switching and the
separate saved wrist report. Evidence: `CHATBOT_LOCATION_REFERENCE_CHECKS.md`.
Local only, not deployed or clinical
accuracy. Next: short bare moved/additional phrases without supplied details;
separate probes remain outside these positive results.

The earlier 2026-10-26 task reuses fresh intake for bounded explicit reports with
assessment details at a new body part/opposite named side. Old answers, symptoms
and retry/unknown state are not inherited; safety and old bare/correction routes
retain their contracts. A finite ago/na suffix also fixes Filipino fresh-score
onset parsing. No new medical wording/rules, anatomy, model or approved CSV edits.
Fixed 24 related dialogues / 81 turns improve from three complete clear controls
to 24/24 in both engines. All Node 2,188/2,188, build and fifteen local HTTP
suites pass (1,068 main turns). Focused backend 31/31; full chatbot-only backend
1,370/1,370 with unchanged display-state fingerprint. Browser verifies body/side
changes and a Filipino switch. Local only,
not deployed or clinical accuracy. See `CHATBOT_CONCERN_TRANSITION_CHECKS.md`.
Next: implicit location references and additional-versus-replacement concerns;
separate probes still expose attribution/uncertainty gaps outside these results.

The earlier 2026-10-26 task preserves a newly clear detail alongside an uncertain
one in selected ongoing updates. It also collapses bounded, recognized standalone
answer history before invalidation, retaining the latest independently confirmed
value. Existing clear whole corrections, body/scope gates and safety priority
remain. No new medical wording/rules, anatomy, model or approved CSV changes.
Fixed 24 related dialogues / 87 turns pass in both engines; only three clear
controls passed baseline complete-conversation assertions. All Node 2,151/2,151,
build and fourteen local HTTP suites pass (987 main turns). Focused backend
31/31; full chatbot-only backend 1,339/1,339 with unchanged display-state
fingerprint. Browser confirms both mixed directions
through a Filipino switch. Local only, not deployed or clinical accuracy. See
`CHATBOT_MIXED_UPDATE_CHECKS.md`. Next: safe new-body/side transitions; separate
probes still expose uncertain-detail guessing there, outside these results.

The earlier 2026-10-26 task handles selected score/onset uncertainty introduced
after an assessment has started. It removes invalidated values from history,
retains other affirmed facts and asks only missing details. No new medical
wording/rules, vocabulary, state schema, model or approved CSV changes. Fixed
24 related dialogues / 84 turns pass in both engines; baseline correction-entry
checks passed only the three clear controls. All Node 2,114/2,114, build and
thirteen local HTTP suites pass (900 main turns). Browser verifies separate
questions through a Filipino switch. Full chatbot-only backend 1,308/1,308
with unchanged display-state fingerprint. Local only, not deployed or clinical
accuracy. See
`CHATBOT_FOLLOWUP_UNCERTAINTY_CHECKS.md`. Next: mixed clear-plus-uncertain updates
and competing sequential history values; separate probes still expose those
out-of-scope gaps.

The earlier 2026-10-26 task composes bounded intake parsers when both score and
onset are uncertain. It keeps only affirmed complaint facts and asks intensity
then onset, without turning the other unknown into a default. No new state
schema, medical copy/thresholds, vocabulary, model or approved CSV changes.
Fixed 24 related cases / 66 turns improve from six passing controls to 24/24 in
both engines. Node 2,076/2,076, full chatbot-only backend 1,277/1,277, build and
twelve local HTTP suites pass (816 main turns). Browser confirms both details
are clarified separately through a Filipino switch. Local only, not deployed;
see `CHATBOT_INITIAL_UNCERTAINTY_CHECKS.md` for bounds and review caveats. This is
not clinical accuracy. Next: uncertainty introduced later in an ongoing
assessment; separate probes still expose that out-of-scope gap.

The earlier 2026-10-26 task extends fresh single-concern onset parsing to selected
punctuation-free alternatives, denials and corrections, using the existing
temporal vocabulary and bounded, whole-word spans. Unknown onset asks a question;
supported corrections retain only affirmed wording. Competing onsets, recognized
score conflicts and multi-area/safety routes remain guarded. Fixed 24 cases / 36
turns improve from 3/24 estimate controls to 24/24 in each engine, not clinical
accuracy. Node 2,038/2,038, full chatbot-only backend 1,246/1,246, build and all
eleven local HTTP suites pass (750 main turns). Browser confirms clarification
and Filipino correction. Local only, not deployed; see
`CHATBOT_UNPUNCTUATED_DURATION_CHECKS.md` for finite scope and review caveats.
Next: baseline simultaneous score-plus-duration uncertainty; separate probes
still expose onset guessing there, excluded from these positive results.

The earlier 2026-10-26 task recognizes selected uncertain/denied/corrected onset
clauses before, inside or after a fresh single-body complaint, including a
following score. It uses at most five comma/semicolon-delimited clauses and the
unchanged duration-reply grammar. Uncertain onset asks a question; supported
corrections retain only affirmed wording. Raw warnings, safety, multi-area focus
and score-conflict guards remain ahead of routine guidance. Fixed 24 cases / 36
turns improve from 3/24 to 24/24 in each engine; this strict development metric
includes rejected-history hygiene, not clinical accuracy. Dedicated Node 38/38,
backend 31/31, full chatbot-only backend 1,214/1,214, all Node 2,000/2,000, build
and all ten local HTTP suites pass.
Browser verifies clarification then a clear Filipino answer. Local only, not
deployed. See `CHATBOT_INTERNAL_DURATION_CHECKS.md` for limits/review caveats.
Next: baseline punctuation-free internal-duration wording before expanding it.

The earlier 2026-10-26 task extends finite independent pain/stiffness reports to
omit score, onset or both. Each area retains only its own facts and existing
questions ask only for missing details; the second starts from its own report,
not the first assessment. Warnings and pending safety retain priority. Eighteen
fixed related cases / 90 turns pass in each engine and the new real local HTTP
suite, including fallback/recovery, plus separate guards. All Node 1,962/1,962,
dedicated backend 24/24, final chatbot-only backend 1,182/1,182 and build pass;
browser confirms independent hand/toe
details through a Filipino switch. This is local development evidence, not
clinical accuracy or a deployment. See `CHATBOT_PARTIAL_REPORT_CHECKS.md` for
limits, baseline, hashes and review caveats. Next: fixed/baselined natural
sentence-internal uncertain/corrected durations, without guessing onset.

The earlier 2026-10-26 task hardens synthetic test diagnostics, not chatbot logic.
Reproduced PowerShell false exit 1 from stderr/output-filtering loops despite
passing native results; correct commands capture/return native status explicitly.
The older alert remains incompletely evidenced, but normal repeated cases pass.
Unique complete cohort reports and safe request/body/service timing now distinguish
timeouts, HTTP errors, invalid payloads and semantic mismatches. Deliberately
delaying one healthy reply confirms a real deadline failure is retained without
changing the production 3.5-second timeout. All Node 1,931/1,931, 85 focused
backend checks, eight local suites (588 main turns) and build pass. No clinical
accuracy/runtime/production change. See `CHATBOT_TRANSPORT_DIAGNOSTICS.md`.
Next: fixed incomplete two-area cases, then collect only missing per-area facts.

The earlier 2026-10-25 task preserves selected independent two-area pain/stiffness
reports with their own sides, scores and onsets. Users select an area without
repeating supplied details; the second starts from its own report, not the first
assessment. At that revision both reports required scores 1-6/10 and onsets in
different supported limb groups; optional missing details are covered by the
later change above. More severe/complex/unclear descriptions retain older paths,
not new combined guidance.
`area_reports` is bounded/revalidated conversation context, not two assessments
or newly persisted medical data. Warnings and pending safety still take priority.
Fixed nine related cases: selected-report baseline 0/9 to 9/9 in each engine,
27 main replay turns each; original fixture unchanged. Dedicated Node 19/19,
backend 18/18, all Node 1,923/1,923 and build pass. Real synthetic HTTP 30/30 main
turns plus three warning checks, with outage/malformed/cooldown/recovery paths.
See `CHATBOT_AREA_REPORT_CHECKS.md` for exact scope, final backend evidence,
privacy and hashes. Local only; new wording requires review. Next: investigate
one intermittent older transport result (all suites passed the complete rerun),
then fixed missing-detail two-area conversations before widening this grammar.

The earlier 2026-10-25 user-prioritized task adds a bounded two-area shared-pain
flow. `My hand and finger on feet hurts` asks for hand/toes confirmation, then
lets the user choose an area. Each area is assessed separately; the second never
inherits the first area's details or safety clearance. Complex/more-than-two/
same-group reports are not automatically split. New bilingual conversation copy
requires review; existing medical rules/anatomy/approved CSV stay unchanged.
Nine fixed related cases cover 66 sequential turns per engine, with separate
guards for warnings, safety, invalid state, reset, language and mock recovery.
See `CHATBOT_MULTI_AREA_CHECKS.md` for test totals, validation order, precise
limits and hashes. Local only, not clinical accuracy or a deployment. Next:
fixed natural two-area/detail and real transport challenges before expanding.

The earlier 2026-10-25 initial-duration transport task adds nine fixed conversations
/ 108 turns combining fresh intake, correction, missing intensity, language
switches, bounded uncertainty, warning retention, resets and real local API
recovery. Fixture messages/expectations/hash stayed unchanged. Real HTTP passes
36/36 turns per cohort: 75 requests, 51 Flask replies, 24 injected failures,
18 cooldown bypasses, 15 warning/safety bypasses and 39 recoveries. No runtime or
medical-rule changes. Dedicated Node 17/17; thirteen backend tests included in
final integration subset 72/72, all Node 1,886/1,886, six older real local HTTP
suites and build pass. Not a new full-backend total, clinical-accuracy gain,
browser/UI check or deployment. See `CHATBOT_INITIAL_DURATION_INTEGRATION_CHECKS.md`.
Next: a separate fixed sentence-internal duration challenge with trailing
symptom/score details, before widening parsing.

The earlier 2026-10-25 initial-duration task reuses the pending-duration grammar
for selected fresh all-in-one suffixes, retaining known body/side/intensity and
only affirmed onset. Fresh one-specific-body gating, 320-character total bound,
existing score-clause guard, warning/safety/focus priority and clarification
budget remain. No new medical copy/thresholds or dataset/model changes. Fixed
24-case challenge: strict state/routing/history 3/24 to 24/24 in each engine;
three estimate controls pass throughout, 36 full-dialogue turns, original
inputs/expectations/hash unchanged. Eight later guard groups separate. Dedicated
33/33 each, all Node 1,869/1,869, full backend chatbot-only 1,101/1,101,
unchanged display-state fingerprint, six older real local HTTP suites and build
1,495 modules pass. Five synthetic browser turns verify actual Flask, outage/
cooldown correction and warning bypass. No hosted deployment or clinical-
accuracy claim. See `CHATBOT_INITIAL_DURATION_CHECKS.md`. Next: combine initial
duration forms and later corrections in fixed real local HTTP recovery dialogues,
completed above.

The earlier 2026-10-25 duration transport task adds nine fixed conversations /
108 turns combining pending-duration uncertainty, denial/correction, bounded
attempts, language changes, preserved details/history, warnings, resets and real
local API failure/recovery. Actual HTTP passes 36/36 turns per cohort: 78 requests,
54 actual Flask responses, 24 injected failures, 15 cooldown bypasses, 15 local
warning/safety bypasses and 36 recoveries. The test contract now explicitly checks
duration counters/uncertainty and rejects malformed values. No chatbot runtime,
medical rule or grammar changes. Dedicated Node 17/17; thirteen backend checks
included in final integration subset 59/59, all Node 1,836/1,836, five older real
local suites and build pass. Not a new full-backend total, clinical-accuracy gain,
browser/UI check or deployment. See `CHATBOT_DURATION_INTEGRATION_CHECKS.md`.
Next: a separate fixed initial/all-in-one duration ambiguity challenge, measuring
current full-dialogue behavior before parsing changes, now completed above.

The earlier 2026-10-25 duration task clarifies selected uncertain/denied temporal
answers and collects only affirmed corrections at `ASK_DURATION`. Shared finite
grammar, whole answer, 160-character bound; existing duration categories/copy,
clarification budget, known details and warning/safety/focus priority remain.
Single estimates and same-category alternatives retain their wording without
inventing exact onset. Fixed-before-runtime 24-case challenge, eight related
groups/three input cohorts with explicit preferences: strict state/routing/context
6/24 to 24/24 each, 60 dialogue turns. History hygiene is part of this strict
score, not an independent clinical accuracy gain. Dedicated tests 33/33 each,
all Node 1,819/1,819, backend chatbot-only 1,055/1,055, five older real local
HTTP suites and build pass. Existing display-state fingerprint unchanged. Six
synthetic browser turns verify actual Flask, outage/cooldown fallback and warning
bypass. No deployment, provider use or medical/dataset/anatomy changes. See
`CHATBOT_DURATION_REPLY_CHECKS.md`. Next: fixed multi-turn duration conversations
through real local HTTP and recovery, completed above. Formal independent review
remains open.

The earlier 2026-10-25 score transport task adds nine related conversations / 96 turns
combining initial/inline/pending score forms, language changes, bounded uncertainty,
corrections, warnings, resets and actual local API recovery. Real HTTP passes
32/32 turns per cohort: 63 requests, 42 actual Flask replies, 21 injected failures,
21 cooldown turns, 12 warning/safety bypasses and 27 recoveries. Test assertions
now explicitly check clarification counters, uncertainty and collected-history
content. Dedicated Node 17/17, new backend checks included in the 46/46 integration
subset, all Node 1,786/1,786, four older real local suites and build pass. No new
runtime/medical-rule changes, live deployment or clinical-accuracy claim. See
`CHATBOT_SCORE_INTEGRATION_CHECKS.md`. Next: a separate full-dialogue challenge
for uncertain/contradictory duration answers, now completed above. Independent
review stays pending.

The earlier 2026-10-24 inline-score task extends the existing initial-message
parser to selected uncertain/denied scores before a finite trailing onset,
including `My right wrist hurts around 5/10 today`. It retains body/side/onset,
clarifies uncertainty or stores only an affirmed correction, while keeping
warnings, scope and bounded clarification first. Fresh single-concern gating
and 320-character limit remain; no new medical wording/thresholds. Fixed
24-case challenge, eight related groups/three input cohorts with explicit reply
preferences: strict 6/24 to 24/24 per engine; state/category alone 9/24 to 24/24.
Six controls passed throughout. Dedicated 33/33 each; all Node 1,769/1,769,
backend chatbot-only 1,009/1,009, build and old actual local transport suites
pass. Five synthetic browser turns verify actual Flask and outage fallback,
retained onset, clear-score completion and current warning. No live deployment
or clinical-accuracy claim. See `CHATBOT_INLINE_SCORE_CHECKS.md`. Its combined
score failure/recovery task is completed above. Independent clinical/Filipino
review stays pending.

The earlier 2026-10-24 initial-score task preserves clear body/side/onset in
selected fresh all-in-one complaints without accepting an uncertain score.
Finite whole suffixes separated by selected punctuation/conjunctions, maximum
320 characters, no prior complaint, exactly one affirmed specific body concern
and no existing severity in its preceding facts. Supported corrections retain
only the affirmed score; warnings/safety/focus remain first. Existing wording
and thresholds unchanged. Fixed challenge: 24 cases/eight related groups/three
input cohorts with explicit reply preferences, strict 6/24 to 24/24 per engine;
state/category alone 9/24 to 24/24. Dedicated 33/33 each, all Node 1,736/1,736,
backend chatbot-only 976/976, build and all four old real local transport suites
pass. Five synthetic browser turns verify Flask and fallback during an outage,
clear-score completion and warning priority. No live deployment or clinical-
accuracy claim. See `CHATBOT_INITIAL_SCORE_CHECKS.md`. Its sentence-internal
follow-up is completed above; independent clinical/Filipino review remains pending.

The earlier 2026-10-24 score-statement task clarifies selected negated/qualified
numeric replies and keeps only the affirmed score in supported two-clause
corrections. Pending severity only, finite whole statements, maximum 160
characters; existing clarification wording, attempt budget and medical rules
unchanged. Fixed 24-case full-dialogue challenge: strict 6/24 to 24/24 each;
state/category alone 9/24 to 24/24. Three prior cases already selected the right
category but retained denied text. Eight later guard groups plus transport/
endpoint check separate; dedicated 33/33 each, all Node 1,703/1,703, backend
chatbot-only 943/943, all four old local HTTP suites and build pass. Six synthetic
browser turns verify Flask clarification, language change, correction during an
outage, cooldown follow-up and warning priority. No clinical-accuracy claim,
provider use or live deployment. See `CHATBOT_SCORE_STATEMENT_CHECKS.md` for
hashes and limits. Its initial all-in-one suffix follow-up is completed above;
independent clinical/Filipino review stays pending.

The earlier 2026-10-24 score-ambiguity task clarifies selected estimates/ranges
only while asking severity, without storing a guessed score or changing existing
urgency thresholds. It preserves context and the one-extra-attempt budget. Fixed
24-case set: state/routing 18/24 to 24/24 each; strict result including targeted
wording 6/24 to 24/24 each. Twelve cases previously already clarified generically.
Dedicated 33/33 each, all Node 1,670/1,670, backend chatbot-only 910/910, old local
HTTP suites and build pass. Six synthetic browser turns include Flask, language
change, outage, bounded uncertainty, explicit correction and warning priority.
New conversation copy needs independent review; no clinical-accuracy claim or
live deploy. See `CHATBOT_SCORE_AMBIGUITY_CHECKS.md`. Its negated/qualified-score
full-dialogue follow-up is completed above.

The later 2026-10-24 short-answer task accepts finite polite pain scores such as
`2 po`, `lima po` and `five please` only during the pending severity question.
Both engines share the grammar/word map and preserve existing thresholds, safety
priority and context. Fixed 24-case challenge: 6/24 to 24/24 each, eight related
groups across three input cohorts with explicit reply preferences. Dedicated
32/32 each, all Node 1,637/1,637, backend chatbot-only 877/877, existing local
transport suites and build pass. Display-state fingerprint unchanged.
Nine synthetic browser turns verify actual Flask, rejected dose, outage/cooldown
and a warning. No live deploy, model/dataset changes or clinical-accuracy claim.
See `CHATBOT_SHORT_SCORE_CHECKS.md`. Its approximate/conflicting-score follow-up
is covered above; independent clinical/language review stays pending.

The 2026-10-24 return to original-chatbot work adds a local multi-concern
failure/recovery suite: nine conversations / 72 turns pass across three related
English/Filipino/Taglish families with explicit reply preferences. It checks
focus/context, fresh corrections, bounded clarification, warnings, cooldown and
actual Flask recovery. Dedicated Node 17/17 and Python 13/13, all Node 1,605/1,605,
845 backend chatbot tests, existing transport suites and production build pass.
Runtime and medical rules
are unchanged. Test wording/order corrections are documented, not accuracy gains.
See `CHATBOT_SCOPE_INTEGRATION_CHECKS.md`. Its polite short-answer follow-up is
covered above; independent clinical/language review remains pending.

The 2026-10-23 multi-concern task recognizes selected punctuation/conjunction
paraphrases and closes a repeated same-body/contradictory-detail selection gap.
It asks for one concern first without assigning another body's details, while
retaining shared predicates, bounded clarification, language changes and safety
priority. Fixed 24-case challenge: 6/24 to 24/24 each engine, eight related groups
across three input cohorts with explicit output preference. Dedicated 33/33 each,
all frontend 1,579/1,579, backend 1,228/1,228 and build pass. Ten synthetic browser
turns and existing real local transport suites pass; see
`CHATBOT_SCOPE_PARAPHRASE_CHECKS.md` for hashes, scope and verification limits.
No new medical copy or clinical-accuracy claim. Its pending multi-turn real-HTTP
task is covered by the 2026-10-24 checks above.

The 2026-10-22 typo-tolerance task adds 19 finite whole-token variants in both
engines, including selected body, pain, severity, swelling and breathing words.
No general fuzzy matching or leg/leeg collapse; unlisted typos may still fail.
An additional guard exposed and fixed denied Filipino severity being counted as
positive. Fixed 36-case challenge: browser 9/36 and Flask 8/36 to 36/36 each;
twelve related groups/three input cohorts, explicit output preference. Dedicated
45/45 tests each include separate guards/transport or endpoint checks. Build,
all 1,546 frontend and 1,195 backend tests and old local transport suites pass. See
`CHATBOT_TYPO_CHECKS.md` for final backend verification, hashes and browser scope.
This is not clinical or independent bilingual accuracy. Next: multi-body-part
and correction paraphrases without guessed side, score or onset.

The subsequent 2026-10-22 ambiguity transport task adds a real loopback suite:
nine conversations / 60 turns across three related English/Filipino/Taglish
families, all passing through healthy, failed, cooldown, warning and recovered
paths. Context and action checks are stricter; two test-authoring issues were
corrected, without changing response/medical rules. See
`CHATBOT_AMBIGUOUS_INTEGRATION_CHECKS.md`. This is software regression evidence,
not clinical or automatic-language accuracy. Next: a fresh multi-body-part and
correction paraphrase challenge.

The latest 2026-10-22 ambiguous-reference task clarifies selected vague questions
such as `pwede ba ito?` without guessing a medicine, activity or diagnosis.
Pending symptoms/questions/budgets are preserved; current warnings and safety
screens stay first. Fixed challenge 9/24 to 24/24 each engine; eight later guards
separate, dedicated 32/32 each. Full backend 1,140/1,140 and frontend 1,487/1,487
pass; build and old real transport suites pass. Deployed as `84fe054c`; public
release identities/current API health verified, not hosted chat behavior.
See `CHATBOT_AMBIGUOUS_REFERENCE_CHECKS.md` for finite scope and browser evidence.
Not clinical or independent bilingual accuracy. The subsequent multi-turn
transport checks are recorded above.

The latest 2026-10-20 informal-boundary task recognizes more finite diagnosis,
medicine/dose and medicine-change questions in English, Filipino and Taglish.
Existing limitation wording/prompts/source references stay unchanged; no drug
selection or dosage is provided. Fixed challenge 6/24 to 24/24 each engine, eight
later guards separate, dedicated 32/32 each. See
`CHATBOT_INFORMAL_BOUNDARY_CHECKS.md` for scope, copy fingerprint, regression and
release evidence. Not automatic-language or clinical accuracy. Next: clarify
ambiguous follow-up references without guessing a medicine or action.

The later 2026-10-20 diagnosis/medicine task adds finite explicit limitations,
without confirming a diagnosis, choosing medicines or recommending doses.
Existing personal details and pending safety questions are preserved; current
warnings retain priority. Fixed challenge 3/18 to 18/18 each engine, six later
guards separate. The following task adds nine conversations / 27 turns through
real local Flask, failures, cooldown and recovery, reusing the strict runner.
See `CHATBOT_BOUNDARY_CHECKS.md` for sources, finite limits, test corrections and
release status. Clinical/Filipino review pending. Next: broader informal
diagnosis/medicine paraphrases and ambiguous wording, without guessed facts.

The 2026-10-20 educational-question task adds four source-linked general
definitions (arthritis, sprain, muscle strain and fracture) in English/Filipino,
separate from actual symptom facts. Definitions preserve details without new
assessment actions; existing warnings and pending safety questions retain
priority. Selected unsupported terms get a glossary limitation, not a guessed
diagnosis. Fixed challenge 6/24 to 24/24 each engine; eight later guard groups
separate, dedicated 32/32 each. See `CHATBOT_EDUCATION_CHECKS.md` for sources,
finite scope, regression repair, verification and release status. New educational
copy/interpretation need independent review. Next: personal diagnosis and
medication questions without guessed diagnoses or doses.

The latest 2026-10-18 report-context task scopes selected hypothetical clauses
and explicit quoted sample tasks before assessment. Routine third-person reports
ask for clarification without replacing existing details; actual caregiver
warnings still take priority. Excluded emergency examples include a conditional
reminder, not a confirmed current emergency. Original fixed challenge 9/24 to
24/24 each engine, eight later guard groups separate. See
`CHATBOT_REPORT_CHECKS.md` for source basis, finite scope, authoring/verification
chronology and release status. New interpretation and conditional wording need
independent review. Next: educational questions versus symptom reports.

The later 2026-10-18 spelling task adds eight whole-token variants and selected
integer `hr/hrs/wk/wks` forms, with denial handling before assessment. Unknown
bodies and ambiguous `3m` still ask for clarification. Selected Taglish `body ko
hurts` predicates are recognized; denied predicates do not become positive pain.
Corrected fixed baseline 12/24 to 24/24 each engine, eight later guard groups
separate. See `CHATBOT_SPELLING_CHECKS.md` for finite scope, test-authoring
corrections, browser evidence, release status and limits. This is not clinical
or independent bilingual accuracy. Next: current-symptom versus hypothetical,
quoted and third-person reports, using a new fixed challenge.

The 2026-10-18 integration task adds nine complete conversations / 87 turns and
real Flask/frontend transport verification through failures, cooldown, recovery
and warning bypass. Three translated scenario families, explicit reply language,
not independent clinical cases. Both standalone engines and the real-transport
run pass this fixed set already, so no chatbot runtime logic was changed.
Strict expectations and request counts prevent accidental all-fallback passes.
See `CHATBOT_INTEGRATION_CHECKS.md` for reproducible commands, test-authoring
corrections, limits and release status. Next: spelling/informal Filipino/Taglish
challenge. Development integration results are not clinical/bilingual accuracy.

The later 2026-10-17 partial-reference task asks for explicit body/side confirmation
on selected `other knee` / `yung kabila` forms. Hints do not carry old score/onset/
symptoms; incomplete answers and repeated references are bounded. Fresh explicit
details are accepted, detected alternative sides are clarified, warnings retain
priority. Original fixed challenge 6/24 to 24/24 each engine, later guard groups
separate. See `CHATBOT_REFERENCE_CHECKS.md` for finite grammar, browser evidence
and release status. Next: an end-to-end mixed-language conversation challenge.
This is software behavior, not clinical or independent bilingual accuracy.

The later 2026-10-17 multi-body/reference task asks for a focused restatement on
selected independent named-body clauses, opposite sides or returning pain plus
another location. Only location hints survive clarification; fresh details are
collected after selection, with existing warning precedence. Shared-predicate
reports retain existing behavior; this is not a parallel per-body assessment.
Fixed development challenge 6/24 to 24/24 each engine, later guard groups separate.
See `CHATBOT_SCOPE_CHECKS.md` for bounded grammar, browser and release evidence.
Next: partial-body/laterality references, without guessing. Passing software
checks do not establish clinical or independent bilingual accuracy.

The later 2026-10-17 symptom-summary task fixes the preceding selected display
omission and adds the fallback's missing symptom row. Both renderers display a
bounded union of existing labels and selected affirmative reported types, with
denial/correction guards. Original challenge 0/24 fallback and 19/24 Flask now
24/24 each; original state fingerprints are unchanged. Classification, urgency,
state, medical rules and model data are not changed by this presentation helper.
See `CHATBOT_SYMPTOM_SUMMARY_CHECKS.md` for finite coverage and release evidence.
Next: compound multi-body/reference dialogue, not a claim of clinical accuracy.

The 2026-10-17 compound recurrence task supports selected one-clause symptom or
denial additions without stale intensity/onset and with warning precedence.
Fixed development challenge 12/24 to 24/24 each; later guard groups separate.
See `CHATBOT_COMPOUND_RECURRENCE_CHECKS.md`. Browser testing also found a remaining
display gap: the final English `Your symptoms` summary omitted reported swelling
after a negative safety answer. Correct state/screen routing does not make that
summary omission acceptable; fixing summary faithfulness is the next priority.

The 2026-10-16 recurrence task separates selected returning-pain statements from
restart commands and continuous relative trends. Fresh episodes reuse only a
reliable location, not old intensity/onset or negative safety answers; ambiguous
locations are clarified and retained warnings take precedence. Fixed development
challenge 4/18 to 18/18 each engine, eight later guard groups separate. See
`CHATBOT_RECURRENCE_CHECKS.md` for scope, local browser evidence and release status.
This is conversational software coverage, not clinical or bilingual accuracy.

The latest 2026-10-16 breathing-warning task handles the preceding standalone
Filipino failure with a new shared finite safety policy. Retained warnings stay
visible through unknown updates; selected severe phrases take medical emergency
precedence. This adds routing/advice, not merely metadata. Fixed development
challenge 16/24 to 24/24 per engine, with six later guard groups separate. Final
all frontend 1,116/1,116, full backend 787/787 and build pass; release chronology, source boundary
and ten synthetic browser turns are in `CHATBOT_BREATHING_CHECKS.md`. Clinical
and translation review remains pending. Next: recurrence/changing-symptom dialogue
without reusing old intensity/onset or silently clearing warnings.

The later 2026-10-16 warning-transport task preserves urgency metadata through
both engines/API/client, including selected uncertain screens. Such replies now
use the existing immediate local path. Selected content/state fingerprints remain
unchanged. Dedicated checks pass 30 frontend / 28 backend, all frontend 1,086/1,086,
full backend 757/757 and build pass. See `CHATBOT_WARNING_TRANSPORT_CHECKS.md`.
That checkpoint found a failed browser check: standalone `Hirap akong huminga` after an
uncertain nerve screen entered the scope reply instead of emergency escalation
and did not retain visible warning advice. The chest/breathing combination did
escalate. The later breathing task above addresses this finite failure. Do not
retroactively call that earlier browser session all-pass or infer
clinical/bilingual accuracy from passing software checks.

The 2026-10-16 historical-only dialogue task now asks about current symptoms for
matched explicitly resolved remote reports, instead of collecting old intensity.
Current remainders start fresh; pending/retained warnings still take precedence.
The fixed 24-case development challenge improved from 11/24 to 24/24 in both
engines; six later guard groups are separate. Dedicated runners pass 30/30 each,
all frontend tests 1,056/1,056, full backend 729/729 and build pass. Release checkpoints and
finite grammar/browser limits are in `CHATBOT_HISTORICAL_CHECKS.md`. This is not
medical clearance or independent clinical/bilingual accuracy. Next: consistent
transport flags for generic uncertain safety-screen responses, then recurrence.

The 2026-10-16 leg-scope challenge now distinguishes selected uncertain,
remote-resolved and two-body shared swelling reports in both engines. Uncertainty
stays visible and precautionary; emergency precedence is retained. The unchanged
24-case development challenge improved from 8/24 to 24/24 in each engine, with
four separate later guard groups. Final selected frontend checks 784/784,
full backend 699/699 and build pass. See `CHATBOT_LEG_SCOPE_CHECKS.md` for sources,
cohorts, fingerprints, browser evidence and finite scope. These are not clinical
or independent bilingual accuracy. The historical-only issue observed then is
addressed by the later bounded dialogue task above, not every temporal phrase.
Preserve frozen review packets and all accounts/records.

The later 2026-10-15 leg-warning audit adds conservative early escalation for
recognized leg swelling or painful skin-colour changes, with emergency escalation
for matched leg symptoms plus chest/breathing complaints. Both engines use a
shared policy; existing emergency rules run first. This changes warning routing,
not the learned model. It is not a diagnostic or exclusion rule. See
`CHATBOT_LEG_WARNING_CHECKS.md` for the 1/9 and 1/8 baselines, current 12/10 checks,
source basis, browser proof and limitations. Next: open-ended temporal/uncertain
and mixed-location warning challenge, followed by independent clinical review.

The 2026-10-15 region-care task corrects generic joint instructions for known
non-joint default assessments such as calf pain in both engines. Conservative
care retains a visible safety note outside collapsed details and in ordinary
follow-ups. Classification and urgency rules are unchanged; this is not DVT
screening or clinical validation. `CHATBOT_REGION_CARE_CHECKS.md` records sources,
2/8 and 2/6 initial baselines, current 11/9 focused checks, 744 frontend/software
and 659 backend passes, build and ten local synthetic browser turns.
Next: calf/thigh warning-screening audit for non-musculoskeletal causes.

Body-location coverage is now the user's priority before the next accuracy phase.
The shared anatomy catalog contains 83 locations/structure groups and 378 terms;
both engines retain specific locations through assessment and booking review.
Ambiguous terms ask for clarification. This is a finite patient-facing vocabulary,
not every anatomical structure, condition or dialect being supported.
See `CHATBOT_ANATOMY_COVERAGE.md` for the regional checklist and review limits.
The fixed 48-case natural-phrase development challenge improved from 17/48 in
fallback and 23/48 in Flask to 48/48 in each engine without changing its core
expectations. `CHATBOT_ANATOMY_PHRASE_CHECKS.md` records the language cohorts,
boundary checks and local browser evidence. These are researcher-authored
development results, not independent bilingual or clinical accuracy.

Known Filipino assessment concern/symptom labels now use a shared display catalog
across Flask, fallback and booking review. Side wording and the canonical thigh
display label are corrected without altering extracted state or medical guidance.
`CHATBOT_DISPLAY_CHECKS.md` records the 3/6 and 3/7 corrected baselines, unchanged
6/6 and 7/7 checks, later boundaries and local browser proof. Parser specificity
is now separately corrected for `hita/thigh` versus `binti/leg`, including
plural/bilateral phrases, side corrections and new-concern detail isolation.
`CHATBOT_BODY_LOCATION_CHECKS.md` records the development baseline and limits.
Display translation and location regression checks are not clinical accuracy.
The observed saddle/control warning-paraphrase gap is now separately corrected.
`CHATBOT_WARNING_PARAPHRASE_CHECKS.md` records the 36-case before/after set,
eight later boundaries, local API-failure verification and clinical review limits.
Recognized saddle/control warnings now use shared bilingual medical-emergency
wording rather than injury instructions. `CHATBOT_EMERGENCY_COPY_CHECKS.md` records
the copy baseline, local browser/failure checks and pending independent review.
Next: audit remaining emergency reply families for similar mismatched instructions.

The 2026-10-15 non-injury limb-response audit now reuses neutral medical-emergency
copy instead of assuming an injury, while explicit injury controls keep their
instructions. Warning recognition and self-care text are unchanged. The suspected
empty-care cases contain collapsed lists that expand correctly; no missing care
was found there. `CHATBOT_LIMB_REPLY_CHECKS.md` records baseline, primary sources,
browser evidence and pending clinical/language review. The region-care task below
that audit addresses one default-advice mismatch, not clinically validated care
for every recognized location.

Patient-reviewed chat-to-booking checks now pass in English and Filipino under
healthy Flask and controlled local failure. Recognized compound symptom labels are
localized in Filipino review, and dialog edge focus scrolls into view on short
screens. `CHATBOT_BOOKING_HANDOFF_CHECKS.md` records 13/15 to 15/15 handoff checks,
6/8 to 8/8 keyboard checks, browser evidence and limits. No clinic records or
triage rules changed; this is not clinical or general bilingual accuracy.

Reset, consent withdrawal and leaving chat now cancel the pending symptom request
without marking the backend unavailable. Existing stale-response guards remain.
`CHATBOT_CONTINUITY_CHECKS.md` records a 6/9 baseline and 9/9 unchanged checks,
plus local browser language/correction and cancellation evidence. This is software
regression evidence, not clinical or general bilingual accuracy.

The 2026-10-13 controlled fallback checks now reject malformed successful API
replies and expired responses instead of losing usable local conversation state.
English/Filipino local browser checks exercise real Flask handoff, injected failure,
recovery and retained warning signs. `CHATBOT_FALLBACK_CHECKS.md` records the
baseline, 21 transport checks and limits. This is local synthetic verification,
not a forced hosted outage or clinical accuracy. Existing deadlines, cooldown,
clinical advice and warning logic remain unchanged.

The 2026-10-13 hosted spot check passed six fixed synthetic conversations /
15 turns and a three-turn browser severity-update flow. This does not establish
clinical accuracy, exact deployed commit provenance or forced-offline fallback
behavior. See `CHATBOT_HOSTED_CHECKS.md` for evidence, the opt-in bounded verifier
and remaining limitations.

Bounded improvement/worsening updates now ask for current severity without
guessing a score or replacing onset with now/ngayon. Mismatched body/side
references cannot borrow details. Pending/retained warnings stay protected;
worsening repeats any required previously clear screen. Both engines pass the
unchanged 12-conversation / 33-turn development challenge, not clinical accuracy.
See `CHATBOT_TRENDS.md` for grammar, baseline, review needs and limitations.

Qualified updates such as "pain is gone but my knee is still swollen" now
reassess only remaining symptoms, asking again for missing details. Explicit
body references win; ambiguous implicit references ask which body part. Pending
and retained warnings take precedence. Both engines pass the unchanged
12-conversation / 27-turn development challenge; this is not clinical accuracy.
See `CHATBOT_QUALIFIED_RESOLUTION.md` for grammar, baseline and limitations.

Bounded self-reported symptom resolution now clears stale routine conversational
details without dismissing pending, urgent or uncertain warning screens. Partial
updates ask for fresh current symptoms, not inferred recovery or medical clearance.
Both engines pass the unchanged nine-conversation / 24-turn challenge. New
acknowledgment wording is researcher-authored and needs independent review.
See `CHATBOT_RESOLUTION.md` for baseline, scope and limitations.

Recognized informal questions can now follow symptoms or pending answers without
punctuation. Full-input warnings remain first; question-only time words preserve
onset and changed concerns receive their own screening. Both engines pass the
unchanged 12-conversation / 24-turn regression challenge, not clinical or general
bilingual accuracy. See `CHATBOT_INFORMAL_MESSAGES.md` for baseline and limits.

Up to three recognized follow-up questions can now share a deduplicated answer.
Explicit body/side references must match the existing single-body assessment;
other references receive clarification, not copied scores or onset. The bounded
pananakit alias supports a common Filipino pain form. See
`CHATBOT_QUESTION_SCOPE.md` for baseline results, the separately recorded keyword
expectation correction and remaining limits. These are software regressions.

Bounded mixed fact/question messages now update symptoms or pending details
before giving a targeted follow-up. Full-input warning checks run first, and
question-only time modifiers do not replace onset. Both engines pass the new
18-conversation / 39-turn regression set; this is not clinical or complete
bilingual accuracy. See `CHATBOT_MIXED_FOLLOWUPS.md` for baseline and limits.

Completed assessments now answer bounded self-care, avoidance and care-timing
follow-ups without repeating the full summary or losing corrected details.
Screening outcomes persist, so a follow-up cannot downgrade urgent/uncertain
guidance; unknown legacy outcomes are re-screened. New reply wrappers are not
clinician-approved. See `CHATBOT_FOLLOWUPS.md` for sources, regression evidence
and limitations.

The 2026-10-09 input-language challenge found and corrected unfamiliar typo,
pain-form, onset, laterality and urgent-warning wording gaps in both engines.
See `CHATBOT_LANGUAGE_CHALLENGE.md` for first-run and post-fix results. Passing
its 30 synthetic conversations is regression evidence, not 100% English or
Filipino accuracy; independent clinical and language review remain pending.

## Architecture

The 2026-10-12 detail challenge adds scoped onset denials and one-concern
clarification when different body parts have different recognized details.
Shared descriptions remain supported; selecting a concern never copies another
region's score/onset or assumes a symptom from a body-only answer. Transient
focus fields use the existing ASK_SYMPTOMS stage, with bounded retries and
warning precedence. See `CHATBOT_DETAIL_CHALLENGE.md` for the unchanged
12-conversation / 24-turn regression results and limitations.

The separate 2026-10-09 multi-turn challenge fixes denied old pain scores,
conflicting alternatives, non-anatomical "right", and completed assessment
language switches. Both engines pass its unchanged 18 conversations / 48 turns;
this is post-fix regression evidence, not overall bilingual accuracy. See
`CHATBOT_MULTITURN_CHALLENGE.md` for the first-run comparison and limitations.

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

### Post-deployment preference check (2026-10-04)

A fresh live session at `medi-guide-opal.vercel.app/chat` retained Filipino
after `I cannot breathe` and on the next `hello` reply. The emergency used the
local safety bypass; the subsequent hosted-style greeting also retained the
selected preference. This closes the language-deployment UI check left open
below, without claiming coverage of every hosted branch or clinical validation.
No accounts or appointment records changed. The next booking validation and
refresh audit is recorded in `BOOKING_UX_CHECKS.md`.

### Live handoff and language preference (2026-10-03)

On `medi-guide-opal.vercel.app`, synthetic denied-warning knee input returned
the hosted-style assessment without a false emergency. Reversed chest/breathing
wording and a Filipino breathing warning triggered urgent announcements with
composer focus preserved. These UI checks cover deployed behavior, not every
hosted Flask warning branch: recognized warnings intentionally bypass the network.

The live review dialog retained edits to complaint, affected area, symptoms,
severity, duration, and description in the booking form. Escape returned focus
to the review button. At 390 x 844, the dialog fit without horizontal overflow.
The booking date was current, no matching shift was available, and Clear summary
removed both health fields and its banner. No appointment was submitted or
account changed. Live browser storage was not inspectable; privacy claims here
remain based on source and automated draft tests, not a live storage inspection.

This check found that warning replies reset the language selector to Auto.
Both engines now keep only a validated explicit English/Filipino preference
when clearing an assessment after a warning, positive emergency safety answer,
or typed restart. Greetings retain that preference too. Prior symptom details
are not carried into the reset state. The local browser confirms Filipino stays
selected after an English emergency input and on the next greeting. The new fix
still needs a post-deployment live check; the earlier handoff checks do not prove
that this change has deployed.

Checks pass: 182 JavaScript chatbot tests, 294 backend tests, 23 appointment
tests, 4 accessibility-source tests, the frontend build, and the unchanged
150 conversations / 250 turns. Frozen clinician packets are unchanged.
These are development regressions, not clinical accuracy. Next: verify the
language fix live, then audit booking validation and refresh behavior without
submitting records. Actual screen-reader and independent clinical review remain.

### Warning ordering and explicit denials (2026-10-03)

The shared warning patterns now recognize chest pain/pressure and breathing
difficulty or sweating in either order, including adjacent sentences in the
same message within a 90-character gap. This preserves the existing escalation
intent supported by [NHS chest-pain guidance](https://www.nhs.uk/symptoms/chest-pain/)
and [breathing-difficulty guidance](https://www.nhs.uk/symptoms/shortness-of-breath/).
It does not implement unrestricted clinical interpretation or combine discarded
symptoms across independent turns.

Explicit English/Filipino denials of the supported chest/breathing phrases are
removed before warning checks. Known symptom lists accept and/or/nor or at/o;
comma enumerations require an explicit final conjunction. A separate clause
such as "hindi namamanhid, masakit tuhod ko" must retain the affirmed knee pain.
Inability phrases such as "cannot breathe" and "hindi ako makalakad" are never
treated as ordinary symptom denials. Low-level guards check idempotence,
positive-symptom retention, protected warnings, and the pairing distance bound.

Six researcher-authored shared conversations add 21 turns. Latest checks pass:
181 JavaScript chatbot tests, 293 backend tests, 23 appointment tests,
4 accessibility-source tests, the production frontend build, and 150/150
development conversations / 250/250 turns. Local fallback browser checks confirm
English/Filipino denied-warning assessments, reversed and adjacent-sentence
warnings, and urgent announcements with composer focus preserved. Hosted
deployment verification remains open. The frozen clinician-review packets are
unchanged; regression results are not clinical or diagnostic accuracy.

### Bilingual booking review (2026-10-09)

Booking replies in the fallback and Flask engines now follow the conversation
language and explain the optional summary review without naming a mismatched
action. English/Filipino action text distinguishes direct booking from review.
The review dialog localizes all labels, selectable option text and accessible
close name, and declares `lang="en"` or `lang="fil"`. Native keyboard containment,
Escape, focus return and the required chief complaint remain unchanged.

Booking drafts carry validated language. Known labels and summary lines are
localized; severity/duration values remain the same enums. Unknown symptoms,
patient descriptions and edits are not machine-translated. Only the reviewed
concern and symptom text enter the existing version-1 booking prefill; no new API
fields, automatic appointment submission or health-data storage were added.
Canonical leg guidance now displays "Binti", avoiding the previous incorrect
inference of "Hita" from the first leg synonym. Explicit descriptions remain in
the editable summary, rather than introducing new diagnostic categories.

253 focused frontend tests (187 chatbot, 9 accessibility-source guards, 8 dialog
keyboard tests, 49 privacy/booking tests), 367 backend tests, the build and the
unchanged 150-conversation / 250-turn development evaluation pass. Local browser
checks cover English/Filipino review, narrow mobile and desktop layouts,
Tab/Shift+Tab/Escape, focus return and edited summary transfer to the appointment
form. No appointment was submitted; the delayed local fixture cannot provide
real clinic schedules or write booking records. Accounts and frozen review
packets were unchanged. Independent translation usability, clinician validation,
actual screen-reader speech and hosted deployment smoke checks remain pending.
Regression scores are not clinical or diagnostic accuracy.

Next: localize the remaining Filipino clinic-navigation and greeting/reset copy.
The booking form itself remains English; this change covers the chatbot handoff,
review dialog and reviewed summary only.

### Mobile and keyboard audit follow-up (2026-10-08)

The header controls retain 44 px targets and move below the title on narrow
screens. Suggested replies stay in one horizontally scrollable row, including
native keyboard focus scrolling, rather than consuming several rows of history.
Scrolling targets only the history pane and honors reduced motion. Resizing or
growing the composer keeps the latest reply visible only when already near the
bottom; readers scrolled up retain their position. The privacy and booking-review
dialogs preserve native modality, Escape and focus restoration, with an explicit
Tab-edge guard for the reproduced Shift+Tab escape to the document body.

Synthetic local checks also found a missed Filipino warning:
"Masakit ang dibdib ko at hirap akong huminga" returned the assessment menu.
The shared JSON safety rules now recognize first-person forms of "hirap" and
"nahihirapan" with or without "ako/akong", including "nahihirapang huminga".
Matching denials use the same forms, and both phrase orders and the 90-character
pairing bound remain covered. This repairs language coverage of the existing
[chest-pain/breathing warning](https://www.nhs.uk/symptoms/chest-pain/), not a new
diagnostic capability. Both engines check warnings before assessment routing;
the exact reproduced phrase now bypasses the network and uses the urgent
Filipino announcement without moving composer focus.

Local browser checks cover 320x400, 320x568, 390x844, 640x360 and 1280x800,
pending drafts and duplicate blocking, reset/stale-response rejection, dialog
keyboard loops and normal/urgent announcements. No horizontal page overflow was
observed. 249 focused frontend tests (184 chatbot, 8 accessibility source guards,
8 dialog keyboard tests and 49 privacy/booking tests), 366 backend tests, the
production build, 150/150 development conversations and 250/250 turns pass.
The unchanged 144-case NLP benchmark also passes its expected checks. These are
researcher-authored regression results, not independent clinical validation;
actual assistive-technology speech and full WCAG conformance remain unverified.
No live appointments, messages or accounts were changed, and frozen review
packets were not edited. Hosted deployment smoke verification remains open.

The local delayed fixture also accepts `CHAT_FIXTURE_PORT` (1024-65535); configure
the development frontend's `VITE_API_URL` to the same loopback port. Do not deploy
this fixture or point synthetic fault checks at real clinic writes.

Next bilingual UX issues: the Filipino booking action still returns English
copy and the review dialog is not localized; the leg label "Hita" is also
inconsistent with a "binti" description. These were recorded, not fixed here.

### Keyboard and reply announcements (2026-10-03)

The composer remains enabled while waiting, allowing a draft for the next turn.
The pending-request guard still prevents duplicate submissions. Explicit send
and reset actions focus the composer; incoming replies never move focus.
Enter submits, Shift+Enter inserts a newline, and composition input is not
submitted prematurely. The conversation history supports keyboard scrolling.

Dedicated live regions announce bot replies politely, or urgently for emergency
responses. Their text comes from the rendered reply using native DOM APIs and
excludes timestamps, feedback controls, and collapsed self-care content. Sender
labels, language metadata, and machine-readable timestamps remain in the history.
These changes follow the status-without-focus principle described by
[W3C status messages guidance](https://www.w3.org/WAI/WCAG21/Understanding/status-messages).
Actual assistive-technology testing remains pending; source checks and browser
accessibility trees do not establish full WCAG conformance.

For a reproducible local delayed-response check, use a development frontend
configured with `VITE_API_URL=http://127.0.0.1:5000` and run:

```powershell
node scripts/chat-accessibility-fixture.mjs
```

This loopback-only fixture delays ordinary replies by three seconds and uses the
local fallback engine, not hosted Flask, a database, or real patient records.
Do not use it in deployment. Stop it with Ctrl+C afterward. Verify drafting and
duplicate blocking while pending, move focus to the history and confirm it stays
there when the reply arrives, and reset a pending turn to check stale rejection.

Local browser checks passed these scenarios, Enter/Shift+Enter, quick replies,
booking-dialog Escape/focus return, normal versus urgent announcement separation,
Filipino language metadata, and the 390 px mobile layout. The warning check found
a synonym gap; both engines now recognize chest pain/pressure combined with
"trouble breathing" or "short of breath", consistent with the existing warning
intent and [NHS chest-pain guidance](https://www.nhs.uk/symptoms/chest-pain/).
The subsequent warning-ordering and denial pass is documented above. Broader
clinical language coverage and independent validation remain open.

Latest checks: 173 chat tests, 291 backend tests, 23 appointment tests,
4 accessibility-source tests, 144/144 development conversations and 229/229
turns, and the frontend build. No clinical validation or deployment smoke test
is claimed. Frozen clinician-review packets were not edited.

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
