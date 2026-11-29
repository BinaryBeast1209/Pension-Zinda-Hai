"""Digitally signed life certificates (Ed25519) + PDF rendering.

The QR code on every PDF encodes a verify URL containing the certificate number and its
signature. Anyone (bank, pensioner, auditor) can check authenticity offline with the public
key, and online against the live status (revocations).
"""
from __future__ import annotations

import base64
import hashlib
import io
import json
import secrets
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Certificate, Pensioner, VerificationSession
from .cycle import cycle_for, today_ist, valid_until_for


# ------------------------------------------------------------------------------ keys

@lru_cache
def _private_key() -> Ed25519PrivateKey:
    s = get_settings()
    pem: bytes
    if s.certificate_signing_key:
        v = s.certificate_signing_key
        pem = Path(v).read_bytes() if not v.strip().startswith("-----") else v.encode()
    else:
        path = s.data_dir / "certificate_signing_key.pem"
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            k = Ed25519PrivateKey.generate()
            path.write_bytes(k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
        pem = path.read_bytes()
    key = serialization.load_pem_private_key(pem, password=None)
    if not isinstance(key, Ed25519PrivateKey):
        raise RuntimeError("CERTIFICATE_SIGNING_KEY must be an Ed25519 key")
    return key


def public_key() -> Ed25519PublicKey:
    return _private_key().public_key()


def public_key_pem() -> str:
    return public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo).decode()


def key_fingerprint() -> str:
    raw = public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    return hashlib.sha256(raw).hexdigest()[:16]


