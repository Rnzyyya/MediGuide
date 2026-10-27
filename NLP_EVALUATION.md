# OrthoGuide NLP Evaluation

## Guidance Context Checks (2026-10-27)

The new presentation/action checks cover 18 known severity/onset/language
combinations. Initial fixed Node set: 1/20 passes; after the change and three
later guard checks: 23/23. Focused Python 24/24 includes a Flask replay with
database/external HTTP blocked. All production Node 2,317/2,317 after the final
answered-suggestion suppression. Broader chat/language Python 1,531/1,531 in
1380.942 seconds; existing display-state fingerprint unchanged. Build and local
12-turn healthy/outage/recovery browser checks pass. These include nine healthy
backend replies, one injected503 handled by fallback, one cooldown-local turn
and one immediate client warning; no clinic-record operations.
No new medical copy, threshold, training data/model or frozen review-packet
change. These are researcher-authored behavioral checks, not clinical accuracy,
independent language evaluation or a new duration-based triage policy. Evidence
and current deployment status: `CHATBOT_GUIDANCE_CONTEXT_CHECKS.md`.
Runtime `9c92aec232d596d3def68fa680b2749a2cc4d0a2` is deployed with exact
public frontend/healthy-backend identities verified. Four live synthetic UI
turns verify EN/FIL context, priority and question suppression; these limited
spot checks are additional software evidence, not patient/clinical accuracy.

## Physician Feedback Status

The user reports that an orthopedic doctor reviewed a limited sample of actual
English and Filipino chatbot replies and found those replies accurate. Record
this as preliminary user-reported physician feedback, not as no review at all.
No case count, consultation date, reviewer identity or written ratings were
supplied. It is not a measured system-wide 100% score, independent blinded
validation, or approval of subsequent changes. The formal independent review
process and frozen packets remain unchanged.

## Presentation Clarification Guard (2026-10-27)

A fixed researcher-authored set of 12 EN/FIL/Taglish dialogues / 36 turns covers
selected new-location/additional-pain cues after multi-symptom or stiff-only
old histories. Baseline 0/12 complete conversations pass in each engine. After
the conservative reference-clarification fix 12/12 pass, with original cases and
expectations unchanged. It asks for the new area's current facts rather than
guessing which symptom moved. Existing reference retry/language and safety
routes are reused. Existing guard expectations change from rejection to
conservative clarification for these histories; old positive primary sets and
medical rules/approved CSV remain unchanged. No broader language/anatomy or
clinical accuracy claim follows. Focused Node 16/16, Python 17/17 including
Flask replay; release Node 2,270/2,270 excludes unpublished prototype tests.
Full chatbot-only Python 1,450/1,450 in 827.786 seconds with unchanged display
fingerprint; seventeen local HTTP suites pass 1,287 main turns + 30 warnings.
Local browser verifies fresh knee details without old stiffness. Runtime
release d6875e1a964c453671361ab34100185c10705869 deployed with both components'
metadata matched. Hosted 6-case/15-turn smoke and seven synthetic live UI turns
pass; these reuse development expectations and are not independent clinical/
language accuracy or forced hosted-fallback validation. Evidence and booking-
availability limitation: `PRESENTATION_RELEASE.md`. Keep frozen review packets unchanged.

## Short Moved And Additional Pain (2026-10-26)

New fixed primary: 24 related EN/FIL/Taglish dialogues / eight families,
117 turns per engine with explicit reply preferences. Baseline complete
dialogues 6/24: three clear controls and FIL-A/F/G accidental longer-pattern
matches. Failed dialogues stop at their first failure, not a 117-turn baseline
score. Now 24/24 complete dialogues pass in both engines, original bytes and
expectations unchanged. Six finite bare forms reuse explicit confirmation and
fresh intake/independent queues. Complete bodies consume `ko` correctly; no
borrowed score/onset/side or medical/CSV/model change. The old primary and its
validator defaults remain strict. New fixture dimensions are explicit.

Dedicated Node 84/84 includes 47 older shared transport checks; 37 tests added.
Focused backend 31/31 includes all 117 Flask test-client turns with DB/external
HTTP blocked. All Node 2,263/2,263, build and seventeen real local HTTP suites
pass 1,287 main turns + 30 separate warnings. Full chatbot-only Python
1,433/1,433 in 837.317 seconds, unchanged display-state fingerprint. Browser
verifies short English moved and Filipino additional-pain flows, separate new
fields and the independent saved wrist. Temporary tab and QA servers closed.
Evidence: `CHATBOT_BARE_LOCATION_CHECKS.md`. Local only, not deployed,
clinical or independent language accuracy. No frozen packets or paper snapshot
changes. Earlier limited physician feedback does not approve this extension.
Next: fixed/baselined attribution after a multi-symptom previous report; separate
probes still show merging or a missing queue there, outside positive results.

## Moved Versus Additional Pain (2026-10-26)

The fixed primary has 24 related dialogues / eight families across English,
Filipino and Taglish with explicit reply preferences, 102 turns per engine.
Only three complete clear controls passed baseline; failed dialogues stopped
at their first failed turn, not a 102-turn baseline score. Now 24/24 complete
dialogues pass in both engines, original primary bytes/expectations unchanged.
Selected implicit-location/additional-pain templates ask for explicit moved
versus both confirmation before attributing pain/details. New intake is fresh;
both mode preserves independently affirmed reports. Pending language and finite
retry handling, raw/candidate/retained safety and strict metadata validation are
tested. Existing medical rules/wording and approved dataset remain unchanged.

Dedicated Node 78/78 includes 40 older shared transport checks; 38 tests added.
Focused backend 32/32 includes 102 DB/external-HTTP-blocked Flask turns. All
Node 2,226/2,226, build and sixteen real local HTTP suites pass 1,170 main turns
+ 27 separate warning checks. Full chatbot-only Python 1,402/1,402 in 673.485
seconds, unchanged display-state fingerprint. Browser verifies moved/both paths,
Filipino preference and the independent saved wrist report; temporary QA tab
and servers closed. Evidence: `CHATBOT_LOCATION_REFERENCE_CHECKS.md`.
Not deployed or clinical/
independent bilingual accuracy; earlier limited feedback does not approve this
extension. No frozen packet or manuscript snapshot changes. Next: fixed/baselined
short bare moved/additional phrases, which still expose inconsistent attribution.

## Body-Part And Side Transitions (2026-10-26)

Fixed primary: 24 related dialogues / eight families across English, Filipino
and Taglish with explicit reply preferences; 81 turns per engine. A right wrist
transitions to knee/opposite wrist/shoulder/ankle with uncertain or clear details,
including old retry counters. Only three complete clear controls passed baseline
assertions; failures stopped at first failed turn, not an 81-turn baseline score.
Now all 24 conversations / 81 turns pass in both, original bytes/expectations
unchanged. Bounded detail-bearing reports re-enter fresh intake; old bare/
correction and safety contracts remain. Optional whole ago/na on existing onset
vocabulary fixes three fresh Filipino inputs. No medical/schema/dataset changes.

Dedicated Node 70/70 includes 33 older transport checks; 37 added tests, not
70 independent clinical cases. Focused backend 31/31 includes 81 Flask turns
with DB/external HTTP blocked. All Node 2,188/2,188, build and fifteen real local
HTTP suites pass 1,068 main turns + 24 separate warnings. Full chatbot-only
backend 1,370/1,370 in 674.783 seconds with unchanged display-state fingerprint.
Browser verifies new body/side and Filipino preference.
Not deployed, clinical or independent language accuracy. Earlier limited
physician feedback does not approve the extension. No frozen-review access or
manuscript snapshot changes. Bounds, guard correction and remaining implicit-
location/addition probes: `CHATBOT_CONCERN_TRANSITION_CHECKS.md`. Next: baseline
those attribution gaps without combining previous and new details.

## Mixed Updates And Sequential History (2026-10-26)

New fixed primary: 24 related right-wrist dialogues / eight families across
English/Filipino/Taglish with explicit preferences, 87 turns per engine. Only
three clear controls passed baseline complete-conversation assertions; failed
dialogues stopped at their first failed turn. Now all 24 conversations / 87
turns pass in both engines, original bytes/expectations unchanged. New known
score/onset is kept while the other detail is clarified. Bounded standalone
answer histories retain the last independently confirmed value; arbitrary
clauses and side/scope/safety guards remain. No medical/schema/dataset changes.

Dedicated Node 63/63 includes 26 older transport checks; 37 added tests, not
63 independent clinical cases. Focused backend 31/31 includes 87 Flask test-
client turns with DB/external HTTP forbidden. All Node 2,151/2,151, build and
fourteen real local HTTP suites pass 987 main turns + 21 separate warnings.
Full chatbot-only backend 1,339/1,339 in 850.596 seconds with unchanged display-
state fingerprint. Browser confirms each mixed direction
and Filipino preference. Not deployed, clinical or independent language accuracy.
Earlier limited physician feedback does not approve this extension. No frozen
review access or manuscript snapshot changes. Hashes/bounds/commands and new
different-body/side probes: `CHATBOT_MIXED_UPDATE_CHECKS.md`. Next: baseline those
remaining transition gaps with retained warning/safety priority.

## Ongoing Assessment Uncertainty (2026-10-26)

New fixed primary: 24 related right-wrist dialogues / eight families across
English/Filipino/Taglish with explicit preferences, 84 turns per engine. Baseline
correction-entry checks 3/24 clear controls to complete 24/24 conversations in
each engine. The baseline did not replay all 84 turns. Original primary bytes
and expectations unchanged. Invalidated score/onset history is removed while
still-affirmed symptoms and the other known detail remain. Existing clear whole
corrections and safety retain priority; no medical/schema/dataset changes.

Dedicated Node 57/57 includes nineteen older transport checks; 38 tests are new,
not 57 independent clinical cases. Focused backend 31/31 includes 84 Flask
test-client turns with DB/external HTTP blocked. All Node 2,114/2,114, build and
thirteen real local HTTP suites pass 900 main turns + eighteen separate warnings.
Full chatbot-only backend 1,308/1,308 in 832.242 seconds with unchanged display-
state fingerprint. Browser confirms separate
questions followed by a Filipino summary. Local only, not deployed, clinical or
independent language accuracy. No frozen packet or paper-code refresh; earlier
limited physician feedback does not approve this extension. Bounds, unchanged
hashes and remaining mixed-update/history probes:
`CHATBOT_FOLLOWUP_UNCERTAINTY_CHECKS.md`. Next: baseline those remaining gaps.

## Combined Intake Uncertainty (2026-10-26)

The primary was fixed before runtime edits: 24 related right-wrist dialogues /
eight phrase families across English/Filipino/Taglish with explicit preferences,
66 turns per engine. Strict baseline 6/24 (single-uncertainty controls) to 24/24
in both engines; original messages/expectations/hash unchanged. Combined intake
now retains affirmed facts, asks intensity, then still asks onset. Explicit
unknown answers and later clear values retain their existing field-specific
behavior; no new state schema, medical copy/thresholds or vocabulary changes.

Dedicated Node command 50/50 includes twelve existing shared transport tests,
so 38 checks are new, not 50 independent clinical cases. Backend 31/31 includes
66 Flask test-client turns with DB/external HTTP forbidden. All Node 2,076/2,076,
full chatbot-only backend 1,277/1,277 in 574.078 seconds with unchanged display-
state fingerprint, build and twelve real local suites pass: 816 main turns plus
fifteen separate warnings. The new suite covers 66 turns with outage/fallback/
recovery and mutations that must reject either inferred detail. Local browser
confirms both clarifications before a Filipino summary. Not hosted, diagnostic,
clinical or independent language accuracy. No training/dataset/frozen-packet
or paper snapshot changes; limited earlier physician feedback does not approve
this extension. Details/hashes: `CHATBOT_INITIAL_UNCERTAINTY_CHECKS.md`.
Next: fixed ongoing-assessment uncertainty cases; two separate later-turn probes
still choose definite onset and are excluded from positive intake results.

## Punctuation-Free Duration (2026-10-26)

New primary fixed before edits: 24 related right-wrist cases, eight phrase
families across English/Filipino/Taglish with explicit reply preferences, 36
turns per engine. Strict baseline 3/24 (estimate controls) to 24/24 in both engines;
some prior correction failures were rejected-history hygiene rather than wrong
coarse categories. Original primary bytes/expectations stayed unchanged. The
finite span parser preserves known facts and asks uncertain onset; corrections
reuse the unchanged duration-reply interpreter after only separator insertion.
Word/size/match bounds, competing-onset/recognized-score and safety guards remain.

