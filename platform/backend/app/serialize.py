"""Model → JSON shapes. Mirrors packages/api-client/src/types.ts exactly."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from .config import get_settings
from .models import AuditLog, Campaign, Certificate, DisbursementRun, Officer, PassiveSignal, Pensioner, ReviewCase, \
    VerificationSession, Voiceprint
from .security import signed_media_url
from .services.certificates import verify_url
from .services.cycle import age_on, today_ist


def iso(v: datetime | date | None) -> str | None:
    if v is None:
        return None
    if isinstance(v, datetime) and v.tzinfo is None:
        v = v.replace(tzinfo=timezone.utc)
    return v.isoformat()


def officer(o: Officer) -> dict:
    return {"id": o.id, "name": o.name, "email": o.email, "role": o.role, "org": o.org, "district": o.district,
            "active": o.active, "created_at": iso(o.created_at)}


def mask_phone(p: str) -> str:
    return p[:3] + "•" * max(0, len(p) - 8) + p[-5:] if len(p) > 8 else p


def pensioner(p: Pensioner, *, mask: bool = False) -> dict:
    return {
        "id": p.id, "ppo_number": p.ppo_number, "full_name": p.full_name, "full_name_native": p.full_name_native,
        "dob": p.dob.isoformat(), "age": age_on(p.dob), "gender": p.gender,
        "phone": mask_phone(p.phone) if mask else p.phone, "language": p.language, "district": p.district,
        "state": p.state, "pension_type": p.pension_type, "monthly_amount": p.monthly_amount,
        "bank_name": p.bank_name, "bank_branch": p.bank_branch, "bank_account_last4": p.bank_account_last4,
        "status": p.status, "consent_recorded": p.consent_recorded_at is not None,
        "voiceprint_active": any(v.active for v in p.voiceprints),
        "last_verified_at": iso(p.last_verified_at), "certificate_valid_until": iso(p.certificate_valid_until),
        "enrolled_at": iso(p.enrolled_at), "created_at": iso(p.created_at),
    }


def voiceprint(v: Voiceprint) -> dict:
    return {"id": v.id, "kind": v.kind, "engine": v.engine, "quality_score": round(v.quality_score, 3), "samples": v.samples,
            "channel": v.channel, "active": v.active, "created_at": iso(v.created_at)}


def scores(s: dict | None) -> dict:
    s = s or {}
    return {k: s.get(k) for k in ("voice", "antispoof", "liveness", "knowledge", "passive", "combined")}


def session(s: VerificationSession, *, turns: bool = False) -> dict:
    dur = (s.completed_at - s.started_at).total_seconds() if s.completed_at and s.started_at else None
    out = {
        "id": s.id, "pensioner_id": s.pensioner_id, "pensioner_name": s.pensioner.full_name if s.pensioner else "",
        "channel": s.channel, "direction": s.direction, "language": s.language, "status": s.status, "decision": s.decision,
        "reason_codes": s.reason_codes or [], "scores": scores(s.scores), "attempt": s.attempt,
        "started_at": iso(s.started_at), "completed_at": iso(s.completed_at), "duration_s": round(dur, 1) if dur else None,
    }
    if turns:
        out["turns"] = [
            {"idx": t["idx"], "role": t["role"], "kind": t["kind"], "text": t.get("text", ""),
             "audio_url": signed_media_url(t.get("audio_key")), "duration_s": t.get("duration_s"),
             "scores": t.get("scores"), "at": t["at"]}
            for t in (s.turns or [])
        ]
    return out


def certificate(c: Certificate) -> dict:
    return {
        "id": c.id, "certificate_number": c.certificate_number, "pensioner_id": c.pensioner_id,
        "pensioner_name": c.payload.get("name", ""), "ppo_number": c.payload.get("ppo", ""), "cycle": c.cycle,
        "issued_at": iso(c.issued_at), "valid_until": iso(c.valid_until), "method": c.method,
        "status": "expired" if c.status == "valid" and c.valid_until < today_ist() else c.status,
        "signature": c.signature, "verify_url": verify_url(c),
        "pdf_url": f"/api/v1/public/certificates/{c.certificate_number}/pdf?sig={c.signature}",
    }


def case(c: ReviewCase, officers: dict[str, Officer] | None = None) -> dict:
    p = c.pensioner
    assignee = (officers or {}).get(c.assigned_to) if c.assigned_to else None
    return {
        "id": c.id,
        "pensioner": {"id": p.id, "full_name": p.full_name, "ppo_number": p.ppo_number, "age": age_on(p.dob),
                      "gender": p.gender, "district": p.district, "language": p.language},
        "session_id": c.session_id, "reason_codes": c.reason_codes or [], "scores": scores(c.session.scores if c.session else {}),
        "priority": c.priority, "status": c.status, "resolution": c.resolution,
        "assigned_to": {"id": assignee.id, "name": assignee.name} if assignee else None,
        "sla_due_at": iso(c.sla_due_at), "created_at": iso(c.created_at), "decisions": c.decisions or [],
    }


def campaign(c: Campaign) -> dict:
    st = c.stats or {}
    return {"id": c.id, "name": c.name, "cycle": c.cycle, "window_start": iso(c.window_start), "window_end": iso(c.window_end),
            "district": c.district, "language": c.language, "status": c.status, "targeted": st.get("targeted", 0),
            "skipped_passive": st.get("skipped_passive", 0), "called": st.get("called", 0), "verified": st.get("verified", 0),
            "created_at": iso(c.created_at)}


def audit_entry(a: AuditLog) -> dict:
    return {"id": a.id, "at": iso(a.at), "actor_type": a.actor_type, "actor_id": a.actor_id, "actor_name": a.actor_name,
            "action": a.action, "resource_type": a.resource_type, "resource_id": a.resource_id, "detail": a.detail or {},
            "ip": a.ip, "hash": a.hash, "prev_hash": a.prev_hash}


def passive(s: PassiveSignal) -> dict:
    return {"source": s.source, "observed_at": iso(s.observed_at), "detail": s.detail}


def run(r: DisbursementRun, officers: dict[str, Officer] | None = None) -> dict:
    by = (officers or {}).get(r.created_by)
    return {"id": r.id, "month": r.month, "status": r.status, "eligible_count": r.eligible_count, "held_count": r.held_count,
            "total_amount": r.total_amount, "created_by": by.name if by else r.created_by, "created_at": iso(r.created_at)}


def life_status(p: Pensioner, hold_reason: str | None) -> str:
    if p.status == "deceased":
        return "deceased"
    if hold_reason:
        return "hold"
    vu = p.certificate_valid_until
    today = today_ist()
    if vu and vu >= today:
        return "expiring" if vu <= today + timedelta(days=30) else "valid"
    return "missing"


def settings_public() -> dict:
    s = get_settings()
    return {"issuer": s.issuer_name, "state": s.state_code}
