# OrthoGuide Free Deployment Guide

OrthoGuide uses three services:

| Layer | Free service | Purpose |
| --- | --- | --- |
| Frontend | Vercel Hobby | React/Vite PWA and HTTPS |
| Backend | Render Free Web Service | Flask NLP and clinic API |
| Database and authentication | Supabase Free | PostgreSQL and clinic admin login |

Do not store database passwords, access tokens, admin passwords, or
`PATIENT_ACCESS_PEPPER` in Git or in a `VITE_` variable.

Use `DEPLOYMENT_VERSIONS.md` to check the public frontend manifest and backend
health release against the expected full Git commit after deployment. This uses
only two credential-free GETs and rejects unknown, stale or dirty version metadata.
It is separate from chatbot behavior and clinical validation.
For the daily patient-limit release, apply
`backend/doctor_capacity_migration.sql` **before** deploying the new API. It adds
the 1-30 per-doctor daily setting and protected booking guards; the new preflight
will reject a database without them. See `DOCTOR_DAILY_CAPACITY.md` for the
agreed counting rules, local evidence and rollout/rollback steps.
For root-directory-filtered releases, explicitly supply each component's expected
SHA rather than assuming a docs-only commit redeployed the API.

## 1. Prepare GitHub

The deployment services build from the GitHub repository. Before connecting
them, commit the reviewed project changes and push the deployment branch.

Required files include:

- `render.yaml`
- `vercel.json`
- `backend/requirements.txt`
- `backend/supabase_schema.sql`
- `public/manifest.webmanifest`
- `public/serviceWorker.js`

## 2. Create the Supabase Project

1. Create a Supabase Free project in a region near the partner clinic and
   Render service.
2. Store the generated database password in a password manager.
3. Open **SQL Editor** and run the complete
   `backend/supabase_schema.sql` file.
4. Open **Authentication > Users** and create the clinic administrator.
5. Mark the clinic administrator email as confirmed.
6. Open **Project Settings > API** and record:
   - Project URL
   - Publishable key, or the legacy `anon` key
7. Click **Connect** and copy the **Session pooler** connection string on
   port `5432`. Replace the password placeholder with the database password.

Use the session pooler because Render may require an IPv4-compatible database
endpoint. Never use the Supabase service-role or secret key in the browser.

## 3. Deploy the Flask API to Render

1. In Render, select **New > Blueprint**.
2. Connect the GitHub repository.
3. Use `/render.yaml` as the Blueprint path.
4. Confirm that the service plan is **Free**.
5. Enter these environment values when prompted:

| Render variable | Value |
| --- | --- |
| `FRONTEND_URL` | Temporary value `http://localhost:5173`; replace after Vercel deployment |
| `SUPABASE_DB_URL` | Supabase Session pooler connection string |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable or legacy anon key |
| `ADMIN_EMAILS` | Confirmed clinic administrator email |

Render generates `PATIENT_ACCESS_PEPPER`. Preserve this generated value when
changing settings or redeploying. Changing it invalidates existing patient
appointment access codes.

Render runs from `backend`. Keep `backend/gunicorn.conf.py` in the deployment:
Gunicorn reads that filename from its working directory automatically. The file
disables only the unused `gunicornc` control socket, a workaround for the observed
25.1.0 startup hang after the control-socket log and before worker boot. It does
not disable request/authentication checks, logging or schema preflight, and it
does not downgrade dependencies. A full Linux worker boot must still be checked
on Render; Windows configuration tests alone cannot prove it.

In the live service's Settings, set **Health Check Path** to `/api/health`, as
already specified by `render.yaml`. A TCP listener or provider `Live` badge alone
does not prove a functioning worker. After deployment, verify both the worker
boot log and the external release/health check. See
`DEPLOYMENT_HEALTH_RECOVERY.md` for evidence and limitations.

