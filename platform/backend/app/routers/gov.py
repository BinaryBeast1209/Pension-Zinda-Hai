from __future__ import annotations

from collections import Counter
from datetime import date, datetime, timedelta, timezone

import numpy as np
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from .. import audit, serialize
from ..adapters.providers import recent_signal
from ..db import get_db, get_read_db
from ..deps import client_ip, gov_l2, gov_l3, gov_officer
from ..models import (AuditLog, Campaign, CallJob, Certificate, Enrollment, EnrollmentSample, Officer, PassiveSignal,
                      Pensioner, ReviewCase, VerificationSession, Voiceprint)
from ..security import hash_password, signed_media_url
from ..services import cases as case_svc
from ..services import voice_service
from ..services.cycle import IST, cycle_for, cycle_start, now_utc, today_ist
from ..verification import ivr
from ..verification.prompts import REQUIRED_ENROLLMENT_SAMPLES, enrollment_prompts
from ..voice.audio import AudioError, quality
from ..voice.engines import get_engine, reference_embedding
from .auth import normalise_phone

router = APIRouter(prefix="/gov", tags=["government"])
MAX_UPLOAD = 8 * 1024 * 1024


def _page(q, db: Session, page: int, size: int):
    total = db.execute(select(func.count()).select_from(q.order_by(None).subquery())).scalar_one()
    items = db.execute(q.offset((page - 1) * size).limit(size)).scalars().all()
    return items, total


def _officer_map(db: Session) -> dict[str, Officer]:
    return {o.id: o for o in db.execute(select(Officer)).scalars().all()}


def _get_pensioner(db: Session, pid: str) -> Pensioner:
    p = db.execute(select(Pensioner).options(selectinload(Pensioner.voiceprints)).where(Pensioner.id == pid)).scalar_one_or_none()
    if not p:
        raise HTTPException(404, "Pensioner not found")
    return p


# ----------------------------------------------------------------------------- dashboard

@router.get("/dashboard")
def dashboard(db: Session = Depends(get_read_db), _: Officer = Depends(gov_officer)):
    cycle = cycle_for()
    total = db.execute(select(func.count()).select_from(Pensioner)).scalar_one()
    enrolled = db.execute(select(func.count()).select_from(Pensioner).where(Pensioner.enrolled_at.is_not(None))).scalar_one()
    verified = db.execute(select(func.count(func.distinct(Certificate.pensioner_id))).where(
        Certificate.cycle == cycle, Certificate.status == "valid")).scalar_one()
    pending = db.execute(select(func.count()).select_from(ReviewCase).where(ReviewCase.status != "resolved")).scalar_one()
    attention = db.execute(select(func.count()).select_from(Pensioner).where(Pensioner.status == "attention")).scalar_one()

    # IST midnight, bound as UTC (SQLite stores the wall time and drops the offset)
    since = datetime.combine(cycle_start(cycle), datetime.min.time(), tzinfo=IST).astimezone(timezone.utc)
    sessions = db.execute(select(VerificationSession).options(selectinload(VerificationSession.pensioner))
                          .where(VerificationSession.started_at >= since, VerificationSession.status == "completed")).scalars().all()
    decided = [s for s in sessions if s.decision]
    auto = sum(1 for s in decided if s.decision == "verified" and not s.reason_codes)
    durations = [(s.completed_at - s.started_at).total_seconds() for s in decided if s.completed_at]

    days: dict[str, dict] = {}
    start = max(cycle_start(cycle), today_ist() - timedelta(days=29))
    for i in range((today_ist() - start).days + 1):
        d = (start + timedelta(days=i)).isoformat()
        days[d] = {"date": d, "verified": 0, "review": 0, "failed": 0}
    for s in decided:
        d = (s.started_at if s.started_at.tzinfo else s.started_at.replace(tzinfo=timezone.utc)).astimezone(IST).date().isoformat()
        if d in days:
            key = "verified" if s.decision == "verified" else "review" if s.decision == "review" else "failed"
            days[d][key] += 1

    lang_rows = db.execute(select(Pensioner.language, func.count()).group_by(Pensioner.language)).all()
    lang_ver = Counter(db.execute(select(Pensioner.language).join(Certificate, Certificate.pensioner_id == Pensioner.id)
                                  .where(Certificate.cycle == cycle, Certificate.status == "valid")).scalars().all())
    dist_rows = db.execute(select(Pensioner.district, func.count()).group_by(Pensioner.district)).all()
    dist_ver = Counter(db.execute(select(Pensioner.district).join(Certificate, Certificate.pensioner_id == Pensioner.id)
                                  .where(Certificate.cycle == cycle, Certificate.status == "valid")).scalars().all())
    reasons = Counter(code for s in decided for code in (s.reason_codes or []))
    recent = sorted(decided, key=lambda s: s.started_at, reverse=True)[:12]
    return {
        "total_pensioners": total, "enrolled": enrolled, "verified_this_cycle": verified, "pending_review": pending,
        "attention": attention, "auto_verify_rate": round(auto / len(decided), 3) if decided else 0,
        "avg_call_seconds": round(sum(durations) / len(durations), 1) if durations else 0, "cycle": cycle,
        "by_language": [{"language": l, "count": c, "verified": lang_ver.get(l, 0)} for l, c in lang_rows],
        "by_district": sorted([{"district": d, "total": c, "verified": dist_ver.get(d, 0)} for d, c in dist_rows],
                              key=lambda r: -r["total"]),
        "daily": list(days.values()),
        "reason_breakdown": [{"code": k, "count": v} for k, v in reasons.most_common()],
        "recent": [serialize.session(s) for s in recent],
    }


