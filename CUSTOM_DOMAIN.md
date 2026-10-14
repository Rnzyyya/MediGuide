# OrthoGuide Custom Domain

Setup started: 2026-10-13. Primary address: `https://orthoguide.tech`.
Existing hosting stays on Vercel (`medi-guide`, `rnzyyyas-projects`); the API stays
on Render. Existing accounts, roles, records and Supabase project are preserved.

## Saved Settings

- `orthoguide.tech` was assigned to the existing Vercel Production environment.
- `www.orthoguide.tech` was assigned a 308 redirect to `orthoguide.tech`; the apex
  was not redirected back to www. `medi-guide-opal.vercel.app` remains assigned.
- In Get.tech/Namify, saved and verified one apex A record and one www CNAME:

| Type | Host | Value |
| --- | --- | --- |
| A | @ (blank in the registrar form) | 216.198.79.1 |
| CNAME | www | daeeaf722f9f1bbd.vercel-dns-017.com |

These are the values shown by this project's Vercel dashboard at setup, not
universal DNS defaults. On future changes, use the exact current Vercel records.
Registrar TTL remains Auto. No records were deleted; nameservers, email records,
DNSSEC, renewal, privacy-protection and other services were not changed. The
initial DNS query returned NXDOMAIN, but a later Cloudflare public-resolver A query
returned `216.198.79.1`. Some resolvers can still retain an earlier negative answer.

With explicit user approval, the production Supabase redirect allowlist gained
only `https://orthoguide.tech/staff-access`. All four previous redirect URLs and
default Site URL `https://medi-guide-opal.vercel.app` remain unchanged. Signup and
recovery already derive their requested redirect from `window.location.origin`.
No auth wildcard, password, account, role, email template or user record changed.
New-domain confirmation/recovery emails have not been sent or tested.

## Application Changes

The Flask CORS list gains only the exact `https://orthoguide.tech` origin, preserving
the existing `FRONTEND_URL` and local origins. WWW redirects before the app loads;
it is not an additional API trust origin. Four focused checks initially passed
2/4 and now pass 4/4: exact GET/preflight behavior, existing headers/origins,
rejected unrelated domains, HTTP, suffix spoofs, alternate ports and subdomains.
No credentialed CORS or wildcard access is enabled. CORS is a browser policy, not
an authentication or authorization control; staff/doctor rules remain unchanged.

The frontend sends explicit Access-Control-Allow-Origin `https://orthoguide.tech`
instead of the old hostname. Removing the header was initially tested in source,
but a live HTTPS HEAD check showed Vercel adds `*` when it is absent. The explicit
canonical value avoids that platform fallback; no wildcard is intended. CORP
`same-origin`, CSP, HTTPS/security headers and cache controls remain. Six header tests pass.
517 combined frontend/software checks, 448 backend tests and build pass.

## Verified Live Checks

The exact component-version check passed frontend
`769d8aca88207daeebe8b74f7309784fb826ad64` and backend
`7853f274a65d2f94a9e13de27e0d0e2e288ad597` through the custom-domain manifest and
API health. These are distinct expected commits: the header correction does not
change the backend root. A later documentation-only push can advance frontend
metadata again; verify each expected component SHA rather than assuming equality.

Normal certificate-validated HTTPS works. Apex returned 200 and www returned 308
to `https://orthoguide.tech/`. After correction, live frontend HEAD returned exact
ACAO `https://orthoguide.tech`, CORP `same-origin` and anti-framing protections.
Three public API-health GETs verified exact ACAO for the new domain and old Vercel
domain, with no grant to `https://unrelated.invalid` and no credentialed CORS.
One OPTIONS request verified booking preflight and existing access-code, auth and
idempotency headers without creating an appointment.

Browser verification used one fixed synthetic chat turn, with fresh consent on
the new origin. The real assessment rendered its body, severity/onset and doctor
labels; synthetic history was reset afterward. The booking page loaded both
existing public doctor choices with blank complaint/patient data; no form was
submitted. Staff access rendered its email/password/show-password/sign-in controls;
no credentials were entered. This is a public smoke test, not an authenticated
role, complete booking-lifecycle, clinical or security-certification pass.

Local screenshots: `orthoguide-domain-dns.jpg`, `orthoguide-domain-auth.jpg`,
`orthoguide-custom-domain-chat.jpg`, `orthoguide-custom-domain-booking.jpg` and
`orthoguide-custom-domain-login.jpg`. No real health text or credentials were used.

