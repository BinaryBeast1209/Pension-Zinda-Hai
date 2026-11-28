"""Tamper-evident, append-only audit log.

Each entry stores sha256(prev_hash || canonical(entry)). Altering or deleting any row breaks
the chain from that point on, which `verify_chain` detects. In production the database role
used by the API should have INSERT-only rights on audit_logs, and the chain head should be
exported periodically to WORM storage (S3 Object Lock).
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import AuditLog

GENESIS = "0" * 64


def _canonical(at: datetime, actor_type: str, actor_id: str | None, action: str, resource_type: str,
               resource_id: str | None, detail: dict) -> str:
    if at.tzinfo is None:  # SQLite returns naive datetimes; they are stored as UTC
        at = at.replace(tzinfo=timezone.utc)
    return json.dumps(
        {
            "at": at.astimezone(timezone.utc).isoformat(timespec="microseconds"),
            "actor_type": actor_type,
            "actor_id": actor_id,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "detail": detail,
        },
        sort_keys=True,
        separators=(",", ":"),
        default=str,
    )


def compute_hash(prev_hash: str, canonical: str) -> str:
    return hashlib.sha256((prev_hash + canonical).encode()).hexdigest()


def log(
    db: Session,
    *,
    actor_type: str,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    actor_id: str | None = None,
    actor_name: str | None = None,
    detail: dict | None = None,
    ip: str | None = None,
    at: datetime | None = None,
) -> AuditLog:
    """Append an entry. Caller commits (so the audit row is atomic with the change it records)."""
    detail = json.loads(json.dumps(detail or {}, default=str))
    at = at or datetime.now(timezone.utc)
    db.flush()  # make earlier entries of this unit of work visible
    if db.get_bind().dialect.name == "postgresql":
        # Serialise writers so the chain never forks. FOR UPDATE on the last row is not enough: under
        # READ COMMITTED a waiter gets the *old* last row back once the lock is released (and an empty
        # table locks nothing). A transaction-scoped advisory lock is held until commit/rollback.
        db.execute(select(func.pg_advisory_xact_lock(0x505A48)))
    stmt = select(AuditLog).order_by(AuditLog.id.desc()).limit(1)
    last = db.execute(stmt).scalar_one_or_none()
    prev = last.hash if last else GENESIS
    entry = AuditLog(
        at=at,
        actor_type=actor_type,
        actor_id=actor_id,
        actor_name=actor_name,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id[:60] if resource_id else resource_id,
        detail=detail,
        ip=ip[:45] if ip else ip,
        prev_hash=prev,
        hash=compute_hash(prev, _canonical(at, actor_type, actor_id, action, resource_type,
                                           resource_id[:60] if resource_id else resource_id, detail)),
    )
    db.add(entry)
    db.flush()
    return entry


def verify_chain(db: Session, batch: int = 2000) -> dict:
    prev = GENESIS
    checked = 0
    last_id = 0
    while True:
        rows = db.execute(select(AuditLog).where(AuditLog.id > last_id).order_by(AuditLog.id).limit(batch)).scalars().all()
        if not rows:
            break
        for r in rows:
            expected = compute_hash(prev, _canonical(r.at, r.actor_type, r.actor_id, r.action, r.resource_type, r.resource_id, r.detail))
            if r.prev_hash != prev or r.hash != expected:
                return {"valid": False, "entries_checked": checked, "broken_at": r.id}
            prev = r.hash
            checked += 1
            last_id = r.id
    return {"valid": True, "entries_checked": checked, "broken_at": None}