Dedicated Node command 44/44 includes six existing internal-transport tests,
so 38 checks are new, not 44 independent clinical cases. Backend 32/32 includes
36 Flask test-client turns with DB/external HTTP blocked and repeated replays.
All Node 2,038/2,038, full chatbot-only backend 1,246/1,246 in 643.621 seconds with
unchanged display-state fingerprint, build and eleven real local HTTP suites
pass: 750 main turns + twelve separate warning checks. Browser verifies no-comma
clarification and a fresh Filipino pala correction. Not hosted, diagnostic,
clinical or independent language accuracy. Medical rules/anatomy/approved CSV,
frozen packets and paper snapshot remain unchanged. Earlier limited physician
feedback does not approve this later interpretation. Evidence/hashes/limitations:
`CHATBOT_UNPUNCTUATED_DURATION_CHECKS.md`. Next: fixed simultaneous score/onset
uncertainty cases; two separate probes still choose a definite onset and are
explicitly excluded from the positive primary results.

## Sentence-Internal Duration (2026-10-26)

The 24-case challenge was fixed before runtime edits: eight related phrase
families across English/Filipino/Taglish with explicit reply preferences, all
right-wrist complaints, 36 turns per engine. Strict baseline 3/24 to 24/24 in
both engines; the three passing controls were single estimates. Some corrected
onsets already had correct coarse categories but retained denied wording, so
the strict metric includes history hygiene, not medical accuracy. No primary
messages or expectations changed. Uncertain/denied temporal clauses now ask for
onset; supported corrections preserve only affirmed text. Finite punctuation,
fresh-state, single-concern, earlier-onset, score and safety guards still apply.

Dedicated Node 38/38, backend 31/31 (including 36 Flask test-client turns with DB/
external HTTP forbidden), full chatbot-only backend 1,214/1,214 in 468.422 seconds
(unchanged display-state fingerprint), all Node 2,000/2,000 and build pass. The new real local
suite passes 36 main turns + three separate warnings with outage/fallback/
recovery. All ten suites pass 714 main turns + nine separate warning checks.
Local browser verifies no guessed onset and retained mild intensity through a
Filipino follow-up. Not a hosted, independent language, clinical or diagnostic
accuracy estimate. Medical rules/anatomy/model/approved CSV and frozen review
packets are unchanged; limited earlier physician feedback does not approve this
extension. Exact evidence and hashes: `CHATBOT_INTERNAL_DURATION_CHECKS.md`.
Next: separately fixed punctuation-free uncertain/corrected onset descriptions.

## Incomplete Independent Reports (2026-10-26)

Eighteen fixed-before-runtime related cases / six families / 90 turns per engine
exercise missing per-area score, onset or both. The browser baseline lost saved
details in all 18 replays and the backend lacked the report queue at all 18
entries. Both engines now pass the complete 90-turn replay without primary-case
changes. Existing single-area questions ask only missing details; the second
report never inherits the first area's facts or safety clearance. New direct
guards, Flask test-client replay and real local outage/fallback/recovery replay
pass. All Node 1,962/1,962, dedicated backend 24/24, final full chatbot-only backend
1,182/1,182 in 501.674 seconds (unchanged display-state fingerprint), build 1,499;
all nine real HTTP
suites pass 678 main turns plus six separate warning checks. A local browser
flow confirms hand/toe attribution and independent follow-ups after switching
to Filipino. No system-wide, automatic-language or clinical accuracy claim.

Exact finite scope, rejected original descriptions, test-authoring corrections,
baseline, hashes and reproduction: `CHATBOT_PARTIAL_REPORT_CHECKS.md`. Medical
rules/anatomy/approved CSV are unchanged. This interpretation extension needs
versioned clinical review; it does not inherit approval from the limited earlier
physician sample. Frozen packets and the manuscript snapshot were untouched.
Next: fixed/baselined natural sentence-internal uncertain/corrected durations.

## Transport Evidence Integrity (2026-10-26)

Test-only changes; no chatbot parsing, medical copy/threshold, model, dataset or
primary-case edits. Reproduced PowerShell wrapper exit 1 while all saved cohorts
passed; a stderr-only native program exiting 0 reproduces that false shell
failure. Capturing/returning native status explicitly fixes the reproduced
command issue. It is not definitive evidence for the older incomplete alert.
No natural chatbot failure was reproduced. Detailed safe timing/provenance and
unique complete reports now preserve failed cohorts, bad/missing results, child
timeouts and cleanup errors. A deliberate 3,800-ms synthetic delay correctly
fails EN-A turn 1 at the unchanged deadline; it is excluded from positive scores.

All Node 1,931/1,931; backend integration subset 72/72 and fixture/reporting 13/13,
not a new full-backend count. Eight local suites pass 588 main turns plus three
separate warnings; three extra initial-duration repeats pass 324 turns and a
corrected-wrapper replay passes 108. Build 1,499. No deployment, clinical or new
browser validation claim. Exact limits, diagnostics, negative-control evidence,
unchanged primary hashes and corrected commands: `CHATBOT_TRANSPORT_DIAGNOSTICS.md`.
Next: baseline incomplete two-area cases before changing their collection flow.

## Independent Supplied Details (2026-10-25)

Nine fixed-before-runtime related cases, three families across English, Filipino
and Taglish with explicit reply preferences. First selected-area routing/detail
checks improve from 0/9 to 9/9 in both engines; complete primary replays cover 27
turns each. Original fixture bytes/expectations unchanged. This is finite
conversation software evidence, not clinical or unseen/automatic-language
accuracy. Accepted reports separately state limb location, pain/aching/stiffness,
score 1-6/10 and onset. Whole messages/clauses are bounded at 480/200 characters;
two distinct anatomy groups only. Missing/severe/complex details stay on existing
paths. No medical rules, model, anatomy or approved CSV edits.

Dedicated Node 19/19 and backend 18/18, including 27 DB/external-HTTP-blocked
Flask test-client turns. All Node 1,923/1,923; build 1,499 modules. Real synthetic
HTTP 30/30 main turns, 9/9 conversations, three separate warning checks: 24
requests, 15 actual Flask replies, nine injected failures and six cooldown
bypasses. Metadata and each area's supplied facts survive mixed transport without
merging; invalid origins/cohorts and a wrong recovered severity are rejected.
Full chatbot-only backend 1,149/1,149 in 462.078 seconds, unchanged display-state
fingerprint, not the entire backend. Browser QA confirms independent
side/symptom/intensity/onset and Filipino switch.
No hosted deployment, external provider or real record use. New bilingual copy
requires future review. Full backend and compatibility evidence, hashes and
limits: `CHATBOT_AREA_REPORT_CHECKS.md`. Seven old HTTP suites passed a full
rerun; one earlier concurrent initial-duration batch failed with incomplete
diagnostics, not a proven fixed defect. Next: investigate that intermittent
transport result, then a missing per-area details challenge.

## Two-Area Shared Pain (2026-10-25)

Nine fixed-before-runtime related synthetic inputs, three groups across English,
Filipino and Taglish with explicit reply preferences. Entry routing changes from
0/9 to 9/9 per engine; complete sequential replays cover 66 turns per engine.
This measures selected conversation routing, not clinical, unseen or automatic-
language accuracy. The exact ambiguous hand/feet phrase requires confirmation.
Only one area is active; a separate second-area chip resets all prior details.
Finite whole-sentence/240-character/two-different-group limits apply. Medical
rules, anatomy, approved CSV and trained model unchanged; new conversation copy
and interpretation are not covered by earlier physician feedback.

Dedicated Node 18/18 and backend 17/17, including 66 DB/external-HTTP-blocked
Flask test-client turns. All Node 1,904/1,904 and build 1,497 modules pass.
Full backend chatbot-only 1,131/1,131 in 506.132 seconds and seven existing local
HTTP suites passed before the final queue-only safety guard; focused backend and
all Node were rerun afterward, not another final-revision full-backend result.
Browser QA confirms the selected clarification/separate-area/language flow on
synthetic local HTTP. No hosted deployment, provider or patient data use, formal
review packet changes, or independent validation claim. Exact evidence, hashes,
test-order limits and next challenges: `CHATBOT_MULTI_AREA_CHECKS.md`.

## Initial-Duration Transport (2026-10-25)

Nine fixed researcher-authored conversations / 108 turns, three related families
across English/Filipino/Taglish inputs with explicit preferences and switches.
Original messages/expectations/hash unchanged through direct fallback, mock
transport, Flask test-client and actual local HTTP replays; no primary authoring
corrections or runtime fixes needed. Real HTTP passes 36/36 turns per cohort,
9/9 conversations: 75 requests, 51 actual responses, 24 injected failures (15
unavailable/nine malformed), 18 cooldown bypasses, 15 local warning/safety bypasses
and 39 recoveries. Existing strict contracts check counters, uncertainty, details,
history, actions and warnings. Dedicated Node 17/17; thirteen backend tests
included in final integration subset 72/72 in 65.846 seconds, not a new full-
backend/chatbot-suite total. All Node 1,886/1,886, six older real local HTTP suites
and build 1,495 modules pass. No runtime/medical-rule/model/training/anatomy/CSV/
duration-policy changes, provider use or deployment. No browser/UI/hosted check
claim. These related cases are not independent clinical/diagnostic, unseen or
automatic-language accuracy. See `CHATBOT_INITIAL_DURATION_INTEGRATION_CHECKS.md`
for exact scope/hashes/commands. Next: separately fixed sentence-internal duration
clauses followed by symptom/score details, measured before parser changes.

## Initial-Duration Clauses (2026-10-25)

Fixed-before-runtime 24-case challenge, eight related groups across English,
Filipino and Taglish inputs with explicit reply preferences. Strict state/routing/
history 3/24 to 24/24 per engine; three single-estimate controls pass throughout.
Some corrected categories were already right but retained denied history; do
not call the strict improvement a category-only or clinical-accuracy result.
Original messages/expectations/hash unchanged, 36 full-dialogue turns including
twelve recoveries, no primary fixture authoring correction. Eight later guard
groups plus mock transport/Flask endpoint coverage separate; dedicated 33/33
each, backend 24.687 seconds. New splitter reuses existing duration and score
grammars with fresh/specific-body/head-detail gating and a 320-character bound.
Warnings, safety/focus and attempt budgets remain first; no medical wording/
threshold, training/model, anatomy or approved CSV changes. All Node 1,869/1,869,
full backend chatbot-only 1,101/1,101 in 437.666 seconds with unchanged display-
state fingerprint, build 1,495 modules and six prior real local HTTP suites pass.
Not the entire backend suite. Five synthetic
browser turns verify actual Flask initial clarification/language change, outage
correction, cooldown follow-up and emergency bypass: three requests, two actual
responses and one failure. No hosted deployment, provider use or clinical-
accuracy claim. See `CHATBOT_INITIAL_DURATION_CHECKS.md` for scope/hashes/commands.
Next: fixed combined initial-duration/correction conversations through real local
HTTP and recovery, completed above; later separately investigate sentence-internal
duration forms.

## Duration Transport Conversations (2026-10-25)

Nine fixed researcher-authored conversations / 108 turns, three related families
across English/Filipino/Taglish inputs with explicit preferences and switches.
Original messages/expectations/hash unchanged through fallback, Flask test-client
and actual local HTTP replays; no fixture authoring corrections or runtime fixes
needed in this task. Real HTTP passes 36/36 turns per cohort, 9/9 conversations:
78 requests, 54 Flask responses, 24 injected failures (15 unavailable/nine
malformed), 15 cooldown bypasses, 15 warning/safety bypasses and 36 recoveries.
Checks include explicit duration counters/uncertainty, history hygiene and known
detail preservation. Negative assertions reject misspellings, invalid counters/
booleans and malformed history; Python actual-counter checks reject bool-as-int.
Dedicated Node 17/17; thirteen backend checks included in final integration
subset 59/59 in 45.021 seconds, not a new full-backend/chatbot-suite total. All
Node 1,836/1,836, five older actual HTTP suites (87/87, 27/27, 60/60, 72/72, 96/96)
and build 1,493 modules pass. No chatbot runtime/medical-copy/threshold/model/
training/anatomy/CSV/duration-grammar changes, provider use or deployment. No
browser/UI or hosted verification claim. Not unseen, independent clinical,
diagnostic or automatic-language accuracy. See `CHATBOT_DURATION_INTEGRATION_CHECKS.md`
for hashes, limits and commands. Next: separately fixed initial/all-in-one duration
ambiguity challenge, before parser changes, completed above. Preliminary physician
feedback and the formal independent review process remain as stated above.

