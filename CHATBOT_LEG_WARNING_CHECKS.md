# Leg Warning Routing Audit

Date: 2026-10-15. Researcher-authored development evidence, not independent
clinical or bilingual accuracy. No diagnostic or exclusion claim is made.

## Gap And Change

Calf/thigh swelling could enter detail collection or a joint-infection question
requiring fever, rather than receive prompt medical escalation. Both engines now
use the same finite policy in `backend/data/chat_leg_warning.json`:

- Reported swelling in a recognized leg region, or leg pain with a recognized
  skin-colour change, receives same-day in-person assessment advice before
  severity/duration questions, routine care or booking intents.
- Reported leg pain/swelling together with recognized chest pain or breathing
  difficulty uses the existing neutral medical-emergency copy and clears the
  assessment. Existing emergency matching still runs first.
- Ordinary follow-ups and language changes retain the urgent outcome, not a
  self-care plan. The urgent reply does not suggest waiting for a routine booking.
- A distinct wrist complaint resets the old warning state through the existing
  new-concern route. A previous clear answer cannot suppress newly reported signs.

This is an additive conversation-routing change. Existing model features, training
data/artifact, anatomy catalog, numeric thresholds and `chat_rules.json` are
unchanged. Do not describe all urgency behavior as unchanged: these new warning
combinations now escalate earlier. This is not a complete vascular screen.

## Source Basis

[NHS DVT guidance](https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/)
describes leg symptoms and urgent assessment when a clot is suspected. It does
not make every swollen leg a clot. Escalating the matched reports without
requiring fever is a conservative implementation decision, not a validated
prediction algorithm. The reply explicitly cannot confirm or exclude a clot.