def _b64u(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def _unb64u(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def canonical(payload: dict) -> bytes:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def sign(payload: dict) -> str:
    return _b64u(_private_key().sign(canonical(payload)))


def verify_signature(payload: dict, signature: str) -> bool:
    try:
        public_key().verify(_unb64u(signature), canonical(payload))
        return True
    except (InvalidSignature, ValueError):
        return False


# ------------------------------------------------------------------------------ masking

def mask_name(name: str) -> str:
    return " ".join(p[0] + "•" * max(1, len(p) - 1) for p in name.split())


def mask_ppo(ppo: str) -> str:
    return ppo[:3] + "•" * max(0, len(ppo) - 7) + ppo[-4:] if len(ppo) > 7 else "•" * len(ppo)


def verify_url(cert: Certificate) -> str:
    return f"{get_settings().citizen_portal_url}/verify/{cert.certificate_number}?sig={cert.signature}"


# ------------------------------------------------------------------------------ issuing

def _next_number(db: Session, year: int) -> str:
    s = get_settings()
    prefix = f"PZH-{s.state_code}-{year}-"
    n = db.execute(select(func.count()).select_from(Certificate).where(Certificate.certificate_number.like(prefix + "%"))).scalar_one()
    return f"{prefix}{n + 1:06d}"


def issue(db: Session, pensioner: Pensioner, *, method: str, session: VerificationSession | None = None,
          approved_by: list[str] | None = None, issued_at: datetime | None = None, cycle: str | None = None) -> Certificate:
    """Issue (or return the existing) valid certificate for the pensioner's current cycle."""
    cycle = cycle or cycle_for()
    existing = db.execute(
        select(Certificate).where(Certificate.pensioner_id == pensioner.id, Certificate.cycle == cycle, Certificate.status == "valid")
    ).scalar_one_or_none()
    if existing:
        return existing
    issued_at = issued_at or datetime.now(timezone.utc)
    valid_until = valid_until_for(cycle)
    from sqlalchemy.exc import IntegrityError

    for attempt in range(5):
        number = _next_number(db, int(cycle[:4]))
        if attempt:
            number = f"{number[:-6]}{int(number[-6:]) + attempt:06d}"
        if not db.execute(select(Certificate.id).where(Certificate.certificate_number == number)).first():
            break
    payload = {
        "v": 1,
        "n": number,
        "ppo": pensioner.ppo_number,
        "name": pensioner.full_name,
        "dob": pensioner.dob.isoformat(),
        "cycle": cycle,
        "issued": issued_at.astimezone(timezone.utc).isoformat(timespec="seconds"),
        "valid_until": valid_until.isoformat(),
        "method": method,
        "issuer": get_settings().issuer_name,
        "kid": key_fingerprint(),
    }
    cert = Certificate(
        certificate_number=number,
        pensioner_id=pensioner.id,
        session_id=session.id if session else None,
        cycle=cycle,
        issued_at=issued_at,
        valid_until=valid_until,
        method=method,
        status="valid",
        payload=payload,
        signature=sign(payload),
        approved_by=approved_by or [],
    )
    try:
        with db.begin_nested():  # savepoint: a concurrent issuer taking the same number won't poison the transaction
            db.add(cert)
    except IntegrityError:
        cert.certificate_number = f"{number}-{secrets.token_hex(2).upper()}"
        cert.payload = {**payload, "n": cert.certificate_number}
        cert.signature = sign(cert.payload)
        db.add(cert)
    pensioner.status = "verified"
    pensioner.last_verified_at = issued_at
    pensioner.certificate_valid_until = valid_until
    db.flush()
    return cert


def check(db: Session, number: str, sig: str | None) -> dict:
    cert = db.execute(select(Certificate).where(Certificate.certificate_number == number)).scalar_one_or_none()
    if not cert:
        return {"valid": False, "reason": "Certificate not found", "certificate_number": number, "signature_valid": False}
    sig_ok = verify_signature(cert.payload, cert.signature)
    provided_ok = sig is None or sig == cert.signature
    today = today_ist()  # same rule as serialize.certificate
    status = cert.status if not (cert.status == "valid" and cert.valid_until < today) else "expired"
    valid = sig_ok and provided_ok and status == "valid"
    reason = None
    if not sig_ok or not provided_ok:
        reason = "Signature does not match — this document may have been altered"
    elif status == "revoked":
        reason = f"Revoked: {cert.revoked_reason or 'by issuing authority'}"
    elif status == "expired":
        reason = "Certificate has expired"
    return {
        "valid": valid,
        "reason": reason,
        "certificate_number": number,
        "name_masked": mask_name(cert.payload["name"]),
        "ppo_masked": mask_ppo(cert.payload["ppo"]),
        "issued_at": (cert.issued_at if cert.issued_at.tzinfo else cert.issued_at.replace(tzinfo=timezone.utc)).isoformat(),
        "valid_until": cert.valid_until.isoformat(),
        "status": status,
        "issuer": cert.payload.get("issuer"),
        "signature_valid": sig_ok and provided_ok,
    }


# ------------------------------------------------------------------------------ PDF

METHOD_LABEL = {
    "voice_auto": "Voice biometric + liveness (automatic)",
    "voice_reviewed": "Voice biometric, reviewed by two officers",
    "assisted": "Officer-assisted voice verification",
    "manual": "In-person verification",
}


def render_pdf(cert: Certificate) -> bytes:
    """Render the formal A4 life certificate (layout lives in services/certificate_pdf.py)."""
    from datetime import date as _date, timedelta
    from sqlalchemy.orm import object_session

    from ..models import Officer
    from . import certificate_pdf

    p = cert.payload
    pen = cert.pensioner
    ist = timezone(timedelta(hours=5, minutes=30))
    issued = datetime.fromisoformat(p["issued"]).astimezone(ist)
    dob = _date.fromisoformat(p["dob"])
    today = today_ist()
    age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    gender = getattr(pen, "gender", None)

    reviewed = "Not required (auto-verified)" if p.get("method") == "voice_auto" else "Pension officer"
    ids = cert.approved_by or []
    sess = object_session(cert)
    if ids and sess is not None:
        names = [n for (n,) in sess.execute(select(Officer.name).where(Officer.id.in_(ids))).all()]
        if names:
            reviewed = " (maker) / ".join(names[:2]) + (" (checker)" if len(names) > 1 else "")

    status = cert.status
    if status == "valid" and cert.valid_until < today:
        status = "expired"

    phone_digits = "".join(ch for ch in (getattr(pen, "phone", "") or "") if ch.isdigit())
    data = {
        "number": cert.certificate_number,
        "authority": "Pilot issuing authority • Pension Zinda Hai demonstration",
        "issued_date": issued.strftime("%d %b %Y"),
        "salutation": {"M": "Shri", "F": "Smt."}.get(gender, "Shri/Smt."),
        "name": p["name"],
        "ppo": p["ppo"],
        "pension_type": {"service": "Service pension", "family": "Family pension", "old_age": "Old-age pension",
                         "disability": "Disability pension"}.get(getattr(pen, "pension_type", ""), "Pension"),
        "bank": ", ".join(x for x in [getattr(pen, "bank_name", ""), getattr(pen, "bank_branch", "")] if x) or "—",
        "verified_on": issued.strftime("%d %B %Y, %H:%M IST"),
        "cycle": p["cycle"],
        "valid_until": _date.fromisoformat(p["valid_until"]).strftime("%d %B %Y"),
        "dob": f"{dob.strftime('%d %b %Y')} ({age} years)",
        "gender": {"M": "Male", "F": "Female", "O": "Other"}.get(gender, "—"),
        "sanctioning": f"Pension Department, {getattr(pen, 'district', '')}, {getattr(pen, 'state', '')}".strip(", "),
        "account": "XXXXXXXX" + (getattr(pen, "bank_account_last4", "") or "****"),
        "mobile": f"+91 XXXXXX{phone_digits[-4:]}" if len(phone_digits) >= 4 else "—",
        "aadhaar": f"XXXX XXXX {pen.aadhaar_last4}" if getattr(pen, "aadhaar_last4", None) else "Not linked",
        "method": METHOD_LABEL.get(p["method"], p["method"]),
        "reviewed_by": reviewed,
        "session_ref": f"VS-{cert.session_id[:8].upper()}" if cert.session_id else "—",
        "shared": f"{getattr(pen, 'bank_name', 'Bank')} • {issued.strftime('%d %b %Y')}",
        "status": status.upper(),
        "verify_url": verify_url(cert),
        "signed_at": issued.strftime("%Y.%m.%d %H:%M:%S IST"),
        "kid": p.get("kid", ""),
    }
    return certificate_pdf.render(data)
