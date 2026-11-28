"""Database models.

Design notes
- IDs are UUID strings (portable across SQLite / PostgreSQL).
- Voice embeddings are stored as JSON float arrays. On PostgreSQL this can be moved to a
  pgvector column without changing the service layer (see docs/ARCHITECTURE.md).
- Audio is never stored in the database: only encrypted object-store keys.
- audit_logs is append-only and hash-chained (see app/audit.py).
"""
from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Officer(TimestampMixin, Base):
    __tablename__ = "officers"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(300))
    role: Mapped[str] = mapped_column(String(20))  # L1_OPERATOR | L2_OFFICER | L3_MANAGER | PDA_OFFICER
    org: Mapped[str] = mapped_column(String(200))
    district: Mapped[str | None] = mapped_column(String(80), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    failed_logins: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Pensioner(TimestampMixin, Base):
    __tablename__ = "pensioners"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    ppo_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(160), index=True)
    full_name_native: Mapped[str | None] = mapped_column(String(160), nullable=True)
    dob: Mapped[date] = mapped_column(Date)
    gender: Mapped[str] = mapped_column(String(1))
    phone: Mapped[str] = mapped_column(String(20), index=True)
    alt_phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    language: Mapped[str] = mapped_column(String(4), default="hi")
    address: Mapped[str] = mapped_column(Text, default="")
    district: Mapped[str] = mapped_column(String(80), index=True)
    state: Mapped[str] = mapped_column(String(80))
    pension_type: Mapped[str] = mapped_column(String(20), default="service")
    monthly_amount: Mapped[int] = mapped_column(Integer, default=0)
    bank_name: Mapped[str] = mapped_column(String(120), index=True)
    bank_branch: Mapped[str] = mapped_column(String(120), default="")
    bank_account_last4: Mapped[str] = mapped_column(String(4))
    aadhaar_last4: Mapped[str | None] = mapped_column(String(4), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="registered", index=True)
    consent_recorded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    consent_method: Mapped[str | None] = mapped_column(String(30), nullable=True)
    consent_officer_id: Mapped[str | None] = mapped_column(ForeignKey("officers.id"), nullable=True)
    enrolled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    enrolled_by: Mapped[str | None] = mapped_column(ForeignKey("officers.id"), nullable=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    certificate_valid_until: Mapped[date | None] = mapped_column(Date, nullable=True)
    kba: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # optional {question_key: normalized_answer}
    deceased_reported_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    voiceprints: Mapped[list[Voiceprint]] = relationship(back_populates="pensioner", order_by="Voiceprint.created_at")


class Voiceprint(TimestampMixin, Base):
    __tablename__ = "voiceprints"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    kind: Mapped[str] = mapped_column(String(20))  # enrollment | adapted
    engine: Mapped[str] = mapped_column(String(30))
    embedding: Mapped[list] = mapped_column(JSON)
    quality_score: Mapped[float] = mapped_column(Float)
    samples: Mapped[int] = mapped_column(Integer)
    channel: Mapped[str] = mapped_column(String(10))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    reference_audio_key: Mapped[str | None] = mapped_column(String(300), nullable=True)

    pensioner: Mapped[Pensioner] = relationship(back_populates="voiceprints")


class Enrollment(TimestampMixin, Base):
    __tablename__ = "enrollments"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    officer_id: Mapped[str] = mapped_column(ForeignKey("officers.id"))
    channel: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20), default="open")  # open | completed | abandoned
    prompts: Mapped[list] = mapped_column(JSON)


class EnrollmentSample(TimestampMixin, Base):
    __tablename__ = "enrollment_samples"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    enrollment_id: Mapped[str] = mapped_column(ForeignKey("enrollments.id"), index=True)
    prompt_id: Mapped[str] = mapped_column(String(40))
    audio_key: Mapped[str] = mapped_column(String(300))
    quality: Mapped[dict] = mapped_column(JSON)
    embedding: Mapped[list | None] = mapped_column(JSON, nullable=True)


class VerificationSession(Base):
    __tablename__ = "verification_sessions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    cycle: Mapped[str] = mapped_column(String(10), index=True)
    channel: Mapped[str] = mapped_column(String(20))
    direction: Mapped[str] = mapped_column(String(10), default="outbound")
    language: Mapped[str] = mapped_column(String(4))
    provider_call_id: Mapped[str | None] = mapped_column(String(80), unique=True, nullable=True)
    from_number: Mapped[str | None] = mapped_column(String(20), nullable=True)
    initiated_by: Mapped[str | None] = mapped_column(String(36), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="in_progress")
    step: Mapped[str] = mapped_column(String(30), default="greet")
    challenge: Mapped[str | None] = mapped_column(String(20), nullable=True)
    in_call_retries: Mapped[int] = mapped_column(Integer, default=0)
    attempt: Mapped[int] = mapped_column(Integer, default=1)
    decision: Mapped[str | None] = mapped_column(String(10), nullable=True, index=True)
    reason_codes: Mapped[list] = mapped_column(JSON, default=list)
    scores: Mapped[dict] = mapped_column(JSON, default=dict)
    turns: Mapped[list] = mapped_column(JSON, default=list)
    speech_audio_keys: Mapped[list] = mapped_column(JSON, default=list)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    pensioner: Mapped[Pensioner] = relationship()


