"""Opt-in real Flask/Node integration using fresh loopback-only synthetic fixtures."""
import argparse
import json
import logging
import re
from pathlib import Path
import shutil
import subprocess
import threading
from uuid import uuid4

from werkzeug.serving import make_server

import app as api
from chat_transport_fixture import create_fixture


def parsed_result(stdout, cohort):
    for line in reversed(stdout.splitlines()):
        try:
            value = json.loads(line)
        except (ValueError, TypeError):
            continue
        if (isinstance(value, dict) and value.get('cohort') == cohort
                and value.get('clinicalValidation') is False and isinstance(value.get('failures'), list)
                and isinstance(value.get('caseSetSha256'), str) and re.fullmatch(r'[0-9a-f]{64}', value['caseSetSha256'])
                and all(type(value.get(key)) is int and value[key] >= 0 for key in (
                    'conversations', 'passedConversations', 'turns', 'passedTurns', 'requests',
                    'backendResponses', 'injectedFailures'))):
            return value
    return None


def cohort_record(cohort, returncode, stdout, stderr, *, timed_out=False, expected_conversations=3):
    result = parsed_result(stdout, cohort)
    passed = (not timed_out and returncode == 0 and result is not None and not result['failures']
              and result['conversations'] == result['passedConversations'] == expected_conversations
              and result['turns'] > 0 and result['turns'] == result['passedTurns'])
    error = None
    for line in reversed((stdout + '\n' + stderr).splitlines()):
        try:
            value = json.loads(line)
        except (ValueError, TypeError):
            continue
        if isinstance(value, dict) and value.get('kind') == 'chat-integration-error':
            error = value
            break
    return {'cohort': cohort, 'returncode': returncode, 'passed': passed, 'timed_out': timed_out,
            'result': result, 'error': error, 'stdout': stdout, 'stderr': stderr}


def save_batch(root, suite, records, delay_ms):
    folder = root / 'output' / 'chat-transport'
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f'{suite}-{uuid4().hex}.json'
    payload = {'version': 1, 'suite': suite, 'synthetic_only': True,
               'injected_first_healthy_delay_ms': delay_ms, 'cohorts': records}
    with path.open('x', encoding='utf-8') as handle:
        json.dump(payload, handle, ensure_ascii=True, indent=2)
        handle.write('\n')
    summaries = []
    for record in records:
        result = record['result'] or {}
        summaries.append({key: record[key] for key in ('cohort', 'returncode', 'passed', 'timed_out')} | {
            'turns': result.get('turns'), 'passedTurns': result.get('passedTurns'),
            'failures': result.get('failures', []), 'error': record['error'], 'missingResult': record['result'] is None})
    return {'kind': 'chat-integration-batch', 'suite': suite,
            'passed': bool(records) and all(record['passed'] for record in records),
            'report': str(path), 'cohorts': summaries}


def output_text(value):
    return value.decode('utf-8', errors='replace') if isinstance(value, bytes) else (value or '')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--synthetic-only', action='store_true', required=True)
    parser.add_argument('--cohort', choices=('english', 'filipino', 'taglish'))
    parser.add_argument('--suite', choices=('general', 'boundaries', 'ambiguity', 'scope', 'scores', 'durations', 'initial-durations', 'area-reports', 'partial-reports', 'internal-durations', 'unpunctuated-durations', 'initial-uncertainty', 'followup-uncertainty', 'mixed-updates', 'concern-transitions', 'location-references', 'bare-locations'), default='general')
    parser.add_argument('--first-healthy-delay-ms', type=int, default=0,
                        help='Synthetic negative control only: delay the first healthy reply by 0-5000 ms')
    args = parser.parse_args()
    node = shutil.which('node')
    if not node:
        parser.error('Install the project Node runtime before running this check')
    if not 0 <= args.first_healthy_delay_ms <= 5000:
        parser.error('Synthetic first healthy delay must be 0-5000 ms')
    root = Path(__file__).resolve().parent.parent
    logging.getLogger('werkzeug').setLevel(logging.ERROR)
    records = []
    expected_conversations = {'partial-reports': 6, 'internal-durations': 8, 'unpunctuated-durations': 8, 'initial-uncertainty': 8, 'followup-uncertainty': 8, 'mixed-updates': 8, 'concern-transitions': 8, 'location-references': 8, 'bare-locations': 8}.get(args.suite, 3)
    for cohort in ((args.cohort,) if args.cohort else ('english', 'filipino', 'taglish')):
        # This limiter belongs only to this synthetic helper process, never the hosted API.
        api.rate_limiter.clear()
        server = make_server('127.0.0.1', 0, create_fixture(first_healthy_delay_ms=args.first_healthy_delay_ms), threaded=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            try:
                result = subprocess.run([node, str(root / 'scripts/verify-chat-integration.mjs'),
                                         f'http://127.0.0.1:{server.server_port}', cohort, args.suite],
                                        cwd=root, timeout=120, check=False, capture_output=True, text=True, encoding='utf-8')
                record = cohort_record(cohort, result.returncode, result.stdout, result.stderr, expected_conversations=expected_conversations)
            except subprocess.TimeoutExpired as error:
                record = cohort_record(cohort, None, output_text(error.stdout), output_text(error.stderr), timed_out=True, expected_conversations=expected_conversations)
            except OSError:
                record = cohort_record(cohort, None, '', '', expected_conversations=expected_conversations)
                record['launch_error'] = True
            records.append(record)
            # Preserve every cohort in one report; an earlier failure cannot be hidden by the last pass.
            print(record['stdout'], end='', flush=True)
            print(record['stderr'], end='', flush=True)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)
            if thread.is_alive():
                raise RuntimeError('Synthetic server did not stop')
    summary = save_batch(root, args.suite, records, args.first_healthy_delay_ms)
    print(json.dumps(summary), flush=True)
    return int(not summary['passed'])


if __name__ == '__main__':
    raise SystemExit(main())
