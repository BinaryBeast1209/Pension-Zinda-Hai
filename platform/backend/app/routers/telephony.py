"""Telephony provider webhooks & live audio stream (Exotel).

Status callbacks (`/exotel/status`) and the Voicebot WebSocket stream (`/exotel/stream`)
are both implemented. The stream handler accepts 8 kHz 16-bit PCM base64 `media` frames,
segments caller speech turns with energy VAD, and drives the exact same `ivr.start` /
`ivr.handle_turn` state machine as the web simulator.
"""
from __future__ import annotations

import base64
import hmac
import json
import logging
from math import gcd

import numpy as np
from fastapi import APIRouter, Depends, Form, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool
from scipy.signal import resample_poly
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import audit
from ..config import get_settings
from ..db import SessionLocal, get_db
from ..models import CallJob, Pensioner, VerificationSession
from ..verification import ivr
from ..voice.audio import SR, to_wav_bytes
from ..voice.tts import get_tts

router = APIRouter(prefix="/telephony", tags=["telephony webhooks"])
log = logging.getLogger("pzh.telephony")

_EXOTEL_SR = 8000
_SILENCE_HANGOVER_SAMPLES = int(1.2 * SR)
_MIN_SPEECH_SAMPLES = int(0.8 * SR)
_MAX_TURN_SAMPLES = int(15.0 * SR)
_ENERGY_THRESHOLD = 1e-4


def _check_basic_auth(request: Request) -> None:
    """Exotel lets you put credentials in the callback URL; we require them in production."""
    s = get_settings()
    if s.is_dev:
        return
    expected = f"{s.exotel_api_key}:{s.exotel_api_token}"
    import base64

    got = request.headers.get("authorization", "")
    try:
        ok = got.startswith("Basic ") and hmac.compare_digest(base64.b64decode(got[6:]), expected.encode())
    except ValueError:  # malformed base64 → 401, not 500
        ok = False
    if not ok:
        raise HTTPException(401, "bad webhook credentials")


@router.post("/exotel/status")
def exotel_status(request: Request, CallSid: str = Form(...), Status: str = Form(""), CustomField: str = Form(""),
                  db: Session = Depends(get_db)):  # sync: the ORM session blocks, so run in the threadpool
    _check_basic_auth(request)
    job = db.execute(select(CallJob).where(CallJob.provider_call_id == CallSid)).scalar_one_or_none()
    if job is None and CustomField:
        job = db.get(CallJob, CustomField)
    if job is None:
        return {"ok": True}  # idempotent: unknown / duplicate callbacks are acknowledged
    status = Status.lower()
    if status in {"completed"}:
        job.status = "completed"
    elif status in {"busy", "no-answer", "failed", "canceled"}:
        job.status = "failed"
        job.last_error = status
    audit.log(db, actor_type="system", action="call.status", resource_type="call_job", resource_id=job.id,
              detail={"provider": "exotel", "status": status, "sid": CallSid})
    db.commit()
    return {"ok": True}


