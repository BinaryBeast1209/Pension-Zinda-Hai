from __future__ import annotations

import re
import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import audit, serialize
from ..adapters.providers import get_sms
from ..config import get_settings
from ..db import get_db
from ..deps import client_ip, current_officer
from ..models import Officer, OtpCode, Pensioner
from ..security import create_token, hash_otp, verify_password
from ..services.cycle import now_utc
from ..verification.sms_texts import otp_text

router = APIRouter(prefix="/auth", tags=["auth"])


def normalise_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 10:
        digits = "91" + digits
    if len(digits) == 12 and digits.startswith("91") and digits[2] in "6789":
        return "+" + digits
    raise HTTPException(422, "Enter a valid Indian mobile number")


class LoginIn(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


@router.post("/officer/login")
def officer_login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    o = db.execute(select(Officer).where(func.lower(Officer.email) == body.email.strip().lower())).scalar_one_or_none()
    now = now_utc()
    if o and o.locked_until and (o.locked_until if o.locked_until.tzinfo else o.locked_until.replace(tzinfo=now.tzinfo)) > now:
        raise HTTPException(423, "Account temporarily locked after repeated failed attempts. Try again in 15 minutes.")
    if not o or not o.active or not verify_password(body.password, o.password_hash):
        if o:
            o.failed_logins += 1
            if o.failed_logins >= 5:
                o.locked_until = now + timedelta(minutes=15)
                o.failed_logins = 0
            audit.log(db, actor_type="officer", actor_id=o.id, actor_name=o.name, action="auth.login_failed",
                      resource_type="officer", resource_id=o.id, ip=client_ip(request))
            db.commit()
        raise HTTPException(401, "Incorrect email or password")
    o.failed_logins = 0
    o.locked_until = None
    token, ttl = create_token(o.id, "officer", {"role": o.role})
    audit.log(db, actor_type="pda" if o.role == "PDA_OFFICER" else "officer", actor_id=o.id, actor_name=o.name,
              action="auth.login", resource_type="officer", resource_id=o.id, ip=client_ip(request))
    db.commit()
    return {"access_token": token, "token_type": "bearer", "expires_in": ttl, "user": serialize.officer(o)}


@router.get("/me")
def me(o: Officer = Depends(current_officer)):
    return serialize.officer(o)


class OtpIn(BaseModel):
    phone: str = Field(max_length=20)


@router.post("/pensioner/otp")
def pensioner_otp(body: OtpIn, request: Request, db: Session = Depends(get_db)):
    s = get_settings()
    phone = normalise_phone(body.phone)
    recent = db.execute(select(func.count()).select_from(OtpCode).where(
        OtpCode.phone == phone, OtpCode.created_at > now_utc() - timedelta(minutes=15))).scalar_one()
    if recent >= 5:
        raise HTTPException(429, "Too many codes requested. Please wait 15 minutes.")
    known = db.execute(select(Pensioner).where((Pensioner.phone == phone) | (Pensioner.alt_phone == phone))).scalars().first()
    if not known:
        raise HTTPException(404, "This mobile number is not registered. Please check the number, or ask your pension office to register you.")
    sms = get_sms()
    code = f"{secrets.randbelow(10**6):06d}"
    if known:
        db.add(OtpCode(phone=phone, code_hash=hash_otp(phone, code), expires_at=now_utc() + timedelta(minutes=5)))
        sms.send(phone, "otp", {"otp": code, "text": otp_text(code, known.language)})
        audit.log(db, actor_type="pensioner", actor_id=known.id, action="auth.otp_sent", resource_type="pensioner",
                  resource_id=known.id, ip=client_ip(request))
    db.commit()
    # The code is only returned when there is no real SMS provider (dev with no keys).
    return {"sent": True, "dev_code": code if s.is_dev and sms.name == "console" else None}


class VerifyIn(BaseModel):
    phone: str = Field(max_length=20)
    code: str = Field(min_length=4, max_length=8)


@router.post("/pensioner/verify")
def pensioner_verify(body: VerifyIn, request: Request, db: Session = Depends(get_db)):
    phone = normalise_phone(body.phone)
    otp = db.execute(select(OtpCode).where(OtpCode.phone == phone, OtpCode.used.is_(False))
                     .order_by(OtpCode.id.desc()).limit(1)).scalar_one_or_none()
    now = now_utc()
    if not otp or (otp.expires_at if otp.expires_at.tzinfo else otp.expires_at.replace(tzinfo=now.tzinfo)) < now or otp.attempts >= 5:
        raise HTTPException(401, "Code expired. Please request a new one.")
    if otp.code_hash != hash_otp(phone, body.code.strip()):
        otp.attempts += 1
        db.commit()
        raise HTTPException(401, "That code is not correct")
    otp.used = True
    p = db.execute(select(Pensioner).where((Pensioner.phone == phone) | (Pensioner.alt_phone == phone))).scalars().first()
    if not p:
        raise HTTPException(401, "No pensioner is registered with this number")
    token, ttl = create_token(p.id, "pensioner")
    audit.log(db, actor_type="pensioner", actor_id=p.id, actor_name=p.full_name, action="auth.login",
              resource_type="pensioner", resource_id=p.id, ip=client_ip(request))
    db.commit()
    return {"access_token": token, "token_type": "bearer", "expires_in": ttl, "user": serialize.pensioner(p)}
