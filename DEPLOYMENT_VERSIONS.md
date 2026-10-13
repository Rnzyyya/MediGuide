# Deployment version checks

Added: 2026-10-13. These are release-observability checks, not chatbot, clinical,
security certification or cryptographic source attestation.

## Public Metadata

The production build emits `/release.json`. Public `/api/health` adds a `release`
object while retaining the existing health, training and reply-contract fields.
Both endpoints use `Cache-Control: no-store`; hashed assets remain immutable.
The PWA service worker also bypasses both paths instead of reading/writing its
offline cache. Other app-shell and asset strategies are unchanged.
Only these release fields are exposed:

```json
{
  "schema_version": 1,
  "component": "frontend",
  "commit_sha": null,
  "source": "unknown",
  "dirty": null
}
```

The frontend reads the build's `VERCEL_GIT_COMMIT_SHA`, documented by
[Vercel](https://vercel.com/docs/environment-variables/system-environment-variables).
The backend reads `RENDER_GIT_COMMIT`, documented by
[Render](https://render.com/docs/environment-variables). Both accept only full
40-character hexadecimal SHAs. Nothing serializes arbitrary environment settings,
deployment URLs, staff identities, credentials, database settings or branches.
There is no database migration or runtime Git process in the API.

A missing provider SHA reports unknown; it does not break the app. A malformed
frontend provider SHA stays unknown rather than silently falling back to Git.
When the frontend has no provider variable, a bounded local Git read reports HEAD
and whether tracked or untracked source changes exist. An unavailable Git checkout
also reports unknown. Provider builds have `dirty: null`, meaning not inspected,
not a claim that every deployed byte matches the commit. Local Git metadata is
accepted by the verifier only when `dirty: false`.

## Read-Only Verification

From the repository root, retrieve the full expected commit:

```powershell
rtk proxy git rev-parse HEAD
rtk proxy npm.cmd run test:deployment-version
rtk proxy npm.cmd run verify:deployment-version -- https://orthoguide-api.onrender.com https://medi-guide-opal.vercel.app <full-40-character-sha>
```

Replace the placeholder with the actual reviewed, pushed commit. The checker
makes at most two GETs: `/release.json`, then `/api/health`. It never calls chat,
clinic records, messages, storage or authentication. It sends no cookies or
authorization, follows no redirects, performs no automatic retries, accepts only
HTTPS origins (HTTP only for loopback fixtures) and bounds timeouts and JSON size.
It stops on unknown/stale versions, wrong component/schema/source, extra metadata
fields, dirty builds, unhealthy API, cached responses, HTML rewrites, malformed
JSON, rate limits or transport errors. Errors do not reflect response bodies.

If either provider is still deploying, wait and check its deployment status.
Do not convert failure into a pass, manually stamp a commit to hide uncertainty,
rotate identities or create a repeated polling loop. If Vercel system variables
are unavailable, inspect its documented **Automatically expose System Environment
Variables** setting before proposing a configuration change. No secret is needed.

## Evidence And Limits

Local checks passed: 16 metadata/verifier/PWA tests, six header tests, four new backend
health/metadata tests within 428 backend regressions, 375 frontend chatbot checks,
seven existing synthetic-chat verifier tests and a production build. The build
artifact was inspected and correctly reported dirty local source before commit.
After committing, a fresh local build reported the committed SHA and `dirty: false`.
The hosted checker subsequently passed against both public endpoints for the
implementation commit `29f22a8f6aa1318ea878a42f03fc877bb08e8f0a`. The first
deployment-time attempt failed the no-store requirement and was not counted as
a pass. After waiting, one bounded repeat passed with two GETs and no clinic/chat
writes. This records that observed release; re-run against HEAD after later
documentation or code deployments rather than assuming versions stay aligned.

A matching result establishes that the two uncached endpoints report the expected
commit. It does not attest every asset, model or dependency byte, prove that the
browser has refreshed, or establish clinical/bilingual accuracy. Chat behavior
tests remain separate. Earlier `CHATBOT_HOSTED_CHECKS.md` evidence predates this
metadata and must not be retroactively attributed to a newly reported release.

Next: verify chatbot fallback under a deliberate, controlled API outage, including
Filipino/English context continuity and retained warnings. Preserve all accounts,
test doctors and existing records. Do not reuse consumed live-write approvals.
