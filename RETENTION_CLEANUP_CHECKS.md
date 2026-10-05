# Booking retention cleanup verification

## Scope: 2026-10-05

This change audits and hardens an existing destructive operation; it does not
approve a clinic retention policy or run cleanup in production. No migration,
account change or production record write is included.

GET `/api/privacy/retention-cleanup` returns aggregate counts only. POST requires
`confirm: true` and the preview's server-signed token. Both routes require a
super-admin session. Invalid confirmation, missing signing configuration and a
changed snapshot fail closed before storage deletion. The browser requires the
word CLEANUP, blocks repeated pending submissions and requires a fresh preview
after an error or uncertain response. Closing the native dialog restores focus
to Review cleanup; changing workspace section discards the preview.

Each batch contains at most 100 eligible appointments and 1,000 expired feedback
rows. Eligible bookings must be completed, cancelled or declined, with a non-null
retention date on or before the database's current date. Open and unexpired
bookings are excluded. Confirmation locks the selected bookings and their
previewed documents/messages. Only previewed child IDs are deleted.

## Removed versus retained

- Redacted on eligible bookings: patient name, contact, email, complaint,
  symptoms, attachment URL, clinic reply, previous doctor name, archive reason
  and patient access-code hash. Their retention marker is cleared.
- Removed: previewed appointment message rows, appointment upload objects and
  metadata, and expired structured chatbot feedback in the reviewed batch.
- Retained: patient profiles (including names, demographics and HMO data),
  encounters, clinical documents/amendments, historical audit entries, provider
  backups, appointment/profile/encounter links, scheduling and consent metadata.
- New audit entry: aggregate cleanup counts, not copied patient details.

The booking is not anonymous: retained links can still identify the patient.
Separate clinical/audit retention and rights-request policies require clinic
confirmation. Storage and PostgreSQL are not one transaction. A storage failure
prevents SQL cleanup; partial provider deletion or a later SQL/audit failure can
leave missing files even when SQL rolls back. Review a fresh preview and inspect
the failure before another run. Cleanup is not an ongoing erasure barrier;
authorized staff can still work with retained records. No backup purge or complete
patient-erasure claim is made.

## Verification

- 13 focused Python checks: aggregate preview, signing/snapshot changes,
  bounded reads, explicit confirmation, role denial, missing configuration,
  selected-row mutations, empty batches and provider errors.
- Five frontend source/fixture checks: super-admin panel, GET-before-POST
  contract, typed confirmation, synchronous pending guard, error retry guard,
  native focus/scroll behavior and a read-only synthetic fixture.
- Five real retention checks in the disposable PostgreSQL 17.11 runner:
  redaction while preserving the full patient profile and clinical link;
  stale-message rejection; provider-error SQL rollback; open/unexpired booking
  exclusion; and SQL rollback after a simulated audit failure. Storage is mocked.
  Together with existing booking and runner-safety checks, 17 checks pass.
- Full regression baseline: 264 frontend checks, 323 backend tests and build pass.

Run from the repository with RTK:

```powershell
rtk proxy npm.cmd run test:retention
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_retention_cleanup.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/booking_postgres_checks.py --bin-dir "<official-local-postgresql-bin>"
```

The PostgreSQL runner accepts no external database URL, starts a temporary
SCRAM-protected loopback cluster and removes only its own synthetic cluster after
stopping it. Binaries were obtained from the official EnterpriseDB distribution,
not committed or installed as a system service.

Browser verification uses the loopback-only layout fixture: preview counts,
disabled confirmation until CLEANUP, Escape focus restoration, and a rejected
POST that leaves the dialog showing an error with retry disabled. At 320x640,
the dialog scrolls to its controls with no horizontal page overflow. No hosted
cleanup, actual provider deletion or screen-reader verification was performed.

## Next

Application commit `fc561a0f` was pushed to the existing master branch. Vercel
`58MSku1jzd8iyS5qP9sNccQxZhka` became Ready/current on the production alias;
Render `dep-db1ga3g473hc7392ovb0` became Live with 14 required tables/RLS/booking
indexes passing startup preflight. The revised public retention wording was
verified read-only on `/privacy`. No environment flags, credentials, accounts or
production records were modified; no authenticated live cleanup was run.

Finish same-request booking retry UX using the original key and payload only
in memory, with local lost-response fixtures. Clinical/privacy policy approval
and independent clinician review remain separate external requirements.
