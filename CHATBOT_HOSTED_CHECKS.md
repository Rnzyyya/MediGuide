# Hosted chatbot spot check

Observed: 2026-10-13. This records synthetic software verification, not patient
testing, clinical validation or independent language accuracy.

## Verified This Session

Targets:

- Frontend: `https://medi-guide-opal.vercel.app/chat`.
- Public API: `https://orthoguide-api.onrender.com`.

One public health check returned HTTP 200, status ok and nlp_trained true.
The opt-in smoke tool then made one health GET and 15 synthetic chat POSTs.
All six selected conversations passed their existing researcher-authored
state, language, body and reply-fragment expectations:

| Fixed case | Input cohort | Turns | Result |
| --- | --- | --- | --- |
| Improvement recollects severity, not onset | English | 3 | Pass |
| Worsening repeats a previously clear screen | Filipino | 3 | Pass |
| Improvement cannot downgrade a retained warning | Taglish | 3 | Pass |
| Implicit remaining swelling needs fresh details | Filipino | 2 | Pass |
| Pain resolution clears stale assessment | English | 2 | Pass |
| Mismatched body cannot borrow assessment | English | 2 | Pass |

Cases come from `chat_trend_challenge_v1.json`,
`chat_qualified_resolution_challenge_v1.json` and
`chat_resolution_challenge_v1.json`. Their original baselines/fingerprints are
recorded in `CHATBOT_TRENDS.md`, `CHATBOT_QUALIFIED_RESOLUTION.md` and
`CHATBOT_RESOLUTION.md`. No input or expectation was changed for the hosted run.

Separately, the hosted browser made three synthetic chat turns: a complete
English knee description, "Less painful now", then "2". The live UI asked for
current intensity and then displayed Mild with A few days, retaining onset
instead of replacing it with today. The privacy gate was enabled only for this
synthetic test. No optional feedback was submitted, and no booking/clinic action
was clicked. The screenshot is retained locally in the Codex visualization
directory as `chat-hosted-trend-2026-10-13.jpg`.

The API returned exact frontend CORS headers for the smoke requests. Traffic used
no credentials, no automatic retries, no alternate identities and no rotation to
avoid rate limiting. Only health/chat endpoints were called by the tool. No
appointments, messages, uploads, feedback records, accounts or schema were
created, edited, archived or deleted. Ordinary server request/rate-limit logs
may still record these requests; this is not a claim of zero server-side activity.

## Repeat Safely

Offline verifier tests:

```powershell
rtk proxy npm.cmd run test:chatbot-live-verification
```

Run the public smoke only when authorized to test the named deployment:

```powershell
rtk proxy npm.cmd run verify:chatbot-live -- https://orthoguide-api.onrender.com https://medi-guide-opal.vercel.app --synthetic-only
```

The opt-in flag is mandatory. The tool uses fixed synthetic inputs, resets
conversation state between cases and cannot accept arbitrary patient messages.
It caps chat POSTs at 15, accepts only HTTPS origins (HTTP only for loopback
fixtures), refuses credentials in URLs, omits cookies/authorization, rejects
redirects, and bounds each request timeout. It stops on HTTP errors, malformed
JSON, wrong CORS, mismatched expectations or invalid rate-limit metadata.
When a budget header is reported, it checks planned remaining turns plus a
two-request reserve before the next request. It makes no automatic retry or
wait-for-reset loop. Do not use this tool as recurring synthetic uptime traffic.

Seven offline tests verify the cap, allowed endpoints, credential omission,
opt-in, origin/timeout validation, rate-budget stop, HTTP failure stop,
malformed/stale responses and sanitized transport failures. The existing chatbot
regression tests are separate from this network-verifier coverage; all 375
frontend chatbot regression checks also passed this session.

## Limits And Next Task

This is a small, asymmetric spot check: three English, two Filipino and one
Taglish case. It reuses development cases and is not an unseen holdout. No
positive emergency case was included in the hosted run; its emergency sensitivity
is not estimable. Independent clinical/language review and broader hosted
scenarios remain pending. Passing does not mean 100% bilingual/diagnostic accuracy
or prove every new path is live.

The live health response has no deployed commit identifier. Frontend behavior
and API responses passed, but exact Git commit matching is NOT verified. A
forced-network-failure hosted fallback test was NOT run. Local fallback tests
remain regression evidence, not hosted fallback evidence. Do not infer release
provenance or forced-fallback success from a healthy API or browser reply.

No application runtime code changed in this verification task. Preserve every
account, test doctor and existing record, and prior consumed live-test approvals.

Next: add exact deployment-version checks so the live frontend and API can be
matched to the GitHub commit without relying only on behavior or bundle names.

Subsequent checkpoint: `DEPLOYMENT_VERSIONS.md` describes the added public
metadata and read-only commit checker. The absence of metadata above describes
this original spot-check release, not all later releases. Do not retroactively
claim an exact version for the earlier chat traffic.
