"""Public deployment identity only; never serialize arbitrary environment settings."""
import os
import re


def backend_release(env=None):
    env = os.environ if env is None else env
    sha = env.get("RENDER_GIT_COMMIT")
    known = isinstance(sha, str) and re.fullmatch(r"[a-fA-F0-9]{40}", sha) is not None
    return {
        "schema_version": 1,
        "component": "backend",
        "commit_sha": sha.lower() if known else None,
        "source": "render" if known else "unknown",
        "dirty": None,
    }