## Pending-Duration Replies (2026-10-25)

Fixed-before-runtime challenge: 24 cases/eight related groups across English,
Filipino and Taglish inputs with explicit reply preferences, 60 complete dialogue
turns. Original messages/expectations/hash unchanged. Strict state/routing/context
6/24 to 24/24 per engine; six controls pass throughout. Some strict failures were
denied-history retention despite correct categories, not wrong-category routing.
Eight later guard groups plus mock transport/Flask endpoint coverage are separate;
dedicated 33/33 each, backend 27.087 seconds. Whole pending-duration grammar only,
160-character bound; existing detectors/category thresholds/copy/clarification
budget unchanged. Clear body/side/severity survive, supported corrections retain
only affirmed onset; single estimates/same-category alternatives retain wording.
Guards exposed uncertain replacements and unknown detector results accepted as
clear, now clarified. A test import correction is not a behavior improvement.
All Node 1,819/1,819, full backend chatbot-only 1,055/1,055 in 416.589 seconds,
five old real local HTTP suites (87/87, 27/27, 60/60, 72/72, 96/96) and build
1,493 modules pass. Existing display-state fingerprint unchanged. Not the entire
backend suite. Six synthetic browser turns verify Flask,
language switching, outage correction/cooldown and emergency bypass: four chat
requests, three actual responses, one failure. No provider/hosted deployment,
medical wording, model/training, anatomy or approved CSV changes. See
`CHATBOT_DURATION_REPLY_CHECKS.md` for hashes, scope and reproduction. Not unseen,
independent clinical/diagnostic or automatic-language accuracy. Next: separately
fixed duration conversations through real local HTTP and failure/recovery with
explicit duration counters/history checks, completed above.

## Score Transport Conversations (2026-10-25)

Nine researcher-authored conversations / 96 turns, three related families across
English/Filipino/Taglish inputs with explicit reply preferences and language
switches. The saved fixture/messages/expectations/hash remained unchanged through
direct fallback, Flask test-client and real local HTTP replays. Actual local HTTP
passes 32/32 turns per cohort, 9/9 conversations: 63 requests, 42 actual Flask
responses, 21 injected failures, 21 cooldown turns, 12 local warning/safety
bypasses and 27 recoveries. Explicit score counters, uncertainty and collected-
history checks supplement existing state, language, action and preservation
checks; Python counter assertions reject boolean-as-integer equivalence.
Dedicated Node 17/17; 13 new backend checks included in the final 46/46 integration
subset (30.137 seconds), not a new full-backend/chatbot-suite result. All Node
1,786/1,786, old real local HTTP 87/87, 27/27, 60/60 and 72/72 and build pass.
No runtime/medical-copy/threshold/model/dataset/anatomy or score-policy changes;
no hosted/browser validation, clinical-accuracy gain or deployment. See
`CHATBOT_SCORE_INTEGRATION_CHECKS.md` for hashes, scope and commands. Not unseen,
independent clinical, diagnostic or automatic-language accuracy. Next: separately
fixed full-dialogue duration uncertainty/contradiction challenge, completed above.
Independent review stays pending; Groq remains synthetic-only and separate.

## Sentence-Internal Scores (2026-10-24)

Fixed-before-runtime challenge: 24 cases/eight related groups/three input cohorts
with explicit reply preferences, original inputs/expectations/hash unchanged.
Strict state/routing/context 6/24 to 24/24 per engine; state/category alone 9/24
to 24/24. Twelve uncertain/denied scores previously became definite, three
affirmative-first corrections selected denied categories, three denial-first
corrections had correct categories but retained rejected text. Three exact-score
and three prior uncertainty controls passed throughout. Final fixed dialogues
cover 39 turns including fifteen clear-score recoveries. Eight later guard groups
plus transport/endpoint check separate, dedicated 33/33 each. A guard assumption
about existing severe/recent versus several-day routing was corrected without
runtime changes or clinical validation. Existing initial-message parser now
accepts selected score clauses before a finite trailing onset; fresh single-
concern/body/symptom gating, 320-character limit, warning priority and bounded
clarification remain. All Node 1,769/1,769, backend chatbot-only 1,009/1,009 in
401.956 seconds, unchanged display fingerprint, build 1,491 modules and old actual
local HTTP 87/87, 27/27, 60/60 and 72/72 pass. Five synthetic browser turns verify
actual Flask, outage/cooldown fallback, retained onset and current warning. No
new medical copy/thresholds, model/dataset/anatomy changes or live deployment.
See `CHATBOT_INLINE_SCORE_CHECKS.md` for hashes, scope and chronology. Not
independent clinical, diagnostic or language accuracy. Its real local HTTP
score-conversation follow-up is completed above. Independent review remains
pending; Groq stays synthetic-only and separate.

## Initial All-In-One Scores (2026-10-24)

Fixed-before-runtime challenge, 24 cases/eight related groups across three
input cohorts with explicit reply preferences. Original inputs, expectations and
hash unchanged. Strict state/routing/context 6/24 to 24/24 each; state/category
alone 9/24 to 24/24. Twelve uncertain/denied initial scores previously became
definite, three affirmative-first corrections chose the denied category, three
denial-first corrections had correct categories but retained rejected text, and
six exact-score controls passed throughout. Final fixed dialogues cover 36 turns,
including twelve recoveries. Eight later guard groups plus transport/endpoint
check separate; dedicated 33/33 each. Two guard authoring assumptions corrected,
not clinical improvements. All Node 1,736/1,736, backend chatbot-only 976/976 in
433.795 seconds, unchanged display fingerprint, build 1,491 modules and old
actual local transport suites 87/87, 27/27, 60/60 and 72/72 pass. Five synthetic
browser turns include actual Flask, fallback during injected outage, cooldown
completion and current warning. Finite suffix grammar, selected separators,
320-character limit and caller-validated fresh single-concern facts; clear onset
and side survive, uncertain score text does not enter collected history. No new
medical copy/thresholds, model/dataset/anatomy changes or live deployment. See
`CHATBOT_INITIAL_SCORE_CHECKS.md` for hashes, exact bounds and chronology. Not
independent clinical, diagnostic or language accuracy. Its sentence-internal
follow-up is completed above. Independent clinical/Filipino review remains
pending; Groq lab stays synthetic-only and separate.

## Negated And Qualified Scores (2026-10-24)

Fixed-before-runtime 24-case set, eight related groups/three input cohorts with
explicit reply preferences, original messages/expectations/hash unchanged. Strict
state/routing/context: 6/24 to 24/24 each engine; state/category excluding rejected-
text hygiene: 9/24 to 24/24. Twelve denied/qualified cases previously accepted a
definite score, three affirmative-first corrections selected the denied category,
three denial-first corrections had correct categories but retained denied text,
and six exact-score controls passed throughout. Final fixed dialogues cover
60 turns including twelve clarification recoveries. Eight later guard groups
plus transport/endpoint check are separate; dedicated 33/33 each. All Node
1,703/1,703, backend chatbot-only 943/943 in 444.145 seconds with unchanged
display fingerprint, build 1,489 modules and old real local transport suites
87/87, 27/27, 60/60 and 72/72 pass. Six synthetic browser turns verify actual
Flask, language change, correction during outage, cooldown follow-up and warning
priority. Finite whole statements only at pending severity, maximum 160
characters; no new clinical copy/thresholds, dataset/model/anatomy changes or
hosted deployment. See `CHATBOT_SCORE_STATEMENT_CHECKS.md` for chronology,
hashes, guards and limits. Not independent clinical or language accuracy.
Its initial all-in-one suffix follow-up is completed above. Independent clinical/
Filipino review remains pending; Groq stays separate and synthetic-only.

## Score Ambiguity (2026-10-24)

Fixed-before-runtime 24-case set, eight related groups/three input cohorts with
explicit reply preferences; original inputs/expectations unchanged. State/routing
passes 18/24 before and 24/24 after per engine. Strict score including new targeted
wording is 6/24 to 24/24; twelve cases previously already clarified generically,
six previously accepted an estimate/range as definite, and six are controls.
Do not conflate copy changes with safety/clinical accuracy gains. Finite whole-
answer pending-severity clarification shares the existing word map, preserves
context and a one-extra-attempt budget, and records remaining uncertainty without
guessing. Eight later guard groups plus transport/endpoint check separate;
dedicated 33/33 each. All Node 1,670/1,670, backend chatbot-only 910/910 in 357.012
seconds, unchanged display fingerprint, build 1,487 modules and old real local
transport suites 87/87, 27/27, 60/60 and 72/72 pass. Six synthetic UI turns include
Flask, language change, injected outage, bounded uncertainty, correction and a
warning. New conversation copy, but unchanged medical urgency thresholds,
dataset/model/anatomy. See `CHATBOT_SCORE_AMBIGUITY_CHECKS.md` for hashes, exact
scope and unresolved full-parser coverage. Not independent clinical or bilingual
accuracy. Its negated/qualified-score dialogue challenge is completed above.
Independent clinician/Filipino review remains pending; Groq stays synthetic-only
and separate.

## Polite Short Scores (2026-10-24)

Fixed-before-runtime challenge: 24 cases, eight related groups across English,
Filipino and Taglish inputs with explicit reply preferences; original inputs
and expectations unchanged. Both engines: 6/24 before, 24/24 after (2/8 to 8/8
per cohort). Shared finite whole-answer grammar accepts digits and existing
number words with selected polite particles only at pending severity. No new
clinical thresholds or medical copy. Seven later guard groups and one transport/
endpoint test per engine are separate; dedicated 32/32 each. All Node 1,637/1,637,
build 1,485 modules, old real local transport suites 87/87, 27/27, 60/60 and
72/72 pass. Final backend chatbot-only 877/877 in 276.015 seconds, unchanged
display-state fingerprint; the full run was repeated after the fixture-budget
fix. Nine synthetic browser turns verify actual Flask, dose rejection,
outage/cooldown and warning priority. Dataset/model/anatomy unchanged. Test budget
and malformed-mock authoring corrections are documented, not accuracy gains.
See `CHATBOT_SHORT_SCORE_CHECKS.md` for hashes, exact bounds and verification.
Not independent language, diagnostic or clinical accuracy. Next: a fixed
approximate/conflicting-score challenge; independent clinician/Filipino review
remains pending, and the Groq lab remains separate from production.

## Multi-Concern Transport (2026-10-24)

Original Flask/browser-fallback flow: nine conversations / 72 turns, three
related families across English/Filipino/Taglish inputs with explicit reply
preferences. Real local HTTP passes 24/24 turns per cohort: total 45 requests,
30 actual Flask replies, 15 injected failures, 15 cooldown turns, 12 local
warning/safety bypasses and 15 recoveries. Context, focus/counter, fresh
side/score/onset, summaries and action boundaries are checked. Dedicated Node
17/17, Python 13/13, all Node 1,605/1,605, existing real local transport suites
87/87, 27/27 and 60/60 and build pass. Backend chatbot-only: 845/845 in 214.684
seconds, unchanged display-state fingerprint. Initial test-input and unordered-location
comparison corrections are documented; no runtime, medical-rule or dataset
change, and no before/after accuracy gain. See
`CHATBOT_SCOPE_INTEGRATION_CHECKS.md` for hashes, exact corrections and limits.
No new hosted/browser or full-backend result is implied. This is not independent
clinical/bilingual accuracy. Next: separately fixed polite short-score challenge;
independent clinical/Filipino review remains open. Groq lab stays separate.

## Multi-Concern Paraphrases (2026-10-23)

Fresh fixed-before-runtime 24-case challenge, eight related groups across three
input cohorts with explicit output preference: 6/24 to 24/24 each engine, 2/8 to
8/8 per cohort. Original inputs/expectations unchanged. Finite punctuation and
conjunction coverage asks for a single concern without shared details; repeated
conflicting sides/onsets cannot escape pending focus by naming one body type.
Eight later guard groups plus transport/endpoint check are separate, dedicated
33/33 each. All frontend 1,579/1,579, full backend 1,228/1,228 in 304.447 seconds,
old display-state fingerprint unchanged, build 1,483 modules and old real local
87/87, 27/27, 60/60 transport turns pass. Ten synthetic UI turns include actual
Flask, injected outage, fresh corrected details, cooldown and local warning.
See `CHATBOT_SCOPE_PARAPHRASE_CHECKS.md` for hashes and exact limits. No new
clinical wording/thresholds, training/model or anatomy changes. Not independent
language or clinical accuracy. Next: new fixed multi-turn real-HTTP transport
coverage for these paraphrases; independent review remains pending.

