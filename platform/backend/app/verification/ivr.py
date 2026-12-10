"""Verification call state machine — identical for the web simulator, the officer-assisted
console and real telephony (the Exotel stream handler feeds the same `handle_turn`).

    greet ──(free speech, ~5–10 s)──► challenge ──(4 random digits)──► [kba] ──► decide ──► done
      └─ no speech: one in-call retry      └─ wrong digits: one in-call retry with new digits
"""
from __future__ import annotations

import secrets
from datetime import timedelta

import numpy as np
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import audit
from ..adapters.providers import get_death_registry, passive_score
from ..config import get_settings
from ..events import bus
from ..models import CallJob, PassiveSignal, Pensioner, VerificationSession
from ..observability import active_calls
from ..services import cases, certificates, voice_service
from ..services.cycle import cycle_for, now_utc
from ..voice.antispoof import get_antispoof
from ..voice.audio import SR, AudioError, quality
from ..voice.diarize import diarize
from ..voice.engines import calibrate, get_engine, raw_score
from ..voice.stt import digit_match, extract_digits, get_stt, transcribe_meta
from .fusion import Factors, decide
from .prompts import TTS_LANG, ivr_text

MAX_SECONDS = {"greet": 15, "greet_retry": 15, "challenge": 10, "challenge_retry": 10, "reconfirm": 12, "kba": 10}
PROGRESS = {"greet": 0.15, "greet_retry": 0.25, "challenge": 0.55, "challenge_retry": 0.7, "reconfirm": 0.78, "kba": 0.85, "done": 1.0}
EXPECT = {"greet": "free_speech", "greet_retry": "free_speech", "challenge": "challenge_digits",
          "challenge_retry": "challenge_digits", "reconfirm": "free_speech", "kba": "kba_answer"}


def _digits() -> str:
    # avoid repeated adjacent digits — easier to hear and to say
    out = [str(secrets.randbelow(9) + 1)]
    while len(out) < 4:
        d = str(secrets.randbelow(10))
        if d != out[-1]:
            out.append(d)
    return "".join(out)


def _spoken(d: str) -> str:
    return ", ".join(d)


def _step(session: VerificationSession, pensioner: Pensioner, key: str, outcome: dict | None = None) -> dict:
    if key == "done":
        active_calls.end(session.id)
    else:
        active_calls.touch(session.id)
    return {**_step_inner(session, pensioner, key, outcome), "last_heard": (session.scores or {}).get("last_heard")}


def _step_inner(session: VerificationSession, pensioner: Pensioner, key: str, outcome: dict | None = None) -> dict:
    lang = session.language
    name = pensioner.full_name_native if (pensioner.full_name_native and lang != "en") else pensioner.full_name
    if key == "done":
        assert outcome is not None
        native, en = ivr_text(lang, outcome["msg_key"], name=name)
        return {
            "session_id": session.id, "step_id": "done", "kind": "done", "expect": "none",
            "prompt_text": native, "prompt_text_en": en, "prompt_lang": lang, "tts_lang": TTS_LANG.get(lang, "en-IN"),
            "challenge": None, "max_seconds": 0, "progress": 1.0,
            "outcome": {"decision": outcome["decision"], "message": native, "message_en": en,
                        "certificate_number": outcome.get("certificate_number")},
        }
    native, en = ivr_text(lang, key, name=name, digits=_spoken(session.challenge or ""))
    return {
        "session_id": session.id, "step_id": key, "kind": "record", "expect": EXPECT[key],
        "prompt_text": native, "prompt_text_en": en, "prompt_lang": lang, "tts_lang": TTS_LANG.get(lang, "en-IN"),
        "challenge": " ".join(session.challenge) if key.startswith("challenge") else None,
        "max_seconds": MAX_SECONDS[key], "progress": PROGRESS[key], "outcome": None,
    }


def _turn(session: VerificationSession, role: str, kind: str, text: str, **kw) -> None:
    session.turns = [*session.turns, {"idx": len(session.turns), "role": role, "kind": kind, "text": text,
                                      "at": now_utc().isoformat(), **kw}]


