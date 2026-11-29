from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import get_settings

settings = get_settings()

import os

_connect_args: dict = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
# Behind PgBouncer in transaction mode (Kubernetes, diagram 09) server-side prepared statements must be off.
_PGBOUNCER = (os.getenv("DB_POOLER") or "none").lower() == "pgbouncer"
if _PGBOUNCER and settings.database_url.startswith("postgresql+psycopg"):
    _connect_args["prepare_threshold"] = None
if settings.database_url.startswith("sqlite"):
    settings.data_dir.mkdir(parents=True, exist_ok=True)

engine = create_engine(
    settings.database_url,
    connect_args=_connect_args,
    pool_pre_ping=True,
    **({} if settings.database_url.startswith("sqlite") else {"pool_size": 10, "max_overflow": 20}),
)

if settings.database_url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn, _):  # pragma: no cover - trivial
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

# Read replicas (architecture diagram 04): dashboards, lists and metrics read from DATABASE_READ_URL when set
# (an RDS reader endpoint or a PgBouncer pool in front of replicas). Without it, reads use the primary.
if settings.database_read_url:
    read_engine = create_engine(settings.database_read_url, pool_pre_ping=True, pool_size=10, max_overflow=20,
                                connect_args={"prepare_threshold": None} if _PGBOUNCER and settings.database_read_url.startswith("postgresql+psycopg") else {})
else:
    read_engine = engine
ReadSessionLocal = sessionmaker(bind=read_engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_read_db() -> Iterator[Session]:
    """Read-only session (replica when configured). Never write through it: replicas are read-only."""
    db = ReadSessionLocal()
    try:
        yield db
    finally:
        db.close()
