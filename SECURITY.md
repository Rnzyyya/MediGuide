# OrthoGuide Security Baseline

This project uses the OWASP Top 10 (2025) as its application-security review
baseline. Security findings should be reported privately to the project owner;
do not include patient information, credentials, or production tokens in an
issue.

## Implemented controls

- Server-side role checks protect clinic and super-admin operations.
- Assigned-doctor filtering limits doctor access to their own appointments,
  conversations, documents, and patient records.
- New staff accounts remain pending until a super admin assigns a role.
- Mandatory authenticator-app MFA is implemented for all approved clinic roles
  (doctor, secretary, clinic admin and super-admin). Deployment/enrollment
  verification is tracked below; local tests alone do not prove live activation.
- Staff password creation and recovery fail closed against the HIBP Pwned
  Passwords range API. Only the first five characters of a SHA-1 digest leave
  the backend; plaintext passwords and complete digests are never sent to HIBP.
- Database queries use parameters, and text/file inputs have size limits.
- Sensitive API responses use `no-store`, anti-framing, MIME-sniffing, and
  restrictive browser-policy headers.
- The public app shell restricts cross-origin reads to the exact canonical
  `https://orthoguide.tech` origin and retains a same-origin resource policy.
  The API separately permits exact configured
  frontend origins, including `https://orthoguide.tech`, without wildcard
  subdomains or credentialed CORS. Its CSP blocks inline scripts and style blocks while allowing the
  style attributes required for map positioning.
- Staff access and refresh tokens are held in memory only. They are never
  persisted to browser storage, so refreshing the page requires signing in
  again.
- Permanent deletion and audit logs require a super-admin role; ordinary
  workflows archive records instead.
- Administrative changes are recorded in the audit log.
- Supabase service-role credentials are backend-only and must never use a
  `VITE_` environment variable.

## Production requirements

- Keep Supabase email confirmation enabled and configure custom SMTP.
- Keep Supabase TOTP enrollment and verification enabled. Complete and verify
  the owner's authenticator enrollment after the mandatory-MFA release.
- Verify all Supabase RLS migrations in production after every schema change.
- Add provider-level rate limiting and alerting for authentication, chat,
  appointment lookup, and document endpoints.
- Rotate leaked credentials immediately and review audit logs after incidents.
- Run `npm audit`, backend tests, and the NLP benchmark before deployment.

Reference: https://owasp.org/Top10/2025/

## Staff MFA Rollout (2026-10-28)

The user explicitly selected mandatory MFA for every staff account, not an
optional pilot. The public chatbot and patient booking do not require a staff
authenticator. No database migration, account role change or clinic-record edit
is required by this release.

### Enforcement

The backend first verifies the exact bearer token with Supabase's `/auth/v1/user`
endpoint and resolves authoritative active staff access. Only then does it read
the token's AAL claim, require `aal2`, bind its `sub` to the verified user ID, and
require a currently verified TOTP factor. JWT decoding alone is not signature
verification and is never used as such. Allowlisted bootstrap admins follow the
same MFA policy. Password-only, missing/stale-factor and malformed sessions get
`403 staff_mfa_required` before clinical queries or handlers. Existing staff-role,
deactivation, assigned-doctor and super-admin restrictions still apply.

The browser keeps the password-authenticated session only in temporary component
memory. It lists provider factors, permits explicit TOTP setup when none is
active, challenges/verifies a six-digit code directly with Supabase, then asks
the protected backend to confirm the upgraded session. The new client also
requires `user.mfa_verified: true` from that endpoint, preventing accidental
admission while an older backend is still deploying. This is not a user-editable
metadata flag. Only after confirmation does the mounted UI save the in-memory
workspace session. There is no remember-device/password-only bypass.

Setup QR codes are image data, not injected HTML; keys and codes are not stored
in browser storage, copied to logs or sent to external QR-generation services.
Setup expires within ten minutes or earlier token expiry. Invalid codes remain
blocked; provider throttling produces a countdown. Requests have timeouts and
are not automatically retried. Cancel signs out the temporary local session.
Restarting setup replaces only unfinished, OrthoGuide-named factors; it never
automatically removes a verified factor. Multiple existing TOTP factors can be
selected at sign-in. Expired or MFA-rejected private requests clear the workspace
session and loaded clinic data. New pending staff still require role approval.

### Recovery And Rollout

The owner must set up their authenticator personally and test a fresh sign-in.
Never ask them to send a QR code, setup key or OTP in chat. A password reset
does not bypass MFA. Lost-device recovery requires an independently verified
identity and an authorized owner using Supabase's administrative recovery flow;
this app adds no self-service MFA reset or support override. Do not remove
factors or disable MFA merely to get a presentation working. Supabase supports
additional factors but not native recovery codes; backup-factor management is
not added to this minimal sign-in release.

Provider enrollment/verification and its brute-force controls remain Supabase's
responsibility. App enforcement protects the Flask clinic APIs; retain private
tables, RLS and storage policies to prevent alternative data paths. TOTP is not
phishing-resistant, and this release is not an independent penetration test or
security certification.