# ----------------------------------------------------------------------------- pensioners

@router.get("/pensioners")
def list_pensioners(q: str | None = None, status: str | None = None, district: str | None = None,
                    page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100),
                    db: Session = Depends(get_db), _: Officer = Depends(gov_officer)):
    stmt = select(Pensioner).options(selectinload(Pensioner.voiceprints)).order_by(Pensioner.created_at.desc())
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Pensioner.full_name.ilike(like), Pensioner.ppo_number.ilike(like), Pensioner.phone.ilike(like),
                              Pensioner.full_name_native.ilike(like)))
    if status:
        stmt = stmt.where(Pensioner.status == status)
    if district:
        stmt = stmt.where(Pensioner.district == district)
    items, total = _page(stmt, db, page, size)
    return {"items": [serialize.pensioner(p) for p in items], "total": total, "page": page, "size": size}


class PensionerIn(BaseModel):
    ppo_number: str = Field(min_length=4, max_length=40)
    full_name: str = Field(min_length=2, max_length=160)
    full_name_native: str | None = Field(None, max_length=160)
    dob: date
    gender: str = Field(pattern="^[MFO]$")
    phone: str
    alt_phone: str | None = None
    language: str = Field(pattern="^(hi|ta|te|en|kn|ml|mr|bn)$")
    address: str = Field("", max_length=500)
    district: str = Field(min_length=2, max_length=80)
    state: str = Field(min_length=2, max_length=80)
    pension_type: str = Field("service", pattern="^(service|family|old_age|disability)$")
    monthly_amount: int = Field(ge=0, le=1_000_000)
    bank_name: str = Field(min_length=2, max_length=120)
    bank_branch: str = Field("", max_length=120)
    bank_account_last4: str = Field(pattern=r"^\d{4}$")
    aadhaar_last4: str | None = Field(None, pattern=r"^\d{4}$")

    @field_validator("dob")
    @classmethod
    def plausible_dob(cls, v: date) -> date:
        if not (date(1900, 1, 1) <= v <= date.today() - timedelta(days=365 * 18)):
            raise ValueError("Date of birth is not plausible")
        return v


@router.post("/pensioners", status_code=201)
def create_pensioner(body: PensionerIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    data = body.model_dump()
    data["phone"] = normalise_phone(body.phone)
    data["alt_phone"] = normalise_phone(body.alt_phone) if body.alt_phone else None
    data["ppo_number"] = body.ppo_number.strip().upper()
    if db.execute(select(Pensioner.id).where(Pensioner.ppo_number == data["ppo_number"])).first():
        raise HTTPException(409, "A pensioner with this PPO number is already registered")
    p = Pensioner(**data, status="registered")
    db.add(p)
    db.flush()
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="pensioner.registered",
              resource_type="pensioner", resource_id=p.id, detail={"ppo": p.ppo_number}, ip=client_ip(request))
    db.commit()
    db.refresh(p)
    return serialize.pensioner(p)


@router.get("/pensioners/{pid}")
def get_pensioner(pid: str, db: Session = Depends(get_db), _: Officer = Depends(gov_officer)):
    p = _get_pensioner(db, pid)
    sessions = db.execute(select(VerificationSession).where(VerificationSession.pensioner_id == pid)
                          .order_by(VerificationSession.started_at.desc()).limit(50)).scalars().all()
    certs = db.execute(select(Certificate).where(Certificate.pensioner_id == pid).order_by(Certificate.issued_at.desc())).scalars().all()
    signals = db.execute(select(PassiveSignal).where(PassiveSignal.pensioner_id == pid).order_by(PassiveSignal.observed_at.desc())).scalars().all()
    return {
        **serialize.pensioner(p), "address": p.address, "aadhaar_last4": p.aadhaar_last4, "alt_phone": p.alt_phone,
        "voiceprints": [serialize.voiceprint(v) for v in reversed(p.voiceprints)],
        "sessions": [serialize.session(s) for s in sessions],
        "certificates": [serialize.certificate(c) for c in certs],
        "passive_signals": [serialize.passive(s) for s in signals],
    }