def start(db: Session, pensioner: Pensioner, *, channel: str, initiated_by: str | None, ip: str | None,
          language: str | None = None, direction: str = "outbound", provider_call_id: str | None = None,
          from_number: str | None = None) -> dict:
    if pensioner.status == "deceased":
        raise ValueError("Pensioner is recorded as deceased")
    if not any(v.active for v in pensioner.voiceprints):
        raise ValueError("Pensioner has no voiceprint yet — enroll their voice first")
    cycle = cycle_for()
    prior = db.execute(select(func.count()).select_from(VerificationSession).where(
        VerificationSession.pensioner_id == pensioner.id, VerificationSession.cycle == cycle,
        VerificationSession.status == "completed")).scalar_one()
    session = VerificationSession(
        pensioner_id=pensioner.id, cycle=cycle, channel=channel, direction=direction,
        language=language or pensioner.language, provider_call_id=provider_call_id, from_number=from_number,
        initiated_by=initiated_by, status="in_progress", step="greet", attempt=prior + 1, turns=[], reason_codes=[],
        scores={}, speech_audio_keys=[],
    )
    db.add(session)
    db.flush()
    step = _step(session, pensioner, "greet")
    _turn(session, "system", "prompt", step["prompt_text"])
    audit.log(db, actor_type="officer" if channel == "assisted" else "pensioner", actor_id=initiated_by,
              action="verification.started", resource_type="session", resource_id=session.id,
              detail={"channel": channel, "attempt": session.attempt}, ip=ip)
    bus.publish("session.started", {"session_id": session.id, "pensioner_id": pensioner.id, "channel": channel})
    return step