Before Gunicorn starts, the deployment runs `backend/schema_preflight.py` in
read-only mode. It verifies the required public tables, critical columns, and
row-level security settings, plus the unique index protecting active doctor/date/time
bookings. Before deploying a release with a stricter preflight, check the index
in the target Supabase SQL editor:

```sql
select indexes.indisunique as is_unique,
       indexes.indisvalid as is_valid,
       indexes.indisready as is_ready,
       array(
         select pg_get_indexdef(indexes.indexrelid, key_number, true)
         from generate_series(1, indexes.indnkeyatts) key_number
         order by key_number
       ) as key_columns,
       pg_get_expr(indexes.indpred, indexes.indrelid) as predicate
from pg_catalog.pg_index indexes
join pg_catalog.pg_class index_class on index_class.oid = indexes.indexrelid
join pg_catalog.pg_class table_class on table_class.oid = indexes.indrelid
join pg_catalog.pg_namespace namespaces on namespaces.oid = table_class.relnamespace
where namespaces.nspname = 'public'
  and table_class.relname = 'appointments'
  and index_class.relname = 'uq_active_appointment_slot';
```

Confirm one row with all three flags true, key columns in the order
`doctor_id`, `preferred_date`, `preferred_time`, and a predicate covering
only `pending`, `approved`, and `confirmed`. An absent row or different
definition will fail the new startup preflight. If it is missing, review
active duplicate doctor/date/time bookings before applying the index
definition in `backend/supabase_schema.sql`. This read-only query lists any
conflicting active slots without exposing patient details:

```sql
select doctor_id, preferred_date, preferred_time, count(*) as active_count
from public.appointments
where status in ('pending', 'approved', 'confirmed')
group by doctor_id, preferred_date, preferred_time
having count(*) > 1
order by preferred_date, preferred_time;
```

Do not remove patient bookings automatically. If preflight fails, resolve the
schema issue and redeploy; the
check never creates or alters production data.

After deployment, record the API URL:

```text
https://orthoguide-api.onrender.com
```

The exact subdomain can differ. Verify:

```text
GET https://YOUR-API.onrender.com/api/health
GET https://YOUR-API.onrender.com/api/db/health
```

The first request after a period of inactivity can take about a minute because
Render Free web services sleep.

For an explicitly authorized, bounded synthetic chatbot smoke check, see
`CHATBOT_HOSTED_CHECKS.md` and run:

```powershell
rtk proxy npm.cmd run verify:chatbot-live -- https://orthoguide-api.onrender.com https://medi-guide-opal.vercel.app --synthetic-only
```

This makes at most 15 fixed chat POSTs, uses no credentials or clinic-record
endpoints, and stops on errors/low reported budget without retries. Do not use
it as recurring uptime traffic. Its result does not prove clinical accuracy,
exact deployed commits or forced-network-failure fallback behavior.

## Alternative: Deploy the Flask API to Koyeb

Koyeb can run the same Flask API from the repository root. The included
`Procfile` starts the backend, and the root `requirements.txt` installs the
backend dependencies.

1. In Koyeb, create a **Web Service** from the GitHub repository.
2. Select the `master` branch and the repository root as the work directory.
3. Choose **Buildpack** as the builder and the **Free** instance.
4. Keep the run command from the repository `Procfile`, or enter:

```text
gunicorn --chdir backend app:app --bind 0.0.0.0:$PORT --timeout 120 --workers 1
```

5. Add the same backend variables listed in the Render section:
   `FRONTEND_URL`, `SUPABASE_DB_URL`, `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY`, `ADMIN_EMAILS`, and
   `PATIENT_ACCESS_PEPPER`.
6. Deploy and verify `https://YOUR-KOYEB-DOMAIN/api/health`.
7. Change Vercel's `VITE_API_URL` to the Koyeb domain without a trailing slash,
   then redeploy the Vercel frontend.

Preserve the existing `PATIENT_ACCESS_PEPPER` value when migrating. Changing it
invalidates existing patient appointment access codes.

## 4. Deploy the PWA to Vercel

