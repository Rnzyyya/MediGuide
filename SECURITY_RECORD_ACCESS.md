# Patient Record Access Review

## Scope

Implemented locally on September 6, 2026. This pass addresses record-level
authorization, following [OWASP API1: Broken Object Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/).
This is not an OWASP certification or a complete security audit.

## Enforced Policy

- Doctors require a linked doctor profile. Missing linkage fails closed.
- Patient directory results, search totals, and visit counts are scoped to the
  authenticated doctor's assignments, not a doctor ID supplied by the browser.
- Access to a shared patient profile requires a non-archived pending, approved,
  confirmed, or completed appointment assigned to that doctor. Cancelled or
  declined appointments alone do not grant patient-record access.
- An assigned patient does not grant access to another doctor's encounters.
  Active and archived encounter collections are filtered by doctor ownership.
- Patient documents visible to doctors must link to their own encounter for the
  same patient. Legacy unlinked documents remain staff-only. Clinical profile
  notes without doctor ownership are also staff-only; doctors use encounter notes.
- Doctors can update an accessible patient's basic profile and their own
  encounters/documents. They cannot register or archive/restore the shared
  patient profile or reassign clinical encounters.
- Appointment archive and restore now enforce the same assignment checks as
  appointment updates and conversations. Permanent deletion remains super-admin-only.
- Related appointment and encounter IDs must belong to the target patient,
  including in requests from administrators. Doctors cannot relink to another
  doctor's encounter or appointment.
- Secretary, clinic-admin, and super-admin access remains unchanged in this pass.

The frontend hides unavailable controls and supplies an encounter selector for
documents. Backend checks remain authoritative even when the UI is bypassed.
No migration or live patient-data modification was performed.

## Verification

```powershell
cd backend
.\venv\Scripts\python.exe -B -m unittest test_record_access -v
.\venv\Scripts\python.exe -B -m unittest discover -p "test_*.py" -q
```

Results: 15 new access-control tests; 73 backend tests pass in total. Production
frontend build passes. Cases include cross-doctor reads and mutations, denied
message/document access, unlinked accounts, archive/restore, cross-patient links,
scoped lists, permitted own-encounter changes, and legacy-note disclosure.

Tests use synthetic data and mocked authentication/database responses. They
verify endpoint guards and SQL scoping but do not execute SQL against PostgreSQL.
No real patient data or production mutations are used.

## Remaining Checks Before Deployment

### Staging SQL Verification: September 6, 2026

The rollback-only runner `backend/staging_record_integration.py` passed 74 checks
against the approved staging project `vgbekaotdlxndmupujyd`. Schema DDL, staff
lookup, API handler SQL, and PostgreSQL role checks executed against real
PostgreSQL. The external Supabase Auth verification response was substituted for
two synthetic identities; no real Auth accounts were created.

Verified shared-patient isolation, cross-doctor reads/mutations, message scoping,
record linkage, permitted own-encounter changes, revoked staff access, and
sequential reassignment. Both `anon` and `authenticated` lacked direct read
privileges on all 11 application tables; direct patient writes were denied.
All application tables had RLS enabled. Storage bucket metadata was private with
a 10 MB size limit, but no Storage API transfers or signed URLs were tested.

An added missing-staff-record test exposed a stale-metadata fallback. It is now
fixed: missing staff records are denied unless the account is explicitly on the
existing bootstrap-admin allowlist, and failed staff lookups return 503 rather
than trusting old role metadata. The full unit suite now passes 74 tests.

```powershell
cd backend
.\venv\Scripts\python.exe -B staging_preflight.py
.\venv\Scripts\python.exe -B staging_record_integration.py
```

Credentials are read only from Git-ignored `.env.staging.local`. The runner pins
the staging host/user/project and refuses a populated public schema or existing
Auth users. It rolls back all schema and synthetic data changes, so this does
not provision a persistent staging application or modify production.

### Migration Hardening: September 6, 2026

The patient-record migration no longer imports Auth users into staff or promotes
the earliest staff account to super-admin. New staff rows require an explicit
role and default to inactive. The approval endpoint explicitly assigns a role
and sets `is_active=true`; login/signup alone does not grant clinic access.

For existing installations, apply `backend/staff_access_defaults_migration.sql`
through the normal reviewed deployment process. It only changes insertion
defaults and does not revoke, promote, or reactivate existing records. Accounts
previously granted access by the old migration need a separate manual audit;
legitimate historical approvals cannot be inferred automatically. The initial
administrator must be explicitly designated through the existing protected
bootstrap configuration, never chosen by account creation order.

The expanded rollback-only suite passes 79 checks, including synthetic Auth rows
with ordinary, doctor, legacy-admin, and user-supplied super-admin metadata,
migration reruns, required roles, and inactive defaults. Synthetic Auth rows have
no login credentials and are rolled back. The 74 backend unit tests still pass.
No production migration has been applied, and persistent staging provisioning
and real-login/storage tests remain outstanding.

### Real Auth and Storage Verification: September 6, 2026

Persistent staging was provisioned after the rollback-only migration tests:
11 public tables have RLS enabled, the attachment bucket is private, and no
staff grants were created. `backend/provision_staging.py` refuses nonempty
projects; it is not a general upgrade command. The rollback-only integration
runner also refuses this now-populated staging project and should not be rerun
there by bypassing its empty-project checks.

