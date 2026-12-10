"""Real phone calls through Twilio — classic TwiML, turn by turn (works on trial accounts).

    Twilio dials the pensioner ──► POST /telephony/twilio/voice?job=<call job>
        <Play> greeting (Gemini voice; Twilio <Say> if no TTS key) + <Record> their answer
    ──► POST /telephony/twilio/record?sid=<session>     (recording → voice biometrics)
        <Gather input="speech"> "please repeat 4 7 2 9" (spoken only, no keypad)
    ──► POST /telephony/twilio/gather?sid=<session>     (Twilio speech recognition → liveness)
        <Play> outcome ("your certificate has been issued…") + <Hangup/>

Every step goes through the same `ivr.start` / `ivr.handle_turn` state machine as the web
simulator, so decisions, cases, certificates and audit entries are identical.

Security: every webhook is checked with Twilio's X-Twilio-Signature (HMAC-SHA1 of the public URL +
sorted POST params, keyed by the auth token). Prompt audio is served from short-lived HMAC links.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import logging
import time
from xml.sax.saxutils import escape, quoteattr

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import Response
from sqlalchemy import or_, select

from .. import audit
from ..config import get_settings
from ..db import SessionLocal
from ..models import CallJob, Pensioner, VerificationSession
from ..security import _media_sig
from ..verification import ivr
from ..voice.stt import WISPR_DIGITS, wispr
from ..voice.tts import prompt_wav

router = APIRouter(prefix="/telephony/twilio", tags=["twilio voice"])
log = logging.getLogger("pzh.twilio")

# Twilio <Say> fallback voices (used only when no server TTS key is configured).
SAY_VOICE = {
    "hi-IN": "Google.hi-IN-Standard-E",
    "ta-IN": "Google.ta-IN-Standard-A",
    "te-IN": "Google.te-IN-Standard-C",
    "en-IN": "Google.en-IN-Standard-A",
}
_PROMPTS: dict[str, tuple[str, str]] = {}  # hash -> (text, tts_lang) for the audio route


# ------------------------------------------------------------------------------ helpers

def _public(path: str) -> str:
    return get_settings().api_public_url.rstrip("/") + "/api/v1/telephony/twilio" + path


def _xml(body: str) -> Response:
    return Response('<?xml version="1.0" encoding="UTF-8"?><Response>' + body + "</Response>", media_type="application/xml")


async def _form(request: Request) -> dict[str, str]:
    form = await request.form()
    return {k: str(v) for k, v in form.items()}


def _validate(request: Request, params: dict[str, str]) -> None:
    """Reject requests that were not signed by Twilio with our auth token."""
    s = get_settings()
    if not (s.twilio_validate_signature and s.twilio_auth_token):
        return
    url = s.api_public_url.rstrip("/") + request.url.path + (f"?{request.url.query}" if request.url.query else "")
    payload = url + "".join(k + params[k] for k in sorted(params))
    expected = base64.b64encode(hmac.new(s.twilio_auth_token.encode(), payload.encode(), hashlib.sha1).digest()).decode()
    got = request.headers.get("X-Twilio-Signature", "")
    if not hmac.compare_digest(expected, got):
        log.warning("Twilio signature mismatch for %s — is API_PUBLIC_URL (%s) the URL Twilio is calling?", request.url.path,
                    s.api_public_url)
        raise HTTPException(403, "invalid Twilio signature")


def _speak(text: str, tts_lang: str) -> str:
    """<Play> a Gemini/Google/Azure-synthesised prompt, or fall back to Twilio's own <Say>."""
    t0 = time.perf_counter()
    wav = prompt_wav(text, tts_lang)
    if wav:
        h = hashlib.sha256(f"{tts_lang}|{text}".encode()).hexdigest()[:32]
        _PROMPTS[h] = (text, tts_lang)
        exp = int(time.time()) + 900
        url = _public(f"/prompt/{h}.wav?exp={exp}&sig={_media_sig('tts/' + h, exp)}")
        log.info("prompt synthesised in %.1fs", time.perf_counter() - t0)
        return f"<Play>{escape(url)}</Play>"
    voice = SAY_VOICE.get(tts_lang, SAY_VOICE["en-IN"])
    return f"<Say language={quoteattr(tts_lang)} voice={quoteattr(voice)}>{escape(text)}</Say>"


