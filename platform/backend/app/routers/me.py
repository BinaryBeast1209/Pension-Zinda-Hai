from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit, serialize
from ..config import get_settings
from ..db import get_db
from ..deps import client_ip, current_pensioner
from ..models import CallJob, Certificate, Pensioner, VerificationSession
from ..services.cycle import IST, cycle_for, now_utc

router = APIRouter(prefix="/me", tags=["pensioner"])


def _next_window(now: datetime | None = None) -> datetime:
    s = get_settings()
    local = (now or now_utc()).astimezone(IST)
    start = local.replace(hour=s.call_window_start_hour, minute=0, second=0, microsecond=0)
    end = local.replace(hour=s.call_window_end_hour, minute=0, second=0, microsecond=0)
    if local < start:
        return start
    if local < end - timedelta(minutes=30):
        return local + timedelta(minutes=15)
    return start + timedelta(days=1)


@router.get("")
def overview(db: Session = Depends(get_db), p: Pensioner = Depends(current_pensioner)):
    cycle = cycle_for()
    latest = db.execute(select(Certificate).where(Certificate.pensioner_id == p.id).order_by(Certificate.issued_at.desc())).scalars().first()
    sessions = db.execute(select(VerificationSession).where(VerificationSession.pensioner_id == p.id)
                          .order_by(VerificationSession.started_at.desc()).limit(8)).scalars().all()
    job = db.execute(select(CallJob).where(CallJob.pensioner_id == p.id, CallJob.status == "scheduled")
                     .order_by(CallJob.scheduled_for)).scalars().first()
    verified = bool(latest and latest.cycle == cycle and latest.status == "valid")
    nxt = None if verified else (job.scheduled_for if job else None)
    if nxt is not None and nxt.tzinfo is None:
        nxt = nxt.replace(tzinfo=timezone.utc)
    return {"pensioner": serialize.pensioner(p), "current_cycle": cycle, "verified_this_cycle": verified,
            "next_call_window": serialize.iso(nxt), "latest_certificate": serialize.certificate(latest) if latest else None,
            "recent_sessions": [serialize.session(s) for s in sessions]}


@router.get("/certificates")
def my_certificates(db: Session = Depends(get_db), p: Pensioner = Depends(current_pensioner)):
    return [serialize.certificate(c) for c in db.execute(select(Certificate).where(Certificate.pensioner_id == p.id)
                                                          .order_by(Certificate.issued_at.desc())).scalars()]


@router.get("/sessions")
def my_sessions(db: Session = Depends(get_db), p: Pensioner = Depends(current_pensioner)):
    return [serialize.session(s) for s in db.execute(select(VerificationSession).where(VerificationSession.pensioner_id == p.id)
                                                      .order_by(VerificationSession.started_at.desc()).limit(30)).scalars()]


@router.post("/request-call")
def request_call(request: Request, db: Session = Depends(get_db), p: Pensioner = Depends(current_pensioner)):
    from ..adapters.providers import get_telephony
    from ..services.calls import place_now

    if get_telephony().name != "simulator" and any(v.active for v in p.voiceprints):
        res = place_now(db, p, reason="requested", actor_type="pensioner", actor_id=p.id, actor_name=p.full_name,
                        ip=client_ip(request))
        if res["call_sid"]:
            return {"scheduled_for": now_utc().isoformat(), "mode": "calling_now"}
    existing = db.execute(select(CallJob).where(CallJob.pensioner_id == p.id, CallJob.status == "scheduled",
                                                CallJob.reason == "requested")).scalars().first()
    if existing:
        when = existing.scheduled_for
    else:
        when = _next_window()
        db.add(CallJob(pensioner_id=p.id, reason="requested", scheduled_for=when.astimezone(timezone.utc)))
        audit.log(db, actor_type="pensioner", actor_id=p.id, actor_name=p.full_name, action="call.requested",
                  resource_type="pensioner", resource_id=p.id, ip=client_ip(request))
        db.commit()
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    return {"scheduled_for": when.isoformat(), "mode": "scheduled"}


class LangIn(BaseModel):
    language: str = Field(pattern="^(hi|ta|te|en|kn|ml|mr|bn)$")


@router.post("/language")
def set_language(body: LangIn, request: Request, db: Session = Depends(get_db), p: Pensioner = Depends(current_pensioner)):
    if p.status == "deceased":
        raise HTTPException(409, "Not allowed")
    p.language = body.language
    audit.log(db, actor_type="pensioner", actor_id=p.id, actor_name=p.full_name, action="pensioner.language_changed",
              resource_type="pensioner", resource_id=p.id, detail={"language": body.language}, ip=client_ip(request))
    db.commit()
    return serialize.pensioner(p)
