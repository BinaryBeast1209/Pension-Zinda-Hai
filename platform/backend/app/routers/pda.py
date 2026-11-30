"""Pension Disbursing Agency (bank) console.

A bank only ever sees pensioners whose pension it pays (matched on bank name), with masked
phone numbers, and can only *hold* a payment with a written reason — never delete or edit data.
"""
from __future__ import annotations

import csv
import io
import re
from urllib.parse import parse_qs, urlparse

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit, serialize
from ..db import get_db, get_read_db
from ..deps import client_ip, pda_officer
from ..models import Certificate, DisbursementRun, Officer, PdaHold, Pensioner
from ..services import certificates
from ..services.cycle import age_on, now_utc

router = APIRouter(prefix="/pda", tags=["disbursing agency"])


def _bank(o: Officer) -> str:
    # "State Bank of India – Chennai Main" → "State Bank of India"
    return re.split(r"\s[–-]\s", o.org)[0].strip()


def _rows(db: Session, bank: str) -> list[tuple[Pensioner, str | None, Certificate | None]]:
    ps = db.execute(select(Pensioner).where(Pensioner.bank_name == bank)).scalars().all()
    holds = {h.pensioner_id: h.reason for h in db.execute(select(PdaHold).where(PdaHold.active.is_(True))).scalars()}
    certs: dict[str, Certificate] = {}
    for c in db.execute(select(Certificate).join(Pensioner, Pensioner.id == Certificate.pensioner_id)
                        .where(Pensioner.bank_name == bank, Certificate.status == "valid")
                        .order_by(Certificate.issued_at)).scalars():
        certs[c.pensioner_id] = c
    return [(p, holds.get(p.id), certs.get(p.id)) for p in ps]


def _row(p: Pensioner, hold: str | None, cert: Certificate | None) -> dict:
    return {"id": p.id, "ppo_number": p.ppo_number, "full_name": p.full_name, "age": age_on(p.dob), "district": p.district,
            "monthly_amount": p.monthly_amount, "bank_account_last4": p.bank_account_last4,
            "certificate_number": cert.certificate_number if cert else None,
            "certificate_valid_until": serialize.iso(cert.valid_until) if cert else None,
            "life_status": serialize.life_status(p, hold), "hold_reason": hold}


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_read_db), o: Officer = Depends(pda_officer)):
    bank = _bank(o)
    rows = [_row(*r) for r in _rows(db, bank)]
    count = lambda s: sum(1 for r in rows if r["life_status"] == s)  # noqa: E731
    last = db.execute(select(DisbursementRun).where(DisbursementRun.bank == bank).order_by(DisbursementRun.created_at.desc())).scalars().first()
    return {"bank": bank, "pensioners": len(rows), "valid": count("valid"), "expiring_30d": count("expiring"),
            "missing": count("missing"), "on_hold": count("hold"),
            "monthly_outflow": sum(r["monthly_amount"] for r in rows if r["life_status"] in {"valid", "expiring"}),
            "last_run": serialize.run(last, {last.created_by: db.get(Officer, last.created_by)}) if last else None}


@router.get("/recent-verifications")
def recent_verifications(limit: int = Query(12, ge=1, le=50), db: Session = Depends(get_read_db), o: Officer = Depends(pda_officer)):
    """Live feed for the bank: life certificates just issued to its pensioners, and what that means for payment.

    A valid certificate puts the pensioner straight into the next disbursement run as "pay" — no manual step —
    unless the bank has an active hold on them.
    """
    bank = _bank(o)
    holds = {h.pensioner_id: h.reason for h in db.execute(select(PdaHold).where(PdaHold.active.is_(True))).scalars()}
    rows = db.execute(select(Certificate, Pensioner).join(Pensioner, Pensioner.id == Certificate.pensioner_id)
                      .where(Pensioner.bank_name == bank, Certificate.status == "valid")
                      .order_by(Certificate.issued_at.desc()).limit(limit)).all()
    items = []
    for c, p in rows:
        hold = holds.get(p.id)
        items.append({"certificate_number": c.certificate_number, "issued_at": serialize.iso(c.issued_at),
                      "valid_until": serialize.iso(c.valid_until), "method": c.method, "pensioner_id": p.id,
                      "full_name": p.full_name, "ppo_number": p.ppo_number, "district": p.district,
                      "monthly_amount": p.monthly_amount, "bank_account_last4": p.bank_account_last4,
                      "next_run": "withhold" if hold else "pay", "hold_reason": hold})
    return {"bank": bank, "items": items}


