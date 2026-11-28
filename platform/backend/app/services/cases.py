"""Human review with maker–checker control.

- Anything that affects money (approve → certificate, reject → pension at risk) needs a second
  officer (L2+, different from the maker) to confirm.
- Callback / field visit need no checker: they don't change entitlement, they just schedule help.
"""
from __future__ import annotations

from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .. import audit
from ..config import get_settings
from ..events import bus
from ..models import CallJob, Officer, ReviewCase, VerificationSession
from . import certificates
from .cycle import now_utc

L2_PLUS = {"L2_OFFICER", "L3_MANAGER"}


def open_case(db: Session, session: VerificationSession, reasons: list[str], priority: str) -> ReviewCase:
    hours = get_settings().review_sla_hours
    case = ReviewCase(
        pensioner_id=session.pensioner_id,
        session_id=session.id,
        reason_codes=reasons,
        priority=priority,
        status="open",
        sla_due_at=(session.completed_at or now_utc()) + timedelta(hours=hours if priority != "high" else max(4, hours // 3)),
        decisions=[],
    )
    db.add(case)
    db.flush()
    audit.log(db, actor_type="system", action="case.opened", resource_type="case", resource_id=case.id,
              detail={"session": session.id, "reasons": reasons, "priority": priority})
    bus.publish("case.opened", {"case_id": case.id, "pensioner_id": session.pensioner_id, "priority": priority})
    return case


def claim(db: Session, case: ReviewCase, officer: Officer, ip: str | None) -> ReviewCase:
    if case.status not in {"open", "in_review"}:
        raise HTTPException(409, "Case is not claimable")
    if case.assigned_to and case.assigned_to != officer.id and case.status == "in_review":
        raise HTTPException(409, "Case is already being reviewed by another officer")
    case.assigned_to = officer.id
    case.status = "in_review"
    audit.log(db, actor_type="officer", actor_id=officer.id, actor_name=officer.name, action="case.claimed",
              resource_type="case", resource_id=case.id, ip=ip)
    return case


def _entry(officer: Officer, stage: str, decision: str, notes: str) -> dict:
    return {"officer_id": officer.id, "officer_name": officer.name, "stage": stage, "decision": decision,
            "notes": notes, "at": now_utc().isoformat()}


def maker_decision(db: Session, case: ReviewCase, officer: Officer, decision: str, notes: str, ip: str | None) -> ReviewCase:
    if case.status not in {"open", "in_review"}:
        raise HTTPException(409, "Case is not awaiting a decision")
    if not notes or len(notes.strip()) < 5:
        raise HTTPException(422, "Please write a short note explaining the decision")
    if decision in {"approved", "rejected"} and officer.role not in L2_PLUS:
        raise HTTPException(403, "Approve/reject requires an L2 officer or above")
    case.decisions = [*case.decisions, _entry(officer, "maker", decision, notes)]
    case.maker_id = officer.id
    case.assigned_to = officer.id
    pensioner = case.pensioner
    if decision in {"approved", "rejected"}:
        case.status = "awaiting_checker"
        case.resolution = decision
    else:
        case.status = "resolved"
        case.resolution = decision
        pensioner.status = "attention"
        db.add(CallJob(pensioner_id=pensioner.id, reason="callback" if decision == "callback" else "field_visit",
                       scheduled_for=now_utc() + timedelta(hours=2), status="scheduled"))
    audit.log(db, actor_type="officer", actor_id=officer.id, actor_name=officer.name, action=f"case.maker.{decision}",
              resource_type="case", resource_id=case.id, detail={"notes": notes}, ip=ip)
    return case


def checker_decision(db: Session, case: ReviewCase, officer: Officer, confirm: bool, notes: str, ip: str | None) -> ReviewCase:
    if case.status != "awaiting_checker":
        raise HTTPException(409, "Case is not awaiting a checker")
    if officer.role not in L2_PLUS:
        raise HTTPException(403, "Checker must be an L2 officer or above")
    if officer.id == case.maker_id:
        raise HTTPException(403, "The checker must be a different officer from the maker")
    case.decisions = [*case.decisions, _entry(officer, "checker", "confirm" if confirm else "overturn", notes or "")]
    pensioner = case.pensioner
    if confirm:
        case.status = "resolved"
        if case.resolution == "approved":
            certificates.issue(db, pensioner, method="voice_reviewed", session=case.session,
                               approved_by=[case.maker_id or "", officer.id])
            case.session.decision = "verified"
        else:
            pensioner.status = "attention"
            db.add(CallJob(pensioner_id=pensioner.id, reason="field_visit", scheduled_for=now_utc() + timedelta(days=1)))
    else:
        case.status = "open"
        case.resolution = None
        case.assigned_to = None
        case.maker_id = None
    audit.log(db, actor_type="officer", actor_id=officer.id, actor_name=officer.name,
              action="case.checker.confirm" if confirm else "case.checker.overturn",
              resource_type="case", resource_id=case.id, detail={"notes": notes}, ip=ip)
    return case