## Finite Typo Tolerance (2026-10-22)

Fixed-before-runtime challenge: 36 cases, twelve related groups across English,
Filipino and Taglish inputs with explicit output preference. Browser 9/36 and
Flask 8/36 before, 36/36 each after; original expectations/messages unchanged.
Nineteen additional whole-token variants are shared by both engines. Eight
later guard groups and one transport/endpoint test per engine are separate;
dedicated 45/45 each. A guard exposed an existing denied-Filipino-severity bug,
now fixed using the existing severity vocabulary, not altered thresholds.
All frontend 1,546/1,546 and backend 1,195/1,195 (264.430 seconds), unchanged
display-state fingerprint, build 1,483 modules and old real local 87/87, 27/27,
60/60 transport turns pass. Eight synthetic browser turns include Flask, an
outage, retained context/denial and a local warning. See `CHATBOT_TYPO_CHECKS.md`
for final full-backend result, hashes and verification limits. No unseen-case,
automatic-language, diagnostic or clinical accuracy claim. Next: a fresh fixed
multi-body-part/correction paraphrase challenge; independent review remains open.

## Ambiguity Transport And Context Checks (2026-10-22)

New nine-conversation / 60-turn local Flask/Node suite passes 20/20 turns per
English, Filipino and Taglish cohort, with explicit reply preference. Three
related translated families, not nine independent clinical cases. Total 45
requests / 36 Flask replies / nine injected failures; six cooldown and nine
urgent/emergency bypass turns, nine recoveries. Strict action, feedback,
navigation and context-preservation checks include a used clarification budget.
Transport-label and empty optional-field evaluator corrections are test-authoring
issues, not product accuracy gains; messages/clinical expectations unchanged.
New frontend 14/14, backend endpoint 10/10; all frontend 1,501/1,501, 154 focused
backend in 42.206 seconds, build 1,482 modules, old real suites 27/27 and 87/87
turns pass. Not a new full-backend or hosted/browser test. Runtime, training,
model, medical copy, anatomy and frozen review packets unchanged. See
`CHATBOT_AMBIGUOUS_INTEGRATION_CHECKS.md`. Independent clinical/language review
remains pending. Next: a fresh fixed multi-body/correction paraphrase challenge.

## Ambiguous Follow-Up References (2026-10-22)

Fixed 24-case development challenge, eight related patterns/three input cohorts
with explicit output language: 9/24 to 24/24 each engine (3/8 to 8/8 per cohort).
Original inputs/expectations unchanged; eight later guard groups separate,
dedicated 32/32 each. Finite whole-clause clarification avoids inferred medicine,
action or diagnosis while retaining pending details and safety priority.
Full backend 1,140/1,140 in 306.213 seconds, prior display-state fingerprint
unchanged; frontend 1,487/1,487, build 1,482 modules and existing real transport
27/27 and 87/87 turns pass. Five isolated browser turns pass, including actual
Flask, injected outage and local warning; no all-new-case real-HTTP or mobile
claim. See `CHATBOT_AMBIGUOUS_REFERENCE_CHECKS.md` for hashes and deployment
identity/current-health evidence (`84fe054c`, not hosted chat verification).
No old medical copy/rules, training/model or anatomy changes; frozen review
material untouched. Independent review remains pending. Next: fixed multi-turn
real-HTTP cases.

## Informal Diagnosis / Medicine Requests (2026-10-20)

Fixed 24-case development challenge, eight related patterns across three input
groups with explicit reply language: 6/24 to 24/24 each engine (2/8 to 8/8 per
group), original inputs/expectations unchanged. Eight later guards separate,
dedicated 32/32 each. Finite request grammar expands while the existing medical
limitation copy/prompts/sources remain fingerprint-identical. Water/stretching,
ordinary history and definitions stay separate. All frontend 1,448/1,448, build
1,481 modules and both existing real transport suites (27 and 87 turns) pass.
Seven local synthetic browser turns pass (six requests / four Flask / two
unavailable; current warning local), screenshots inspected, helpers/history/tabs
cleaned. Final full backend 1,103/1,103 in 556.983 seconds, prior display-state
fingerprint unchanged; see
`CHATBOT_INFORMAL_BOUNDARY_CHECKS.md` for release status. No training/model,
numeric thresholds, old medical rules, anatomy or frozen review material changed.
New interpretation still needs independent review; not clinical, automatic
language or independent bilingual accuracy. Next: ambiguous follow-up references.

## Diagnosis / Medicine Boundaries And Integration (2026-10-20)

Two sequential tasks: fixed 18-case boundary challenge, six related patterns
across three input groups with explicit reply language, 3/18 to 18/18 each
engine; six later guard groups separate. Then a separately versioned nine-
conversation / 27-turn local transport challenge: all pass with 21 chat requests,
12 Flask replies, nine injected failures, three cooldown and three local warning
turns, three recoveries. These are three translated families, not nine independent
clinical cases. Initial new symptom-row assertions and an empty-text-key guard
were corrected as test authoring issues, not product accuracy improvements.
See `CHATBOT_BOUNDARY_CHECKS.md` for chronology, sources, hashes and release status.
Final frontend 1,416/1,416 and build 1,481 modules pass; final full backend
1,071/1,071 in 566.598 seconds after the water/stretching exclusion, prior display-
state fingerprint unchanged. Old 87-turn real integration passes.
No old expectations, training, model, anatomy, numeric thresholds or frozen
review material changed. New interpretation/copy needs independent review;
not clinical or independent bilingual accuracy. Next: broader informal
diagnosis/medicine phrasing and ambiguous requests.

## Educational Questions Versus Personal Symptoms (2026-10-20)

Fixed 24-case development challenge, eight related groups across three input
cohorts, explicit reply preference: 6/24 to 24/24 per engine (2/8 to 8/8 per
cohort). Inputs/expectations unchanged after baseline. Eight later guard groups
separate, dedicated 32/32 each. Four finite source-linked definitions are kept
out of symptom facts; current/pending warnings retain priority. Selected unknown
terms receive a limitation, not a diagnosis. A broader unknown-term matcher
caused 12 old frontend failures; finite term matching repaired them without
changing old expectations. All frontend 1,381/1,381, build 1,479 modules and
existing real transport 9/9 conversations / 87/87 turns pass. Final full backend
1,047/1,047 in 560.647 seconds, prior display-state fingerprint unchanged.
See `CHATBOT_EDUCATION_CHECKS.md` for sources, hashes,
browser evidence and release status. No training/artifact/anatomy/old-medical-rule
edits. New educational copy and interpretation need independent clinical/language
review; frozen review packets untouched. Not clinical or bilingual accuracy.
Next: fixed personal diagnosis/medication-question challenge.

## Current Reports Versus Sample Text (2026-10-18)

Fixed 24-case development challenge, eight related groups across three input
cohorts, explicit reply preference: 9/24 to 24/24 per engine (3/8 to 8/8 per
cohort). Inputs/expectations unchanged after baseline. Eight later guard groups
separate, dedicated 32/32 each. Finite report-context grammar excludes selected
sample/hypothetical fragments, preserves actual facts and existing safety
questions, and avoids routine third-person replacement of personal details.
Current caregiver warnings retain priority; excluded emergency examples get a
conditional reminder. This changes interpretation and safety wording; independent
review is pending. All frontend 1,349/1,349, build 1,477 modules and existing
real transport 9/9 conversations / 87/87 turns pass. Full backend 1,015/1,015 in
424.541 seconds, earlier display-state fingerprint unchanged. Exact release
checkpoint is recorded in `CHATBOT_REPORT_CHECKS.md` after verification. No training,
artifact/anatomy/old-medical-rule edits, no clinical/bilingual accuracy claim,
and frozen review packets untouched. Next: educational orthopedic questions.

## Finite Spelling And Short Text (2026-10-18)

Eight authored pattern groups across three related input cohorts, 24 cases
total, explicit reply preference. Corrected pre-implementation baseline 12/24
each engine to 24/24 each, plus eight later guard groups per engine. Initial
10/24 baseline contained two overstrict test assertions about erasing valid
details on unknown bodies; corrected before runtime edits, not an improvement
claim. Selected spelling/number-unit aliases, Taglish possessives and denied
predicates changed; no advice/threshold/training/artifact/anatomy changes. See
`CHATBOT_SPELLING_CHECKS.md` for commands, complete checks, hashes, browser proof,
release identity and limits. All frontend 1,317/1,317 and existing real transport
9/9 conversations / 87/87 turns pass; full backend 983/983 in 444.470 seconds,
earlier display-state fingerprint unchanged. Not clinical, unseen-language or general
bilingual accuracy; independent review and frozen packets remain separate.

## Mixed-Language Transport Integration (2026-10-18)

Nine conversations / 87 turns / 648 declared expectations, three translated
scenario families in English-led/Filipino-led/Taglish forms. Explicit reply
language is checked every turn; this is not automatic detection or independent
language accuracy. Corrected standalone baseline already passes 9/9 and 87/87
each engine, so no runtime logic was changed. Real loopback Flask/frontend run
also passes 9/9, 87/87: 51 chat POSTs, 42 real Flask replies, nine injected
failures, nine recoveries, 15 local cooldown and 21 local warning turns. Source
and request assertions reject an accidental all-fallback run. This tests engine/
HTTP integration, not complete production behavior or clinical correctness.
Final frontend 1,285/1,285, full backend 951/951 and build pass; prior display
fingerprints unchanged. Authoring corrections, hashes, manual browser evidence
and release status are in `CHATBOT_INTEGRATION_CHECKS.md`. Frozen review material
untouched; independent clinical/language review remains pending.

## Partial Body And Side References (2026-10-17)

Fixed development challenge improved 6/24 to 24/24 per engine, original inputs
and expectations unchanged. Eight English/Filipino/Taglish cases per cohort,
explicit reply language; modes 18 reference / 3 explicit / 3 warning. Eight
later guard groups are separate, 32/32 dedicated each. All frontend 1,270/1,270
and build pass; full backend 941/941, earlier display fingerprints unchanged.
Release identity/health checkpoint is recorded below. Twelve local synthetic
browser turns covered fresh confirmation/details, Filipino outage fallback,
side-only clarification and retained warning priority. Finite grammar, later
guard repairs, hashes and release status in `CHATBOT_REFERENCE_CHECKS.md`.
These are implementation-informed checks, not unseen, clinical, diagnostic or
independent language accuracy. Independent review remains pending.

## Multi-Body And Reference Clarification (2026-10-17)

Fixed development challenge improved 6/24 to 24/24 per engine, original inputs
and expectations unchanged. Eight English/Filipino/Taglish cases per cohort,
explicit output language; final modes 18 focus / 3 shared / 3 warning. Eight
later guard groups per runner are separate (32/32 dedicated each). All frontend
1,238/1,238, full backend 909/909 and build pass. Earlier display fingerprints
still match. Selected independent concerns now request one focused restatement
instead of sharing details; existing shared-predicate behavior remains. Nine
local synthetic browser turns covered healthy Flask, injected outage and warning
priority. Finite grammar, hashes and release evidence: `CHATBOT_SCOPE_CHECKS.md`.
These are implementation-informed software checks, not unseen, clinical,
diagnostic or independent language accuracy. Independent review remains pending.

## Rendered Symptom Summaries (2026-10-17)

Fixed development challenge improved from 0/24 fallback and 19/24 Flask to 24/24
each without changing original inputs/expectations. Eight EN/FIL/Taglish scenarios
per cohort, explicit output language. Pre-edit state-sequence fingerprints remain
identical; this task changes display only, not classification or medical urgency.
Eight later guard groups per runner are separate. All frontend 1,206/1,206, full
backend 877/877 and build pass; release details in `CHATBOT_SYMPTOM_SUMMARY_CHECKS.md`.
Eight local browser turns verified the original missing swelling, Filipino outage
row, corrections and warning priority. No new failure observed in that finite
session. This does not validate all labels, symptom-location associations or
clinical/bilingual accuracy; independent review remains pending.

## Compound Recurrence (2026-10-17)

