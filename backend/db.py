"""SQLite connection and schema. Money is always stored as integer Rupiah."""
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('income', 'expense', 'adjustment')),
    amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount != 0),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
    category TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    occurred_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    CHECK (kind = 'adjustment' OR amount > 0)
);
CREATE INDEX IF NOT EXISTS ix_transactions_time ON transactions(occurred_at, id);
CREATE TABLE IF NOT EXISTS requests (
    request_id TEXT PRIMARY KEY,
    payload_hash TEXT NOT NULL,
    response TEXT NOT NULL
);
PRAGMA user_version = 1;
"""


def connect(path: str) -> sqlite3.Connection:
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys = ON')
    db.execute('PRAGMA busy_timeout = 10000')
    return db


def initialize(path: str) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(path)) as db:
        version = db.execute('PRAGMA user_version').fetchone()[0]
        if version not in (0, 1):
            raise RuntimeError('Versi database tidak didukung. Gunakan versi aplikasi yang sesuai.')
        db.execute('PRAGMA journal_mode = WAL')
        db.executescript(SCHEMA)


@contextmanager
def connection(path: str, *, write: bool = False):
    db = connect(path)
    try:
        # A single snapshot for reads; lock before reading for read/modify/write operations.
        db.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
        yield db
        db.commit()
    except BaseException:
        db.rollback()
        raise
    finally:
        db.close()