class ConsentIn(BaseModel):
    method: str = Field(pattern="^(verbal_recorded|signed)$")
    notes: str | None = Field(None, max_length=500)


@router.post("/pensioners/{pid}/consent")
def record_consent(pid: str, body: ConsentIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    p = _get_pensioner(db, pid)
    p.consent_recorded_at = now_utc()
    p.consent_method = body.method
    p.consent_officer_id = o.id
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="pensioner.consent_recorded",
              resource_type="pensioner", resource_id=p.id, detail={"method": body.method, "notes": body.notes,
                                                                   "consent_version": "DPDP-2023-v1"}, ip=client_ip(request))
    db.commit()
    return serialize.pensioner(p)


class DeathIn(BaseModel):
    source: str = Field(min_length=2, max_length=120)
    notes: str | None = Field(None, max_length=500)


@router.post("/pensioners/{pid}/report-death")
def report_death(pid: str, body: DeathIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_l2)):
    p = _get_pensioner(db, pid)
    p.status = "deceased"
    p.deceased_reported_at = now_utc()
    for c in db.execute(select(Certificate).where(Certificate.pensioner_id == pid, Certificate.status == "valid")).scalars():
        c.status = "revoked"
        c.revoked_reason = f"Reported deceased ({body.source})"
    for j in db.execute(select(CallJob).where(CallJob.pensioner_id == pid, CallJob.status == "scheduled")).scalars():
        j.status = "cancelled"
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="pensioner.reported_deceased",
              resource_type="pensioner", resource_id=p.id, detail=body.model_dump(), ip=client_ip(request))
    db.commit()
    return serialize.pensioner(p)


# ----------------------------------------------------------------------------- enrollment

class EnrollIn(BaseModel):
    channel: str = Field("browser", pattern="^(browser|phone)$")


@router.post("/pensioners/{pid}/enrollment")
def start_enrollment(pid: str, body: EnrollIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    p = _get_pensioner(db, pid)
    if not p.consent_recorded_at:
        raise HTTPException(409, "Record the pensioner's informed consent before capturing their voice")
    if p.status == "deceased":
        raise HTTPException(409, "Pensioner is recorded as deceased")
    prompts = enrollment_prompts(p.language)
    e = Enrollment(pensioner_id=p.id, officer_id=o.id, channel=body.channel, prompts=prompts)
    db.add(e)
    db.flush()
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="enrollment.started",
              resource_type="enrollment", resource_id=e.id, detail={"pensioner": p.id, "channel": body.channel}, ip=client_ip(request))
    db.commit()
    return {"enrollment_id": e.id, "channel": e.channel, "required_samples": REQUIRED_ENROLLMENT_SAMPLES,
            "prompts": [{"id": x["id"], "text": x["text"], "text_en": x["text_en"], "min_seconds": x["min_seconds"]} for x in prompts]}


@router.post("/enrollments/{eid}/samples")
def upload_sample(eid: str, request: Request, prompt_id: str = Form(...), audio: UploadFile = File(...),
                        db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    e = db.get(Enrollment, eid)
    if not e or e.status != "open":
        raise HTTPException(404, "Enrollment not found or already completed")
    prompt = next((x for x in e.prompts if x["id"] == prompt_id), None)
    if not prompt:
        raise HTTPException(422, "Unknown prompt")
    data = audio.file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "Recording too large")
    try:
        x = voice_service.load_upload(data)
    except AudioError as exc:
        raise HTTPException(422, str(exc))
    q = quality(x, min_speech_s=max(2.0, prompt["min_seconds"] * 0.5))
    key = voice_service.store_original(data, f"enrollment/{e.pensioner_id}")
    emb = None
    if q.ok:
        # Uploaded from the officer's browser either way: always channel-match to the phone network.
        sp = voice_service.for_embedding(x, browser_channel=True)
        emb = [float(v) for v in get_engine().embed(sp)]
    # replace an earlier sample for the same prompt (re-record)
    for old in db.execute(select(EnrollmentSample).where(EnrollmentSample.enrollment_id == eid,
                                                         EnrollmentSample.prompt_id == prompt_id)).scalars():
        db.delete(old)
    smp = EnrollmentSample(enrollment_id=eid, prompt_id=prompt_id, audio_key=key, quality=q.dict(), embedding=emb)
    db.add(smp)
    db.commit()
    return {"sample_id": smp.id, "prompt_id": prompt_id, "quality": q.dict()}