def _twiml_for(step: dict) -> str:
    sid = step["session_id"]
    lang = step.get("tts_lang", "en-IN")
    prompt = _speak(step["prompt_text"], lang)
    if step["kind"] == "done":
        return prompt + '<Pause length="1"/><Hangup/>'
    if step["expect"] in {"challenge_digits", "kba_answer"} and (wispr() is not None or get_settings().phone_record_all) and not step.get("_gather"):
        # Wispr Flow path: record the spoken digits, transcribe server-side with Wispr Flow
        return (
            prompt
            + f'<Record action={quoteattr(_public(f"/record?sid={sid}"))} method="POST" maxLength="10" timeout="3" '
            f'playBeep="true" trim="trim-silence" finishOnKey="#"/>'
            + f'<Redirect method="POST">{escape(_public(f"/no-input?sid={sid}"))}</Redirect>'
        )
    if step["expect"] in {"challenge_digits", "kba_answer"}:
        # Speech only: the digits must be SPOKEN by the pensioner (liveness). Keypad entry is deliberately not
        # accepted, otherwise anyone holding the phone could type them.
        hints = ",".join(WISPR_DIGITS.get(step.get("prompt_lang", "en"), []) + WISPR_DIGITS["en"])
        return (
            f'<Gather input="speech" action={quoteattr(_public(f"/gather?sid={sid}"))} method="POST" '
            f'language={quoteattr(lang)} speechTimeout="auto" timeout="7" '
            f'hints={quoteattr(hints)} actionOnEmptyResult="true">{prompt}</Gather>'
            f'<Redirect method="POST">{escape(_public(f"/no-input?sid={sid}"))}</Redirect>'
        )
    # free speech → record it for voice biometrics
    return (
        prompt
        + f'<Record action={quoteattr(_public(f"/record?sid={sid}"))} method="POST" '
        f'maxLength="{int(step.get("max_seconds") or 15)}" timeout="3" playBeep="true" trim="trim-silence" finishOnKey="#"/>'
        + f'<Redirect method="POST">{escape(_public(f"/no-input?sid={sid}"))}</Redirect>'
    )


def _normalise(num: str | None) -> str:
    d = "".join(ch for ch in (num or "") if ch.isdigit())
    return d[-10:]


def _download_recording(url: str) -> bytes:
    import httpx

    s = get_settings()
    for attempt in range(4):
        r = httpx.get(url + ".wav", auth=(s.twilio_account_sid or "", s.twilio_auth_token or ""), timeout=15, follow_redirects=True)
        if r.status_code == 200 and r.content:
            return r.content
        time.sleep(0.6 * (attempt + 1))  # recording may take a moment to finalise
    raise RuntimeError(f"could not fetch recording ({r.status_code})")


# ------------------------------------------------------------------------------ webhooks

@router.post("/voice")
async def voice(request: Request, job: str | None = Query(None)):
    """Call answered (outbound, `job` set) or incoming call to our number (inbound)."""
    params = await _form(request)
    _validate(request, params)
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(_voice_sync, job, params, request.client.host if request.client else None)


def _voice_sync(job_id: str | None, p: dict[str, str], ip: str | None) -> Response:
    call_sid = p.get("CallSid", "")
    inbound = (p.get("Direction") or "").startswith("inbound") and not job_id
    with SessionLocal() as db:
        existing = db.execute(select(VerificationSession).where(VerificationSession.provider_call_id == call_sid)).scalar_one_or_none()
        if existing and existing.status == "in_progress":  # Twilio retried the webhook
            step = ivr._step(existing, existing.pensioner, existing.step)
            return _xml(_twiml_for(step))

        pensioner: Pensioner | None = None
        job: CallJob | None = db.get(CallJob, job_id) if job_id else None
        if job:
            pensioner = db.get(Pensioner, job.pensioner_id)
            job.provider_call_id = call_sid
            job.status = "dialing"
        else:
            caller = _normalise(p.get("From"))
            if caller:
                pensioner = db.execute(select(Pensioner).where(
                    or_(Pensioner.phone.like(f"%{caller}"), Pensioner.alt_phone.like(f"%{caller}")))).scalars().first()
        if not pensioner:
            db.commit()
            return _xml(_speak("Sorry, this phone number is not registered for pension verification. "
                               "Please contact your pension office. Thank you.", "en-IN") + "<Hangup/>")
        # The pensioner's own number: To for outbound calls, From for inbound ones.
        pensioner_number = p.get("From") if inbound else p.get("To")
        try:
            step = ivr.start(db, pensioner, channel="inbound_call" if inbound else "outbound_call",
                             initiated_by=None, ip=ip, direction="inbound" if inbound else "outbound",
                             provider_call_id=call_sid, from_number=pensioner_number)
        except ValueError as exc:
            db.commit()
            log.info("call refused: %s", exc)
            return _xml(_speak("Namaste. We could not start your verification today. An officer will contact you. Thank you.",
                               "en-IN") + "<Hangup/>")
        db.commit()
        return _xml(_twiml_for(step))


def _session(db, sid: str) -> VerificationSession:
    s = db.get(VerificationSession, sid)
    if not s:
        raise HTTPException(404, "unknown session")
    return s


@router.post("/record")
async def record(request: Request, sid: str = Query(...)):
    params = await _form(request)
    _validate(request, params)
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(_record_sync, sid, params)