Supabase dashboard was read-only checked: TOTP Enabled, maximum ten factors,
and limited-duration AAL1 sessions enabled. No provider settings changed.
See [Supabase TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp) and
[MFA reference](https://supabase.com/docs/reference/javascript/auth-mfa).

### Validation Checkpoint

Before deployment: all production Node tests pass 2,338/2,338, excluding the
unpublished Groq prototype. Selected backend authentication/authorization,
record access, booking, receipt, capacity, retention, schema and review tests
pass 284/284 in 13.540 seconds. Synthetic fixtures and mocked provider responses
are not live Supabase verification. Earlier narrower 107 Node/110 Python checks
also passed; the first sandboxed Node run had localhost EACCES failures and was
rerun with loopback access rather than counted as a pass.

The final production build passes with 1,509 modules. A final synthetic HTTP
lifecycle separately confirms enrollment, wrong-code rejection, upgraded private
read access and fresh password-only sign-in being blocked again. No extra live
factor or account was created for these checks.

Local browser checks found and fixed tall-setup centering that could hide the
heading. The form fits desktop1280x720, phone390x844/320x700 and landscape844x390
without horizontal overflow; keyboard PageDown moves the MFA region (278px on
desktop, 593px in landscape). Fixture-only wrong-code rejection, cancellation,
unfinished-setup restart and successful verification were observed. These use
an explicitly fake QR illustration and fixed synthetic code, not live factors.
Browser control was temporarily unavailable, then recovered after the user
restarted the app. A clean final local-browser rehearsal on October 28 passed:
password-only sign-in reached setup without clinic navigation, an incorrect
synthetic code was rejected, the valid fixture code opened the empty workspace,
and sign-out followed by password sign-in required the existing authenticator
again. Browser warnings/errors were empty. These are synthetic checks, not real
Supabase enrollment or verification of a real one-time code.

The uncached public release manifests now match runtime commit
`94124beaad4e9689d9ffe55fb898139113d8a9e5` on both `https://orthoguide.tech`
and the healthy `https://orthoguide-api.onrender.com` backend. The live
super-admin sign-in page renders with no observed browser warnings/errors.
The owner's private authenticator enrollment and fresh-sign-in test remain a
separate manual gate. Existing live accounts/factors and clinic records were
not changed by these checks. Temporary synthetic servers were stopped afterward.

Pre-MFA read-only release checkpoint: frontend
`ad7f09fb52b15f5ae8193d3202dde22b0521f1b5`, healthy backend
`9c92aec232d596d3def68fa680b2749a2cc4d0a2`. Both exact versions were verified
before publishing. Do not roll back to password-only enforcement without an
explicit security decision by the owner; that would weaken the MFA policy.

### QR Rendering Correction (2026-10-28)

The first live enrollment screenshot exposed a display bug missed by the initial
fixture: Supabase's SVG generator includes an XML declaration and generator
comment, whereas the fixture started directly with `<svg>`. The client rejected
the valid provider image and silently omitted it. The corrected client removes
only the optional XML declaration and leading comments, bounds the input, and
encodes the SVG as image data. It still does not inject HTML or contact an
external QR service. Missing or failed images now explain manual key entry.

The fixture now includes the provider-style preamble. New regressions fail on
the earlier implementation and pass after the correction. Focused MFA20/20,
all production Node2341/2341 and build1509 pass. Synthetic browser confirms the
208px image loads at390px viewport width without horizontal overflow; warnings
and errors are empty. This is rendering verification, not a live TOTP enrollment
or QR-scanner check. No backend enforcement or active factor changed.

An enrollment key included in a shared screenshot must not be reused. The user
should return to sign in and explicitly start a fresh setup, which replaces only
unfinished OrthoGuide factors. If they already verified the exposed factor,
identity-verified owner recovery is needed; never remove an active factor or
weaken MFA automatically.

Provider-format references: [Supabase Auth enrollment source](https://github.com/supabase/auth/blob/master/internal/api/mfa.go)
and [SVG generator preamble](https://github.com/ajstarks/svgo/blob/master/svg.go).

### Local PNG QR Rendering (2026-10-28)

The user still observed the fallback after the SVG correction; the live raw
enrollment response was not inspected because it contains a private key. The
specific remaining provider-image failure is therefore not claimed as proven.
The SVG-dependent implementation above is superseded by local PNG generation
with pinned `qrcode`1.5.4. No provider `qr_code` payload is rendered or fetched.

The client validates Supabase's `otpauth://totp` URI against the returned base32
secret and supported SHA1/six-digit/30-second parameters, rejecting conflicting
secrets, duplicate/unknown parameters and external URLs. If the provider omits
the URI, the same returned key and encoded account label form the standard TOTP
URI locally. Unsupported QR details retain manual setup rather than opening a
workspace. The encoder runs inside the browser and produces a PNG data URL;
there is no third-party QR API, added key persistence or weaker MFA check.

The compiled frontend, connected only to the loopback synthetic fixture,
generated a real342px PNG. Independent `jsqr` decoding of that browser-produced
image confirmed its exact synthetic account/issuer/key without printing the
payload. Phone390px display was208px, loaded, with no horizontal overflow.
Wrong-code rejection and synthetic verification to the protected workspace
passed; browser warnings/errors were empty. Real live TOTP verification still
requires the owner's private setup and fresh sign-in.

Final checks: focused MFA23/23; all production Node2344/2344 in12.597s;
production build1537 modules. No backend or live account/record changes.

The production dependency audit reports zero findings. The full audit retains
five pre-existing development-only findings (four high, one low) in
brace-expansion, fast-uri, serialize-javascript, source-map-js and Vite. Their
versions are unchanged by this patch; no broad audit upgrade was mixed into
this urgent display repair. The independent decoder/PNG reader are test-only.

References: [Supabase enrollment response](https://supabase.com/docs/reference/javascript/auth-mfa-enroll)
and [local QR library](https://github.com/soldair/node-qrcode).