@router.post("/enrollments/{eid}/complete")
def complete_enrollment(eid: str, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    e = db.get(Enrollment, eid)
    if not e or e.status != "open":
        raise HTTPException(404, "Enrollment not found or already completed")
    samples = db.execute(select(EnrollmentSample).where(EnrollmentSample.enrollment_id == eid)).scalars().all()
    good = [s for s in samples if s.quality.get("ok") and s.embedding]
    if len(good) < REQUIRED_ENROLLMENT_SAMPLES:
        raise HTTPException(422, f"{REQUIRED_ENROLLMENT_SAMPLES} good-quality samples are needed (have {len(good)})")
    eng = get_engine()
    embs = [np.asarray(s.embedding) for s in good]
    ref = reference_embedding(eng, embs, voice_service.background(db))
    # Quality: how consistent the samples are with each other (leave-one-out similarity).
    from ..voice.engines import calibrate, raw_score

    bg = voice_service.background(db)
    loo = [calibrate(eng, raw_score(eng, embs[i], reference_embedding(eng, embs[:i] + embs[i + 1:], bg), bg)) for i in range(len(embs))]
    consistency = float(np.mean(loo))
    snr = float(np.mean([min(1.0, max(0.0, (s.quality["snr_db"] - 5) / 25)) for s in good]))
    q_score = round(0.7 * consistency + 0.3 * snr, 3)

    p = _get_pensioner(db, e.pensioner_id)
    for v in p.voiceprints:
        v.active = False
    vp = Voiceprint(pensioner_id=p.id, kind="enrollment", engine=eng.name, embedding=[float(v) for v in ref],
                    quality_score=q_score, samples=len(good), channel=e.channel, active=True,
                    reference_audio_key=good[0].audio_key)
    db.add(vp)
    e.status = "completed"
    p.enrolled_at = now_utc()
    p.enrolled_by = o.id
    if p.status in {"registered", "attention"}:
        p.status = "enrolled"
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="enrollment.completed",
              resource_type="pensioner", resource_id=p.id, detail={"voiceprint_quality": q_score, "samples": len(good),
                                                                   "engine": eng.name, "channel": e.channel}, ip=client_ip(request))
    db.commit()
    db.refresh(p)
    return {"voiceprint": serialize.voiceprint(vp), "pensioner": serialize.pensioner(p)}