def handle_turn(db: Session, session: VerificationSession, audio: bytes, hint: str | None, ip: str | None,
                hint_source: str = "browser") -> dict:
    """Process one answer. Speech is transcribed by Wispr Flow (falling back to `hint`, which comes from the
    browser's or Twilio's speech recognition), and every turn records which engine produced its transcript."""
    if session.status != "in_progress":
        raise ValueError("This call has already finished")
    pensioner = session.pensioner
    key = session.step
    browser = session.channel in {"simulator", "assisted"}

    original_key = voice_service.store_original(audio, f"calls/{session.id}") if audio else None
    try:
        x = voice_service.load_upload(audio) if audio and len(audio) > 200 else np.zeros(0, dtype=np.float32)
    except AudioError:
        x = np.zeros(0, dtype=np.float32)
    q = quality(x, min_speech_s=1.0) if len(x) else None
    speech_s = (q.duration_s * q.speech_ratio) if q else 0.0

    if key in {"greet", "greet_retry"}:
        # What the pensioner said (name + village) — transcribed by Wispr Flow so reviewing officers can read it.
        said, engine = transcribe_meta(x, session.language, hint, dictionary=_name_dictionary(pensioner),
                                       hint_source=hint_source) if speech_s >= 1.0 or hint else (None, "none")
        _turn(session, "pensioner", "free_speech", said or "", audio_key=original_key,
              duration_s=q.duration_s if q else 0, scores={"speech_s": round(speech_s, 2), "stt": engine})
        session.scores = {**session.scores, "last_heard": {"text": said or "", "engine": engine}}
        if speech_s < 1.0 and key == "greet":
            session.step = "greet_retry"
        else:
            if speech_s >= 0.6:
                sp = voice_service.for_embedding(x, browser)
                session.speech_audio_keys = [*session.speech_audio_keys, voice_service.store_processed(sp, f"speech/{session.id}")]
            session.challenge = _digits()
            session.step = "challenge"
        step = _step(session, pensioner, session.step)
        _turn(session, "system", "prompt", step["prompt_text"])
        return step

    if key in {"challenge", "challenge_retry"}:
        text, engine = transcribe_meta(x, session.language, hint, hint_source=hint_source) if len(x) or hint else (None, "none")
        heard = extract_digits(text)
        session.scores = {**session.scores, "stt_engine": engine, "last_heard": {"text": text or "", "engine": engine}}
        match = digit_match(session.challenge or "", heard) if text is not None else None
        prev = session.scores.get("liveness")
        best = max([m for m in (prev, match) if m is not None], default=None)
        session.scores = {**session.scores, "liveness": best, "liveness_available": text is not None}
        _turn(session, "pensioner", "challenge_digits", text or "", audio_key=original_key,
              duration_s=q.duration_s if q else 0,
              scores={"digit_match": match, "expected": session.challenge, "heard": heard, "stt": engine})
        if speech_s >= 0.6:
            sp = voice_service.for_embedding(x, browser)
            session.speech_audio_keys = [*session.speech_audio_keys, voice_service.store_processed(sp, f"speech/{session.id}")]
        s = get_settings()
        if (match is None or match < s.th_liveness) and key == "challenge" and text is not None:
            session.challenge = _digits()
            session.step = "challenge_retry"
            step = _step(session, pensioner, "challenge_retry")
            _turn(session, "system", "prompt", step["prompt_text"])
            return step
        if s.reconfirm_voice:
            session.step = "reconfirm"
            step = _step(session, pensioner, "reconfirm")
            _turn(session, "system", "prompt", step["prompt_text"])
            return step
        if s.kba_enabled and pensioner.bank_account_last4:
            session.step = "kba"
            step = _step(session, pensioner, "kba")
            _turn(session, "system", "prompt", step["prompt_text"])
            return step
        return _finish(db, session, ip)

    if key == "reconfirm":
        # Second recorded voice sample, used only for speaker-consistency (a hand-off between the
        # greeting and here is caught). No transcription is required for the check.
        rs = get_settings()
        said, engine = transcribe_meta(x, session.language, hint, dictionary=_name_dictionary(pensioner),
                                       hint_source=hint_source) if speech_s >= 1.0 or hint else (None, "none")
        _turn(session, "pensioner", "free_speech", said or "", audio_key=original_key,
              duration_s=q.duration_s if q else 0, scores={"speech_s": round(speech_s, 2), "stt": engine, "sample": "reconfirm"})
        if speech_s >= 0.6:
            sp = voice_service.for_embedding(x, browser)
            session.speech_audio_keys = [*session.speech_audio_keys, voice_service.store_processed(sp, f"speech/{session.id}")]
        if rs.kba_enabled and pensioner.bank_account_last4:
            session.step = "kba"
            step = _step(session, pensioner, "kba")
            _turn(session, "system", "prompt", step["prompt_text"])
            return step
        return _finish(db, session, ip)

    if key == "kba":
        import difflib

        text, engine = transcribe_meta(x, session.language, hint, hint_source=hint_source) if len(x) or hint else (None, "none")
        expected = (pensioner.bank_account_last4 or "").strip()
        heard = extract_digits(text) if text else ""
        if expected and heard:
            k = 1.0 if expected in heard else difflib.SequenceMatcher(None, heard[-4:], expected).ratio()
        else:
            k = None
        session.scores = {**session.scores, "knowledge": k}
        _turn(session, "pensioner", "kba_answer", text or "", audio_key=original_key,
              duration_s=q.duration_s if q else 0, scores={"match": k, "stt": engine})
        if speech_s >= 0.6:
            sp = voice_service.for_embedding(x, browser)
            session.speech_audio_keys = [*session.speech_audio_keys, voice_service.store_processed(sp, f"speech/{session.id}")]

    return _finish(db, session, ip)


