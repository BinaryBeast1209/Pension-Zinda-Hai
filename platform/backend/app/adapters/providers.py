"""External integrations, each behind a small interface with a working mock.

Swap a provider by setting its *_PROVIDER env var. Business logic only ever talks to the
functions returned by get_*().

| Interface        | Mock (default)          | Real provider (pilot)                          |
|------------------|-------------------------|------------------------------------------------|
| Telephony        | SimulatorTelephony      | ExotelTelephony (Indian numbers, TRAI compliant)|
| SMS              | ConsoleSMS              | Msg91SMS (DLT-registered templates)            |
| Identity         | MockIdentity            | Aadhaar OTP via a licensed AUA/KUA             |
| Death registry   | MockDeathRegistry       | State CRS (Civil Registration System) feed      |
| Passive signals  | DbPassiveSignals        | Bank activity / Aadhaar auth / hospital feeds  |
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from typing import Protocol

from ..config import get_settings

log = logging.getLogger("pzh.adapters")


# ------------------------------------------------------------------------------ telephony

@dataclass
class CallResult:
    provider_call_id: str | None
    status: str  # queued | failed | simulated
    error: str | None = None


class Telephony(Protocol):
    name: str

    def place_call(self, to: str, session_ref: str) -> CallResult: ...


class SimulatorTelephony:
    """No real calls. Verification runs through the web call simulator / assisted console."""

    name = "simulator"

    def place_call(self, to: str, session_ref: str) -> CallResult:
        log.info("[simulator] would call %s for %s", to, session_ref)
        return CallResult(None, "simulated")


class ExotelTelephony:  # pragma: no cover - needs credentials
    """Outbound call via Exotel 'Connect to flow' API.

    The flow (configured in Exotel App Bazaar) should contain a Voicebot/Stream applet pointing at
    wss://<api>/api/v1/telephony/exotel/stream and Passthru applets for status callbacks at
    /api/v1/telephony/exotel/status. See docs/INTEGRATIONS.md.
    """

    name = "exotel"

    def __init__(self) -> None:
        s = get_settings()
        missing = [k for k, v in {"EXOTEL_SID": s.exotel_sid, "EXOTEL_API_KEY": s.exotel_api_key,
                                  "EXOTEL_API_TOKEN": s.exotel_api_token, "EXOTEL_CALLER_ID": s.exotel_caller_id,
                                  "EXOTEL_FLOW_ID": s.exotel_flow_id}.items() if not v]
        if missing:
            raise RuntimeError(f"Exotel not configured: {', '.join(missing)}")
        self.s = s

    def place_call(self, to: str, session_ref: str) -> CallResult:
        import httpx

        s = self.s
        url = f"https://{s.exotel_api_key}:{s.exotel_api_token}@{s.exotel_subdomain}/v1/Accounts/{s.exotel_sid}/Calls/connect.json"
        data = {
            "From": to,
            "CallerId": s.exotel_caller_id,
            "Url": f"http://my.exotel.com/{s.exotel_sid}/exoml/start_voice/{s.exotel_flow_id}",
            "CustomField": session_ref,
            "StatusCallback": f"{s.api_public_url}/api/v1/telephony/exotel/status",
            "TimeLimit": "300",
        }
        try:
            r = httpx.post(url, data=data, timeout=15)
            r.raise_for_status()
            return CallResult(r.json()["Call"]["Sid"], "queued")
        except Exception as exc:
            return CallResult(None, "failed", str(exc)[:300])


class TwilioTelephony:  # pragma: no cover - needs credentials
    """Outbound call via Twilio Programmable Voice + Media Streams."""

    name = "twilio"

    def __init__(self) -> None:
        s = get_settings()
        missing = [k for k, v in {"TWILIO_ACCOUNT_SID": s.twilio_account_sid, "TWILIO_AUTH_TOKEN": s.twilio_auth_token,
                                  "TWILIO_PHONE_NUMBER": s.twilio_phone_number}.items() if not v]
        if missing:
            raise RuntimeError(f"Twilio not configured: {', '.join(missing)}")
        self.s = s

    def place_call(self, to: str, session_ref: str) -> CallResult:
        import httpx

        s = self.s
        url = f"https://api.twilio.com/2010-04-01/Accounts/{s.twilio_account_sid}/Calls.json"
        data = {
            "To": to,
            "From": s.twilio_phone_number,
            # gather = turn-by-turn TwiML (trial-friendly); stream = Media Streams WebSocket
            "Url": (f"{s.api_public_url.rstrip('/')}/api/v1/telephony/twilio/voice?job={session_ref}" if s.twilio_mode == "gather"
                    else f"{s.api_public_url.rstrip('/')}/api/v1/telephony/twilio/twiml?session_ref={session_ref}"),
            "StatusCallback": f"{s.api_public_url.rstrip('/')}/api/v1/telephony/twilio/call-status?job={session_ref}",
            "StatusCallbackEvent": ["completed"],
            "Timeout": "30",
        }
        try:
            auth = (s.twilio_account_sid or "", s.twilio_auth_token or "")
            r = httpx.post(url, data=data, auth=auth, timeout=15)
            if r.status_code >= 300 and "trial" in r.text.lower() and "parameter" in r.text.lower():
                # New Twilio trial accounts only accept the basic call parameters; retry without the status callback.
                basic = {k: data[k] for k in ("To", "From", "Url")}
                r = httpx.post(url, data=basic, auth=auth, timeout=15)
            if r.status_code >= 300:
                # Twilio explains trial limits here, e.g. "The number ... is unverified"
                return CallResult(None, "failed", (r.json().get("message") if "json" in r.headers.get("content-type", "") else r.text)[:300])
            return CallResult(r.json()["sid"], "queued")
        except Exception as exc:
            return CallResult(None, "failed", str(exc)[:300])


def twilio_configured() -> bool:
    s = get_settings()
    return bool(s.twilio_account_sid and s.twilio_auth_token and s.twilio_phone_number)


@lru_cache
def get_telephony() -> Telephony:
    prov = get_settings().telephony_provider
    if prov == "auto":
        prov = "twilio" if twilio_configured() else "simulator"
    if prov == "twilio":
        return TwilioTelephony()
    if prov == "exotel":
        return ExotelTelephony()
    return SimulatorTelephony()


# ------------------------------------------------------------------------------------ SMS

class SMS(Protocol):
    name: str

    def send(self, to: str, template: str, variables: dict[str, str]) -> bool: ...


class ConsoleSMS:
    name = "console"

    def send(self, to: str, template: str, variables: dict[str, str]) -> bool:
        log.info("[sms] to=%s template=%s vars=%s", to, template, variables)
        return True


class Msg91SMS:  # pragma: no cover - needs credentials
    name = "msg91"

    def send(self, to: str, template: str, variables: dict[str, str]) -> bool:
        import httpx

        s = get_settings()
        template_id = {"otp": s.msg91_template_otp}.get(template)
        if not (s.msg91_auth_key and template_id):
            log.error("MSG91 not configured for template %s", template)
            return False
        r = httpx.post(
            "https://control.msg91.com/api/v5/flow",
            headers={"authkey": s.msg91_auth_key, "content-type": "application/json"},
            json={"template_id": template_id, "short_url": "0", "recipients": [{"mobiles": to.lstrip("+"), **variables}]},
            timeout=10,
        )
        return r.status_code < 300


class TwilioSMS:  # pragma: no cover - needs credentials
    name = "twilio"

    def send(self, to: str, template: str, variables: dict[str, str]) -> bool:
        import httpx

        s = get_settings()
        if not (s.twilio_account_sid and s.twilio_auth_token and s.twilio_phone_number):
            log.error("Twilio SMS not configured")
            return False
        if variables.get("text"):
            body = variables["text"]
        elif template == "otp":
            body = f"Pension Zinda Hai: {variables.get('otp', '')} is your login code. Valid 5 minutes. Never share it."
        elif template == "verified":
            body = f"Pension Zinda Hai: Life certificate {variables.get('certificate_number', '')} issued. Your pension will continue."
        else:
            body = f"Pension Zinda Hai ({template}): " + ", ".join(f"{k}={v}" for k, v in variables.items())
        url = f"https://api.twilio.com/2010-04-01/Accounts/{s.twilio_account_sid}/Messages.json"
        try:
            r = httpx.post(url, data={"To": to, "From": s.twilio_phone_number, "Body": body},
                           auth=(s.twilio_account_sid, s.twilio_auth_token), timeout=10)
        except Exception as exc:
            log.warning("Twilio SMS failed: %s", exc)
            return False
        if r.status_code >= 300:
            log.warning("Twilio SMS rejected (%s): %s", r.status_code, r.text[:200])
        return r.status_code < 300


@lru_cache
def get_sms() -> SMS:
    prov = get_settings().sms_provider
    if prov == "auto":
        prov = "twilio" if twilio_configured() else "console"
    if prov == "twilio":
        return TwilioSMS()
    if prov == "msg91":
        return Msg91SMS()
    return ConsoleSMS()


# ------------------------------------------------------------------------------- identity

class Identity(Protocol):
    name: str

    def verify_last4(self, aadhaar_last4: str | None, name: str) -> bool: ...


class MockIdentity:
    """Accepts the officer's physical document check. Real: Aadhaar OTP/face via a licensed AUA."""

    name = "mock"

    def verify_last4(self, aadhaar_last4: str | None, name: str) -> bool:
        return True