@router.post("/pensioners/{pid}/phone-call")
def phone_call(pid: str, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    """Ring the pensioner's real phone now (Twilio/Exotel). Falls back with a message in simulator mode."""
    from ..services.calls import place_now

    return place_now(db, _get_pensioner(db, pid), reason="assisted", actor_type="officer", actor_id=o.id,
                     actor_name=o.name, ip=client_ip(request))


@router.post("/pensioners/{pid}/call")
def assisted_call(pid: str, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    p = _get_pensioner(db, pid)
    try:
        step = ivr.start(db, p, channel="assisted", initiated_by=o.id, ip=client_ip(request))
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    db.commit()
    return step


# ----------------------------------------------------------------------------- cases

def _case_q():
    return select(ReviewCase).options(selectinload(ReviewCase.pensioner), selectinload(ReviewCase.session))


@router.get("/cases")
def list_cases(status: str | None = None, mine: bool = False, page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100),
               db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    stmt = _case_q()
    if status:
        stmt = stmt.where(ReviewCase.status == status)
    if mine:
        stmt = stmt.where(ReviewCase.assigned_to == o.id)
    stmt = stmt.order_by((ReviewCase.priority == "high").desc(), ReviewCase.sla_due_at.asc())
    items, total = _page(stmt, db, page, size)
    om = _officer_map(db)
    return {"items": [serialize.case(c, om) for c in items], "total": total, "page": page, "size": size}


def _get_case(db: Session, cid: str) -> ReviewCase:
    c = db.execute(_case_q().where(ReviewCase.id == cid)).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Case not found")
    return c


@router.get("/cases/{cid}")
def case_detail(cid: str, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    c = _get_case(db, cid)
    ref = db.execute(select(Voiceprint).where(Voiceprint.pensioner_id == c.pensioner_id, Voiceprint.kind == "enrollment")
                     .order_by(Voiceprint.created_at.desc())).scalars().first()
    history = db.execute(select(VerificationSession).where(VerificationSession.pensioner_id == c.pensioner_id,
                                                           VerificationSession.id != c.session_id)
                         .order_by(VerificationSession.started_at.desc()).limit(10)).scalars().all()
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="case.viewed", resource_type="case",
              resource_id=c.id, ip=client_ip(request))
    db.commit()
    return {**serialize.case(c, _officer_map(db)), "session": serialize.session(c.session, turns=True),
            "enrollment_audio_url": signed_media_url(ref.reference_audio_key) if ref else None,
            "history": [serialize.session(s) for s in history]}


@router.post("/cases/{cid}/claim")
def claim_case(cid: str, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    c = case_svc.claim(db, _get_case(db, cid), o, client_ip(request))
    db.commit()
    return serialize.case(c, _officer_map(db))


class DecisionIn(BaseModel):
    decision: str = Field(pattern="^(approved|rejected|callback|field_visit)$")
    notes: str = Field(max_length=1000)


@router.post("/cases/{cid}/decision")
def decide_case(cid: str, body: DecisionIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    c = case_svc.maker_decision(db, _get_case(db, cid), o, body.decision, body.notes, client_ip(request))
    db.commit()
    return serialize.case(c, _officer_map(db))


class CheckerIn(BaseModel):
    confirm: bool
    notes: str = Field("", max_length=1000)


@router.post("/cases/{cid}/checker")
def check_case(cid: str, body: CheckerIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    c = case_svc.checker_decision(db, _get_case(db, cid), o, body.confirm, body.notes, client_ip(request))
    db.commit()
    return serialize.case(c, _officer_map(db))


# ----------------------------------------------------------------------------- sessions

@router.get("/sessions")
def list_sessions(decision: str | None = None, page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100),
                  db: Session = Depends(get_db), _: Officer = Depends(gov_officer)):
    stmt = select(VerificationSession).options(selectinload(VerificationSession.pensioner)).order_by(VerificationSession.started_at.desc())
    if decision:
        stmt = stmt.where(VerificationSession.decision == decision)
    items, total = _page(stmt, db, page, size)
    return {"items": [serialize.session(s) for s in items], "total": total, "page": page, "size": size}


@router.get("/sessions/{sid}")
def get_session(sid: str, db: Session = Depends(get_db), _: Officer = Depends(gov_officer)):
    s = db.get(VerificationSession, sid)
    if not s:
        raise HTTPException(404, "Session not found")
    return serialize.session(s, turns=True)


# ----------------------------------------------------------------------------- certificates

@router.get("/certificates")
def list_certificates(q: str | None = None, page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100),
                      db: Session = Depends(get_db), _: Officer = Depends(gov_officer)):
    stmt = select(Certificate).order_by(Certificate.issued_at.desc())
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.join(Pensioner, Pensioner.id == Certificate.pensioner_id).where(
            or_(Certificate.certificate_number.ilike(like), Pensioner.full_name.ilike(like), Pensioner.ppo_number.ilike(like)))
    items, total = _page(stmt, db, page, size)
    return {"items": [serialize.certificate(c) for c in items], "total": total, "page": page, "size": size}


class RevokeIn(BaseModel):
    reason: str = Field(min_length=5, max_length=500)


@router.post("/certificates/{cid}/revoke")
def revoke(cid: str, body: RevokeIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_l2)):
    c = db.get(Certificate, cid)
    if not c:
        raise HTTPException(404, "Certificate not found")
    if c.status != "valid":
        raise HTTPException(409, "Certificate is not valid")
    c.status = "revoked"
    c.revoked_reason = body.reason
    p = db.get(Pensioner, c.pensioner_id)
    if p and p.status == "verified":
        p.status = "attention"
        p.certificate_valid_until = None
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="certificate.revoked",
              resource_type="certificate", resource_id=c.id, detail={"reason": body.reason, "number": c.certificate_number},
              ip=client_ip(request))
    db.commit()
    return serialize.certificate(c)


# ----------------------------------------------------------------------------- campaigns

class CampaignIn(BaseModel):
    name: str = Field(min_length=3, max_length=160)
    window_start: date
    window_end: date
    district: str | None = Field(None, max_length=80)
    language: str | None = Field(None, pattern="^(hi|ta|te|en|kn|ml|mr|bn)$")


@router.get("/campaigns")
def campaigns(db: Session = Depends(get_db), _: Officer = Depends(gov_officer)):
    rows = db.execute(select(Campaign).order_by(Campaign.created_at.desc())).scalars().all()
    for c in rows:  # refresh live progress
        c.stats = {**(c.stats or {}), "verified": _campaign_verified(db, c)}
    return [serialize.campaign(c) for c in rows]


def _campaign_verified(db: Session, c: Campaign) -> int:
    stmt = select(func.count(func.distinct(Certificate.pensioner_id))).join(Pensioner, Pensioner.id == Certificate.pensioner_id).where(
        Certificate.cycle == c.cycle, Certificate.status == "valid")
    if c.district:
        stmt = stmt.where(Pensioner.district == c.district)
    if c.language:
        stmt = stmt.where(Pensioner.language == c.language)
    return db.execute(stmt).scalar_one()


@router.post("/campaigns", status_code=201)
def create_campaign(body: CampaignIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_l2)):
    if body.window_end < body.window_start:
        raise HTTPException(422, "Window end must be after start")
    if body.window_end < today_ist():
        raise HTTPException(422, "This window has already ended")
    c = Campaign(name=body.name, cycle=cycle_for(body.window_start), window_start=body.window_start, window_end=body.window_end,
                 district=body.district, language=body.language, status="draft", stats={}, created_by=o.id)
    db.add(c)
    db.flush()
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="campaign.created", resource_type="campaign",
              resource_id=c.id, detail=body.model_dump(), ip=client_ip(request))
    db.commit()
    return serialize.campaign(c)


