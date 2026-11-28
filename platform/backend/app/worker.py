"""Outbound dialer worker.

Run as a separate process (`python -m app.worker`). Picks due call jobs, respects the IST calling
window, places calls through the configured telephony adapter, and retries with back-off.
Multiple workers are safe on PostgreSQL (SELECT … FOR UPDATE SKIP LOCKED).
"""
from __future__ import annotations

import logging
import signal
import time
from datetime import timedelta

from sqlalchemy import select

from . import audit
from .adapters.providers import get_telephony
from .config import get_settings
from .db import SessionLocal
from .models import CallJob, Pensioner
from .services.cycle import IST, now_utc

log = logging.getLogger("pzh.worker")
_running = True


def _stop(*_):
    global _running
    _running = False


def in_window() -> bool:
    s = get_settings()
    h = now_utc().astimezone(IST).hour
    return s.call_window_start_hour <= h < s.call_window_end_hour


def tick(batch: int = 20) -> int:
    if not in_window():
        return 0
    tel = get_telephony()
    with SessionLocal() as db:
        stmt = select(CallJob).where(CallJob.status == "scheduled", CallJob.scheduled_for <= now_utc()) \
            .order_by(CallJob.scheduled_for).limit(batch)
        if db.get_bind().dialect.name == "postgresql":
            stmt = stmt.with_for_update(skip_locked=True)
        jobs = db.execute(stmt).scalars().all()
        for job in jobs:
            p = db.get(Pensioner, job.pensioner_id)
            if not p or p.status in {"deceased", "suspended"}:
                job.status = "cancelled"
                continue
            if job.reason == "field_visit":
                continue  # handled by officers, not the dialer
            job.status = "dialing"
            job.attempts += 1
            res = tel.place_call(p.phone, job.id)
            job.provider_call_id = res.provider_call_id
            if res.status == "failed":
                job.last_error = res.error
                job.status = "scheduled" if job.attempts < 3 else "failed"
                job.scheduled_for = now_utc() + timedelta(hours=2 * job.attempts)
            elif res.status == "simulated":
                job.status = "simulated"
            audit.log(db, actor_type="system", action="call.placed", resource_type="call_job", resource_id=job.id,
                      detail={"provider": tel.name, "status": res.status, "reason": job.reason})
        db.commit()
        return len(jobs)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    log.info("dialer started (provider=%s)", get_settings().telephony_provider)
    while _running:
        try:
            n = tick()
            time.sleep(1 if n else 10)
        except Exception:  # keep the worker alive; errors are logged and retried
            log.exception("dialer tick failed")
            time.sleep(15)


if __name__ == "__main__":
    main()
