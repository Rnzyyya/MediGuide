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
- Enable MFA for super-admin and clinic-admin accounts when the authentication
  plan supports it.
- Verify all Supabase RLS migrations in production after every schema change.
- Add provider-level rate limiting and alerting for authentication, chat,
  appointment lookup, and document endpoints.
- Rotate leaked credentials immediately and review audit logs after incidents.
- Run `npm audit`, backend tests, and the NLP benchmark before deployment.

Reference: https://owasp.org/Top10/2025/