@router.post("/campaigns/{cid}/launch")
def launch_campaign(cid: str, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_l2)):
    c = db.get(Campaign, cid)
    if not c:
        raise HTTPException(404, "Campaign not found")
    if c.status != "draft":
        raise HTTPException(409, "Campaign already launched")
    verified_ids = set(db.execute(select(Certificate.pensioner_id).where(Certificate.cycle == c.cycle, Certificate.status == "valid")).scalars())
    stmt = select(Pensioner).where(Pensioner.enrolled_at.is_not(None), Pensioner.status.not_in(["deceased", "suspended"]))
    if c.district:
        stmt = stmt.where(Pensioner.district == c.district)
    if c.language:
        stmt = stmt.where(Pensioner.language == c.language)
    targets = [p for p in db.execute(stmt).scalars() if p.id not in verified_ids]
    signals: dict[str, list] = {}
    for s in db.execute(select(PassiveSignal).where(PassiveSignal.pensioner_id.in_([p.id for p in targets] or [""]))).scalars():
        signals.setdefault(s.pensioner_id, []).append(s)
    # Smart scheduling: people with recent independent evidence of life are called last, so the
    # dialer's capacity goes first to those we know least about. Calls are spread evenly over the
    # window, within the IST calling hours, oldest pensioners first.
    first: list[Pensioner] = []
    later: list[Pensioner] = []
    for p in targets:
        (later if recent_signal(signals.get(p.id, [])) else first).append(p)
    first.sort(key=lambda p: p.dob)
    ordered = first + later
    days = max(1, (c.window_end - max(c.window_start, today_ist())).days + 1)
    per_day = max(1, -(-len(ordered) // days))
    from ..config import get_settings

    s = get_settings()
    hours = max(1, s.call_window_end_hour - s.call_window_start_hour)
    base_day = max(c.window_start, today_ist())
    for i, p in enumerate(ordered):
        day = base_day + timedelta(days=i // per_day)
        slot = (i % per_day) / per_day * hours
        local = datetime.combine(day, datetime.min.time(), tzinfo=IST) + timedelta(hours=s.call_window_start_hour + slot)
        db.add(CallJob(pensioner_id=p.id, campaign_id=c.id, reason="campaign", scheduled_for=local.astimezone(timezone.utc)))
    c.status = "running"
    c.stats = {"targeted": len(ordered), "skipped_passive": len(later), "called": 0, "verified": _campaign_verified(db, c)}
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="campaign.launched", resource_type="campaign",
              resource_id=c.id, detail=c.stats, ip=client_ip(request))
    db.commit()
    return serialize.campaign(c)


# ----------------------------------------------------------------------------- audit

@router.get("/audit")
def audit_log(action: str | None = None, page: int = Query(1, ge=1), size: int = Query(50, ge=1, le=200),
              db: Session = Depends(get_db), _: Officer = Depends(gov_l2)):
    stmt = select(AuditLog).order_by(AuditLog.id.desc())
    if action:
        stmt = stmt.where(AuditLog.action.like(f"{action}%"))
    items, total = _page(stmt, db, page, size)
    return {"items": [serialize.audit_entry(a) for a in items], "total": total, "page": page, "size": size}


@router.get("/audit/verify")
def audit_verify(db: Session = Depends(get_db), _: Officer = Depends(gov_l2)):
    return audit.verify_chain(db)


# ----------------------------------------------------------------------------- officers

@router.get("/officers")
def officers(db: Session = Depends(get_db), _: Officer = Depends(gov_l3)):
    return [serialize.officer(o) for o in db.execute(select(Officer).order_by(Officer.created_at)).scalars()]


class OfficerIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=10, max_length=200)
    role: str = Field(pattern="^(L1_OPERATOR|L2_OFFICER|L3_MANAGER|PDA_OFFICER)$")
    org: str = Field(min_length=2, max_length=200)
    district: str | None = Field(None, max_length=80)


@router.post("/officers", status_code=201)
def create_officer(body: OfficerIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(gov_l3)):
    if db.execute(select(Officer.id).where(func.lower(Officer.email) == body.email.lower())).first():
        raise HTTPException(409, "An officer with this email already exists")
    new = Officer(name=body.name, email=body.email.lower(), password_hash=hash_password(body.password), role=body.role,
                  org=body.org, district=body.district)
    db.add(new)
    db.flush()
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="officer.created", resource_type="officer",
              resource_id=new.id, detail={"email": new.email, "role": new.role}, ip=client_ip(request))
    db.commit()
    return serialize.officer(new)


