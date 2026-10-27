# Independent Supplied-Detail Checks

Date: 2026-10-25. Researcher-authored development evidence, not clinical accuracy.

Historical scope/results below describe the complete-report revision. The later
2026-10-26 extension allows missing per-area details within the same finite
pain/stiffness subset. Current scope and evidence: `CHATBOT_PARTIAL_REPORT_CHECKS.md`.

## Implemented Scope

The existing one-concern-at-a-time flow can now preserve two clearly separated
reports, such as `My right hand hurts 3/10 for two days and my left toes are stiff
6/10 for one week`. Choosing Hand uses only the hand report. The subsequent toe
action starts a new single-concern assessment from only the toe report, not the
hand's history, side, score, onset, uncertainty, correction or safety clearance.
Already supplied details do not need to be repeated in these covered cases.
The old simple shared-pain/anatomy-confirmation flow is unchanged.

The finite grammar requires both clauses to state pain/aching or stiffness, a
score of 1-6 out of 10, and an onset matched by the existing duration vocabulary.
Only two different parts from different supported limb groups qualify. Whole
messages are capped at 480 characters and each report at 200 characters. Basic
English, Filipino and Taglish clause orderings, separators and explicit sides
are supported. These are parsing-eligibility bounds, not new medical urgency
thresholds; all clinical category/priority/guidance decisions remain in the
existing single-concern engines.

Missing details, scores outside this subset, swelling, numbness, denied or
uncertain statements, corrections inside the original pair, three-plus areas,
same-part/opposite-side reports, same-group locations, spine/pelvis/boundary
regions, shared predicates and arbitrary extra text are not automatically
preserved by this helper. They retain existing clarification/warning behavior,
which is not a claim that every unsupported form gets an ideal response. No
expanded severe/complex triage capability is claimed.

The initial response still asks which body part to discuss first, with the
existing `focus_required` state and bounded clarification budget. It does not
produce one combined medical assessment. Exact location chips, `my hand first`
and `kamay muna`-style choices are recognized. A fully described restatement can
abandon the queue and start its own assessment. Navigation/reset/new unrelated
concerns discard pending reports. English/Filipino next-area actions remain
recognized after a language switch.

Raw emergency/urgent checks precede report capture. New warnings interrupt it;
pending safety cannot be skipped by a second-location or next-area action.
Urgent/uncertain safety outcomes discard the queue. The new eligibility subset
does not delay an existing explicit warning behind a saved description.

## State And Privacy

`area_reports` contains exactly two finite, normalized report strings and an
active anatomy key/null. Shape, lengths, syntax, distinct groups and active key
are revalidated before use; extra keys, arbitrary text, unknown parts, wrong
types and oversized lists are rejected. It cannot coexist with the older
`area_flow` mode. It is not two serialized assessments or an authorization role.
The strings are conversation context already supplied by the patient, held in
page memory and sent to the existing chat API on later turns. This changes which
bounded context survives selection, not storage, access roles or external data
sharing. No new database table, persistent history, booking record, feedback
payload, external provider or model was added. Existing chat privacy controls
and reset behavior still apply.

## Fixed Challenge

`chat_area_reports_challenge.json` was saved before runtime edits. Nine related
cases, three families across English/Filipino/Taglish inputs with explicit reply
preferences, exercise independent sides, symptoms, severities and durations,
including reversed choice order. Original bytes and expectations stayed fixed.
Before edits, selecting the first location reached `ASK_SYMPTOMS` and lost the
supplied details in all nine cases in both engines. Afterward, all nine selected-
report checks pass in both engines; the full primary replay is 27 turns per
engine, not a clinical or unseen-data accuracy estimate.

Further guards check pending-choice budgets/language changes, natural selection,
first-area corrections without changing the other report, warning/safety
priority, reset/navigation/new complaints, malformed metadata and exactly one
second-area invitation. New wording remains researcher-authored; limited prior
physician feedback does not independently approve this change.

## Verification

- Dedicated Node: 19/19, including verifier origin/cohort rejection and a mock
  recovered-severity mutation that must fail while restoring globals.
- Dedicated backend: 18/18 in 18.982 seconds, including 27 Flask test-client turns
  with database and external HTTP forbidden.
- All Node: 1,923/1,923. Production build: 1,499 modules.
- Full backend chatbot-only run: 1,149/1,149 in 462.078 seconds at this runtime
  revision; unchanged display-state fingerprint
  `aba48f1825cc7d89d647482adccc156cee4dcf72a4b8c29a809b575e8c114924`.
  This is not the entire backend suite or an independent clinical result.
- Real local HTTP: 9/9 conversations, 30/30 main turns, plus three separate
  emergency-bypass checks. 24 chat requests: 15 actual Flask replies, nine
  injected failures (six unavailable/three malformed), six cooldown bypasses.
  Every cohort passes ten main turns, eight requests and five actual replies.
  Covers local first-area selection after failed intake, backend second-area
  recovery, failed second-area completion and subsequent backend follow-up.
  Per-cohort caps, fresh loopback fixtures, strict expected details/actions,
  caller immutability, no credentials/redirects, restored globals/mode and closed
  ephemeral servers are enforced. The test-only import cycle found on the first
  attempt was fixed before these successful results; it was not a chatbot gain.
- Seven existing real HTTP suites passed the full per-cohort rerun: general
  87 turns, boundaries 27, ambiguity 60, scope 72, scores 96, durations 108 and
  initial-durations 108. These are compatibility cases, not new report-separation
  challenge turns. The initial-duration suite's first concurrent batch returned
  failure while its final Taglish cohort passed; the filtered output did not
  identify the earlier failed cohort/check. All 21 cohorts passed when rerun with
  full result summaries after the broad backend run finished. Cause is not
  established; timing sensitivity is not ruled out and no timeout was changed.
- Browser QA on the real local synthetic Flask fixture confirms the right hand
  is mild/days, while choosing toes after switching to Filipino immediately
  produces left-toe stiffness, moderate/chronic. No details are re-entered. See
  `separate-report-details.png` in this thread's visualization directory.
  The agent-created tab and both temporary QA servers were closed afterward;
  the original live-site tab was left unchanged.

No production deployment, real patient/account/clinic records, provider calls,
credentials, model/training/medical-rule/anatomy/approved CSV edits, frozen
review-packet access or manuscript snapshot changes were made.

## Reproduction And Hashes

```powershell
rtk npm run test:chat-area-reports
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_area_reports.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite area-reports
rtk proxy node --test scripts/test-*.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*.py
rtk npm run build
rtk proxy git diff --check
```

```text
challenge d616483d3b9673f9b9fab28e683111515adf7ba798ff71b9160b8eb11b50054e
policy    85740cae3915376babd01191bd2a6e6412a2ff17bfa19e1a91fecae90aee6094
anatomy   ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb
rules     e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
```

Follow-up 2026-10-26: complete diagnostics and a reproduced PowerShell wrapper
false failure are documented in `CHATBOT_TRANSPORT_DIAGNOSTICS.md`. The old alert
cannot be proven from its incomplete output; normal replay checks pass and a
deliberate deadline failure is correctly detected. No parser expansion occurred
in that follow-up. Next: fixed incomplete two-area cases.

Historical next step at this report's creation: preserve complete failure diagnostics and investigate the intermittent
initial-duration transport result before further parser expansion. Then
separately fix and baseline a challenge for reports with missing per-area details:
collect only what is missing, without borrowing the other area's facts or
widening safety-sensitive intake prematurely. Sentence-internal ambiguous
duration work remains queued; formal independent review remains separate.