class ReviewCase(TimestampMixin, Base):
    __tablename__ = "review_cases"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("verification_sessions.id"), unique=True)
    reason_codes: Mapped[list] = mapped_column(JSON, default=list)
    priority: Mapped[str] = mapped_column(String(10), default="normal")
    status: Mapped[str] = mapped_column(String(20), default="open", index=True)
    resolution: Mapped[str | None] = mapped_column(String(20), nullable=True)
    assigned_to: Mapped[str | None] = mapped_column(ForeignKey("officers.id"), nullable=True)
    maker_id: Mapped[str | None] = mapped_column(ForeignKey("officers.id"), nullable=True)
    sla_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    decisions: Mapped[list] = mapped_column(JSON, default=list)

    pensioner: Mapped[Pensioner] = relationship()
    session: Mapped[VerificationSession] = relationship()


class Certificate(Base):
    __tablename__ = "certificates"
    __table_args__ = (Index("ix_cert_pensioner_cycle", "pensioner_id", "cycle"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    certificate_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    session_id: Mapped[str | None] = mapped_column(ForeignKey("verification_sessions.id"), nullable=True)
    cycle: Mapped[str] = mapped_column(String(10))
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    valid_until: Mapped[date] = mapped_column(Date)
    method: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(10), default="valid")
    payload: Mapped[dict] = mapped_column(JSON)
    signature: Mapped[str] = mapped_column(String(200))
    approved_by: Mapped[list] = mapped_column(JSON, default=list)
    revoked_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    pensioner: Mapped[Pensioner] = relationship()


class Campaign(TimestampMixin, Base):
    __tablename__ = "campaigns"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(160))
    cycle: Mapped[str] = mapped_column(String(10))
    window_start: Mapped[date] = mapped_column(Date)
    window_end: Mapped[date] = mapped_column(Date)
    district: Mapped[str | None] = mapped_column(String(80), nullable=True)
    language: Mapped[str | None] = mapped_column(String(4), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="draft")
    stats: Mapped[dict] = mapped_column(JSON, default=dict)
    created_by: Mapped[str] = mapped_column(ForeignKey("officers.id"))


class CallJob(TimestampMixin, Base):
    """An outbound call the dialer should place (campaign, callback or pensioner request)."""

    __tablename__ = "call_jobs"
    __table_args__ = (Index("ix_call_jobs_due", "status", "scheduled_for"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    campaign_id: Mapped[str | None] = mapped_column(ForeignKey("campaigns.id"), nullable=True)
    reason: Mapped[str] = mapped_column(String(30))  # campaign | retry | callback | requested
    scheduled_for: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), default="scheduled")  # scheduled | dialing | completed | failed | cancelled
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    provider_call_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)


class PassiveSignal(Base):
    """Evidence of life from other systems (bank activity, Aadhaar auth, hospital visit...)."""

    __tablename__ = "passive_signals"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    source: Mapped[str] = mapped_column(String(40))
    detail: Mapped[str] = mapped_column(String(300))
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class PdaHold(TimestampMixin, Base):
    __tablename__ = "pda_holds"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    pensioner_id: Mapped[str] = mapped_column(ForeignKey("pensioners.id"), index=True)
    officer_id: Mapped[str] = mapped_column(ForeignKey("officers.id"))
    reason: Mapped[str] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    released_by: Mapped[str | None] = mapped_column(ForeignKey("officers.id"), nullable=True)
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    release_notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class DisbursementRun(TimestampMixin, Base):
    __tablename__ = "disbursement_runs"
    __table_args__ = (UniqueConstraint("bank", "month", name="uq_run_bank_month"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    bank: Mapped[str] = mapped_column(String(120))
    month: Mapped[str] = mapped_column(String(7))
    status: Mapped[str] = mapped_column(String(10), default="draft")
    eligible_count: Mapped[int] = mapped_column(Integer)
    held_count: Mapped[int] = mapped_column(Integer)
    total_amount: Mapped[int] = mapped_column(Integer)
    items: Mapped[list] = mapped_column(JSON)
    created_by: Mapped[str] = mapped_column(ForeignKey("officers.id"))
    approved_by: Mapped[str | None] = mapped_column(ForeignKey("officers.id"), nullable=True)


class OtpCode(TimestampMixin, Base):
    __tablename__ = "otp_codes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    phone: Mapped[str] = mapped_column(String(20), index=True)
    code_hash: Mapped[str] = mapped_column(String(128))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    used: Mapped[bool] = mapped_column(Boolean, default=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    actor_type: Mapped[str] = mapped_column(String(12))
    actor_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    actor_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    action: Mapped[str] = mapped_column(String(60), index=True)
    resource_type: Mapped[str] = mapped_column(String(40))
    resource_id: Mapped[str | None] = mapped_column(String(60), nullable=True)
    detail: Mapped[dict] = mapped_column(JSON, default=dict)
    ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64), unique=True)
