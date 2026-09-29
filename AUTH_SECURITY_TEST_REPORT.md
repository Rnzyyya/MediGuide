# Authenticated API authorization check

Updated: 2026-09-29. Primary environment: local Flask test client, synthetic
identities and database responses. No production records, real credentials, or
network calls are used by the automated matrix.

Run from `backend/`:

```powershell
python -B -m unittest -v test_authenticated_access_matrix
python -B -m unittest discover -p "test_*.py"
```

The direct-request matrix now passes 12 tests. The full backend suite passes 273
tests. The test harness sends distinct bearer tokens for
doctor A, doctor B, secretary, and clinic admin through the real API routes and
`authenticate_admin_request`. Supabase Auth responses and the staff directory
are simulated, so this does not validate real tokens, database RLS, or a live
deployment.

| Direct API case | Expected | Actual |
| --- | --- | --- |
| Valid sessions for doctor A/B, secretary, clinic admin, despite forged super-admin metadata | 200 with authoritative staff role | 200 with authoritative staff role |
| Missing or invalid bearer token at `/api/staff` | 401 | 401 |
| Valid Auth token claiming super admin, without an approved staff row | 403 | 403 |
| Doctor and secretary calling doctor/schedule management URLs | 403 | 403 |
| Doctor, secretary, and clinic admin calling staff, audit, permanent-delete, or retention-cleanup URLs | 403 | 403 |
| Doctor A/B reading or mutating the other doctor's patient, encounter, document, appointment, or conversation by ID | 404 before the data query | 404 before the data query |
| Doctor A/B uploading a private file to the other doctor's appointment | 404 before Storage is contacted | 404 before Storage is contacted |
| Doctor A/B bulk lists for patients, appointments, conversations, and appointment documents | Doctor ID bound into every data query | Doctor ID bound into every data query |
| Doctor registering a shared patient versus secretary submitting demographic-only registration | 403 versus allowed into validation | 403 versus 400 for missing required fields |
| Secretary submitting clinical notes | 403 | 403 |
| Clinic admin entering doctor candidate and schedule-management routes | Allowed into route | 200 and 400 for missing required fields |
| Doctor, secretary, and clinic admin calling staff decline, archive, or restore URLs | 403 before the target query | 403 before the target query |

On 2026-09-29, the read-only live probe ran against two existing production
doctor accounts and passed 62 checks without changing records:

- 28 role-boundary checks confirmed both authoritative roles as `doctor`,
  allowed the expected clinic reads, and denied manager/super-admin reads.
- 6 cross-doctor IDOR checks used target-only appointments in both directions.
  The other doctor's conversation, appointment documents, and patient detail
  each returned 404.
- 28 direct Supabase checks used only the browser-safe legacy anon key. For
  each doctor token, 13 application tables returned no rows or denied access,
  and the private appointment-document Storage listing was empty or denied.

The probe printed no response records, passwords, access tokens, or API keys.
Secretary, clinic-admin, and super-admin live accounts were skipped, so their
production boundaries remain covered by the synthetic matrix rather than this
live result. The approved staging Supabase project `vgbekaotdlxndmupujyd`
remains paused by user choice.

On 2026-09-27, the user confirmed staging is paused and chose not to use it.
The synthetic matrix was extended to paged request, appointment, archive,
patient, doctor, schedule, and staff endpoints. It passes 10 tests; the full
backend suite passes 256. The staging preflight still could not connect, and
the local backend has no database URL, so neither live RLS nor the deployment
index was verified. This is not a live security test. Before release, check
the booking index with the read-only SQL in `DEPLOYMENT.md`. Do not run the
fixture-creating integration scripts or destructive security scans against
production data. An isolated test environment is optional for development,
but without one, live role/RLS assurance remains limited.

## Read-only live probe

`live_readonly_access_probe.py` is available for the remaining production
verification without creating, editing, archiving, or deleting records. Run it
from `backend/`:

```powershell
python live_readonly_access_probe.py
```

The operator types each test account email and password directly into the local
terminal; password input is hidden and attempted only once per role. Do not put
passwords, tokens, or service-role keys in chat, command arguments, screenshots,
or reports. The probe signs in through the deployed application and keeps access
tokens only in process memory.

For each supplied role it verifies authoritative role resolution, allowed
read-only clinic routes, clinic-manager boundaries, and super-admin boundaries.
When both doctor accounts have different assigned appointments, it also verifies
that cross-doctor patient, conversation, and appointment-document reads return
404. If no safe target-only production record exists, that portion is explicitly
skipped rather than creating a fixture.

If the backend `.env` contains `SUPABASE_URL` and a publishable/anon key, the
probe also checks that direct REST reads of every application table and a
read-only private Storage listing expose no rows. It selects at most one
unprinted row with `select=*`, so tables keyed by `user_id` are tested without
assuming an `id` column. It refuses to run those checks with a service-role key.
Output contains only check labels and status codes, not patient, staff, message,
document, credential, or token data.

This probe is intentionally read-only. It does not validate write-path denial or
concurrent booking behavior in production; those remain covered synthetically
until an isolated test environment is available.
