# Backend Health Recovery

Date: 2026-10-15. No patient, account or schema writes are part of this task.

## Evidence Before Change

The public API timed out in both a bounded terminal GET and browser navigation.
A separate public HEAD established DNS/TLS/HTTP transport and sent its request,
but received no response bytes within 20 seconds. This is stronger evidence than
assuming a local browser problem, but does not by itself locate the root cause.

Render's application logs show the new instance starting Gunicorn 25.1.0,
listening on port 10000, and starting the control socket. No worker-boot message
follows for that instance. Repeated port scans end in a port-scan timeout even
though the deploy page previously said Live. Previous instances did log worker
boot and successful health requests. Database preflight passed at startup.

The actual service root is `backend`; its start command is
`gunicorn app:app --bind 0.0.0.0:$PORT --timeout 120 --workers 1`.
Its HTTP health-check path was blank, despite the repository Blueprint specifying
`/api/health`. No secrets or authentication settings were opened or changed.

## Narrow Workaround

`backend/gunicorn.conf.py` sets only `control_socket_disable = True`. The unused
local management interface is not application authentication or request security.
No dependency downgrade, wider network binding, extra worker, relaxed preflight
or extended request timeout is introduced.

The [official Gunicorn settings](https://gunicorn.org/reference/settings/)
document both automatic `gunicorn.conf.py` loading from the working directory and
this setting. [Upstream issue 3529](https://github.com/benoitc/gunicorn/issues/3529)
and [discussion 3509](https://github.com/benoitc/gunicorn/discussions/3509) describe
a similar 25.1.0 control-thread/fork hang and the workaround. Those environments
are not identical to this sync-worker service; root-cause equivalence is an
inference, not proven by a process trace here.

The user explicitly approved changing the live HTTP health-check path. Saving
`/api/health` triggered deploy `dep-db8dopdg1s2s739uj740` from the previous runtime.
The page confirmed trigger `Health check path updated` and waited for an internal
HTTP success. This change prevents relying solely on a TCP listener for readiness.

## Local Verification

The two new config checks initially errored because no config file existed.
Unchanged checks now pass. They parse/run the file without importing the app and
ensure the single setting has no imports or other side effects. Together with
four existing public-health/release-contract checks: 6/6 pass. No external DB or
HTTP is used by these tests. Run from `backend`:

```text
venv\Scripts\python.exe -B -m unittest test_gunicorn_config test_release_metadata
```

Windows cannot verify Gunicorn's Linux fork lifecycle through these checks.
The deployment-version/build-release/security-config selection also passed 24/24
Node tests. Full backend discovery and a frontend production build were not
repeated for this single backend configuration setting. Chatbot behavior/clinical
correctness is not assessed by this configuration change.

## Deployment Checkpoint

Workaround `a039eb5cc1dce73c556bd0bc84f08f78542b2295` is pushed and deployed as
`dep-db8dpgflk1mc739n0du0`. Render reports successful startup; its new instance
logs worker boot at 22:03:08 Manila time and HTTP `/api/health` 200 responses from
22:03:12 onward. The control-socket startup line is absent from that inspected
startup sequence. The approved health path was also re-read on Settings after
saving and remained `/api/health`.

Two bounded public release verifications passed the exact frontend/backend SHA
and API status using two credential-free GETs each (about 3.0 and 1.3 seconds
for the respective commands). Reloading the earlier failed browser health page
also returned JSON `status: ok` with the exact new backend SHA. That earlier
page had eventually become a 502 before the fix. These checks demonstrate
recovery at verification time, not permanent uptime or a proven causal process
trace for the upstream deadlock. Free-instance cold starts remain possible.

`render-http-health-check.jpg` and `render-worker-recovered.jpg` were captured
and visually inspected in the local visualization folder. Temporary provider
and health tabs were closed; the user's signed-in tab was untouched. All helper
command sessions finished. No production chatbot POST, account, booking, message
or schema write was performed. Only the approved health-path setting and the
repository-managed startup setting changed. All accounts/test records, access
peppers, secrets and frozen clinician packets remain unchanged.

A docs-only checkpoint can advance frontend identity while Render retains the
runtime SHA above. Verify those component SHAs separately. Next: the separate
temporal/uncertain/mixed-body chatbot warning challenge, with clinician/Filipino
review still pending. Do not change symptom rules to address this outage.
