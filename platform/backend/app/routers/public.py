from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db, get_read_db
from ..models import Certificate, Pensioner, VerificationSession
from ..security import verify_media_sig
from ..services import certificates
from ..services.storage import get_storage

router = APIRouter(prefix="/public", tags=["public"])
media_router = APIRouter(tags=["media"])


@router.get("/stats")
def stats(db: Session = Depends(get_read_db)):
    served = db.execute(select(func.count()).select_from(Pensioner).where(Pensioner.enrolled_at.is_not(None))).scalar_one()
    issued = db.execute(select(func.count()).select_from(Certificate)).scalar_one()
    done = db.execute(select(VerificationSession.started_at, VerificationSession.completed_at)
                      .where(VerificationSession.completed_at.is_not(None)).limit(2000)).all()
    avg = sum((c - s).total_seconds() for s, c in done) / len(done) if done else 0
    districts = db.execute(select(func.count(func.distinct(Pensioner.district)))).scalar_one()
    return {"pensioners_served": served, "certificates_issued": issued, "avg_call_seconds": round(avg),
            "languages": ["hi", "ta", "te", "en", "kn", "ml", "mr", "bn"], "districts": districts}


@router.get("/certificates/{number}/verify")
def verify(number: str, sig: str | None = Query(None), db: Session = Depends(get_db)):
    return certificates.check(db, number, sig)


@router.get("/certificates/{number}/pdf")
def pdf(number: str, sig: str = Query(...), db: Session = Depends(get_db)):
    cert = db.execute(select(Certificate).where(Certificate.certificate_number == number)).scalar_one_or_none()
    # The signature acts as an unguessable capability: only holders of the QR/link can fetch the PDF.
    if not cert or cert.signature != sig:
        raise HTTPException(404, "Certificate not found")
    return Response(certificates.render_pdf(cert), media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="{number}.pdf"', "Cache-Control": "private, max-age=300"})


@router.get("/keys/certificate.pem", response_class=Response)
def pubkey():
    return Response(certificates.public_key_pem(), media_type="application/x-pem-file")


@media_router.get("/media/{key:path}")
def media(key: str, exp: int = Query(...), sig: str = Query(...)):
    if not verify_media_sig(key, exp, sig):
        raise HTTPException(403, "Link expired")
    try:
        data = get_storage().get(key)
    except FileNotFoundError:
        raise HTTPException(404, "Not found")
    ext = key.rsplit(".", 1)[-1]
    mt = {"webm": "audio/webm", "wav": "audio/wav", "ogg": "audio/ogg", "m4a": "audio/mp4", "mp3": "audio/mpeg"}.get(ext, "application/octet-stream")
    return Response(data, media_type=mt, headers={"Cache-Control": "private, max-age=600"})
