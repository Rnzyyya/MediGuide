# Authenticated API authorization check

Date: 2026-09-26. Environment: local Flask test client, synthetic identities and
database responses. No production records, real credentials, or network calls.

Run from `backend/`:

```powershell
python -B -m unittest -v test_authenticated_access_matrix
python -B -m unittest discover -p "test_*.py"
```

The direct-request matrix passed 9 tests. The full backend suite passed 193
tests after this addition. The test harness sends distinct bearer tokens for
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
| Doctor A/B bulk lists for patients, appointments, conversations, and appointment documents | Doctor ID bound into every data query | Doctor ID bound into every data query |
| Doctor registering a shared patient versus secretary submitting demographic-only registration | 403 versus allowed into validation | 403 versus 400 for missing required fields |
| Secretary submitting clinical notes | 403 | 403 |
| Clinic admin entering doctor candidate and schedule-management routes | Allowed into route | 200 and 400 for missing required fields |

The approved staging Supabase project `vgbekaotdlxndmupujyd` did not respond
to its API hostname and the database preflight could not connect on this date.
The user chose automated tests for now. Therefore authenticated staging tests
with real separate accounts, PostgreSQL RLS, and storage policies remain open.
When staging is available, run the existing `staging_record_integration.py` and
`staging_auth_storage_integration.py` against synthetic fixtures only, then
repeat the doctor/secretary/clinic-admin matrix with real bearer tokens. Do not
use production patient data or destructive production scans.