Fixed development baseline 12/24 in each engine improved to 24/24 without changing
original inputs/expectations. Eight cases per English/Filipino/Taglish cohort,
explicit output language; eight later guard groups per runner are separate.
Combined with prior recurrence: 58/58 each. All frontend 1,174/1,174, full backend
845/845 and build pass; release checkpoint in `CHATBOT_COMPOUND_RECURRENCE_CHECKS.md`.
Ten synthetic browser turns are NOT an overall all-pass: English post-screen
guidance omitted reported swelling from `Your symptoms` despite correct fresh
timing and warning routing. Next task explicitly targets summary faithfulness.
These are implementation-informed software checks, not clinical, diagnostic,
unseen-case or independent language accuracy. Independent review remains open.

## Recurring Pain Dialogue (2026-10-16)

Fixed pre-edit challenge: 4/18 to 18/18 per engine, original inputs/expectations
unchanged. Six English, six Filipino and six Taglish cases, with explicit output
language. Eight later guard groups per runner are separate (26/26 dedicated each).
All frontend checks 1,142/1,142, full backend 813/813 and build pass; release status in
`CHATBOT_RECURRENCE_CHECKS.md`. Nine local synthetic browser turns covered healthy
Flask and injected outage recurrence plus retained uncertainty. This is selected
conversational behavior, not unseen, clinical, diagnostic or bilingual accuracy.
No model training or frozen-review-packet access. Independent review is pending.

## Breathing Warning Challenge (2026-10-16)

Fixed development challenge: 16/24 to 24/24 in each engine, unchanged original
inputs/expectations. There are 8 cases per English/Filipino/Taglish cohort with
explicit output language; these are not unseen or clinician-labeled cases.
Six later guard groups are separate from the denominator. Final all-frontend
checks 1,116/1,116, full backend 787/787 and build pass; release checkpoint and source
limits are in `CHATBOT_BREATHING_CHECKS.md`. The original standalone Filipino
failure and unknown-update warning loss are now handled in the covered paths.
The new policy changes safety routing and adds advice, not trained-model accuracy.
Ten synthetic browser turns include the original failed sequence and denial-list
boundary. Independent clinical/bilingual validation remains pending.

## Warning Transport Contract (2026-10-16)

A 24-scenario software matrix improved from 16/24 frontend and 0/24 paired
Flask/API contracts to 24/24 each. Scenarios reuse complaint/answer paths in English
and Filipino; they are not unique clinical cases or a diagnostic accuracy score.
Pre-fix content/state fingerprints remain unchanged. Later guard groups bring
dedicated totals to 30/28; all frontend 1,086/1,086, full backend 757/757 and build
pass. `CHATBOT_WARNING_TRANSPORT_CHECKS.md` records the response flags, optional
backward-compatible API field and read-only release checkpoint.

Ten-turn local browser session is NOT all-pass: standalone `Hirap akong huminga`
after retained nerve uncertainty failed to escalate and lost visible warning
advice in the generic scope reply. The known chest/breathing combination worked.
That failed language/context check was outside the passing metadata matrix and
was addressed in the later breathing task above. Neither task establishes broad
safety or Filipino accuracy.

## Historical-Only Dialogue (2026-10-16)

Fixed researcher-authored challenge: 11/24 to 24/24 per engine, with unchanged
messages/expectations. Historical-only 0/12 to 12/12; controls 11/12 to 12/12.
There are 8 cases each in English, Filipino and Taglish, with explicit reply
language. Six later guard groups are separate; dedicated runners pass 30/30.
All frontend tests pass 1,056/1,056, full backend 729/729 and build passes. Release status,
hashes and eight synthetic browser turns are in `CHATBOT_HISTORICAL_CHECKS.md`.
This tests bounded dialogue behavior, not clinical resolution, automatic language
detection or independent bilingual accuracy. Existing safety precedence remains;
generic uncertain-screen transport flags need a separate audit next.

## Leg Scope Challenge (2026-10-16)

Both engines improved from 8/24 to 24/24 on a fixed researcher-authored challenge
without weakening its expectations: uncertain 0/8 to 8/8, historical 3/8 to 8/8,
mixed-body 5/8 to 8/8. Language cohorts are 9 English, 9 Filipino, 6 Taglish;
output language is explicit, not a language-detection score. Four later guard
groups are separate from the unique-case denominator. Final selected frontend
checks 784/784, full backend 699/699 and build pass. Local browser checks include
one real Flask response and one injected HTTP-503; warning bypasses are local.
See `CHATBOT_LEG_SCOPE_CHECKS.md` for limits, source and hashes. This is not unseen,
clinical, diagnostic or independent bilingual accuracy. The historical-only UX
issue observed then is addressed by the later bounded dialogue task above.

## Leg Warning Routing (2026-10-15)

The new additive rule escalates matched leg swelling/colour reports without
waiting for pain-score questions or requiring fever, and reuses neutral emergency
copy for matched leg plus chest/breathing reports. Original development baselines
were 1/9 frontend and 1/8 backend methods (25 failure reports including subtests).
Unchanged original expectations pass; later boundaries bring focused totals to
12/10. Final focused backend selection is 27/27. Selected frontend/software suite
756/756 and build pass; full-backend chronology and release status are recorded
in `CHATBOT_LEG_WARNING_CHECKS.md`. Finite coverage, independent translation and
clinical review remain open. This does not measure diagnostic accuracy or make a
negative match safe. Trained model/data and old warning patterns are unchanged,
but routing/urgency behavior for these new combinations does change.

## Region Care Selection (2026-10-15)

Known non-joint locations no longer inherit generic joint care under the joint
default. A shared bilingual policy changes advice/display selection, not model
classification or urgency. Safety advice is visible outside details and retained
once in ordinary completed follow-ups. Original baselines were 2/8 frontend and
2/6 backend methods (15 failure reports including subtests); unchanged initial
expectations now pass. Added boundary groups bring focused totals to 11/9.
Final selected frontend/software suite 744/744, full backend 659/659 and build
pass. Ten local synthetic browser turns verify healthy/failure and responsive
presentation. See `CHATBOT_REGION_CARE_CHECKS.md` for sources and fingerprints.
These are researcher-authored regressions, not independent clinical/bilingual
accuracy. Calf/thigh non-musculoskeletal warning screening remains the next audit;
the added conditional safety copy is not a DVT detector or exclusion rule.

## Non-Injury Warning Replies (2026-10-15)

Existing limb emergencies no longer assume an injury when none is affirmed.
Both engines reuse the existing neutral medical-emergency wording; warning
recognition, numeric thresholds, learned model/data and self-care text are
unchanged. Initial checks passed 5/9 frontend and 3/6 backend methods (14 failure
reports). Unchanged initial expectations now pass; two later boundary groups
bring current focused totals to 11 frontend / 8 backend. The selected frontend
suite passes 733 checks, the final full backend suite passes 650 tests and build
passes. These researcher-authored copy checks
are not independent clinical or bilingual accuracy. Existing-care lists are
nonempty and expand in the inspected English Flask / Filipino fallback UI;
clinical advice appropriateness remains unverified. See
`CHATBOT_LIMB_REPLY_CHECKS.md` for references, fingerprints and limitations.

## Anatomy Phrase Challenge (2026-10-15)

The fixed researcher-authored 48-case set initially passed 17/48 in fallback
and 23/48 in Flask; unchanged core expectations now pass 48/48 in both engines.
Each language cohort has 12 location cases, two ambiguous cases and two controls.
Baseline English/Filipino/Taglish counts were 6/7/4 out of 16 in fallback and
9/7/7 out of 16 in Flask. This is a development set, not an independent holdout.
Selected output languages are explicit, not an automatic-language accuracy test.
Four later grouped guards are separate from the before/after comparison.
Each current runner has 53 tests/methods. The selected frontend suite passes
722 checks, the full backend suite passes 642 tests and the production build
passes. Existing trained model preprocessing,
artifact/data, numeric thresholds, advice and frozen packets are unchanged.
Assessment normalization and clarification routing changed; independent clinical
and language review remain pending. `CHATBOT_ANATOMY_PHRASE_CHECKS.md` records
the fixed fingerprint, exact limits and isolated browser/fallback verification.

## Anatomy Coverage (2026-10-15)

Coverage is prioritized before further accuracy work at the user's request.
83 shared locations/structure groups have 375 distinct aliases. Catalog-derived
tests verify exact-term implementation, not independent bilingual or clinical
accuracy. Model feature preprocessing, trained artifact and training data remain
unchanged; anatomy expansion is confined to assessment normalization/extraction
and downstream presentation. Historical comparison expectations were not tuned
or weakened. Warning matching no longer joins input copies; explicit joint-first
English/Filipino patterns preserve an existing urgent regression on real text.
`CHATBOT_ANATOMY_COVERAGE.md` records scope, primary references and limitations.
Frozen clinician packets remain unchanged and independent review is pending.

## Emergency Reply Copy (2026-10-14)

Recognized saddle/control warnings now receive a shared bilingual medical-emergency
reply instead of injured-limb instructions. The expanded focused baseline passed
42/44 frontend tests; backend had two failing methods with five bilingual/API
failure reports out of 43 methods. After the fix, unchanged copy checks pass;
later guards preserve general-warning precedence and mental-health wording.
44 frontend checks, 43 backend methods, selected software suite 579/579, full
backend 500/500 and build pass. Six local UI turns include one real Flask response,
one injected failure and four immediate warning bypasses. Recognition rules,
numeric thresholds, training model/data and frozen review packets are unchanged.
Response wording and backend emergency chips changed; independent clinical and
Filipino review remain pending. `CHATBOT_EMERGENCY_COPY_CHECKS.md` records sources,
fingerprints and limits. Next: audit other non-injury emergency reply families.

## Warning Paraphrases (2026-10-14)

The 36-case researcher-authored set initially passed 20/36 fallback and 21/36
Flask matches. English and Filipino cohorts each passed 5/10; Taglish passed
6/10 fallback and 7/10 Flask; six guards passed 4/6 in both. Each language cohort
contains five positives and five negatives. The unchanged core expectations now
pass 36/36 in both engines. Eight additional balanced boundary examples also
pass, separate from the original before/after comparison. This is development
recognition evidence, not overall bilingual or clinical accuracy.

Explicit raw-input saddle/control patterns replace five broad duplicate-prone
patterns. Bounded compound denials reduce observed false alarms without hiding
another emergency. Independent clinical/Filipino review of changed warning
recognition remains pending. Medical response text, numeric thresholds, training
data, learned model and frozen packets are unchanged. 576 selected frontend
checks, 497 backend tests and build pass. Eight final local browser turns include
three real Flask responses, one injected failure and four immediate raw-warning
bypasses. `CHATBOT_WARNING_PARAPHRASE_CHECKS.md` records sources, fingerprints and
limits. This recognition checkpoint preceded the separate response-copy change above.

## Precise thigh location (2026-10-13)

The corrected location baseline passed 7/16 fallback checks and 2/7 backend
test methods (ten input cases are grouped in one method). The same expectations
now pass 16/16 and 7/7; later advice/category preservation and explicit-location
correction guards bring current coverage to 18 frontend checks and 9 backend
methods. The selected frontend/software suite passes 535 checks, the full backend
run passes 456 tests, and the later expanded focused backend suite passes 9 tests.
Production build passes.
`hita` now normalizes to `thigh`, not `leg`; `binti` stays `leg`. Plural thigh
and bilateral wording retain location and side. A bounded noun-first denial is
excluded from assessment parsing without modifying raw warning checks. Existing
advice, numeric thresholds, warning rules, trained model and frozen packets are
unchanged. These are development software checks, not clinical or population
bilingual accuracy. See `CHATBOT_BODY_LOCATION_CHECKS.md` for browser evidence
and the newly observed emergency-paraphrase gap, which is the next priority.

The existing 103-case ablation was rerun on the unchanged benchmark fingerprint
`59cec666cdb0f13bbb07d3d34db6bbd8edf29fbda0318530319b691611b7fb61`.
Shared normalization changes model-only routing from the historical 37/48 to
38/48 (reported rate 0.792), and combined checks to 38/103 (0.369). Rule-only
and hybrid remain 103/103. This is not a retrained-model or independent improvement
claim; the original September results below remain historical evidence.

## Bilingual presentation (2026-10-13)

Corrected display baselines passed 3/6 fallback and 3/7 Flask checks; identical
expectations now pass 6/6 and 7/7. Four later checks per engine bring current
coverage to 10/10 frontend and 11/11 backend. Changes translate only known display
labels, including compound symptoms and injury-concern variants, and correct side
wording. They do not change extraction, classification, safety or advice. Seven
local browser turns verify actual Flask labels, English switching, localized
followups, existing nerve screening and fallback wording. 511 frontend/software
checks, 444 backend tests and build pass. `CHATBOT_DISPLAY_CHECKS.md` records
fingerprints and limitations. This is software/presentation evidence, not clinical
or general bilingual accuracy. Frozen packets are unchanged. Next: precise body
recognition, starting with the observed `hita` to `binti` generalization.

