import os
from contextlib import contextmanager
from urllib.parse import urlparse, urlunparse


def _database_url():
    return os.getenv("SUPABASE_DB_URL") or os.getenv("DATABASE_URL")


def _normalize_database_url(url):
    if not url:
        return None

    if url.startswith("postgresql://") or url.startswith("postgres://"):
        parsed = urlparse(url)
        query = parsed.query
        if "sslmode=" not in query:
            query = f"{query}&sslmode=require" if query else "sslmode=require"
        return urlunparse(parsed._replace(query=query))

    return url


@contextmanager
def get_connection():
    import psycopg2
    import psycopg2.extras

    url = _normalize_database_url(_database_url())
    if not url:
        raise RuntimeError("Set SUPABASE_DB_URL in backend/.env before using database features.")

    connection = psycopg2.connect(url, cursor_factory=psycopg2.extras.RealDictCursor)
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def rows_to_json(rows):
    return [row_to_json(row) for row in rows]


def row_to_json(row):
    output = {}
    for key, value in dict(row).items():
        if value is None or isinstance(value, (str, int, float, bool)):
            output[key] = value
        elif isinstance(value, dict):
            output[key] = row_to_json(value)
        elif isinstance(value, (list, tuple)):
            output[key] = [
                item
                if item is None or isinstance(item, (str, int, float, bool))
                else row_to_json(item) if isinstance(item, dict)
                else item.isoformat() if hasattr(item, "isoformat")
                else str(item)
                for item in value
            ]
        elif hasattr(value, "isoformat"):
            output[key] = value.isoformat()
        else:
            output[key] = str(value)
    return output