# ----------------------------------------------------------------------------- Wispr Flow voice tools

def _load_audio(audio: UploadFile):
    data = audio.file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "Recording too large")
    try:
        return voice_service.load_upload(data)
    except AudioError as exc:
        raise HTTPException(422, str(exc))


@router.post("/dictate")
def dictate(request: Request, audio: UploadFile = File(...), dictionary: str = Form("[]"), language: str | None = Form(None),
            db: Session = Depends(get_db), o: Officer = Depends(gov_officer)):
    """Officer dictation (case notes, reasons, addresses) — transcribed by Wispr Flow."""
    import json as _json

    from ..voice.stt import transcribe_meta, wispr

    if not wispr():
        raise HTTPException(503, "Wispr Flow is not configured (set WISPR_FLOW_API_KEY)")
    try:
        words = [str(w)[:60] for w in _json.loads(dictionary)][:50]
    except ValueError:
        words = []
    x = _load_audio(audio)
    text, engine = transcribe_meta(x, language or "", None, dictionary=words)
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="voice.dictation",
              resource_type="officer", resource_id=o.id, detail={"engine": engine, "chars": len(text or "")}, ip=client_ip(request))
    db.commit()
    return {"text": text or "", "engine": engine}


@router.post("/dictate/pensioner")
def dictate_pensioner(request: Request, audio: UploadFile = File(...), db: Session = Depends(get_db),
                      o: Officer = Depends(gov_officer)):
    """Voice-first registration: the officer speaks the pensioner's details; Wispr Flow transcribes,
    Gemini (or rules) extracts the form fields. Nothing is saved — the officer reviews and submits."""
    from ..services.voice_forms import extract_fields
    from ..voice.stt import transcribe_meta, wispr

    if not wispr():
        raise HTTPException(503, "Wispr Flow is not configured (set WISPR_FLOW_API_KEY)")
    x = _load_audio(audio)
    vocab = ["PPO", "slash", "State Bank of India", "Indian Bank", "Canara Bank", "Punjab National Bank", "Tamil", "Hindi", "Telugu", "Kannada", "Malayalam", "Marathi", "Bengali",
             "family pension", "service pension", "Aadhaar", "Chennai", "Pune", "Kolkata", "Bengaluru", "Lucknow"]
    text, engine = transcribe_meta(x, "", None, dictionary=vocab)
    fields, extractor = extract_fields(text or "")
    audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="voice.registration_fill",
              resource_type="officer", resource_id=o.id, detail={"engine": engine, "extractor": extractor,
                                                                 "fields": sorted(fields)}, ip=client_ip(request))
    db.commit()
    return {"transcript": text or "", "engine": engine, "extractor": extractor, "fields": fields}


