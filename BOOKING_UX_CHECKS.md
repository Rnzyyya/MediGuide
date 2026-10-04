# Booking UX checks

## Checkpoint: 2026-10-04

Live incomplete booking validation blocks Continue and focuses the error.
No matching live shift was available for today; no production schedule was
invented and no request was submitted. Full browser checks used synthetic
data through a loopback-only fixture, not production Flask or a database.

The audit found malformed mobile numbers and emails could reach Review because
Continue checked presence only, and earlier-step HTML inputs unmount before
submission. The backend already rejects those values. Client validation now
rejects them before Review using the same accepted formats, while still
requiring server validation on submission. Invalid/future birth dates, missing
full names, malformed visit dates/times, past visit dates, and malformed stored
visit dates have regression guards. The frontend supplies today's date to both
step and final-submit checks.

Verified in the local browser:

- Missing required values stay on their step, with error focus.
- `abc` mobile and `not-an-email` are rejected before Review.
- A future birth date is rejected; a valid birth date can continue.
- A formatted +63 Philippine mobile number can continue.
- Successive steps focus their headings; Back preserves in-memory fields.
- Refresh keeps doctor, shift, date, and time, and returns to Visit details.
- Refresh clears name, birth date, mobile, email, complaint, and symptoms.
- Consent is unchecked when returning to Review after refresh.
- Review fits at 390 px and 1280 px without horizontal overflow.

Checks pass: 27 appointment tests, 182 chatbot tests, 4 accessibility-source
checks, and the frontend build. Backend code was unchanged in this checkpoint;
its prior 294-test result was not rerun here. No clinician packets were changed.
Actual screen-reader testing, live submission, and concurrency remain unverified.

## Reproduce without production writes

In a terminal from the repository root:

```powershell
rtk proxy node scripts/booking-accessibility-fixture.mjs
```

In a second terminal:

```powershell
$env:VITE_API_URL = 'http://127.0.0.1:5000'
rtk proxy npm.cmd run dev -- --host 127.0.0.1 --port 5177 --strictPort
```

Open `http://127.0.0.1:5177/appointments`. Choose a synthetic shift and a
non-elapsed time. Use synthetic names and contact details only. Do not click
Send Request; these checks stop at Review. The fixture rejects every write
method with HTTP 405, accepts only local origins, and has no credentials,
database, body storage, or request-body logging. Its late-day hours are synthetic
test data, not clinic hours. Do not use it in deployment. Stop both temporary
processes with Ctrl+C afterward; do not interrupt the user's separate server.

Run `rtk proxy npm.cmd run test:appointments` for validation, safe-draft,
calendar/reminder, and read-only fixture guards. The fixture test uses an
ephemeral loopback port rather than the manual port 5000.

Next: verify the booking deployment, then exercise stale-slot, slow-network,
and ambiguous submission recovery without creating production records.