@router.get("/pensioners")
def pensioners(status: str | None = None, q: str | None = None, page: int = Query(1, ge=1), size: int = Query(25, ge=1, le=200),
               db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    rows = [_row(*r) for r in _rows(db, _bank(o))]
    if status:
        rows = [r for r in rows if r["life_status"] == status]
    if q:
        ql = q.strip().lower()
        rows = [r for r in rows if ql in r["full_name"].lower() or ql in r["ppo_number"].lower() or ql in (r["certificate_number"] or "").lower()]
    rows.sort(key=lambda r: ({"hold": 0, "missing": 1, "expiring": 2, "valid": 3, "deceased": 4}[r["life_status"]], r["full_name"]))
    return {"items": rows[(page - 1) * size: page * size], "total": len(rows), "page": page, "size": size}


class VerifyIn(BaseModel):
    certificate_number: str | None = Field(None, max_length=60)
    qr_payload: str | None = Field(None, max_length=1000)


@router.post("/verify")
def verify(body: VerifyIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    number, sig = body.certificate_number, None
    if body.qr_payload:
        u = urlparse(body.qr_payload.strip())
        m = re.search(r"(PZH-[A-Z]{2}-\d{4}-\d+)", u.path or body.qr_payload)
        number = m.group(1) if m else number
        sig = (parse_qs(u.query).get("sig") or [None])[0]
    if not number:
        raise HTTPException(422, "Enter a certificate number or scan its QR code")
    result = certificates.check(db, number.strip().upper(), sig)
    audit.log(db, actor_type="pda", actor_id=o.id, actor_name=o.name, action="certificate.checked", resource_type="certificate",
              resource_id=number, detail={"valid": result["valid"]}, ip=client_ip(request))
    db.commit()
    return result


def _pensioner_for_bank(db: Session, o: Officer, pid: str) -> Pensioner:
    p = db.get(Pensioner, pid)
    if not p or p.bank_name != _bank(o):
        raise HTTPException(404, "Pensioner not found")
    return p


class HoldIn(BaseModel):
    reason: str = Field(min_length=5, max_length=500)


@router.post("/pensioners/{pid}/hold")
def hold(pid: str, body: HoldIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    p = _pensioner_for_bank(db, o, pid)
    if db.execute(select(PdaHold).where(PdaHold.pensioner_id == pid, PdaHold.active.is_(True))).first():
        raise HTTPException(409, "Payment is already on hold")
    db.add(PdaHold(pensioner_id=pid, officer_id=o.id, reason=body.reason))
    audit.log(db, actor_type="pda", actor_id=o.id, actor_name=o.name, action="disbursement.hold", resource_type="pensioner",
              resource_id=pid, detail={"reason": body.reason}, ip=client_ip(request))
    db.commit()
    cert = db.execute(select(Certificate).where(Certificate.pensioner_id == pid, Certificate.status == "valid")).scalars().first()
    return _row(p, body.reason, cert)


class ReleaseIn(BaseModel):
    notes: str = Field(min_length=3, max_length=500)


@router.post("/pensioners/{pid}/release")
def release(pid: str, body: ReleaseIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    p = _pensioner_for_bank(db, o, pid)
    h = db.execute(select(PdaHold).where(PdaHold.pensioner_id == pid, PdaHold.active.is_(True))).scalars().first()
    if not h:
        raise HTTPException(409, "Payment is not on hold")
    h.active = False
    h.released_by = o.id
    h.released_at = now_utc()
    h.release_notes = body.notes
    audit.log(db, actor_type="pda", actor_id=o.id, actor_name=o.name, action="disbursement.release", resource_type="pensioner",
              resource_id=pid, detail={"notes": body.notes}, ip=client_ip(request))
    db.commit()
    cert = db.execute(select(Certificate).where(Certificate.pensioner_id == pid, Certificate.status == "valid")).scalars().first()
    return _row(p, None, cert)


@router.get("/runs")
def runs(db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    om = {x.id: x for x in db.execute(select(Officer).where(Officer.role == "PDA_OFFICER")).scalars()}
    return [serialize.run(r, om) for r in db.execute(select(DisbursementRun).where(DisbursementRun.bank == _bank(o))
                                                      .order_by(DisbursementRun.month.desc())).scalars()]


class RunIn(BaseModel):
    month: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")


@router.post("/runs", status_code=201)
def create_run(body: RunIn, request: Request, db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    bank = _bank(o)
    existing = db.execute(select(DisbursementRun).where(DisbursementRun.bank == bank, DisbursementRun.month == body.month)).scalar_one_or_none()
    if existing and existing.status == "approved":
        raise HTTPException(409, "This month's run is already approved")
    items = [_row(*r) for r in _rows(db, bank)]
    eligible = [i for i in items if i["life_status"] in {"valid", "expiring"}]
    ok = {i["id"] for i in eligible}
    payload = [{"pensioner_id": i["id"], "ppo": i["ppo_number"], "name": i["full_name"], "account_last4": i["bank_account_last4"],
                "amount": i["monthly_amount"] if i["id"] in ok else 0, "status": "pay" if i["id"] in ok else "withhold",
                "life_status": i["life_status"], "certificate": i["certificate_number"]} for i in items]
    if existing:
        db.delete(existing)
        db.flush()
    r = DisbursementRun(bank=bank, month=body.month, status="draft", eligible_count=len(eligible),
                        held_count=len(items) - len(eligible), total_amount=sum(i["monthly_amount"] for i in eligible),
                        items=payload, created_by=o.id)
    db.add(r)
    db.flush()
    audit.log(db, actor_type="pda", actor_id=o.id, actor_name=o.name, action="disbursement.run_created", resource_type="run",
              resource_id=r.id, detail={"month": body.month, "eligible": r.eligible_count, "total": r.total_amount}, ip=client_ip(request))
    db.commit()
    return serialize.run(r, {o.id: o})


@router.post("/runs/{rid}/approve")
def approve_run(rid: str, request: Request, db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    r = db.get(DisbursementRun, rid)
    if not r or r.bank != _bank(o):
        raise HTTPException(404, "Run not found")
    if r.status == "approved":
        raise HTTPException(409, "Already approved")
    r.status = "approved"
    r.approved_by = o.id
    audit.log(db, actor_type="pda", actor_id=o.id, actor_name=o.name, action="disbursement.run_approved", resource_type="run",
              resource_id=r.id, detail={"month": r.month, "total": r.total_amount}, ip=client_ip(request))
    db.commit()
    om = {x.id: x for x in db.execute(select(Officer).where(Officer.role == "PDA_OFFICER")).scalars()}
    return serialize.run(r, om)


@router.get("/runs/{rid}/export.csv")
def export(rid: str, db: Session = Depends(get_db), o: Officer = Depends(pda_officer)):
    r = db.get(DisbursementRun, rid)
    if not r or r.bank != _bank(o):
        raise HTTPException(404, "Run not found")
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["ppo_number", "name", "account_last4", "amount_inr", "action", "life_status", "certificate_number"])
    for i in r.items:
        w.writerow([i["ppo"], i["name"], i["account_last4"], i["amount"], i["status"], i["life_status"], i["certificate"] or ""])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="disbursement-{r.month}.csv"'})