## Reviewed booking handoff (2026-10-13)

Fifteen synthetic handoff checks initially passed 13/15 after three targeted
compound-label checks were added to an already-passing 12-check baseline; the
same fifteen now pass. Only recognized compound labels in Filipino booking review
are translated; no NLP classification or triage changes were made. Corrected
keyboard visibility checks pass 8/8 versus 6/8 before the dialog focus fix.
Nineteen local browser turns exercise Flask and fallback summaries, corrections,
new concerns, explicit patient edits, cancellation, refresh and small screens.
The combined frontend/software suite passes 501/501, 433 backend tests pass, and
build passes.
`CHATBOT_BOOKING_HANDOFF_CHECKS.md` records fingerprints, counters and limits.
This is software/workflow evidence, not a clinical or bilingual accuracy result.
No hosted records/accounts or frozen packets changed. Next: remaining Filipino
assessment labels/follow-up prompt presentation; independent reviews stay pending.

## Continuity and cancellation (2026-10-13)

`CHATBOT_CONTINUITY_CHECKS.md` records nine software checks, initially 6/9 and now
9/9 on unchanged expectations. Six English/Filipino switching/correction/screening
checks already passed; the fix addresses caller cancellation, not new NLP accuracy.
Thirteen synthetic local browser turns verify reset, navigation, withdrawal,
language switches, new-concern severity/onset and real Flask recovery. No advice,
threshold, training dataset or frozen packet changed. Clinical/language review and
forced hosted-outage verification remain pending. Next: reviewed chat-to-booking
handoff without submitting appointments or changing existing accounts/records.

## Controlled fallback (2026-10-13)

`CHATBOT_FALLBACK_CHECKS.md` records a corrected transport baseline of 8/19 passing
checks, with all 11 malformed-success responses wrongly accepted. After scoped
frontend structural validation the same 19 pass; two later guards bring current
coverage to 21. Twelve synthetic local browser turns exercise English API loss and
real Flask recovery, Filipino malformed responses, retained urgent warnings,
timeout and immediate raw-warning bypass. Seven local API requests comprise four
real backend responses and three injected failures. These are transport/context
checks, not an unseen language benchmark, clinical accuracy or emergency recall.
No clinical thresholds, advice/copy, training datasets, hosted records/accounts or
frozen packets changed. Forced hosted outage and independent review remain open.
Next: language switches/corrections and reset/late-response races across engines.

## Hosted spot check (2026-10-13)

`CHATBOT_HOSTED_CHECKS.md` records six reused synthetic development conversations /
15 turns passed on the deployed API, plus a three-turn live browser flow.
The selection is asymmetric: three English, two Filipino and one Taglish case.
This verifies selected hosted behavior, not independent language/clinical accuracy
or an unseen holdout. No positive emergency case was included, so emergency recall
is not estimable from this run. Exact Git commit provenance and forced hosted
fallback remain unverified. Seven offline verifier tests cover transport/traffic
safety; no runtime, clinical copy, dataset, account or clinic-record changes were
made. Next: exact frontend/backend deployment-version checks.

## Trend checkpoint (2026-10-13)

`CHATBOT_TRENDS.md` records 12 synthetic conversations / 33 turns, balanced
across initial English/Filipino/Taglish input. Both engines initially passed
1/4, 0/4, 0/4 conversations respectively (7/11, 6/11, 6/11 turns); both now pass
4/4 and 11/11 per cohort on unchanged expectations. Schema 9 adds scenarios
without modifying earlier fixtures. This is regression evidence, not independent
clinical or population bilingual accuracy. No positive emergency turns are in
this fixture, so its emergency recall is not estimable.

424 backend tests, 441 focused frontend checks, build, unchanged 150/150
development conversations / 250/250 turns and existing 144-case NLP benchmark
pass. Browser checks use only a cleared database-free synthetic conversation.
Hosted smoke and independent review remain open. The new re-screening trigger
needs review; medical copy, numeric thresholds, training datasets, hosted records
and frozen packets are unchanged. Next: deployed chatbot verification with
synthetic conversations, preserving all clinic records/accounts.

## Qualified-resolution checkpoint (2026-10-13)

`CHATBOT_QUALIFIED_RESOLUTION.md` records 12 synthetic conversations / 27 turns,
balanced across initial English/Filipino/Taglish input. Both engines initially
passed 0/4 conversations per cohort, with 1/9, 3/9 and 0/9 turns respectively.
Both now pass 4/4 and 9/9 per cohort on unchanged inputs/expectations. Baseline
failures include initial eight-day and pamamaga wording; this is evidence for
the combined lexical/routing change, not an isolated effect or clinical accuracy.
Schema 8 adds scenarios without changing earlier fixtures. No positive emergency
turns are in this fixture, so its emergency recall is not estimable.

417 backend tests, 423 focused frontend checks, build, unchanged 150/150
development conversations / 250/250 turns and the existing 144-case NLP benchmark
pass. Local browser uses a database-free fixture. Hosted smoke and independent
review remain open. Training datasets, clinical advice/thresholds, hosted records
and frozen packets are unchanged. Next: scoped improvement/worsening updates
without guessed scores and with a fresh balanced baseline.

## Resolution checkpoint (2026-10-13)

`CHATBOT_RESOLUTION.md` records nine synthetic conversations / 24 turns, balanced
across initial English/Filipino/Taglish input. Both engines initially passed 0/3,
1/3 and 0/3 conversations respectively (5/8, 6/8 and 5/8 turns); both now pass
3/3 and 8/8 per cohort on unchanged expectations. Schema 7 adds these scenarios
without altering earlier fixtures. This is regression evidence, not independent
clinical or population bilingual accuracy. No positive emergency turns are in
this fixture, so its emergency recall is not estimable.

410 backend tests, 405 focused frontend checks, production build, unchanged
150/150 development conversations / 250/250 turns and the existing 144-case NLP
benchmark pass. Local browser checks use a database-free delayed fixture. Hosted
smoke and independent language/clinical review remain open. New conversational
copy needs a future versioned review packet; no clinical advice, triage thresholds,
training data, hosted records/accounts or frozen packets changed. Next: qualified
resolution clauses and remaining symptoms with a fresh baseline.

## Informal-message checkpoint (2026-10-13)

`CHATBOT_INFORMAL_MESSAGES.md` records 12 synthetic conversations / 24 turns,
balanced across initial English/Filipino/Taglish input. Both engines initially
passed 1/4 conversations and 5/8 turns per cohort; both now pass 4/4 and 8/8 on
unchanged text and expectations. Schema 6 adds scenarios without changing earlier
fixtures. Existing warnings passed at baseline. This is now regression evidence,
not an unseen holdout, independent bilingual evaluation or clinical accuracy.

405 backend tests, 391 focused frontend checks, build, unchanged 150/150
development conversations / 250/250 turns, the existing 144-case NLP benchmark
and earlier language suites pass. Local browser uses a delayed synthetic fixture;
hosted smoke and independent review remain open. No clinical copy/thresholds,
model training data or frozen packets changed. Next: resolved symptoms and stale
context, without automatically dismissing retained urgent warnings.

## Question-scope checkpoint (2026-10-12)

`CHATBOT_QUESTION_SCOPE.md` records nine synthetic conversations / 21 turns for
multiple questions, explicit body references and warning precedence. Original
labels/first-run reports remain intact. A separate v2 changes one overly specific
"clinic" keyword per cohort to accept the existing persistence/worsening priority
copy; both engines pass 9/9 and 21/21 on v2. Do not portray this as an unchanged-
label improvement or clinical accuracy. The original post-fix backend still fails
that keyword, as documented. Other guards assert complete existing priority copy.

400 backend tests, 374 focused frontend checks, build, unchanged 150/150
development conversations / 250/250 turns and the existing 144-case NLP benchmark
pass. Hosted smoke and independent bilingual/clinical review remain open.
No clinical advice/triage thresholds or frozen packets changed. Next: informal,
unpunctuated mixed messages and ambiguity handling, using a fresh baseline.

## Mixed follow-up checkpoint (2026-10-12)

`CHATBOT_MIXED_FOLLOWUPS.md` records 18 synthetic conversations / 39 turns,
balanced across initial English/Filipino/Taglish input. Each cohort initially
passed 2/6 conversations / 9/13 turns in both engines; each now passes 6/6 and
13/13 on unchanged labels. Both warning cases per cohort passed at baseline.
Schema 5 adds these scenarios without altering earlier fixtures. This now-used
set is regression evidence, not unseen, independent or clinical accuracy.

361 focused frontend checks, 395 backend tests, build and unchanged
150-conversation / 250-turn development evaluation pass. Guards cover raw
warning precedence, preserved pairing bounds, pending answers, source mutation,
parser bounds and question-free complaint state. Local browser checks use a
synthetic delayed fixture; hosted smoke remains pending. Clinical copy/thresholds
and frozen packets are untouched. The three positive emergency turns are too
few to support real-world sensitivity claims. Next: multiple questions and
explicit body references. Independent bilingual/clinical review remains open.

## Follow-up checkpoint (2026-10-12)

`CHATBOT_FOLLOWUPS.md` records nine synthetic conversations / 21 turns covering
self-care, activity avoidance and care-timing questions after an assessment.
Each initial English/Filipino/Taglish cohort initially passed 0/3 conversations
and 4/7 turns in both engines. After implementation, each passes 3/3 conversations
and 7/7 turns on unchanged expectations. Schema 4 enables these scenarios; earlier
fixture versions and labels remain unchanged. This now-used set is regression
evidence, not independent linguistic/clinical validation or diagnostic accuracy.

338 focused frontend checks, 390 backend tests, build, the unchanged
150-conversation / 250-turn evaluation and earlier language challenge sets pass.
Additional guards cover urgent/uncertain screening, language switching, legacy
re-screening, new warnings, corrected context, feedback, scope and HTML escaping.
The new set has no positive emergencies, so its recall is not estimable. New
wrappers need separate review in a future versioned specialist packet; frozen
clinician packets remain untouched. Local browser uses a synthetic delayed
fixture; hosted smoke verification remains pending. Next: broader paraphrases
and mixed follow-up/new-symptom questions.

## Body/onset checkpoint (2026-10-12)

`CHATBOT_DETAIL_CHALLENGE.md` records 12 synthetic conversations / 24 turns
balanced across English, Filipino and Taglish initial input. Both engines
initially passed 1/4 conversations and 4/8 turns per cohort; after scoped detail
and focus-state fixes, each passes 12/12 conversations / 24/24 turns on unchanged
expectations. The first-run table, fingerprint, reproduction command and limits
are recorded separately; the strict wrapper supports schema 3 while earlier
fixtures remain intact. This now-used set is regression evidence, not unseen,
independent, clinical or complete bilingual accuracy.

325 focused frontend checks, 385 backend tests, build, the unchanged
150-conversation / 250-turn development set, the 144-case NLP benchmark and
both earlier language challenge sets pass. Local browser checks use only a
synthetic delayed fixture; hosted deployment verification remains open.
No clinical advice/triage thresholds or frozen clinician packets changed.
The new set has no positive emergency examples, so its sensitivity is not
estimable. Independent bilingual authors and clinician review remain necessary.
Next: context-aware follow-up questions on completed assessments.

## Multi-turn challenge checkpoint (2026-10-09)

`CHATBOT_MULTITURN_CHALLENGE.md` records 18 conversations / 48 turns balanced
by initial English, Filipino and Taglish input. Each cohort has correction,
conflicting-detail and language-switch cases. Baseline scores in both engines
were 2/6 conversations per cohort, with 11/16 English and 12/16 Filipino/Taglish
turns passing. After bounded detail/state fixes, each engine passes 18/18
conversations / 48/48 turns without changing expectations. The original
input-language challenge and 150-conversation development set remain unchanged.
310 focused frontend checks, 380 backend tests and build pass. Local browser
verification uses a synthetic loopback fixture, not hosted backend execution.

This is now a regression set, not independent bilingual or clinical accuracy.
Cohorts identify initial input; switched output language is checked separately.
No positive emergency cases occur in this added set, so its emergency recall
is not estimable. Existing emergency tests continue to pass. The strict wrapper
accepts schema 2 for these scenarios and still rejects unsupported metadata.
Frozen clinician packets remain untouched. Next: multiple-body-part and
negated/corrected onset robustness; independently authored language and specialist
review remain necessary for generalization and clinical claims.