def _record_sync(sid: str, p: dict[str, str]) -> Response:
    audio = b""
    url = p.get("RecordingUrl")
    if url and int(p.get("RecordingDuration") or "0") > 0:
        try:
            audio = _download_recording(url)
        except Exception as exc:
            log.warning("recording download failed: %s", exc)
    with SessionLocal() as db:
        s = _session(db, sid)
        if s.status != "in_progress":
            return _xml("<Hangup/>")
        if s.step in {"challenge", "challenge_retry", "kba"}:
            # Spoken digits → Wispr Flow. If Wispr can't make them out, fall back to Twilio speech/keypad
            # for this step only (the turn is not consumed).
            text = _wispr_digits(audio, s.language)
            if text:
                step = ivr.handle_turn(db, s, audio, text, None, hint_source="wispr-flow")
            elif audio:
                # No Wispr: server Whisper transcribes the recorded digits inside handle_turn, and the
                # audio is kept for the per-step voice / speaker-consistency check.
                step = ivr.handle_turn(db, s, audio, None, None, hint_source="server-stt")
            else:
                step = ivr._step(s, s.pensioner, s.step)
                step["_gather"] = True
                log.info("No recording — falling back to Twilio <Gather> for this step")
                return _xml(_twiml_for(step))
        else:
            step = ivr.handle_turn(db, s, audio, None, None, hint_source="twilio")
        db.commit()
        return _xml(_twiml_for(step))


def _wispr_digits(audio: bytes, language: str) -> str | None:
    w = wispr()
    if not w or not audio:
        return None
    try:
        from ..services import voice_service

        x = voice_service.load_upload(audio)
    except Exception:
        return None
    d = w.transcribe_detail(x, language)
    return d["text"] if d and d["text"] else None


@router.post("/gather")
async def gather(request: Request, sid: str = Query(...)):
    params = await _form(request)
    _validate(request, params)
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(_gather_sync, sid, params)


def _gather_sync(sid: str, p: dict[str, str]) -> Response:
    hint = (p.get("SpeechResult") or "").strip()  # keypad Digits are ignored on purpose (see _twiml_for)
    log.info("gather heard %r (confidence %s)", hint, p.get("Confidence"))
    with SessionLocal() as db:
        s = _session(db, sid)
        if s.status != "in_progress":
            return _xml("<Hangup/>")
        if not hint:
            step = ivr.no_input(db, s)
        else:
            step = ivr.handle_turn(db, s, b"", hint, None, hint_source="twilio")
        db.commit()
        return _xml(_twiml_for(step))


@router.post("/no-input")
async def no_input(request: Request, sid: str = Query(...)):
    params = await _form(request)
    _validate(request, params)
    from starlette.concurrency import run_in_threadpool

    def run() -> Response:
        with SessionLocal() as db:
            s = _session(db, sid)
            if s.status != "in_progress":
                return _xml("<Hangup/>")
            step = ivr.no_input(db, s)
            db.commit()
            return _xml(_twiml_for(step))

    return await run_in_threadpool(run)


@router.post("/call-status")
async def call_status(request: Request, job: str | None = Query(None)):
    params = await _form(request)
    _validate(request, params)
    status = (params.get("CallStatus") or "").lower()
    with SessionLocal() as db:
        j = db.get(CallJob, job) if job else db.execute(
            select(CallJob).where(CallJob.provider_call_id == params.get("CallSid", ""))).scalar_one_or_none()
        if j:
            if status == "completed":
                j.status = "completed"
            elif status in {"busy", "no-answer", "failed", "canceled"}:
                j.status = "failed"
                j.last_error = status
            audit.log(db, actor_type="system", action="call.status", resource_type="call_job", resource_id=j.id,
                      detail={"provider": "twilio", "status": status, "sid": params.get("CallSid")})
        # A call that ended mid-verification is marked abandoned so it can be retried.
        sess = db.execute(select(VerificationSession).where(
            VerificationSession.provider_call_id == params.get("CallSid", ""))).scalar_one_or_none()
        if sess and sess.status == "in_progress" and status in {"completed", "busy", "no-answer", "failed", "canceled"}:
            sess.status = "abandoned"
        db.commit()
    return {"ok": True}


@router.get("/prompt/{h}.wav")
def prompt_audio(h: str, exp: int = Query(...), sig: str = Query(...)):
    if exp < time.time() or not hmac.compare_digest(_media_sig("tts/" + h, exp), sig):
        raise HTTPException(403, "expired")
    item = _PROMPTS.get(h)
    wav = prompt_wav(*item) if item else None
    if not wav:
        raise HTTPException(404, "prompt not found")
    return Response(wav, media_type="audio/wav", headers={"Cache-Control": "public, max-age=900"})
