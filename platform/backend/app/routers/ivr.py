from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import serialize
from ..db import get_db
from ..deps import GOV_ROLES, client_ip, optional_claims
from ..models import Officer, Pensioner, VerificationSession
from ..verification import ivr

router = APIRouter(prefix="/ivr", tags=["voice call"])
MAX_TURN = 4 * 1024 * 1024


class StartIn(BaseModel):
    pensioner_id: str | None = None
    channel: str = Field("simulator", pattern="^(simulator|assisted)$")
    language: str | None = Field(None, pattern="^(hi|ta|te|en|kn|ml|mr|bn)$")


def _actor(db: Session, claims: dict | None) -> tuple[str, Officer | Pensioner]:
    if not claims:
        raise HTTPException(401, "Not authenticated")
    if claims.get("typ") == "pensioner":
        p = db.get(Pensioner, claims["sub"])
        if p:
            return "pensioner", p
    if claims.get("typ") == "officer":
        o = db.get(Officer, claims["sub"])
        if o and o.active and o.role in GOV_ROLES:
            return "officer", o
    raise HTTPException(403, "Not allowed")


@router.post("/sessions")
def start(body: StartIn, request: Request, db: Session = Depends(get_db), claims: dict | None = Depends(optional_claims)):
    kind, actor = _actor(db, claims)
    if kind == "pensioner":
        pensioner = actor
        channel = "simulator"
    else:
        if not body.pensioner_id:
            raise HTTPException(422, "pensioner_id is required")
        pensioner = db.get(Pensioner, body.pensioner_id)
        if not pensioner:
            raise HTTPException(404, "Pensioner not found")
        channel = "assisted"
    try:
        step = ivr.start(db, pensioner, channel=channel, initiated_by=actor.id, ip=client_ip(request), language=body.language)
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    db.commit()
    return step


def _own_session(db: Session, sid: str, claims: dict | None) -> VerificationSession:
    kind, actor = _actor(db, claims)
    s = db.get(VerificationSession, sid)
    if not s or (kind == "pensioner" and s.pensioner_id != actor.id):
        raise HTTPException(404, "Call not found")
    return s


@router.post("/sessions/{sid}/turn")
def turn(sid: str, request: Request, audio: UploadFile = File(...), transcript_hint: str | None = Form(None),
               db: Session = Depends(get_db), claims: dict | None = Depends(optional_claims)):
    s = _own_session(db, sid, claims)
    data = audio.file.read(MAX_TURN + 1)
    if len(data) > MAX_TURN:
        raise HTTPException(413, "Recording too large")
    try:
        step = ivr.handle_turn(db, s, data, (transcript_hint or "")[:300] or None, client_ip(request))
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    db.commit()
    return step


@router.get("/sessions/{sid}")
def get(sid: str, db: Session = Depends(get_db), claims: dict | None = Depends(optional_claims)):
    s = _own_session(db, sid, claims)
    return serialize.session(s, turns=claims.get("typ") == "officer" if claims else False)
