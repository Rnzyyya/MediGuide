# Synthetic Transport Diagnostics

Date: 2026-10-26. Test infrastructure only, not chatbot or clinical accuracy.

## Findings

No natural chatbot failure was reproduced in the unchanged initial-duration
cases. A shell-level false failure was reproduced: Windows PowerShell returned
exit code 1 after three complete reports all showed every cohort passing with
native child exit code 0. The eight-suite loop also returned 1 after all eight
saved reports passed. Both loops formatted merged native stdout/stderr with
`Select-Object` and ended without an explicit successful exit.

A minimal native program that only writes a diagnostic to stderr and exits 0
reproduced PowerShell's `NativeCommandError` and wrapper exit 1. Capturing the
native `$LASTEXITCODE` before formatting, then explicitly exiting with that
status, returned 0 for the same program and for a real 108-turn initial-duration
run. This explains the false alarms reproduced today. It is a plausible cause
of the earlier filtered-output alert, not proof of that older run's cause:
complete earlier evidence was not retained.

A separate deliberate-delay negative control verified a real deadline failure.
Only the first healthy synthetic request was delayed by 3,800 ms. Its client
request aborted at 3,503.725 ms and returned local fallback. The fixture later
completed that request with HTTP 200 at 3,958.032 ms. The unchanged benchmark
correctly failed `EN-A`, turn 1, `transport_source` (35/36 turns passed), and the
CLI returned 1. This demonstrates the deadline mechanism, not a reproduction of
the old unclassified alert. The production 3.5-second deadline and 30-second
cooldown were not changed, nor was any failed test silently retried or relabeled.

## Changes

- `chat-transport-diagnostics.mjs` observes the existing seven matrix runners'
  real requests: case/turn, expected/actual source and request count, monotonic
  header/body/total timing, HTTP status, abort state, envelope validity and a
  whitelisted error type/network code. It never records request bodies, reply
  text, headers, URLs, credentials or symptom histories. It preserves Response
  methods and does not alter the chatbot's response acceptance or timeout.
- Failed checks carry their timing observations in the result. Exceptional
  paths retain the last case/turn; cleanup errors no longer erase an earlier
  error. Fetch, navigator, clock and fixture mode are restored.
- The separate area-report runner now retains its case/turn and named detail
  check on failure. It is not claimed to have the generic matrix's full
  per-request timing coverage.
- The loopback-only fixture provides `/_fixture/diagnostics` and a bounded
  numeric response correlation header. At most 30 content-free event records
  show processing/completion, mode, status and monotonic service time. Existing
  `/_fixture/status` fields, origin/credential guards and request cap stay intact.
- Optional `--first-healthy-delay-ms 0..5000` is a clearly labeled synthetic
  negative control. Default zero preserves existing behavior; only the first
  healthy request in each selected cohort is delayed when explicitly requested.
- The Python runner saves every cohort's result and complete child stdout/stderr
  in a new uniquely named JSON file under ignored `output/chat-transport/`.
  Existing reports are never overwritten. This runner accepts only fixed
  synthetic cases and local fixtures; raw child-output files are not a facility
  for recording real patient conversations.
- Its final `chat-integration-batch` line covers every cohort, including earlier
  failures, child errors, missing/malformed results and subprocess timeouts. A
  later pass or child exit 0 cannot override failed/incomplete checks. The report
  path points to the full retained evidence even when terminal output is filtered.

## Verified Results

- All Node tests: 1,931/1,931. Eight new diagnostics tests cover safe metadata,
  abort before headers, body abort, invalid JSON/envelope, HTTP/connect failure,
  no-request propagation, caller cleanup, semantic mismatch and preservation of
  an earlier failure when cleanup also fails. Existing area-runner mutation
  coverage now checks exact case/turn/field provenance.
- Backend integration subset: 72/72 in 61.997 seconds. Fixture/reporting subset:
  13/13 in 0.913 seconds. Reporting tests initially encountered sandbox temporary-
  directory permissions; generated test files were moved to unique, checked
  workspace-output directories. That is a test-environment repair, not a runtime
  or clinical improvement. No new full-backend total is claimed.