## Public Retest And Authenticated Smoke (2026-10-14)

The preceding public retest crossed midnight in Manila. Exact component identity
passed frontend `3bcbe5585c27b084a974a9fb2bae518a90556227` and backend
`cee7952843571e6090dca098dfbead41fe605d3b`. Normal HTTPS returned apex 200 and
www 308 to apex; API health returned 200 with exact new-origin CORS.
Three fixed synthetic chatbot turns verified Filipino thigh recognition, an
English followup after a language switch, and the reviewed booking action.
The reviewed summary transferred into the booking form and was cleared without
submission. Doctor choices and missing-shift validation worked; the selected
date had no available time choices, so preferred-time selection was not a live
pass. Map tiles and clinic details rendered, but GPS directions were not requested.
Guest super-admin displayed sign-in; the blank password-eye toggle worked and
the legacy clinic-admin route returned to staff-access. No appointment, patient,
feedback, clinic-message, file or account write was made. Synthetic chat history
and draft were cleared. Screenshots: `domain-live-review.jpg`,
`domain-live-handoff.jpg`, and `domain-map-smoke.jpg` in the local visualization
directory. These checks are not clinical validation.

The user then manually signed into super-admin on the new domain. Read-only
navigation loaded all eight workspace sections without final application alerts.
Staff showed four rows, including both linked doctor accounts; Doctors showed
two linked profiles and availability records. Approved filtering showed one
existing appointment; the original all-active filter was restored. Calendar
buttons displayed an existing approved appointment on its recorded date and
returned to October 14. Native keyboard date changes updated the agenda.
Automated field fill did not commit component state; do not label that alone an
application failure. Some bounded loading waits timed out, but later fresh
observations confirmed completed views without alerts. Archive showed empty
states for all five groups. Patient Records and 30-day Insights finished loading;
no patient-profile detail/document action was tested. No credentials were read
or entered by the agent, and no Save, status, reply, cleanup, archive/delete,
staff-role, schedule or account action was clicked. The session remains signed in.

This verifies authenticated super-admin navigation/data loading, not write
operations, direct-API security, doctor-only isolation, a full booking lifecycle,
confirmation/recovery emails or GPS routing. No runtime change was needed.
Snapshot: `new-domain-superadmin-calendar.jpg`, without patient data visible.

## Initial Checks And Remaining Limits

At the first HTTPS browser attempt the connection closed, and Vercel still showed
Invalid Configuration. Later HTTPS HEAD checks (normal certificate validation)
returned apex 200 and www 308 with `Location: https://orthoguide.tech/`. The initial
apex HEAD exposed the wildcard-header issue described above. After the corrective
push, the preceding public checks passed. For subsequent releases, verify:

1. Vercel reports valid configuration for apex and www with a valid certificate.
2. HTTPS loads without bypassing any certificate warning; www redirects to apex.
3. Frontend release metadata matches the pushed commit; API metadata matches the
   expected backend implementation commit. Render was inspected as live on the
   preceding `6438fcf...` chatbot implementation before this CORS commit was pushed.
4. Read-only API health/booking preflight allows the new exact Origin and still
   allows the old Vercel Origin; an unrelated Origin receives no CORS read grant.
5. Chat, booking and staff-access routes render with their normal security headers.
   Do not submit appointments, messages, feedback or real credentials during a
   public smoke check without separate authorization.

Use `npm run verify:deployment-version` as documented in `DEPLOYMENT_VERSIONS.md`
with exact component SHAs and the custom frontend origin once HTTPS is reachable.
Do not bypass TLS validation, turn off DNSSEC/security protections, change system
DNS settings, delete existing records or repeatedly poll during propagation.
The default auth Site URL can move later with explicit approval and verified HTTPS;
leaving it unchanged keeps unspecified/legacy auth links on the working old site.

## References

- [Vercel domain setup](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
- [Namify A record and apex field](https://helpdesk.namify.tech/en/articles/10353230-how-to-add-edit-and-delete-an-a-record)
- [Namify CNAME records](https://helpdesk.namify.tech/en/articles/10353264-how-to-add-edit-and-delete-a-cname-record)
- [Supabase exact redirect allowlist](https://supabase.com/docs/guides/auth/redirect-urls)