@lru_cache
def get_identity() -> Identity:
    return MockIdentity()


# ------------------------------------------------------------------------- death registry

class DeathRegistry(Protocol):
    name: str

    def lookup(self, full_name: str, dob: str, district: str) -> dict | None: ...


class MockDeathRegistry:
    """Returns a hit for names listed in DEATH_REGISTRY_MOCK_NAMES (comma separated)."""

    name = "mock"

    def lookup(self, full_name: str, dob: str, district: str) -> dict | None:
        import os

        names = {n.strip().lower() for n in os.getenv("DEATH_REGISTRY_MOCK_NAMES", "").split(",") if n.strip()}
        if full_name.lower() in names:
            return {"source": "CRS (mock)", "registered_on": datetime.now(timezone.utc).date().isoformat(), "district": district}
        return None


@lru_cache
def get_death_registry() -> DeathRegistry:
    return MockDeathRegistry()


# ------------------------------------------------------------------------ passive signals

def passive_score(signals: list, now: datetime | None = None) -> float | None:
    """Recent independent evidence of life → small positive factor (never decisive alone)."""
    if not signals:
        return None
    now = now or datetime.now(timezone.utc)
    best = 0.0
    for sig in signals:
        at = sig.observed_at if sig.observed_at.tzinfo else sig.observed_at.replace(tzinfo=timezone.utc)
        age = (now - at).days
        if age <= 30:
            best = max(best, 1.0)
        elif age <= 90:
            best = max(best, 0.7)
        elif age <= 180:
            best = max(best, 0.4)
    return best or None


def recent_signal(signals: list, days: int = 90, now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)
    return any((s.observed_at if s.observed_at.tzinfo else s.observed_at.replace(tzinfo=timezone.utc)) >= cutoff for s in signals)