## Input-language challenge checkpoint (2026-10-09)

`CHATBOT_LANGUAGE_CHALLENGE.md` records a separate 30-conversation / 36-turn
challenge, balanced across English, Filipino and Taglish input and five scenario
types. The first-run backend conversation pass counts were 6/10, 3/10 and 6/10;
fallback counts were 5/10, 3/10 and 6/10. Three urgent wording misses per engine
were corrected along with bounded typo, onset, pain-form and laterality gaps.
Each engine now passes 10/10 conversations and 12/12 turns per cohort on the
unchanged challenge. This is post-fix regression performance, not an unseen or
clinician-labeled holdout. The challenge does not measure disease diagnosis,
full translation quality or real-world emergency sensitivity.

All challenge turns explicitly check response language and emergency status;
input language is grouped separately from output language. A normalized exact
overlap check covers the six development conversation files, not semantic or
training-set independence. Frozen clinician materials remain untouched.
288 focused frontend checks, 375 backend tests, build, and the unchanged
150/150 development conversations / 250/250 turns pass. Local browser checks
confirm the corrected typo/duration response and immediate Filipino warning
after completed guidance. Hosted verification and independent review remain
pending. Next chatbot priority: multi-turn corrections, conflicting detail and
language-switch robustness, followed by fresh independently authored testing.

## Latest Development Checkpoint (2026-10-03)

The safety-language pass adds six researcher-authored shared conversations
(21 turns) for chest/breathing warning order, adjacent sentences, explicit
English/Filipino denials, and preservation of separately affirmed warnings.
The backend evaluator passes 150/150 conversations and 250/250 turns with no
failures for case-set SHA-256
`932e35d1252a387cb28c563c0ebe729aef763e9e04dee26ad0c0698e49ebb0ae`.
The JavaScript chatbot suite passes 181 tests; the backend suite passes 293.
Of 158 turns with explicit emergency expectations, 41 expected-positive and
117 expected-negative checks pass. These figures describe this development set
only; they do not establish real-world sensitivity or specificity.

The frozen blinded review packets were not changed. Bounded phrase and denial
rules are not unrestricted clinical understanding, and all clinical review
remains pending. The latest browser checks exercised local fallback, not hosted
Flask. No clinical accuracy or deployed smoke-test result is claimed here.

## Prior Keyboard Checkpoint (2026-10-03)

The keyboard audit exposed a shared chest-pain warning synonym gap. Added
researcher-authored cases check "trouble breathing", "short of breath", and a
new warning after a mild knee assessment. Both engines use the updated shared
rule. The backend conversation evaluator passes 144/144 conversations and
229/229 turns, with no failures, for case-set SHA-256
`1e093994527a5f4915f28bebb2da83d485d3053b5f82755481df9d52fae5b1d6`.
The JavaScript chatbot suite passes 173 tests; the full backend suite passes
291 tests. Older dated results below describe earlier case sets, not this run.

These new development cases are not independent labels and do not change the
frozen blinded review packets. Perfect regression performance does not establish
clinical accuracy, completeness of emergency recognition, or clinician approval.

## Dataset Profile

The curated orthopedic dataset currently contains:

- 28,938 symptom rows
- 55 disease labels
- 52 orthopedic symptom features
- Between 8 and 1,216 rows per disease

The class distribution is strongly imbalanced, and many diseases share common
symptoms such as knee pain, back pain, swelling, stiffness, and weakness.
Symptoms alone are therefore not sufficient for reliable disease diagnosis.

OrthoGuide keeps the disease classifier as an internal pattern-learning
component, but patient-facing responses use broad concern types:

- Joint-related concern
- Muscle or soft-tissue concern
- Back or neck concern
- Nerve-related orthopedic concern
- Bone-related concern
- Orthopedic injury concern

The API does not return the predicted disease label or classifier confidence in
conversation state.

## Safety Behavior

The NLP pipeline now:

- Accepts English, Filipino/Tagalog, and common mixed-language symptom phrases.
- Normalizes body parts, pain, swelling, stiffness, weakness, numbness, injury,
  and movement-related expressions.
- Clarifies vague orthopedic inputs and redirects symptoms outside the orthopedic scope.
- Checks emergency warning phrases during every conversation stage.
- Supports pain scores from 0 to 10.
- Does not default an unclear severity answer to mild.
- Re-prompts when severity or duration cannot be interpreted.
- Provides non-diagnostic broad routing and general precautionary guidance.

Emergency patterns include open wounds with visible bone, severe bleeding,
post-injury deformity, a pale or blue injured limb, post-injury inability to
walk or move, and new bladder or bowel symptoms with saddle-area numbness.

## Reproducible Benchmark

Run:

```powershell
cd backend
.\venv\Scripts\python.exe nlp_evaluation.py
.\venv\Scripts\python.exe -m unittest discover -p "test_*.py" -v
```

The current 144-case bilingual regression benchmark (144 unique inputs), verified
on September 20, 2026, reports:

| Measure | Result |
| --- | ---: |
| Broad orthopedic routing | 48/48 (100%) |
| Out-of-scope rejection | 25/25 (100%) |
| Emergency phrase recall | 24/24 (100%) |
| Urgent warning phrase recall | 6/6 (100%) |
| Severity interpretation | 23/23 (100%) |
| Duration interpretation | 18/18 (100%) |

These figures describe only the committed regression cases. They are not
clinical accuracy, diagnostic sensitivity, or proof that all real-world
phrasing is covered.

## Multi-Turn Regression

The latest strict multi-turn run, verified on September 20, 2026, passes
141/141 conversations and 225/225 turns. It checks exact retained body parts,
conversation stage, laterality, severity, duration, broad category, language,
uncertainty flags, emergency routing, and selected reply concepts. The frozen
case-set SHA-256 is
`965dd6bc7ffb7f5d20a5e4ae1c8da32b6e4e00135daa32b81df302855948d9`.

Among turns with an explicit language expectation, 102/102 English and 69/69
Filipino turns pass. Emergency expectations contain 24 true positives and 109
true negatives with no failures in this development set. The Wilson 95%
interval is 97.35-100.00% for conversation pass rate and 98.32-100.00% for turn
pass rate. These cases were used during implementation and therefore measure
regression stability, not independent clinical performance.

## Baseline Ablation

Run the reproducible rule-only, model-only, and deployed-pipeline comparison:

```powershell
cd backend
.\venv\Scripts\python.exe -B evaluate_nlp_baselines.py
```

The comparison uses the 103 routing, rejection, emergency, and urgent-warning
cases from the researcher-authored development benchmark. It reports the exact
benchmark fingerprint and failures for each baseline.

The September 20, 2026 verification used benchmark SHA-256
`59cec666cdb0f13bbb07d3d34db6bbd8edf29fbda0318530319b691611b7fb61`:

| Baseline | Routing | Out-of-scope rejection | Emergency recall | Urgent recall | Combined checks |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rule only | 48/48 | 25/25 | 24/24 | 6/6 | 103/103 |
| Model only | 37/48 | 0/25 | 0/24 | 0/6 | 37/103 |
| Deployed hybrid | 48/48 | 25/25 | 24/24 | 6/6 | 103/103 |

- **Rule only:** shared Filipino normalization, orthopedic-signal rules, broad
  category rules, and warning rules. The classifier is not called.
- **Model only:** shared Filipino normalization and the classifier's internal
  disease output mapped to a non-diagnostic broad concern type. It deliberately
  has no rule-based rejection or warning detector.
- **Deployed hybrid:** the current production path. The model confidence gates
  accepted orthopedic text, but rules choose the broad category and every
  emergency or urgent warning.

This ablation makes an architectural limitation explicit: the deployed broad
category is not a blend of model and rule predictions, and its safety behavior
comes entirely from rules. Results from this development benchmark must not be
reported as independent, clinical, or diagnostic accuracy. The cases were used
while developing the rules, so this benchmark structurally favors the rule
paths and cannot establish that they generalize. Repeat the comparison on frozen
clinician labels before making thesis effectiveness claims. The combined column
is an exact-match total across four different tasks, not a clinical accuracy
measure.

### Direct-Training-Exclusion Holdout

The 80 bilingual researcher-authored utterances are part of normal model
training, so evaluating the saved production artifact on them would be training
fit, not validation. The holdout command retrains a temporary model in memory
without reading that supplemental file, removes any exact normalized matches to
generated base-training text, and then evaluates the remaining utterances:

```powershell
cd backend
.\venv\Scripts\python.exe -B evaluate_model_holdout.py
```

The September 13, 2026 run evaluated all 80 rows because it found zero exact
normalized overlaps. The source CSV SHA-256 was
`b12ae704284f6d92ffb3700e074275ec74483a053acdd88bb3f2049a6722fcb6`.

| Measure | Result |
| --- | ---: |
| Disease top-1 accuracy | 12/80 (15.0%) |
| Disease macro precision | 10.28% |
| Disease macro recall | 9.26% |
| Disease macro F1 | 8.87% |
| Disease top-3 accuracy | 31/80 (38.75%) |
| Broad-category accuracy | 40/80 (50.0%) |
| Broad-category macro F1 | 33.70% |
| Median top-1 confidence | 7.98% |
| Expected calibration error, 10 bins | 6.81% |
| Multiclass log loss | 3.1584 |

English and Filipino each reached 50% broad-category accuracy; Taglish also
reached 50%, but it has only eight cases. The low calibration error does not
indicate a strong model: confidence is generally low at the same time accuracy
is low. The disease macro metrics score the union of expected and predicted
labels, which includes predictions outside the 29 disease labels represented in
the holdout.

This is more resistant to direct training leakage than evaluating the saved
artifact, but it is still not independent evidence. The same research team
authored the utterances, shared normalization rules may reflect those phrases,
and all 80 labels remain marked `pending-specialist-review`. Therefore the tool
sets `eligible_for_final_claims` to `false`. These numbers support redesign and
error analysis only; they are not diagnostic or clinical accuracy.

### Experimental Six-Category Objective

The disease holdout showed that the 55-label objective does not generalize well,
so `evaluate_category_model.py` tests a direct six-category objective without
changing or saving the production model:

```powershell
cd backend
.\venv\Scripts\python.exe -B evaluate_category_model.py
```

The experiment excludes disease-name-only training examples and phrases whose
generated labels tie across categories. It produced 382 unambiguous examples,
excluded 31 ambiguous texts and 55 disease-name shortcuts, and found no exact
normalized overlap with the 80-row holdout. The training distribution remained
imbalanced: injury had 148 examples while muscle had only eight.

| Measure | Frozen disease model | Direct category model | Change |
| --- | ---: | ---: | ---: |
| Broad-category accuracy | 50.00% | 50.00% | 0.00 points |
| Broad-category macro F1 | 33.70% | 35.69% | +1.99 points |

The direct objective reached 47.22% on English, 50.00% on Filipino, and 62.50%
on the eight Taglish cases. Its median confidence was 48.44%, expected
calibration error was 15.01%, and multiclass log loss was 1.2715.

This experiment is rejected for production. The pre-run minimum condition was
to improve both frozen accuracy and macro F1; accuracy did not improve. In
addition, all labels remain pending specialist review. The evaluator reports
`recommended_for_production: true` only if both frozen metrics are beaten and
all source rows are marked `specialist-approved`. Repeatedly tuning against this
same holdout would contaminate it, so the next model iteration needs new training
data and a newly frozen independent test set.

### Balanced Category Training Candidates

`backend/data/orthopedic_category_training_candidates.csv` provides the next
training-data iteration without touching the frozen 80-row holdout or 40-case
clinician review packet. It contains 144 synthetic candidates: 24 per broad
category, 48 per language, and eight in every category-language pair. Its source
CSV SHA-256 is
`632ded24b7f164ca4bda37f39d98dd7300494cebf3e29761fd4ea9d5954e8a27`.

All rows are currently `pending-specialist-review`; their proposed labels must
not be treated as approved annotations. `CATEGORY_CORPUS_REVIEW.md` defines the
blinded review workflow. `category_training_corpus.py` validates exact IDs,
columns, normalized uniqueness, frozen-data separation, review state, and both
the proposed and approved category-language matrices. Its training loader fails
closed until all 144 rows are specialist-approved with notes and the corrected
labels remain balanced.

### Historical: September 12 Bilingual Evaluation Expansion