`backend/staging_auth_storage_integration.py` passed 35 checks using real
Supabase password sign-in, token verification, upload, signing and download on
the fixed staging project. Three temporary Auth accounts were created without
sending email, then removed. Application SQL fixtures rolled back, and the
temporary Storage object was removed through the Storage API.

Verified: pending accounts cannot access records or approve themselves; the
synthetic super-admin can approve doctors; an unrelated doctor cannot upload
or obtain another doctor's appointment file; anonymous public downloads and
direct authenticated Storage bypass are denied. Deactivation blocks new signed
URLs. Sequential reassignment removes the previous doctor's access and allows
the new assigned doctor to obtain the appointment file.

Signed URLs are bearer credentials: an already issued URL still works after
staff deactivation until its 600-second expiry. This test verified continued
access immediately after deactivation, not expiry after ten minutes. Do not
describe signed URLs as identity-bound or instantly revoked.

The storage header helper now supports modern `sb_secret_` keys without sending
them as bearer JWTs, while preserving legacy service-role JWT support. All 76
backend unit tests pass, including two new header regressions.

```powershell
cd backend
.\venv\Scripts\python.exe -B staging_auth_storage_integration.py
```

The runner pins its Auth/Storage URL and database to staging. It patches only
configuration and database connection ownership: external Auth and Storage
requests are real, not mocked. Flask handlers run through the test client with
SQL in one rollback-only transaction. This is not a deployed browser test,
independent-transaction test, or full OWASP audit. Credentials and signed URLs
are never printed. Interrupted runs may require scoped fixture cleanup.

### Concurrency and Browser Pass: September 6, 2026

`backend/staging_concurrency_integration.py` reproduced an authorization race:
encounter/document checks locked their records but their `EXISTS` check did not
lock the appointment granting access. Another transaction could reassign that
appointment while the original transaction retained permission to modify notes.
The checks now join and share-lock the qualifying appointment as well.

The staging regression passes 12 checks across appointment, patient, encounter
and document guards using independent connections. A competing reassignment
hits a bounded lock timeout while access is held; after release, reassignment
commits and the old doctor receives 404. Uniquely identified synthetic fixtures
are committed for cross-connection visibility and removed afterward. This is
deterministic overlapping-transaction coverage, not a load test or exhaustive
HTTP concurrency test. The earlier Auth/Storage test is unchanged.

Browser inspection at 390x844 and 1440x900 confirmed the registration form fits
without horizontal overflow and the password eye changes the input type. Form
navigation previously triggered native empty-field validation when React reused
buttons between modes. Distinct form keys and cancelled navigation defaults
fix that behavior. The desktop form now has a 560px maximum width. Backend tests
(76), chatbot JavaScript tests (26), and the production build pass.

`backend/staging_preview.py` serves staging through loopback ports 5001/5175,
with pinned staging Auth/Storage configuration and database connections. No
bootstrap admin allowlist is enabled. The frontend receives only the publishable
key; local config and preview logs are Git-ignored. It is a development server,
not a production deployment.

Browser signup completion is not yet tested: staging's Site URL is still
`http://localhost:3000` and its redirect allowlist is empty. Approval was requested
to add only `http://127.0.0.1:5175/staff-access`. Password creation must be completed
by the user in the browser, then email confirmation and pending approval can be
verified. No real staff permissions have been granted during this browser pass.

### Remaining Work

Browser follow-up: the exact staging callback `http://127.0.0.1:5175/staff-access`
was added with explicit user approval. The user completed signup/email
confirmation, and their confirmed pending account was explicitly bootstrapped
as the initial staging super-admin with an audit entry. Browser inspection
verified successful sign-in, super-admin navigation, the active staff row,
zero pending requests, and session continuity after refresh. This does not yet
verify approval of a second account through the staff UI at that point. A lingering password
reset notice is now cleared at the start of sign-in; the production build passes.

Second-account browser approval subsequently passed. A temporary confirmed Auth
account submitted onboarding through the local staging API without sending email.
The user explicitly approved granting this disposable account Secretary access
and cleaning it up. Clicking Approve in the authenticated staff UI disabled the
controls while processing, displayed success, removed the pending request and
showed the account as Secretary / Active. Direct staging verification confirmed
the approved request and audit actor matched the signed-in super-admin. The test
staff row, request and Auth account were removed; approval and cleanup audit
entries were retained. The original super-admin remains active. This validates
the browser approval path, not a subsequent browser sign-in as that Secretary.
Accessible staff selector labels and the Save tooltip were also visible after
refresh. No production changes were made.

1. Complete browser onboarding and staff workflows, then expand concurrency
   coverage to overlapping HTTP mutations and higher-load scenarios. Hosted
   token verification and deterministic assignment-lock coverage are tested.
2. Verify deployed RLS policies deny direct client access outside the API.
3. Audit storage buckets, signed URLs, and legacy external document links. API
   authorization cannot revoke a previously copied public external file URL.
4. Define secretary versus physician clinical-field permissions explicitly;
   secretary restrictions have not been tightened by this pass.
5. Review invitations, session expiry/revocation, role changes, upload validation,
   and deletion/retention policy in the next security passes.

Changes are not deployed. Existing chatbot work and the pre-existing modified
model artifact remain separate from this access-control work.