def _resample_8k_to_16k(pcm_bytes: bytes) -> np.ndarray:
    if not pcm_bytes:
        return np.zeros(0, dtype=np.float32)
    x = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
    g = gcd(_EXOTEL_SR, SR)
    return resample_poly(x, SR // g, _EXOTEL_SR // g).astype(np.float32)


def _mulaw_8k_to_16k(mulaw_bytes: bytes) -> np.ndarray:
    """Decode G.711 μ-law 8 kHz bytes to 16 kHz float32."""
    if not mulaw_bytes:
        return np.zeros(0, dtype=np.float32)
    u = (~np.frombuffer(mulaw_bytes, dtype=np.uint8)).astype(np.int32)
    sign = np.where((u & 0x80) != 0, -1.0, 1.0)
    exponent = (u >> 4) & 0x07
    mantissa = u & 0x0F
    sample = ((mantissa << 3) + 0x84) << exponent
    pcm = sign * (sample - 0x84) / 32768.0
    g = gcd(_EXOTEL_SR, SR)
    return resample_poly(pcm.astype(np.float32), SR // g, _EXOTEL_SR // g).astype(np.float32)


def _resolve_pensioner(db: Session, call_sid: str | None, session_ref: str | None, from_number: str | None) -> Pensioner | None:
    if session_ref:
        job = db.get(CallJob, session_ref)
        if job:
            return db.get(Pensioner, job.pensioner_id)
    if call_sid:
        job = db.execute(select(CallJob).where(CallJob.provider_call_id == call_sid)).scalar_one_or_none()
        if job:
            return db.get(Pensioner, job.pensioner_id)
    if from_number:
        digits = "".join(ch for ch in from_number if ch.isdigit())[-10:]
        if digits:
            return db.execute(
                select(Pensioner).where(or_(Pensioner.phone.contains(digits), Pensioner.alt_phone.contains(digits)))
            ).scalar_one_or_none()
    return None


def _start_call(call_sid: str | None, session_ref: str | None, from_number: str | None, provider: str) -> dict | None:
    """Start the IVR for a streamed call (runs in the threadpool: DB + audio work must not block the event loop)."""
    with SessionLocal() as db:
        pensioner = _resolve_pensioner(db, call_sid, session_ref if session_ref else None,
                                       None if session_ref else from_number)
        if not pensioner:
            return None
        outbound = bool(session_ref)
        step = ivr.start(
            db, pensioner, channel="outbound_call" if outbound else "inbound_call", initiated_by=None, ip=None,
            direction="outbound" if outbound else "inbound", provider_call_id=call_sid,
            # outbound: we dialled the registered number; inbound: the caller's number is checked for changes
            from_number=pensioner.phone if outbound else from_number,
        )
        db.commit()
        return step


async def _send_prompt(ws: WebSocket, step: dict, stream_sid: str | None, encoding: str) -> None:
    await ws.send_json({"event": "prompt", "step": step})
    audio = get_tts().synthesize(step["prompt_text"], step.get("tts_lang", "en-IN"), encoding=encoding)
    if audio:
        msg: dict = {"event": "media", "media": {"payload": base64.b64encode(audio).decode()}}
        if stream_sid:
            msg["streamSid"] = stream_sid
        await ws.send_json(msg)


@router.websocket("/exotel/stream")
async def exotel_stream(ws: WebSocket):
    """Exotel Voicebot WebSocket stream handler (8 kHz 16-bit PCM in base64 'media' frames)."""
    await ws.accept()
    session_id: str | None = None
    stream_sid: str | None = None
    buf: list[np.ndarray] = []
    buf_samples = 0
    speech_samples = 0
    silence_samples = 0
    dtmf_digits: list[str] = []

    def _flush_turn() -> dict | None:
        nonlocal buf, buf_samples, speech_samples, silence_samples, dtmf_digits
        if not session_id or (buf_samples == 0 and not dtmf_digits):
            return None
        audio_arr = np.concatenate(buf) if buf else np.zeros(0, dtype=np.float32)
        wav_bytes = to_wav_bytes(audio_arr, SR) if len(audio_arr) else b""
        hint = "".join(dtmf_digits) if dtmf_digits else None
        buf, buf_samples, speech_samples, silence_samples, dtmf_digits = [], 0, 0, 0, []
        with SessionLocal() as db:
            sess = db.get(VerificationSession, session_id)
            if not sess or sess.status != "in_progress":
                return None
            step = ivr.handle_turn(db, sess, wav_bytes, hint, None)
            db.commit()
            return step

    try:
        while True:
            raw = await ws.receive_text()
            msg = json.loads(raw)
            event = msg.get("event")

            if event == "connected":
                await ws.send_json({"event": "connected", "protocol": "exotel-voicebot-v1"})

            elif event == "start":
                start_meta = msg.get("start") or {}
                stream_sid = msg.get("stream_sid") or start_meta.get("stream_sid")
                call_sid = start_meta.get("call_sid") or stream_sid
                custom = start_meta.get("custom_parameters") or {}
                session_ref = custom.get("session_ref")
                from_number = start_meta.get("from")
                step = await run_in_threadpool(_start_call, call_sid, session_ref, from_number, "exotel")
                if not step:
                    await ws.send_json({"event": "error", "message": "Pensioner not found for call"})
                    await ws.close(code=1008)
                    return
                session_id = step["session_id"]
                await _send_prompt(ws, step, stream_sid, "pcm16")

            elif event == "media" and session_id:
                payload = (msg.get("media") or {}).get("payload")
                if not payload:
                    continue
                chunk = _resample_8k_to_16k(base64.b64decode(payload))
                if len(chunk) == 0:
                    continue
                buf.append(chunk)
                buf_samples += len(chunk)
                energy = float(np.mean(chunk ** 2))
                if energy >= _ENERGY_THRESHOLD:
                    speech_samples += len(chunk)
                    silence_samples = 0
                elif speech_samples >= _MIN_SPEECH_SAMPLES:
                    silence_samples += len(chunk)

                turn_ready = (
                    (speech_samples >= _MIN_SPEECH_SAMPLES and silence_samples >= _SILENCE_HANGOVER_SAMPLES)
                    or buf_samples >= _MAX_TURN_SAMPLES
                )
                if turn_ready:
                    step = await run_in_threadpool(_flush_turn)
                    if step:
                        await _send_prompt(ws, step, stream_sid, "pcm16")
                        if step.get("kind") == "done":
                            await ws.send_json({"event": "stop", "session_id": session_id, "outcome": step.get("outcome")})
                            await ws.close()
                            return

            elif event == "dtmf" and session_id:
                digit = str((msg.get("dtmf") or {}).get("digit") or "")
                if digit.isdigit():
                    dtmf_digits.append(digit)

            elif event == "stop":
                step = await run_in_threadpool(_flush_turn)
                if step:
                    await ws.send_json({"event": "prompt", "step": step})
                await ws.close()
                return
    except WebSocketDisconnect:
        log.info("exotel stream disconnected (session=%s)", session_id)
    except Exception:
        log.exception("exotel stream error (session=%s)", session_id)
        try:
            await ws.close(code=1011)
        except Exception:
            pass


# ------------------------------------------------------------------------------ Twilio (Voice + Media Streams)

@router.post("/twilio/twiml")
def twilio_twiml(request: Request, session_ref: str = "", From: str = Form("")):
    """Return TwiML connecting the call to our real-time Media Streams WebSocket."""
    s = get_settings()
    ws_base = s.api_public_url.replace("https://", "wss://").replace("http://", "ws://")
    stream_url = f"{ws_base}/api/v1/telephony/twilio/stream"
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        "<Connect>"
        f'<Stream url="{stream_url}">'
        f'<Parameter name="session_ref" value="{session_ref}" />'
        f'<Parameter name="from" value="{From}" />'
        "</Stream>"
        "</Connect>"
        "</Response>"
    )
    return Response(content=xml, media_type="application/xml")


@router.post("/twilio/status")
def twilio_status(CallSid: str = Form(...), CallStatus: str = Form(""), db: Session = Depends(get_db)):
    job = db.execute(select(CallJob).where(CallJob.provider_call_id == CallSid)).scalar_one_or_none()
    if job is None:
        return {"ok": True}
    status = CallStatus.lower()
    if status == "completed":
        job.status = "completed"
    elif status in {"busy", "no-answer", "failed", "canceled"}:
        job.status = "failed"
        job.last_error = status
    audit.log(db, actor_type="system", action="call.status", resource_type="call_job", resource_id=job.id,
              detail={"provider": "twilio", "status": status, "sid": CallSid})
    db.commit()
    return {"ok": True}


@router.websocket("/twilio/stream")
async def twilio_stream(ws: WebSocket):
    """Twilio Media Streams WebSocket handler (8 kHz G.711 μ-law in base64 'media' frames)."""
    await ws.accept()
    session_id: str | None = None
    stream_sid: str | None = None
    buf: list[np.ndarray] = []
    buf_samples = 0
    speech_samples = 0
    silence_samples = 0
    dtmf_digits: list[str] = []

    def _flush_turn() -> dict | None:
        nonlocal buf, buf_samples, speech_samples, silence_samples, dtmf_digits
        if not session_id or (buf_samples == 0 and not dtmf_digits):
            return None
        audio_arr = np.concatenate(buf) if buf else np.zeros(0, dtype=np.float32)
        wav_bytes = to_wav_bytes(audio_arr, SR) if len(audio_arr) else b""
        hint = "".join(dtmf_digits) if dtmf_digits else None
        buf, buf_samples, speech_samples, silence_samples, dtmf_digits = [], 0, 0, 0, []
        with SessionLocal() as db:
            sess = db.get(VerificationSession, session_id)
            if not sess or sess.status != "in_progress":
                return None
            step = ivr.handle_turn(db, sess, wav_bytes, hint, None)
            db.commit()
            return step

    try:
        while True:
            msg = json.loads(await ws.receive_text())
            event = msg.get("event")

            if event == "connected":
                await ws.send_json({"event": "connected", "protocol": "twilio-media-streams"})

            elif event == "start":
                start_meta = msg.get("start") or {}
                stream_sid = msg.get("streamSid") or start_meta.get("streamSid")
                call_sid = start_meta.get("callSid") or stream_sid
                custom = start_meta.get("customParameters") or {}
                session_ref = custom.get("session_ref")
                from_number = custom.get("from")
                step = await run_in_threadpool(_start_call, call_sid, session_ref, from_number, "twilio")
                if not step:
                    await ws.send_json({"event": "error", "message": "Pensioner not found for call"})
                    await ws.close(code=1008)
                    return
                session_id = step["session_id"]
                await _send_prompt(ws, step, stream_sid, "mulaw")

            elif event == "media" and session_id:
                payload = (msg.get("media") or {}).get("payload")
                if not payload:
                    continue
                chunk = _mulaw_8k_to_16k(base64.b64decode(payload))
                if len(chunk) == 0:
                    continue
                buf.append(chunk)
                buf_samples += len(chunk)
                energy = float(np.mean(chunk ** 2))
                if energy >= _ENERGY_THRESHOLD:
                    speech_samples += len(chunk)
                    silence_samples = 0
                elif speech_samples >= _MIN_SPEECH_SAMPLES:
                    silence_samples += len(chunk)

                if (speech_samples >= _MIN_SPEECH_SAMPLES and silence_samples >= _SILENCE_HANGOVER_SAMPLES) or buf_samples >= _MAX_TURN_SAMPLES:
                    step = await run_in_threadpool(_flush_turn)
                    if step:
                        await _send_prompt(ws, step, stream_sid, "mulaw")
                        if step.get("kind") == "done":
                            await ws.send_json({"event": "stop", "session_id": session_id, "outcome": step.get("outcome")})
                            await ws.close()
                            return

            elif event == "dtmf" and session_id:
                digit = str((msg.get("dtmf") or {}).get("digit") or "")
                if digit.isdigit():
                    dtmf_digits.append(digit)

            elif event == "stop":
                step = await run_in_threadpool(_flush_turn)
                if step:
                    await ws.send_json({"event": "prompt", "step": step})
                await ws.close()
                return
    except WebSocketDisconnect:
        log.info("twilio stream disconnected (session=%s)", session_id)
    except Exception:
        log.exception("twilio stream error (session=%s)", session_id)
        try:
            await ws.close(code=1011)
        except Exception:
            pass
