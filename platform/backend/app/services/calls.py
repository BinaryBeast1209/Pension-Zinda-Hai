"""Place a real phone call right now (Twilio/Exotel), or explain why we can't."""
from __future__ import annotations

from sqlalchemy.orm import Session

from .. import audit
from ..adapters.providers import get_telephony
from ..metrics_compat import calls_placed
from ..models import CallJob, Pensioner
from .cycle import now_utc


def place_now(db: Session, pensioner: Pensioner, *, reason: str, actor_type: str, actor_id: str | None,
              actor_name: str | None, ip: str | None) -> dict:
    if pensioner.status == "deceased":
        return {"mode": "simulated", "call_sid": None, "message": "Pensioner is recorded as deceased — no call placed."}
    if not any(v.active for v in pensioner.voiceprints):
        return {"mode": "simulated", "call_sid": None, "message": "Enroll the pensioner's voice before calling."}
    tel = get_telephony()
    if tel.name == "simulator":
        return {"mode": "simulated", "call_sid": None,
                "message": "Telephony is not configured (TELEPHONY_PROVIDER=simulator). Use the live call console instead."}
    job = CallJob(pensioner_id=pensioner.id, reason=reason, scheduled_for=now_utc(), status="dialing", attempts=1)
    db.add(job)
    db.flush()
    res = tel.place_call(pensioner.phone, job.id)
    calls_placed(tel.name, res.status)
    job.provider_call_id = res.provider_call_id
    if res.status == "failed":
        job.status = "failed"
        job.last_error = res.error
    audit.log(db, actor_type=actor_type, actor_id=actor_id, actor_name=actor_name, action="call.placed_now",
              resource_type="pensioner", resource_id=pensioner.id,
              detail={"provider": tel.name, "status": res.status, "sid": res.provider_call_id, "error": res.error}, ip=ip)
    db.commit()
    if res.status == "failed":
        return {"mode": "real", "call_sid": None, "message": f"Call could not be placed: {res.error}"}
    return {"mode": "real", "call_sid": res.provider_call_id,
            "message": f"Calling {pensioner.phone[:3]}•••••{pensioner.phone[-4:]} now — please answer the phone."}