def _finish(db: Session, session: VerificationSession, ip: str | None) -> dict:
    s = get_settings()
    pensioner = session.pensioner
    session.completed_at = now_utc()

    # Voice: concatenate all speech from the call for a single, longer embedding.
    chunks = [voice_service.load_processed(k) for k in session.speech_audio_keys]
    speech = np.concatenate(chunks) if chunks else np.zeros(0, dtype=np.float32)
    speech_s = len(speech) / SR
    engine = get_engine()
    voice_p = raw = None
    emb = None
    if speech_s >= 1.0:
        emb = engine.embed(speech)
        voice_p, raw, _ = voice_service.score(db, pensioner, emb)
    spoof = get_antispoof().bona_fide(speech) if speech_s >= 1.0 else None

    # Per-segment speaker consistency: score each utterance on its own, so a mid-call hand-off
    # (the enrolled person speaks one part, someone else another) is caught even when the blended
    # audio still matches. A large gap with one failing segment => a different speaker took over.
    seg_scores: list[float] = []
    seg_embs: list = []
    for _k in session.speech_audio_keys:
        try:
            _seg = voice_service.load_processed(_k)
        except Exception:
            continue
        if len(_seg) / SR < 0.6:
            continue
        _emb = engine.embed(_seg)
        seg_embs.append(_emb)
        _sp, _, _ = voice_service.score(db, pensioner, _emb)
        if _sp is not None:
            seg_scores.append(round(_sp, 4))
    speaker_inconsistent = False
    if len(seg_scores) >= 2:
        _lo, _hi = min(seg_scores), max(seg_scores)
        if _lo < s.th_voice_review and (_hi - _lo) >= 0.3:
            speaker_inconsistent = True
    # Pairwise: do the segments sound like the SAME speaker? Catches a hand-off even when each
    # segment scores only middling against enrollment.
    if not speaker_inconsistent and len(seg_embs) >= 2:
        _pair = [calibrate(engine, raw_score(engine, seg_embs[_i], seg_embs[_j]))
                 for _i in range(len(seg_embs)) for _j in range(_i + 1, len(seg_embs))]
        if _pair and min(_pair) < 0.5:
            speaker_inconsistent = True
    # Whole-call diarization (optional): window the entire recorded audio and flag if more than one
    # distinct speaker is present anywhere in the call, not just across the fixed steps.
    diar = None
    if s.call_diarization and speech_s >= 3.0:
        try:
            diar = diarize(speech, engine)
            if diar.get("multi_speaker"):
                speaker_inconsistent = True
        except Exception:
            diar = None
    signals = db.execute(select(PassiveSignal).where(PassiveSignal.pensioner_id == pensioner.id)).scalars().all()
    hit = get_death_registry().lookup(pensioner.full_name, pensioner.dob.isoformat(), pensioner.district)
    liveness = session.scores.get("liveness") if session.scores.get("liveness_available") else None

    f = Factors(voice=voice_p, antispoof=spoof, liveness=liveness, passive=passive_score(signals),
                knowledge=session.scores.get("knowledge"),
                speech_seconds=speech_s, audio_ok=speech_s >= 2.0, death_registry_hit=bool(hit),
                channel_changed=_number_changed(session, pensioner),
                speaker_inconsistent=speaker_inconsistent,
                engine=engine.name)
    out = decide(f, session.attempt)
    session.decision = out.decision
    session.reason_codes = out.reasons
    session.status = "completed"
    session.scores = {**session.scores, "voice": voice_p, "voice_raw": raw, "antispoof": spoof, "liveness": liveness,
                      "knowledge": f.knowledge, "passive": f.passive, "combined": out.combined, "engine": engine.name,
                      "speech_s": round(speech_s, 2), "voice_segments": seg_scores,
                      "voice_min": (min(seg_scores) if seg_scores else None), "speaker_consistent": not speaker_inconsistent,
                      "diarization": diar}
    cert_no = None
    if out.decision == "verified":
        method = "assisted" if session.channel == "assisted" else "voice_auto"
        cert = certificates.issue(db, pensioner, method=method, session=session)
        cert_no = cert.certificate_number
        if voice_p is not None and voice_p >= s.th_adapt and emb is not None:
            voice_service.adapt(db, pensioner, emb)
        msg_key = "verified"
    elif out.decision == "review":
        cases.open_case(db, session, out.reasons, out.priority)
        pensioner.status = "review"
        msg_key = "review"
    else:
        if pensioner.status not in {"verified"}:
            pensioner.status = "attention" if session.attempt >= s.max_attempts_per_cycle - 1 else pensioner.status
        delay = {1: timedelta(hours=4), 2: timedelta(days=1)}.get(session.attempt, timedelta(days=2))
        db.add(CallJob(pensioner_id=pensioner.id, reason="retry", scheduled_for=now_utc() + delay))
        msg_key = "retry"

    audit.log(db, actor_type="system", action=f"verification.{out.decision}", resource_type="session", resource_id=session.id,
              detail={"pensioner": pensioner.id, "reasons": out.reasons, "scores": {k: session.scores.get(k) for k in
                      ("voice", "antispoof", "liveness", "combined", "engine")}, "certificate": cert_no}, ip=ip)
    step = _step(session, pensioner, "done", {"decision": out.decision, "msg_key": msg_key, "certificate_number": cert_no})
    _turn(session, "system", "prompt", step["prompt_text"])
    _notify(pensioner, out.decision, cert_no)
    bus.publish("session.completed", {"session_id": session.id, "pensioner_id": pensioner.id,
                                      "decision": out.decision, "certificate_number": cert_no})
    return step