[NHS pulmonary embolism guidance](https://www.nhs.uk/conditions/pulmonary-embolism/)
corroborates the concern about leg symptoms with chest/breathing symptoms and
advises against driving oneself to emergency care. The app reuses its existing
local emergency wording; UK service numbers are not copied into the app.
Both primary pages were checked on 2026-10-15. Independent clinical and Filipino
review of the selection, urgency, translation and presentation remains pending.

## Boundaries

The selector uses the known leg/thigh/calf/shin and named leg-structure vocabulary.
It does not diagnose from location, calculate Wells scores, request D-dimer tests
or prescribe treatment. It does not require one-sided wording before escalating;
bilateral reports are not treated as a negative test.

Known symptom denials, body-first `No calf swelling`, selected resolved-swelling
phrases and unrelated wrist swelling are excluded as new evidence. Clauses posing
recognized hypothetical questions are excluded separately: a hypothetical chest
question must neither create an emergency nor suppress a separately reported
swollen calf. Chest-pain words cannot manufacture leg-pain evidence.

Bare swelling/chest/breathing updates can inherit a single leg-only conversation
context. A named different musculoskeletal location prevents that inheritance.
Affirmative warning outcomes remain conservative on subsequent ordinary turns;
this is not a clinician reassessment of symptom resolution.

Finite regex/alias coverage still misses wording, complex scope, temporal and
uncertain reports, risk factors, arm/pelvic presentations and conditions without
these signs. Warmth alone and every possible colour expression are not covered.
Routine calf pain without matched warning signs still uses prior guidance; that
must never be interpreted as excluding a clot or another non-orthopedic cause.
Next: a separate open-ended challenge for temporal, uncertain and mixed-location
warning reports before broader safety/accuracy claims. Clinical review is pending.

## Automated Evidence

Before implementation, the original nine frontend checks passed 1/9. The original
eight backend methods passed 1/8, with 25 failure reports including subtests.
Those original inputs and expectations were not weakened. Later policy,
denial/scope, API round-trip and network-bypass guards bring current focused
totals to 12 frontend tests / 10 backend methods. The final focused backend run
also includes region-care and limb-reply checks: 27/27 passed.

The selected frontend/software suite passes 756 tests, and the production build
passes (1,463 modules). Full backend discovery passed 669/669 before the final
hypothetical-clause refinement. The final focused 27/27 run covers that later
refinement; the full discovery was not repeated after it. Expected mocked
provider/preflight failure traces are not live outages or writes. All tests are
software regressions, not clinical accuracy.

Run `npm run test:chat-leg-warning` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_leg_warning`.
The broader frontend selection is the previous region-care selection plus the
new leg-warning runner. Existing model-comparison expectations were not tuned.

Final SHA-256 fingerprints:

| File | SHA-256 |
| --- | --- |
| `backend/data/chat_leg_warning.json` | `52ab8f526cd7a7aef7d93eaf67758d5ce3685d02bb3dc7e34bfd592e6870028c` |
| `scripts/test-chat-leg-warning.mjs` | `9d72bcfc0f3661fa8275b071373de471af783a883635b4448b939cdef9e9b13f` |
| `backend/test_chat_leg_warning.py` | `41e878a5a6c8081104048709c3924e8bbe9b01ea006e5f144139d9c9e82f7a98` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Nine synthetic user turns verified English urgent advice, retained follow-up,
chest-pain escalation, ordinary English calf care, two Filipino urgent reports,
a Filipino follow-up, a routine knee report during an injected failure and
Filipino leg/breathing emergency escalation during that failure.

Final fixture counters: two API requests / one real Flask response / one injected
HTTP-503, with seven immediate local turns. New warnings deliberately bypass the
API; their Flask routes are automated test evidence, not browser/API evidence.
The final hypothetical-clause guards are automated evidence only. The ordinary
Flask fixture was not restarted for those later guards.

`leg-warning-english.jpg` and `leg-warning-filipino.jpg` were captured and visually
inspected in the local visualization folder. Text and controls fit at the actual
1280-pixel width. A requested 390-pixel override did not apply, even in a fresh
tab, so no new mobile claim is made. The override was reset. Synthetic history
was cleared, temporary tabs closed and both exact verified helper PIDs stopped.

The user's signed-in hosted tab was untouched. No hosted chatbot POST, feedback,
clinic reply, booking, account, record or schema write was performed. All existing
accounts, including test accounts, remain in place. Frozen clinician packets were
not read, edited, unblinded or used for tuning.

## Release Checkpoint

Implementation `65e01ee9c12529effc3fad3b990e04970cfab317` is pushed. The first
public verifier accepted the frontend SHA but rejected the previous backend SHA.
After bounded waits, two subsequent verifier runs timed out on a deployment GET;
neither passed the complete component identity/health check.

Read-only authenticated Render inspection confirmed the exact source SHA and
`Deploy succeeded | Live` for deployment `dep-db8c91u0tbcc73ee1870`. Its startup
log reports successful database preflight. `leg-warning-render-deployment.jpg`
captures the provider page. No redeploy, environment change or account operation
was made. The temporary dashboard tab was closed. Provider status does not replace
an externally successful health response: API health and the paired release check
remain unverified from this session. First next step is to resolve that timeout,
then continue the warning challenge. Do not assert a specific cause without
evidence. Public metadata/health checks do not validate clinical correctness.

This docs-only checkpoint can advance frontend identity while Render retains the
runtime SHA above. Verify expected component versions separately.

Subsequent health recovery on 2026-10-15 is now verified at runtime
`a039eb5cc1dce73c556bd0bc84f08f78542b2295`, which includes these warning changes.
See `DEPLOYMENT_HEALTH_RECOVERY.md` for the Gunicorn workaround, approved HTTP
health path, actual worker boot, two successful public identity/health checks and
browser recovery. The earlier timeout record above is historical, not the latest
health status. This follow-up did not change warning rules or establish clinical
validation.

After Phase 1 returns are locked, include the new policy, affirmative and denied
examples, emergency combinations, retained follow-ups and routing boundaries in
a new versioned Phase 2 packet. Never overwrite frozen packets or transfer old
approval to changed rules/copy.
