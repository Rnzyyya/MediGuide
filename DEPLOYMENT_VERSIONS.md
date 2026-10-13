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

The three-argument command above requires both components to report the same
commit. The API's `render.yaml` uses `rootDir: backend`.
[Render root-directory filtering](https://render.com/docs/monorepo-support)
can skip commits that change only files outside that directory; Vercel may then
report a newer frontend commit. For that reviewed case, supply both full expected
SHAs explicitly:

```powershell
rtk proxy npm.cmd run verify:deployment-version -- https://orthoguide-api.onrender.com https://medi-guide-opal.vercel.app <full-frontend-sha> <full-backend-sha>
```

The checker still validates each version exactly and reports `same commit: false`.
It never guesses that a mismatch is harmless. Confirm the deployed API commit and
review any intervening backend/config changes before choosing its expected SHA.
Do not redeploy or falsely stamp the API solely to make a documentation commit
match. A passing distinct-version result is not a same-commit alignment claim.

If either provider is still deploying, wait and check its deployment status.
Do not convert failure into a pass, manually stamp a commit to hide uncertainty,
rotate identities or create a repeated polling loop. If Vercel system variables
are unavailable, inspect its documented **Automatically expose System Environment
Variables** setting before proposing a configuration change. No secret is needed.

## Evidence And Limits

Local checks passed: 18 metadata/verifier/PWA tests, six header tests, four new backend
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
The later documentation-only commit `e9c936ae882bd32887900d676cba8cf7b83cc0f0`
passed frontend checks but failed the same-commit API check; that strict result was
not relabeled as success. Separate explicit component expectations were then added
for the root-directory workflow. The API's previously verified implementation
commit remains the expected version while no backend/config source changes occur.
The explicit two-version live check passed for that frontend documentation SHA
and API implementation SHA, correctly reporting `same commit: false`. A Git diff
confirmed no intervening changes under `backend` or to `render.yaml`. Revalidate
the exact frontend SHA after pushing this checker/documentation follow-up.

A matching result establishes that the two uncached endpoints report the expected
commit. It does not attest every asset, model or dependency byte, prove that the
browser has refreshed, or establish clinical/bilingual accuracy. Chat behavior
tests remain separate. Earlier `CHATBOT_HOSTED_CHECKS.md` evidence predates this
metadata and must not be retroactively attributed to a newly reported release.

Next: verify chatbot fallback under a deliberate, controlled API outage, including
Filipino/English context continuity and retained warnings. Preserve all accounts,
test doctors and existing records. Do not reuse consumed live-write approvals.
