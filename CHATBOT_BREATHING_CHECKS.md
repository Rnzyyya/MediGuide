# Standalone Breathing And Warning Retention Checks

Date: 2026-10-16. Researcher-authored software development evidence, not
independent clinical, diagnostic or bilingual accuracy.

## Change And Source Boundary

The preceding browser failure is now handled in both engines: `Hirap akong
huminga` after nerve-screen uncertainty no longer enters the generic scope reply.
A shared finite policy routes selected reported breathing phrases directly to
medical safety advice, without orthopedic detail collection or waiting for API.
Selected severe Filipino phrases reuse neutral emergency copy and take precedence
over older routine/urgent orthopedic routes. Existing stronger medical/leg
combinations remain. This DOES change warning routing and introduces a new
bilingual urgent reply; it is not just metadata or a learned-model improvement.

[NHS shortness-of-breath guidance](https://www.nhs.uk/symptoms/shortness-of-breath/)
was checked on 2026-10-16. It distinguishes urgent breathing difficulty from
severe emergency features. The policy is a conservative interpretation, not a
validated translation or triage instrument. Existing local emergency-number copy
is reused; UK numbers are not imported. Independent clinical/Filipino review is
still required. No diagnosis, treatment, probability or exclusion claim is made.

The new selector uses existing affirmed-text/list-negation handling, then finite
additional denials and hypothetical boundaries. Factual prefixes and recognized
uncertain self-reports are not erased by later questions. A negative match cannot
rule out illness. This new policy does not retrofit hypothetical/temporal parsing
into every older emergency rule. Existing inability and chest/breathing routes
keep their behavior. Unseen wording, politeness/typo variants, historical scope,
reported speech and complex conditionals remain limitations.

Retained supported urgent/uncertain warning states now keep their visible advice
through otherwise unrecognized updates, rather than switching to the generic
scope invitation. A breathing warning survives language changes and an unrelated
orthopedic complaint. Explicit restart remains a conversation reset, NOT medical
clearance. Normal unflagged scope redirection is unchanged.

Learned model/data/artifact, numeric thresholds, anatomy catalog, existing
`chat_rules.json`, leg-warning and resolution policies are unchanged. A new
`breathing` state key is allowlisted in the existing conversation state parser;
it is direct safety routing, not an additional detail-collection screen.

## Fixed Development Challenge

`backend/data/chat_breathing_challenge.json` was authored before runtime changes.
Both engines initially passed 16/24, now 24/24. The 24 original messages and
expectations were not weakened. There are 8 English, 8 Filipino and 8 Taglish
cases, with explicit reply language (English for Taglish). Baselines: 6/8 English,
5/8 Filipino, 5/8 Taglish; all now pass. This is not automatic language-detection
accuracy. The source distinction was set before implementation: the original
unqualified phrase expects prompt assessment, not an unconditional emergency.

Core cohorts: six selected urgent reports (initially 0/6), six emergencies
(initially 4/6), six denials (6/6), six hypothetical/definition questions (6/6).
These cases informed implementation, so they are not unseen independent evidence.

Six later guard groups are separate: original multi-turn failure/source
immutability; unknown-update retention; language/restart; zero-request/timer
bypass or Flask round-trip; denial/question scope; and severe medical precedence.
Dedicated runners: 30 frontend tests / 30 backend methods.

The first broad frontend run caught a denied-list false alarm (`walang pananakit
ng dibdib o hirap huminga`). The new parser was corrected to reuse the existing
affirmed-text handling; the old test was not changed. Later guards include this
boundary. The superseded backend run was interrupted before final discovery.
Final all-frontend run: 1,116/1,116. Production build passed: 1,465 modules.
Final full backend discovery: 787/787 in 305.761 seconds, including the final
denial-list refinement. Earlier focused backend 30/30 preceded that refinement.
Expected mocked provider/preflight failures are not live outages or record writes.

Run `npm run test:chat-breathing` and, from `backend`,
`venv\Scripts\python.exe -B -m unittest test_chat_breathing`.

| Evidence | SHA-256 |
| --- | --- |
| `backend/data/chat_breathing_challenge.json` | `6760142ca4313612ef8dde372500181331200ec08f9b95a6a473ace428b979a7` |
| `backend/data/chat_breathing_warning.json` | `d412c58661b8a0a2f35d872a13d86480e68c46a5cb78d282f36c030fa26e04dd` |
| Unchanged `backend/data/chat_rules.json` | `cdc3814fe585a163d036091f256669ca03a5490f034add4da44d3032b7bb413c` |
| Unchanged `backend/data/chat_anatomy.json` | `ede05bf6b9488a3b6709500a6c70a767f7445d14ef108bd2fde35625e9a98fcb` |

## Local Browser Evidence

Ten synthetic turns checked the original Filipino nerve/uncertainty/breathing
sequence, unclear-update retention, severe Filipino escalation, standalone English
breathing during outage, unrelated-update retention, severe Taglish escalation,
ordinary fallback during an injected 503 and a denied-list ordinary assessment
after healthy reset. The denied list retained moderate knee guidance rather than
inventing a breathing warning. No additional failed browser check was observed
in this finite session; this does not replace independent clinical evaluation.

Counters: three API requests / two healthy Flask responses / one injected 503,
seven immediate local turns. New warnings deliberately bypass the API; their
Flask warning routes are automated test-client evidence, not browser/API evidence.
The warning turns preceded the injected error/cooldown, not just a cached outage
path. Zero-request/timer claims are separately checked in automated transport tests.

`breathing-warning-filipino.jpg` and `breathing-warning-english.jpg` were saved and
visually inspected at the measured 1280 x 720 viewport. No new mobile claim.
Fixture healthy, synthetic history cleared, temporary tabs closed and exact
verified helper processes stopped. The signed-in hosted tab and all accounts,
records, schema and credentials remain untouched. No hosted chatbot POST,
feedback, booking or clinic reply. Frozen clinician packets were not read,
edited, unblinded or used for tuning; preserve Phase 1/Phase 2 separation and
request future versioned content review without inheriting old approvals.

## Release And Next Task

Implementation `069e931edef496a18d23e9e6fa08137b7b9b96b6` is pushed. Initial public
two-GET verifier accepted frontend identity but rejected the older backend; after
a bounded wait, the next check passed both exact identities and API `status: ok`.
This is reported identity/current health, not hosted behavior, permanent uptime,
cryptographic attestation or clinical correctness. No hosted chatbot POST or
clinic write. A later docs-only checkpoint may advance frontend identity while
Render retains this runtime SHA. All commands completed and the working tree was
clean before this docs-only checkpoint. Next:
recurrence and changing-current-symptom conversations in English, Filipino and
Taglish, without silently reusing old intensity/onset or clearing a warning.
Independent clinical and translation validation remains open.
