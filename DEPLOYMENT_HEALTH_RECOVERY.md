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
Runtime recovery, exact component identities and repeatable external health
must be established after deployment. Chatbot behavior/clinical correctness is
not assessed by this configuration change.

## Deployment Checkpoint

Workaround deployment and public health verification pending. Preserve every
existing account, test record, access pepper, secret and frozen clinician packet.
Once health is verified, continue the separate temporal/uncertain/mixed-body
chatbot warning challenge. Do not change symptom rules to address this outage.
