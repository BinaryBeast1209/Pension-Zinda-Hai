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
    from reportlab.graphics import renderPDF
    from reportlab.graphics.barcode.qr import QrCodeWidget
    from reportlab.graphics.shapes import Drawing
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas

    p = cert.payload
    W, H = A4
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setTitle(f"Life Certificate {cert.certificate_number}")
    c.setAuthor(p.get("issuer", "Pension Zinda Hai"))

    saffron, green, ink, muted = colors.HexColor("#EA580C"), colors.HexColor("#15803D"), colors.HexColor("#1C1917"), colors.HexColor("#78716C")
    # Top band
    c.setFillColor(saffron)
    c.rect(0, H - 8 * mm, W, 8 * mm, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.rect(0, H - 10 * mm, W, 2 * mm, fill=1, stroke=0)
    c.setFillColor(green)
    c.rect(0, H - 12 * mm, W, 2 * mm, fill=1, stroke=0)

    # Border
    c.setStrokeColor(colors.HexColor("#E7E5E4"))
    c.setLineWidth(1)
    c.roundRect(12 * mm, 14 * mm, W - 24 * mm, H - 34 * mm, 6 * mm, stroke=1, fill=0)

    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 11)
    c.drawCentredString(W / 2, H - 28 * mm, p.get("issuer", "").upper())
    c.setFont("Helvetica-Bold", 26)
    c.drawCentredString(W / 2, H - 42 * mm, "LIFE CERTIFICATE")
    c.setFont("Helvetica", 12)
    c.setFillColor(muted)
    c.drawCentredString(W / 2, H - 50 * mm, "Jeevan Pramaan Patra  •  Voice-verified digital certificate")

    c.setFillColor(ink)
    c.setFont("Helvetica", 12)
    text = c.beginText(25 * mm, H - 68 * mm)
    text.setLeading(18)
    text.textLine("This is to certify that the pensioner named below was verified as alive")
    text.textLine(f"on {datetime.fromisoformat(p['issued']).strftime('%d %B %Y')} for the life-certificate cycle {p['cycle']}.")
    c.drawText(text)

    rows = [
        ("Certificate No.", p["n"]),
        ("Pensioner", p["name"]),
        ("PPO Number", p["ppo"]),
        ("Date of Birth", datetime.fromisoformat(p["dob"]).strftime("%d %b %Y")),
        ("Verification method", METHOD_LABEL.get(p["method"], p["method"])),
        ("Issued (UTC)", p["issued"].replace("T", " ").replace("+00:00", "")),
        ("Valid until", datetime.fromisoformat(p["valid_until"]).strftime("%d %B %Y")),
    ]
    y = H - 92 * mm
    for k, v in rows:
        c.setFillColor(colors.HexColor("#FAFAF9"))
        c.rect(25 * mm, y - 3 * mm, W - 50 * mm, 9 * mm, fill=1, stroke=0)
        c.setFillColor(muted)
        c.setFont("Helvetica", 10)
        c.drawString(28 * mm, y, k)
        c.setFillColor(ink)
        c.setFont("Helvetica-Bold", 11)
        c.drawString(75 * mm, y, str(v)[:70])
        y -= 11 * mm

    # QR
    url = verify_url(cert)
    qr = QrCodeWidget(url)
    b = qr.getBounds()
    size = 42 * mm
    d = Drawing(size, size, transform=[size / (b[2] - b[0]), 0, 0, size / (b[3] - b[1]), 0, 0])
    d.add(qr)
    renderPDF.draw(d, c, 25 * mm, 40 * mm)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(72 * mm, 76 * mm, "Verify this certificate")
    c.setFont("Helvetica", 9.5)
    c.setFillColor(muted)
    lines = [
        "Scan the QR code, or open the link below, to check authenticity",
        "and current status (certificates can be revoked by the issuer).",
        "",
        "Digitally signed (Ed25519). Key ID: " + p.get("kid", ""),
        "Signature: " + cert.signature[:44] + "…",
    ]
    yy = 69 * mm
    for ln in lines:
        c.drawString(72 * mm, yy, ln)
        yy -= 5 * mm
    c.setFont("Courier", 7)
    width = 62
    for i, part in enumerate([url[j:j + width] for j in range(0, min(len(url), width * 3), width)]):
        c.drawString(72 * mm, (46 - i * 3.5) * mm, part)

    c.setFont("Helvetica-Oblique", 8.5)
    c.drawCentredString(W / 2, 20 * mm, "Computer-generated certificate. No physical signature is required. Pilot deployment.")
    c.showPage()
    c.save()
    return buf.getvalue()
