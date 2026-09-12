"""Loopback-only browser preview pinned to the approved staging project."""
import os
from pathlib import Path
import shutil
import socket
import subprocess
from contextlib import contextmanager
from threading import Thread

from dotenv import dotenv_values
from psycopg2.extras import RealDictCursor
from werkzeug.serving import make_server

from staging_preflight import CONFIG_PATH, PROJECT_REF, staging_connection


def main():
    values = dotenv_values(CONFIG_PATH, interpolate=False)
    public = values.get("STAGING_SUPABASE_PUBLISHABLE_KEY")
    secret = values.get("STAGING_SUPABASE_SECRET_KEY")
    if not public or not secret:
        raise ValueError("Staging keys required")
    with staging_connection() as connection:
        pass
    connection.close()
    for port in (5001, 5175):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", port))
    url = f"https://{PROJECT_REF}.supabase.co"
    os.environ.update(SUPABASE_URL=url, SUPABASE_PUBLISHABLE_KEY=public,
                      SUPABASE_SERVICE_ROLE_KEY=secret, ADMIN_EMAILS="",
                      FRONTEND_URL="http://127.0.0.1:5175")
    import app as api

    @contextmanager
    def connection_scope():
        connection = staging_connection()
        class Connection:
            def cursor(self):
                return connection.cursor(cursor_factory=RealDictCursor)
        try:
            with connection:
                yield Connection()
        finally:
            connection.close()

    api.get_connection = connection_scope
    server = make_server("127.0.0.1", 5001, api.app, threaded=True)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    root = Path(__file__).resolve().parent.parent
    env = {**os.environ, "VITE_API_URL": "http://127.0.0.1:5001",
           "VITE_SUPABASE_URL": url, "VITE_SUPABASE_PUBLISHABLE_KEY": public}
    # The frontend process has no need for backend credentials.
    for key in list(env):
        if key.startswith(("SUPABASE_", "STAGING_")) or key in {"DATABASE_URL", "DB_PASSWORD"}:
            env.pop(key)
    frontend = subprocess.Popen([shutil.which("node"), str(root / "node_modules/vite/bin/vite.js"),
                                 "--host", "127.0.0.1", "--port", "5175", "--strictPort"], cwd=root, env=env)
    print(f"Staging preview: http://127.0.0.1:5175/staff-access ({PROJECT_REF})", flush=True)
    try:
        frontend.wait()
    finally:
        frontend.terminate()
        frontend.wait()
        server.shutdown()
        thread.join()


if __name__ == "__main__":
    main()