At that point, the default conversation evaluator loaded four regression files: original
conversations, corrections, symptom retractions, and bilingual conversations.
The current combined result is 38/38 conversations and 74/74 turns passing,
with case-set SHA-256 fingerprint
`0b0f6902855168e3008a7cb392031aa884cb634323d42de3ee1b5b0811b4344d`.
This superseded the earlier 30-conversation result but is itself superseded by
the 141-conversation strict benchmark above. It remains useful as development
history, not independent or clinical validation.

Empty datasets, empty conversations, duplicate names, unsupported expectation
fields, missing expectations, and invalid expectation types are rejected before
the chatbot runs. Reports include a reproducible case-set SHA-256 fingerprint
and checked/passed counts per expectation. A passing turn does not imply every
property was checked: currently stage has 74 assertions, body part 30, language
20, severity 17, duration 16, side 11, reply wording 10, category 9, emergency 7,
and each uncertainty flag 1. The bilingual cases cover English, Filipino/Tagalog,
Taglish, typo recovery, numeric follow-ups, vague symptoms, and explicit language
switches that preserve the assessment. This is stronger bilingual regression
coverage, but it does not establish population-level bilingual accuracy.

Among the 20 turns with an explicit expected language, Filipino passes 12/12
and English passes 8/8. Among the seven turns with an emergency expectation,
the development set has 5 true positives, 2 true negatives, 0 false positives,
and 0 false negatives. These samples are too small and too closely connected to
development to estimate real-world safety performance.

`CLINICIAN_REVIEW.md`, `backend/data/clinician_holdout_template.csv`, and the
40-case `backend/data/clinician_holdout_review_packet.csv` provide a blinded CSV
workflow for a separate reviewer. The packet contains 55 unlabeled turns across
14 English, 13 Filipino/Tagalog, and 13 Taglish cases. The converter can inspect
the blank packet without executing the chatbot, then strictly requires labels
before evaluation. It reports source-CSV and normalized case-set fingerprints,
per-language totals, failures, and emergency confusion counts.

Because the development team prepared the supplied prompts, the result is an
independently labeled holdout rather than a fully independently authored test
set. A second reviewer-authored packet remains preferable for the final thesis.

`--cases` accepts one or more fixture paths. Supplying it replaces the defaults,
so a separately authored holdout can be evaluated without mixing development
cases into its score. Every turn requires nonempty `text` and at least one
supported expectation. Unknown keys fail validation rather than being ignored.

### Earlier Baseline

`backend/data/chat_conversation_cases.json` contains 24 researcher-authored
conversations with 41 turns. All 41 turns pass the expected context, routing,
language, warning, and clarification assertions in both engines. This is retained
as the earliest reproducible conversation baseline. The current verified totals
are 160 browser chatbot tests and 168 backend tests as of September 20, 2026.

Coverage includes Tagalog knee pain, partial details, severity and duration
already provided, side and duration corrections, new complaints, common typos,
known negation phrases, uncertain answers, reset, and warnings during follow-up.
Negation support is bounded and rule-based, not complete language understanding.

```powershell
npm run test:chat
cd backend
.\venv\Scripts\python.exe -B evaluate_conversations.py
# Use a separately authored file with the same fixture schema for held-out review:
.\venv\Scripts\python.exe -B evaluate_conversations.py --cases path/to/held-out.json
```

The local median processing time was about 67 ms per turn in one run. This
excludes model startup, hosting cold starts, and network latency. The browser
falls back after 3.5 seconds and waits 30 seconds before another backend attempt;
locally recognized warning signs do not wait for the backend.

Four sudden-weakness benchmark cases were deliberately relabeled from urgent to
emergency rather than preserving their previous expectations. Supporting sources:
[NHS stroke symptoms](https://www.nhs.uk/conditions/stroke/symptoms/),
[NHS paralysis](https://www.nhs.uk/symptoms/paralysis/), and
[NHS Wales shortness of breath](https://111.wales.nhs.uk/Shortnessofbreath/).
These sources inform conservative warning rules; they do not validate the bot.

## Interpretation Limits

### September 14 Balanced and Adversarial Conversation Regression

The default conversation regression benchmark now contains 141 unique
researcher-authored conversations and 225 turns. The expanded cases are stored
in `backend/data/chat_balanced_cases.json` and
`backend/data/chat_adversarial_cases.json`; both remain separate from
model-training data. The benchmark has at least 10 explicit checks for each
supported routing category: joint, injury, spine, nerve, bone, and muscle. It
also contains 102 English and 69 Filipino language-labeled turns.

The September 14, 2026 run passed 141/141 conversations and 225/225 turns. The
Wilson 95% interval was 97.35-100.00% for conversations and 98.32-100.00% for
turns. Emergency expectations produced 24 true positives, 109 true negatives,
zero false positives, and zero false negatives. Emergency sensitivity was
100.00% with a Wilson 95% interval of 86.20-100.00%; specificity was 100.00%
with a Wilson 95% interval of 96.60-100.00%.

Generate the machine-readable and thesis-readable reports from the repository
root with:

```powershell
python backend/evaluate_conversations.py --json-output output/chatbot-evaluation.json --markdown-output output/chatbot-evaluation.md
```

The benchmark SHA-256 for that run was
`4020ab315a5d1cba077a63efda0f1b4e8e4140570cd56c32b81df302855948d9`.
The test suite enforces 100-150 uniquely named conversations, all six
categories, at least 10 checks per category, at least 15 emergency-positive
expectations, and at least 50 emergency-negative expectations.

The same 141 conversations also run against the browser's offline fallback.
The current parity suite passes all 160 JavaScript chatbot tests. Expanding
the shared suite first exposed 15 fallback-only parsing gaps involving Filipino
body terms, injury vocabulary, soreness and aching, and lower-back
canonicalization. The adversarial extension then exposed five failures caused
by two scope-handling defects: generic out-of-scope replies omitted language
metadata, and a bare condition name could enter the severity intake without an
affected body part. These gaps were corrected without weakening emergency
rules or allowing the chatbot to diagnose a condition.

The latest 15 ambiguity controls cover ordinary non-anatomical uses such as
`send it back`, `hand me the schedule`, `joint account`, `bone to pick`, and a
broken chair arm. Contextual body-part filtering now prevents these phrases
from starting an orthopedic assessment while retaining standalone `back`,
Filipino `likod`, and explicit back-pain reports. This expansion also corrected
the English modal word `may` being misidentified as a Filipino-language signal.

Self-care output is now selected by concern type, affected body region, and
relevant symptom instead of returning one joint template for nearly every
assessment. Lower-limb joint pain, upper-limb joint pain, swelling, stiffness,
muscle concerns, non-traumatic bone discomfort, injuries, nerve symptoms, and
back or neck concerns have distinct English and Filipino guidance. The API and
offline browser fallback share regression expectations for these differences.
The conservative activity, wrapped cold or warmth, and escalation wording is
reference-informed by [NHS back-pain guidance](https://www.nhs.uk/conditions/back-pain/),
[NHS arthritis guidance](https://www.nhs.uk/conditions/arthritis/), and
[Oxford University Hospitals flare guidance](https://www.ouh.nhs.uk/rheumatology/information/patients/advice/flare/).
These references do not replace specialist review or constitute clinical
validation of OrthoGuide's advice.

The final chat response keeps the urgency, recognized details, recommended
doctor, next step, and disclaimer visible while placing the longer four-item
self-care list in a native disclosure. English and Filipino regression cases
require the correct disclosure label, and emergency or same-day warning
messages remain fully visible rather than collapsed.

These cases were authored while developing the chatbot, so the result is a
regression score, not an independent clinical accuracy estimate. The frozen
clinician packet must remain unseen by developers until independent review and
adjudication are complete.

### October 3 Priority Copy Regression

October 3 copy-only checkpoint: all 141 development conversations / 225 turns
still pass with case-set SHA-256
`965dd6bc7ffb7f5d20a5e4ae1c8da32b6e4e00135daa32fa191a1ae91b1908dc`.
The week duration label now includes exactly one week, and Filipino fallback
priority messages match the existing English severity-specific intent. No
triage thresholds, benchmark cases, or frozen holdout labels changed. The new
58-row guidance review packet (`2026-10-03-v2`) includes both engines' priority
wording and remains entirely pending specialist review. Regression results
cannot establish the clinical correctness of those translations or rules.

### September 17 Exact Body-Part Regression

The conversation evaluator, backend conversation tests, and offline fallback
now require the complete inferred body-part list to match each expectation,
ignoring order. The earlier subset check did not detect additional inferred
parts. On the first strict run, 14 turns failed: 13 fixtures omitted a body
location or tissue term that was present in the text, and one Filipino sprain
case incorrectly inferred an ankle from `napilay` despite an explicit foot.
The fixtures now state all mentioned parts, and the translation no longer
invents an ankle when the location is unspecified. A two-turn regression checks
that the bot asks for the location and then retains only the stated foot.

The strict regression passes 141/141 conversations and 225/225 turns with
benchmark SHA-256
`965dd6bc7ffb7f5d20a5e4ae1c8da32b6e4e00135daa32fa191a1ae91b1908dc`.
This remains a researcher-authored development score, not clinical accuracy.
The normalization change also moves the model-only direct-training-exclusion
holdout from 12/80 to 13/80 disease top-1 (16.25%) and macro F1 from 8.87%
to 9.76%; broad-category accuracy remains 40/80 (50%). The holdout labels
still await specialist review, so these are development results only.

### September 10 Correction Probe

The original 24-conversation / 41-turn regression set passed again. Additional
probes nevertheless exposed lost symptom context after a body-part-only side
correction, such as `actually kaliwang tuhod`. The backend and browser fallback
now preserve the original symptom details for this case. Three additional
regression conversations (7 turns) live in `backend/data/chat_correction_cases.json`.
The browser suite passes 29 tests, including these corrections and two extra
handoff/safety tests. These are development regressions, not an independent set.

The previously failing `Actually no numbness, just pain` case is now covered by
`backend/data/chat_retraction_cases.json`, alongside a Tagalog correction and a
warning-preservation case. Explicit corrections can retract supported numbness,
tingling, and swelling terms from single-body-part context. Other symptom details
remain intact, and safety checks run before retraction. Multiple-body-part
retractions, implicit corrections, and arbitrary paraphrases are not supported;
this is bounded rule-based behavior, not complete language understanding.

```powershell
cd backend
.\venv\Scripts\python.exe -B evaluate_conversations.py --cases data/chat_correction_cases.json
.\venv\Scripts\python.exe -B evaluate_conversations.py --cases data/chat_retraction_cases.json
```

The 28,938 dataset rows are aggregated into 1,779 training examples, including
80 supplemental examples. They are not 28,938 independent patient encounters.
The internal model uses word/character TF-IDF and logistic regression, while
patient-facing concern routing and safety decisions also use rules. Broad
routing results therefore do not measure disease-classifier diagnostic accuracy.
This change does not retrain or replace the existing model artifact.

The fixtures were used while developing these changes and are not a blinded
test set. Before thesis accuracy claims, freeze the implementation, obtain an
independently authored clinician-labeled set, report language-specific results
and false positives/negatives, and compare model-only, rule-only, and hybrid
baselines. Clinical review of guidance and warning rules remains pending.

## Required Validation

Before real patient use:

1. Have a licensed orthopedic clinician review every self-care and escalation
   scenario using the fail-closed content workflow in
   `CHATBOT_GUIDANCE_REVIEW.md` and the blinded conversation workflow in
   `CLINICIAN_REVIEW.md`.
2. Recruit independent English and Filipino/Tagalog speakers for usability
   testing.
3. Build a blinded test set that was not used to create the rules.
4. Report precision, recall, false-negative emergency cases, and results by
   language.
5. Review failed and uncertain conversations regularly without retaining
   identifiable health information unnecessarily.

## Reference Basis

- [WHO ethics and governance guidance for AI in health](https://www.who.int/publications/i/item/9789240029200)
- [WHO guidance on safe and ethical AI for health](https://www.who.int/news/item/16-05-2023-who-calls-for-safe-and-ethical-ai-for-health)
- [NHS guidance for urgent broken arm or wrist warning signs](https://www.nhs.uk/conditions/broken-arm-or-wrist/)
- [North Bristol NHS Trust cauda equina warning symptoms](https://www.nbt.nhs.uk/our-services/a-z-services/neurosurgery/neurosurgery-patient-information/same-day-emergency-clinic-sdec-cauda-equina-syndrome-sec)
- [AAOS fracture information](https://orthoinfo.aaos.org/en/diseases--conditions/fractures-broken-bones/)
