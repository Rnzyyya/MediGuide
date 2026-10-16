# Warning Response And Transport Contract

Later checkpoint: `CHATBOT_BREATHING_CHECKS.md` addresses the standalone breathing
and unknown-update failure recorded here. Keep this earlier failed observation
and its limited metadata release distinct from the later safety-routing change.

Date: 2026-10-16. Software-contract development evidence, not clinical accuracy,
translation validation or proof that every warning phrase is recognized.

## Change

Generic uncertain safety-screen replies now explicitly return non-emergency
urgency in fallback and Flask. Flask joint-screen urgent replies and raw urgent
routes also preserve urgency metadata. `/api/chat` exposes boolean `is_urgent`;
the client validates an optional boolean field and maps it to `isUrgent`.
Omission remains compatible with an older backend; strings, numbers and null
are rejected, not coerced into warning flags.

The existing pre-request guard now handles these selected uncertain replies
without fetch or a timeout timer. Retained ordinary warning follow-ups and
language changes use the same path. Pending questions and negative answers still
use normal transport. Existing cancellation and emergency precedence remain.

This is metadata and transport behavior, not new symptom rules, treatment,
numeric thresholds, model training/data/artifact, or medical copy. In particular,
it does NOT fix every path that carries a retained warning state; see the failed
browser check below. Rule/anatomy/leg-warning/resolution policy files are unchanged.

## Fixed Contract Matrix

`backend/data/chat_warning_transport_cases.json` has 24 scenarios, 12 English and
12 Filipino. These reuse complaints with different screen answers; they are not
24 unique clinical cases or an accuracy benchmark. They cover uncertain and yes
answers for injury/spine/nerve/joint screens, leg warnings, raw urgent messages
and existing medical-emergency messages. Output language is explicit.

Before runtime edits, frontend contracts passed 16/24 and paired Flask/API
contracts 0/24. All 24 now pass in each runner. The initial frontend assertion
was corrected before runtime edits to respect raw warnings' reset-state contract;
only screened branches require a retained `safety_outcome`. Inputs and the final
contract expectations did not change during implementation.

Six later frontend guard groups and four backend groups are separate from the
matrix denominator. They cover fingerprints, request/timer bypass, non-warning
controls, response compatibility/type validation, cancellation, source immutability,
retention/language and emergency precedence. Dedicated totals: frontend 30/30,
backend 28/28. API unit tests reset only their local limiter in setup/teardown,
following existing repo patterns; production limits are unchanged. An earlier
test run exhausted that shared local bucket and one superseded full run was
interrupted before the final isolated run.

Final all-frontend run: 1,086/1,086. Final full backend: 757/757 in 239.255 seconds.
Expected mocked provider/preflight failures are not live outages. Production
build passed: 1,463 modules. Run `npm run test:chat-warning-contract` and, from
`backend`, `venv\Scripts\python.exe -B -m unittest test_chat_warning_contract`.

The 24 scenarios' reply/state/chips/navigation fingerprints were recorded before
runtime changes and are asserted unchanged afterward. They are engine-specific:

| Evidence | SHA-256 |
| --- | --- |
| Frontend selected content/state | `f7a3af7081e7c99c1fb0baa0b29a6e454f9205c79a1a13a2f9075ce7714d2d34` |
| Flask selected content/state | `dd4ba67679e393179a31f42d57cce4fbef6039ef45bca19551e869ba9ce8ec92` |
| `backend/data/chat_warning_transport_cases.json` | `3ec45c9a85e6b158dda8c4e3bfb902176c7707f5ffe6be4017f4204ec9484c27` |
| Unchanged `backend/data/chat_resolution_copy.json` | `21eb441ed3e346f70931ba6b6919c32b4640c0dfd1c5baab662777467cd0fc3f` |
| Unchanged `backend/data/chat_leg_warning.json` | `7bbcd812056bf1d9d1b01ca82524a19361d75da5d3e44012cb01ee14d3269eca` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Browser Evidence And Failed Check

Ten synthetic turns included an English spine screen during an injected 503,
uncertain answer/follow-up, English breathing emergency, a Filipino nerve screen
on healthy transport, then uncertain answer/follow-up after switching unavailable,
the failed standalone breathing phrase below, a known Filipino chest/breathing
combination, and an ordinary knee assessment after healthy reset.

Counters: four requests / two healthy Flask responses / two injected HTTP-503s,
six immediate local turns. The English block follows a failed request/cooldown;
the Filipino block starts after reload and a healthy question before the outage.
Automated guards prove zero fetch/timeout calls for the selected warning matrix;
browser observations are not a quantified latency benchmark or every API path.

**Failed safety check, still open:** after the Filipino nerve screen and
`Hindi ko alam`, `Hirap akong huminga` did not escalate. It entered the generic
existing-assessment/scope response and attempted an API request. Its state still
contained `safety_outcome: uncertain`, but the reply no longer showed the warning
or warning flags. A direct fallback reproduction confirms that result. The known
`Masakit ang dibdib ko at hirap akong huminga` combination did escalate. Do not
count the browser session as all-pass or claim general Filipino warning coverage.

Next, before recurrence work: reproduce this in both engines; audit standalone
Filipino breathing expressions, denials/hypotheticals, and retained urgent or
uncertain context through unknown updates. Fix with separate explicit cases and
appropriate primary-source/independent clinical-language review boundaries. Do
not weaken this failed check or hide it inside the passing software totals.

`warning-immediate-english.jpg` and `warning-immediate-filipino.jpg` were saved and
visually inspected at the measured 1280 x 720 viewport. No new mobile claim.
The fixture is healthy again, synthetic history cleared, temporary tabs closed,
and exact verified helpers stopped. The signed-in hosted tab, every account,
clinic record and schema remained untouched. No hosted chatbot POST, feedback,
booking, reply, credential or provider-setting write occurred. Frozen clinician
packets were not read, changed, unblinded or used for tuning. Independent
clinical/bilingual validation remains open.

## Release

Implementation `51c5d18eea43527ec853b387b9f9b2f7c6b9ead3` is pushed. The first
public two-GET verifier accepted frontend identity but rejected the older backend;
after a bounded wait, the next check passed both exact identities and API
`status: ok`. This is reported identity/current health, not hosted behavior,
permanent uptime, cryptographic attestation or clinical correctness. No hosted
chatbot POST or clinic write was made. A later docs-only checkpoint may advance
frontend identity while Render retains this runtime SHA. This limited metadata
fix does not resolve the separate failed language/context check above. All
commands completed; the working tree was clean before this docs-only checkpoint.
