# Manual booking retry checks

Updated: 2026-10-05. Local synthetic evidence only; this is not clinical accuracy,
an independent security assessment, or a hosted production write verification.

## Behavior

- The first validated submission snapshots its exact JSON payload, request key
  and selected File references in memory. Changing caller objects cannot change
  the retry. Session storage receives only the non-personal `pending` marker,
  never the key, health/contact fields or files for retry.
- After an uncertain result, the form is locked and a manual Retry original
  request control uses that snapshot, without revalidating today's availability
  or generating a new key. No automatic booking POST retries are scheduled.
- Synchronous guards reject overlapping sends/retries and prevent clinic-
  confirmation recovery while a POST is pending. Successful confirmation clears
  the snapshot and focuses the private access-code panel. Document uploads occur
  only after confirmation and use the original file selections.
- Any failed retry remains uncertain, even a validation/slot/HTTP 4xx rejection:
  it cannot prove the earlier attempt was not saved. Busy responses enforce a
  five-second local cooldown, rate limits thirty seconds; the existing 30-second
  UI clock refresh updates eligibility. Backend rate limits remain authoritative.
- Conflicting, invalid, expired/future or removed-original keys cannot retry.
  Key expiry is also checked immediately before a retry, not just at render.
- Reload/remount or a legacy unkeyed attempt cannot recover a memory snapshot.
  The pending warning persists and a fresh submission remains blocked until the
  patient genuinely confirms with the clinic that nothing was saved. Consent is
  cleared when that recovery is used. Different tabs/new keys are not deduplicated
  by this client; the backend active-slot unique index is a separate protection.

## Verification

All 280 frontend checks (including 16 new retry checks), 323 backend regression
tests, the frontend build and 17 isolated PostgreSQL checks pass. The PostgreSQL
runner executes the real booking endpoint/migrations against a disposable local
cluster, including same-key overlap/lost-response replay and changed payload
denial. The cluster was stopped and removed. No production DB was accessed.

Opt-in loopback HTTP tests simulate saved-but-unconfirmed, unsaved, incomplete,
busy, rate-limited, expired, gone and conflicting requests. They assert exactly
one synthetic insert, unchanged key/payload, no fresh attempt and preserved
uncertainty. The default fixture remains read-only; retry fixtures require
synthetic identity fields and reject non-local origins. Their counts are memory-
only and contain no raw request keys/payloads. The fixture is not a database or
Supabase Auth/Storage emulator.

Local browser checks verified:

- A saved-but-503 response focuses recovery and disables Send, Back and Edit.
  Keyboard Enter on Retry recovers one existing appointment and its access code,
  focuses the access panel and removes the recovery warning.
- An unsaved 503 exposes retry. Reload instead keeps the pending warning, removes
  retry, locks editing and clears personal/health fields while retaining only
  safe scheduling choices.
- Desktop 1280x800 and phone 320x568 layouts have no horizontal overflow; the
  long page remains scrollable. Screenshots were inspected in the browser tool.

Native date entry was exercised with keyboard segments: the browser automation
adapter's ISO date `fill` did not populate that control. No claim is made about
screen-reader announcements or other browsers from these checks. File snapshot
and upload ordering have unit/source coverage, not a real provider upload replay
test. No live appointments, accounts, roles, feature flags or clinician packets
were modified. Hosted failed-response replay and actual screen readers remain
unverified.

## Deployment verification

Application commit `70ea9296` was pushed to master. Vercel deployment
`7kBLC7SHjw8GRt1NuTcUm1hn1Npm` was Ready/current on the production alias during
verification. Public `Appointments-amRV1BRz.js` contains the original-request
retry, `beginRetry` and form lock; the service bundle includes `Idempotency-Key`
and the shared config retains the existing production enabled flag. Public API
health returns HTTP 200. The live booking form recovered its read-only schedule
load after API warm-up and exposed current doctors/date/time controls without
console errors. No hosted failed-response/replay POST was performed. Backend
code, database schema and deployment flags did not change in this update.

## Reproduce

Run from the repository root:

```powershell
rtk proxy npm.cmd run test:booking-retry
rtk proxy node scripts/booking-accessibility-fixture.mjs retry-saved
```

In a separate local process, use `VITE_API_URL=http://127.0.0.1:5000` and
`VITE_BOOKING_IDEMPOTENCY_ENABLED=true` with an unused Vite port. Never point this
synthetic workflow at production. Enter Synthetic UI Patient, 2000-01-01,
09170000001, Synthetic UI check, an available future time and fresh consent.
Select Retry after the simulated 503. Stop the fixture before switching to
`retry-unsaved`, `retry-incomplete`, `retry-busy`, `retry-rate-limit`,
`retry-expired`, `retry-gone` or `retry-conflict`. Stop both temporary processes
after testing. Source/local flags remain default-off outside this test process.

Next: audit the remaining staff mobile screens and status feedback using
read-only/synthetic workflows. Hosted role-specific write tests and independent
clinician review require their own prerequisites and are not complete.