def _digits10(n: str | None) -> str:
    return "".join(ch for ch in (n or "") if ch.isdigit())[-10:]


def _number_changed(session: VerificationSession, pensioner: Pensioner) -> bool:
    """Only an *inbound* call from an unregistered number is suspicious; outbound calls go to the registered number."""
    if session.direction != "inbound" or not session.from_number:
        return False
    return _digits10(session.from_number) not in {_digits10(pensioner.phone), _digits10(pensioner.alt_phone)}


SMS_TEXT = {
    "verified": {
        "en": "Pension Zinda Hai: Your life certificate {cert} has been issued. Your pension will continue. Verify: {url}",
        "hi": "पेंशन ज़िंदा है: आपका जीवन प्रमाण पत्र {cert} जारी हो गया है। आपकी पेंशन जारी रहेगी। जाँचें: {url}",
        "ta": "பென்ஷன் ஜிந்தா ஹை: உங்கள் உயிர்வாழ் சான்றிதழ் {cert} வழங்கப்பட்டது. உங்கள் ஓய்வூதியம் தொடரும். சரிபார்க்க: {url}",
        "te": "పెన్షన్ జిందా హై: మీ జీవన ధృవీకరణ పత్రం {cert} జారీ చేయబడింది. మీ పెన్షన్ కొనసాగుతుంది. తనిఖీ: {url}",
        "kn": "ಪೆನ್ಷನ್ ಜಿಂದಾ ಹೈ: ನಿಮ್ಮ ಜೀವನ ಪ್ರಮಾಣಪತ್ರ {cert} ನೀಡಲಾಗಿದೆ. ನಿಮ್ಮ ಪಿಂಚಣಿ ಮುಂದುವರಿಯುತ್ತದೆ. ಪರಿಶೀಲಿಸಿ: {url}",
        "ml": "പെൻഷൻ സിന്ദാ ഹൈ: നിങ്ങളുടെ ലൈഫ് സർട്ടിഫിക്കറ്റ് {cert} നൽകി. നിങ്ങളുടെ പെൻഷൻ തുടരും. പരിശോധിക്കാൻ: {url}",
        "mr": "पेन्शन ज़िंदा है: तुमचे हयात प्रमाणपत्र {cert} जारी झाले आहे. तुमची पेन्शन सुरू राहील. तपासा: {url}",
        "bn": "পেনশন জিন্দা হ্যায়: আপনার জীবন শংসাপত্র {cert} জারি করা হয়েছে। আপনার পেনশন চালু থাকবে। যাচাই করুন: {url}",
    },
    "review": {
        "en": "Pension Zinda Hai: Thank you. An officer will review your verification within 24 hours. Your pension is safe.",
        "hi": "पेंशन ज़िंदा है: धन्यवाद। एक अधिकारी 24 घंटे में आपके सत्यापन की जाँच करेंगे। आपकी पेंशन सुरक्षित है।",
        "ta": "பென்ஷன் ஜிந்தா ஹை: நன்றி. 24 மணி நேரத்தில் ஒரு அலுவலர் பரிசீலிப்பார். உங்கள் ஓய்வூதியம் பாதுகாப்பாக உள்ளது.",
        "te": "పెన్షన్ జిందా హై: ధన్యవాదాలు. 24 గంటల్లో ఒక అధికారి పరిశీలిస్తారు. మీ పెన్షన్ సురక్షితంగా ఉంది.",
        "kn": "ಪೆನ್ಷನ್ ಜಿಂದಾ ಹೈ: ಧನ್ಯವಾದಗಳು. 24 ಗಂಟೆಗಳಲ್ಲಿ ಒಬ್ಬ ಅಧಿಕಾರಿ ಪರಿಶೀಲಿಸುತ್ತಾರೆ. ನಿಮ್ಮ ಪಿಂಚಣಿ ಸುರಕ್ಷಿತವಾಗಿದೆ.",
        "ml": "പെൻഷൻ സിന്ദാ ഹൈ: നന്ദി. 24 മണിക്കൂറിനുള്ളിൽ ഒരു ഉദ്യോഗസ്ഥൻ പരിശോധിക്കും. നിങ്ങളുടെ പെൻഷൻ സുരക്ഷിതമാണ്.",
        "mr": "पेन्शन ज़िंदा है: धन्यवाद. 24 तासांत एक अधिकारी तपासणी करतील. तुमची पेन्शन सुरक्षित आहे.",
        "bn": "পেনশন জিন্দা হ্যায়: ধন্যবাদ। ২৪ ঘণ্টার মধ্যে একজন আধিকারিক পর্যালোচনা করবেন। আপনার পেনশন সুরক্ষিত।",
    },
    "retry": {
        "en": "Pension Zinda Hai: We could not complete your verification today. We will call you again soon. Your pension is safe.",
        "hi": "पेंशन ज़िंदा है: आज सत्यापन पूरा नहीं हो सका। हम जल्द ही फिर कॉल करेंगे। आपकी पेंशन सुरक्षित है।",
        "ta": "பென்ஷன் ஜிந்தா ஹை: இன்று சரிபார்ப்பு முடியவில்லை. விரைவில் மீண்டும் அழைப்போம். உங்கள் ஓய்வூதியம் பாதுகாப்பாக உள்ளது.",
        "te": "పెన్షన్ జిందా హై: ఈ రోజు ధృవీకరణ పూర్తి కాలేదు. త్వరలో మళ్ళీ కాల్ చేస్తాము. మీ పెన్షన్ సురక్షితంగా ఉంది.",
        "kn": "ಪೆನ್ಷನ್ ಜಿಂದಾ ಹೈ: ಇಂದು ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಳ್ಳಲಿಲ್ಲ. ಶೀಘ್ರದಲ್ಲೇ ಮತ್ತೆ ಕರೆ ಮಾಡುತ್ತೇವೆ. ನಿಮ್ಮ ಪಿಂಚಣಿ ಸುರಕ್ಷಿತವಾಗಿದೆ.",
        "ml": "പെൻഷൻ സിന്ദാ ഹൈ: ഇന്ന് പരിശോധന പൂർത്തിയായില്ല. ഉടൻ വീണ്ടും വിളിക്കും. നിങ്ങളുടെ പെൻഷൻ സുരക്ഷിതമാണ്.",
        "mr": "पेन्शन ज़िंदा है: आज पडताळणी पूर्ण होऊ शकली नाही. लवकरच पुन्हा कॉल करू. तुमची पेन्शन सुरक्षित आहे.",
        "bn": "পেনশন জিন্দা হ্যায়: আজ যাচাই সম্পূর্ণ হয়নি। শীঘ্রই আবার ফোন করব। আপনার পেনশন সুরক্ষিত।",
    },
}