- All eight real local suites passed their cohort checks: general 87 turns,
  boundaries 27, ambiguity 60, scope 72, scores 96, durations 108,
  initial-durations 108, area-reports 30; 588 main turns total. The area-report
  suite also retains its three separate emergency-bypass checks.
- Three additional unchanged initial-duration replays passed 324/324 turns.
  A further corrected-wrapper replay passed 108/108 with wrapper exit 0. The
  original uncorrected repeat/all-suite shell invocations returned 1 despite
  their persisted passing cohort results, which led to the shell reproduction.
- Deliberate-delay negative control failed exactly the expected transport-source
  check, preserved safe local state and returned nonzero. It is excluded from
  positive benchmark counts.
- Production build passed, 1,499 modules. Runtime bundle names remain those of
  the previous implementation; no website/browser/hosted validation was needed
  or claimed for this test-only change. `git diff --check` passed.

No deployed service, clinic/account/patient data, schema/auth settings, provider,
keys, model, dataset, medical rules, anatomy, review packet or manuscript
snapshot was changed. Fixture servers were started/stopped by their helper;
no test server was left running. Development passes are not clinical accuracy.

## Reproduction

Prefer the direct native command, with no PowerShell output-filtering loop:

```powershell
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite initial-durations
```

When filtering output in a separate PowerShell process, capture the native status
immediately and explicitly return it:

```powershell
rtk proxy powershell -NoProfile -Command '$output = & .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite initial-durations 2>&1; $status = $LASTEXITCODE; $output | Select-Object -Last 1; exit $status'
```

For a loop, capture/check each native status and add an explicit `exit 0` after
the final successful iteration. Do not treat PowerShell's implicit final status
after native stderr formatting as the evaluator's result.

The following intentionally returns 1 and produces a failed diagnostic report:

```powershell
rtk proxy .\backend\flask_env\Scripts\python.exe -B backend/verify_chat_integration.py --synthetic-only --suite initial-durations --cohort english --first-healthy-delay-ms 3800
```

Supporting tests:

```powershell
rtk proxy node --test scripts/test-chat-transport-diagnostics.mjs
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat_transport*.py
rtk proxy .\backend\flask_env\Scripts\python.exe -B -m unittest discover -s backend -p test_chat*integration.py
```

## Evidence Files

Under `output/chat-transport/` in this checkout:

- `initial-durations-09c28572211845bf925a90470cf8f84d.json`: deliberate-delay failure.
- `initial-durations-941ee26c959c4d4184b20016d46f5345.json`: passing corrected-wrapper replay.
- `initial-durations-77661b40d83c4ae1b7283164abd34298.json`,
  `initial-durations-77c692cfdf9149d1928d75ce629524c4.json`,
  `initial-durations-308bcfdc2d464797a7da3335bb48ae1b.json`: three passing repeats.
- Eight-suite files: `general-7e40065babc74c4c9372f05d71c98f29.json`,
  `boundaries-5355d0c265be41fa85266aabf0666c87.json`,
  `ambiguity-2d6b0f098f3c4e4b9b1383446a54e454.json`,
  `scope-2169b8823c994d9ebb68cc661f704cad.json`,
  `scores-bbd4551a1c844d4c85593c38a1f50746.json`,
  `durations-0026b19239a447c6a744bfbabbff978e.json`,
  `initial-durations-73b8b779caf4429795b309431051f932.json`,
  `area-reports-0b89a185fe0c4475a6b774e6a13f4a13.json`.

Unchanged primary SHA-256 values:

```text
initial-duration integration 6d5e38f479c1e03864b9cca78e59fb52c18bcfdde40d693abfa2b7d81224766d
two-area report challenge    d616483d3b9673f9b9fab28e683111515adf7ba798ff71b9160b8eb11b50054e
medical rules               e990b870bc1cddcea0867c63b670bfc38e1322832e7332ec184cd4c85482d12e
```

Next: save and baseline incomplete two-area report cases, then collect only each
area's missing details. Keep independent histories and warning priority intact;
do not infer clinical approval or broaden severe/complex interpretation from
these infrastructure checks.
