"""Opt-in real Flask/Node integration using fresh loopback-only synthetic fixtures."""
import argparse
import logging
from pathlib import Path
import shutil
import subprocess
import threading

from werkzeug.serving import make_server

import app as api
from chat_transport_fixture import create_fixture


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--synthetic-only', action='store_true', required=True)
    parser.add_argument('--cohort', choices=('english', 'filipino', 'taglish'))
    parser.add_argument('--suite', choices=('general', 'boundaries', 'ambiguity'), default='general')
    args = parser.parse_args()
    node = shutil.which('node')
    if not node:
        parser.error('Install the project Node runtime before running this check')
    root = Path(__file__).resolve().parent.parent
    logging.getLogger('werkzeug').setLevel(logging.ERROR)
    failed = False
    for cohort in ((args.cohort,) if args.cohort else ('english', 'filipino', 'taglish')):
        # This limiter belongs only to this synthetic helper process, never the hosted API.
        api.rate_limiter.clear()
        server = make_server('127.0.0.1', 0, create_fixture(), threaded=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            result = subprocess.run([node, str(root / 'scripts/verify-chat-integration.mjs'),
                                     f'http://127.0.0.1:{server.server_port}', cohort, args.suite], cwd=root, timeout=120, check=False)
            failed = failed or result.returncode != 0
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)
            if thread.is_alive():
                raise RuntimeError('Synthetic server did not stop')
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