1. In Vercel, select **Add New > Project**.
2. Import the same GitHub repository.
3. Keep the repository root as the project root.
4. Vercel should use:
   - Framework: Vite
   - Build command: `npm run build`
   - Output directory: `dist`
5. Add these variables to **Production**, **Preview**, and **Development**:

| Vercel variable | Value |
| --- | --- |
| `VITE_API_URL` | Render API URL without a trailing slash |
| `VITE_SUPABASE_URL` | Supabase Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable or legacy anon key |

6. Deploy and record the production URL:

```text
https://YOUR-PROJECT.vercel.app
```

Only variables beginning with `VITE_` are included in the frontend build.
Therefore, never put database credentials, the service-role key, an admin
password, or `PATIENT_ACCESS_PEPPER` in Vercel.

## 5. Complete CORS Configuration

Return to the Render service and replace `FRONTEND_URL` with the exact Vercel
production origin:

```text
https://YOUR-PROJECT.vercel.app
```

Do not add a trailing slash. Redeploy the latest commit after saving.

Preview deployments use different Vercel origins. The production API
intentionally allows only the configured production frontend plus local
development origins.

## 6. Configure the Clinic Identity

Add the following optional Render variables when the partner clinic provides
its final information:

```env
PARTNER_CLINIC_NAME=AIC Health Hub San Pablo City
PARTNER_DOCTOR_NAME=Orthopedic Specialist
PARTNER_CLINIC_ADDRESS=M. Alimario St. cor. Lt. R. Brion St., Brgy. III-F, San Pablo City, Laguna
PARTNER_CLINIC_PHONE=0917 105 5885
PARTNER_CLINIC_LAT=14.0685491
PARTNER_CLINIC_LON=121.3279795
```

Changing these variables requires a Render redeploy.

## 7. Verify Production

Run:

```powershell
rtk proxy powershell -NoProfile -File scripts/verify-production.ps1 `
  -FrontendUrl "https://YOUR-PROJECT.vercel.app" `
  -ApiUrl "https://YOUR-API.onrender.com"
```

For the enabled clinic-reply recovery deployment, also run:

```powershell
rtk proxy npm.cmd run verify:reply-recovery -- https://orthoguide-api.onrender.com https://medi-guide-opal.vercel.app
```

This makes four credential-free GET/OPTIONS requests only. It checks literal
enabled capabilities, unauthenticated receipt denial with no-store, allowed
frontend receipt headers/method and denial of an unrelated origin. Redirects
are refused and failed requests are not retried. It does not sign in, submit
messages or confirm authenticated recovery. Use origin-only HTTPS URLs, without
credentials, paths, query strings or fragments; HTTP is limited to loopback
fixtures. This is a deliberate deployment check, not an uptime poll or scan.

The following manual checks can change live records. Obtain explicit approval
for the named synthetic records and operations before running them on the live
site. Do not submit real patient data:

1. Install the PWA from a mobile browser.
2. Send one English and one Filipino/Tagalog orthopedic symptom.
3. Test an emergency phrase without submitting real patient information.
4. Create a clinic schedule while signed in as the admin.
5. Book that slot as a test patient and record the access code.
6. Confirm that the same slot cannot be booked again.
7. Cancel the test appointment and confirm the slot becomes available.
8. Verify directions from the clinic page.

Preserve test accounts and records unless the user separately authorizes cleanup.
Do not automatically delete appointments or messages after validation.

## Free-Tier Limitations

- Render Free web services sleep after 15 minutes without inbound traffic and
  can take about one minute to wake.
- Supabase Free projects may pause after a week of low activity and have no
  automatic database backups.
- Vercel Hobby is intended for personal and non-commercial projects.
- Free tiers are suitable for a capstone demonstration, not dependable clinical
  production use.

Do not use synthetic uptime traffic to evade free-tier sleeping or pausing.
For a real clinic deployment, use paid infrastructure with backups, monitoring,
formal privacy review, incident response, and a service-level agreement.
