# Supabase Setup for OrthoGuide

Use Supabase as the PostgreSQL database for appointments and clinic messages.

## 1. Create the Supabase Project

1. Go to Supabase and create a new project.
2. Save your database password somewhere private.
3. Open the project dashboard.

## 2. Create the Tables

1. In Supabase, open **SQL Editor**.
2. Copy the contents of `backend/supabase_schema.sql`.
3. Paste it into the SQL editor and run it.

This creates:

- `doctors`
- `clinic_schedules`
- `appointments`
- `clinic_messages`

## 3. Get the PostgreSQL Connection String

1. In Supabase, open **Project Settings**.
2. Open **Database**.
3. Copy the PostgreSQL connection string.
4. Use the Session Pooler connection string for local development if available.
5. Replace `[YOUR-PASSWORD]` with your real database password.

Example format:

```env
SUPABASE_DB_URL=postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
```

## 4. Add It to the Flask Backend

Open `backend/.env` and set:

```env
PORT=5000
FLASK_ENV=development
SUPABASE_DB_URL=your_supabase_postgres_connection_string
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_or_anon_key
ADMIN_EMAILS=clinic-admin@example.com
PATIENT_ACCESS_PEPPER=replace_with_a_long_random_backend_only_secret
```

Do not put the database URL in the frontend `.env`.

## 5. Configure Clinic Admin Authentication

1. In Supabase, open **Authentication > Users**.
2. Select **Add user > Create new user**.
3. Enter the clinic staff email and a strong temporary password.
4. Mark the email as confirmed.
5. Put the same email in `ADMIN_EMAILS`. Separate multiple clinic accounts with commas.
6. In **Project Settings > API Keys**, copy the publishable key. Older projects may label it as the `anon` key.

The publishable key is intended for browser use. Never expose the database password,
database connection string, secret key, or service-role key in a `VITE_` variable.

Add these values to the frontend `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_or_anon_key
```

Clinic sessions are stored in browser session storage and are removed when the staff
member signs out or closes the browser session. Flask validates each privileged request
against Supabase Auth and checks the account against `ADMIN_EMAILS`.

## 6. Configure Secure Patient Access

`backend/supabase_schema.sql` adds schedule reservations, hashed patient access
codes, consent records, and retention metadata. Run the latest full schema in
the SQL Editor when upgrading an existing project.

Set `PATIENT_ACCESS_PEPPER` only on Flask. Do not expose it through a `VITE_`
variable. Keep the same value between deployments because changing it makes
existing appointment access codes invalid. Render can generate it from the
root `render.yaml` Blueprint.

Appointments created before this migration have no access-code hash. Recreate
prototype records through the updated booking form if patients need to access
them.

The app marks completed, cancelled, and declined appointments with a retention
date 12 months later. Clinic staff can run retention cleanup from the admin
dashboard to delete related messages and anonymize expired appointment records,
subject to any lawful retention obligation.

## 7. Install the Backend Dependencies

From the backend folder:

```powershell
cd "C:\Users\RYZEN 5\Desktop\MediGuide\backend"
.\venv\Scripts\activate
pip install -r requirements.txt
```

## 8. Run and Test

Start Flask:

```powershell
python app.py
```

Open this in your browser:

```text
http://localhost:5000/api/db/health
```

If Supabase is connected, you should see:

```json
{
  "status": "ok",
  "message": "Supabase PostgreSQL connected"
}
```

## Local API Endpoints

Create appointment:

```text
POST http://localhost:5000/api/appointments
```

Body:

```json
{
  "schedule_id": "UUID_FROM_GET_API_SCHEDULES",
  "patient_name": "Juan Dela Cruz",
  "contact_number": "09171234567",
  "email": "juan@example.com",
  "concern": "Knee pain after running",
  "symptom_description": "Pain started after a 5 km run.",
  "consent_to_data_processing": true
}
```

The response returns the plaintext `access_code` once. Store it privately. To
load that appointment, send the contact number as a query parameter and the
code in the `X-Appointment-Access-Code` header.

Send a patient clinic message:

```text
POST http://localhost:5000/api/clinic-messages
```

Body:

```json
{
  "appointment_id": "APPOINTMENT_UUID",
  "sender": "user",
  "message": "Is the orthopedic doctor available tomorrow?"
}
```

Send the same `X-Appointment-Access-Code` header. Flask reads patient identity
from the appointment instead of trusting identity fields from the browser.