@router.get("/fraud-risk")
def fraud_risk(db: Session = Depends(get_read_db), _: Officer = Depends(gov_officer)):
    """Risk radar: completed verifications carrying one or more fraud indicators, ranked by risk.

    Read-only analytics over signals the pipeline already produces (reason codes + the watch-only
    deepfake score). It never changes a decision; it only helps officers see where to look.
    """
    WEIGHTS = {
        "DEATH_REGISTRY_HIT": 0.97,
        "SPOOF_SUSPECTED": 0.88,
        "SPEAKER_CHANGED": 0.90,
        "VOICE_LOW": 0.72,
        "CHANNEL_CHANGE": 0.62,
        "KBA_MISMATCH": 0.52,
        "VOICE_BORDERLINE": 0.45,
    }
    sessions = db.execute(
        select(VerificationSession).options(selectinload(VerificationSession.pensioner))
        .where(VerificationSession.status == "completed")
        .order_by(VerificationSession.started_at.desc()).limit(600)
    ).scalars().all()
    items = []
    counts: Counter = Counter()
    for ss in sessions:
        sc = ss.scores or {}
        spoof = sc.get("antispoof")
        deepfake_risk = round(1.0 - float(spoof), 3) if isinstance(spoof, (int, float)) else None
        flags = [c for c in (ss.reason_codes or []) if c in WEIGHTS]
        risk = max([WEIGHTS[c] for c in flags], default=0.0)
        if deepfake_risk is not None:
            risk = max(risk, round(deepfake_risk * 0.85, 3))
            if deepfake_risk >= 0.5:
                flags = [*flags, "DEEPFAKE_SUSPECTED"]
        if risk < 0.4 and not flags:
            continue
        for c in flags:
            counts[c] += 1
        p = ss.pensioner
        voice = sc.get("voice")
        items.append({
            "session_id": ss.id,
            "pensioner_id": p.id if p else None,
            "pensioner_name": p.full_name if p else ss.pensioner_name,
            "district": p.district if p else "",
            "decision": ss.decision,
            "risk": round(risk, 3),
            "flags": flags,
            "voice": float(voice) if isinstance(voice, (int, float)) else None,
            "deepfake_risk": deepfake_risk,
            "started_at": ss.started_at.isoformat() if ss.started_at else None,
        })
    items.sort(key=lambda x: x["risk"], reverse=True)
    return {
        "items": items[:120],
        "summary": {"flagged": len(items), "high": sum(1 for i in items if i["risk"] >= 0.8), "by_flag": dict(counts)},
    }


@router.get("/system")
def system_status(refresh: bool = False, _: Officer = Depends(gov_officer)):
    """Live status of every integration — Wispr Flow is probed for real."""
    from ..adapters.providers import get_sms, get_telephony
    from ..config import get_settings
    from ..voice.antispoof import get_antispoof
    from ..voice.engines import get_engine
    from ..voice.stt import WISPR_STATS, wispr_probe
    from ..voice.tts import get_tts

    s = get_settings()
    w = wispr_probe(force=refresh)
    avg = round(WISPR_STATS["total_ms"] / WISPR_STATS["ok"]) if WISPR_STATS["ok"] else None
    wispr_detail = w["detail"] + (f" · {WISPR_STATS['ok']} transcriptions this session, avg {avg} ms" if avg else "")
    tel, sms, tts, eng = get_telephony(), get_sms(), get_tts(), get_engine()
    items = [
        {"key": "wispr", "name": "Wispr Flow speech-to-text", "status": w["status"], "detail": wispr_detail},
        {"key": "telephony", "name": "Phone calls", "status": "live" if tel.name != "simulator" else "mock",
         "detail": f"{tel.name} · mode {s.twilio_mode} · public URL {s.api_public_url}" if tel.name != "simulator"
         else "Web simulator (set Twilio keys for real calls)"},
        {"key": "tts", "name": "Call voice (text-to-speech)", "status": "live" if tts.name not in {"none", "null"} else "mock",
         "detail": f"{tts.name}" if tts.name not in {"none", "null"} else "Twilio built-in voice / browser voice"},
        {"key": "sms", "name": "SMS notifications", "status": "live" if sms.name != "console" else "mock", "detail": sms.name},
        {"key": "speaker", "name": "Voice biometrics", "status": "live" if eng.name == "ecapa-tdnn" else "mock",
         "detail": eng.name + ("" if eng.name == "ecapa-tdnn" else " (demo engine — install requirements-ml.txt for ECAPA-TDNN)")},
        {"key": "liveness", "name": "Liveness (spoken challenge)", "status": "live",
         "detail": "Fresh random digits every call, recognised in 8 languages \u2014 a recording cannot answer a challenge it has never heard"},
        {"key": "antispoof", "name": "Anti-spoofing (deepfake)", "status": "live" if get_antispoof().name != "heuristic" else "mock",
         "detail": (get_antispoof().name + " \u2014 watch-only, scores every call without blocking; AASIST ONNX slot ready (set ANTISPOOF_ENGINE=onnx)" if get_antispoof().name == "heuristic" else get_antispoof().name + " \u2014 trained deepfake detector")},
        {"key": "storage", "name": "Encrypted recordings", "status": "live", "detail": f"AES-256-GCM · {s.storage_backend}"},
        {"key": "identity", "name": "Aadhaar / death registry", "status": "mock", "detail": "Adapters ready; needs a government partner"},
    ]
    return {"version": "1.0.0", "environment": s.env, "integrations": items}