def _notify(pensioner: Pensioner, decision: str, cert_no: str | None) -> None:
    """SMS the outcome (Twilio / MSG91 when configured, else logged). Never breaks the call flow."""
    try:
        from ..adapters.providers import get_sms

        from .sms_texts import result_text

        lang = pensioner.language
        name = (pensioner.full_name_native if lang != "en" and pensioner.full_name_native else pensioner.full_name) or ""
        url = f"{get_settings().citizen_portal_url}/verify/{cert_no}" if cert_no else ""
        text = result_text(decision, lang, name=name.split()[0] if name else "", cert=cert_no or "",
                           until=pensioner.certificate_valid_until, url=url)
        get_sms().send(pensioner.phone, decision, {"text": text, "certificate_number": cert_no or ""})
    except Exception:  # pragma: no cover
        import logging

        logging.getLogger("pzh.sms").exception("outcome SMS failed")


def no_input(db: Session, session: VerificationSession) -> dict:
    """The caller said nothing / pressed nothing. One gentle retry per step, then continue."""
    pensioner = session.pensioner
    if session.step in {"greet", "greet_retry"}:
        return handle_turn(db, session, b"", None, None)  # greet → greet_retry → challenge
    if session.step == "challenge":
        session.challenge = _digits()
        session.step = "challenge_retry"
        step = _step(session, pensioner, "challenge_retry")
        _turn(session, "system", "prompt", step["prompt_text"])
        return step
    return _finish(db, session, None)


def _name_dictionary(p: Pensioner) -> list[str]:
    """Hint words for Wispr Flow: the pensioner's own name and district improve name recognition."""
    words = [*(p.full_name or "").split(), *(p.full_name_native or "").split(), p.district or ""]
    return [w for w in words if w][:20]
