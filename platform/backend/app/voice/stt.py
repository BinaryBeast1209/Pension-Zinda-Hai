"""Speech-to-text behind one interface, plus multilingual digit extraction.

The verification flow only needs STT for one thing: checking that the caller repeated the
random challenge digits (liveness). Digits are a tiny closed vocabulary, so we normalise
spoken number words in Hindi, Tamil, Telugu and English to 0-9.

- HintSTT:    trusts a transcript produced on the client (browser SpeechRecognition) — for the
              web simulator and demos only. Never enable in production telephony.
- WhisperSTT: faster-whisper on the server (GPU recommended). Production engine.
"""
from __future__ import annotations

import logging
import re
import unicodedata
from functools import lru_cache
from typing import Protocol

import numpy as np

from ..config import get_settings

log = logging.getLogger(__name__)


class STT(Protocol):
    name: str

    def transcribe(self, x: np.ndarray, language: str, hint: str | None = None) -> str | None: ...


class HintSTT:
    name = "client-hint"

    def transcribe(self, x: np.ndarray, language: str, hint: str | None = None) -> str | None:
        return hint.strip() if hint else None


class WhisperSTT:  # pragma: no cover - needs faster-whisper
    name = "faster-whisper"

    def __init__(self, model: str):
        from faster_whisper import WhisperModel

        try:
            self.model = WhisperModel(model, device="cuda", compute_type="float16")
        except Exception:
            self.model = WhisperModel(model, device="cpu", compute_type="int8")

    def transcribe(self, x: np.ndarray, language: str, hint: str | None = None) -> str | None:
        segments, _ = self.model.transcribe(
            x.astype(np.float32), language=language if language != "en" else "en", beam_size=1,
            vad_filter=True, condition_on_previous_text=False, no_speech_threshold=0.6,
        )
        text = " ".join(s.text for s in segments if s.no_speech_prob < 0.6).strip()
        return text or None


WISPR_DIGITS = {
    "en": ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"],
    "hi": ["शून्य", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ"],
    "ta": ["பூஜ்ஜியம்", "ஒன்று", "இரண்டு", "மூன்று", "நான்கு", "ஐந்து", "ஆறு", "ஏழு", "எட்டு", "ஒன்பது"],
    "te": ["సున్నా", "ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు", "ఆరు", "ఏడు", "ఎనిమిది", "తొమ్మిది"],
    "kn": ["ಸೊನ್ನೆ", "ಒಂದು", "ಎರಡು", "ಮೂರು", "ನಾಲ್ಕು", "ಐದು", "ಆರು", "ಏಳು", "ಎಂಟು", "ಒಂಬತ್ತು"],
    "ml": ["പൂജ്യം", "ഒന്ന്", "രണ്ട്", "മൂന്ന്", "നാല്", "അഞ്ച്", "ആറ്", "ഏഴ്", "എട്ട്", "ഒൻപത്"],
    "mr": ["शून्य", "एक", "दोन", "तीन", "चार", "पाच", "सहा", "सात", "आठ", "नऊ"],
    "bn": ["শূন্য", "এক", "দুই", "তিন", "চার", "পাঁচ", "ছয়", "সাত", "আট", "নয়"],
}


WISPR_STATS = {"requests": 0, "ok": 0, "failed": 0, "total_ms": 0.0, "last_error": None, "last_ok_at": None}


class WisprFlowSTT:
    """Wispr Flow Voice Interface API — https://api-docs.wisprflow.ai/rest_api_transcribe

    POST {api_url}  Authorization: Bearer <key>
    {"audio": <base64 16 kHz PCM16 WAV>, "language": ["ta"], "context": {"app": {"type": "other"},
     "dictionary_context": [...]}}  ->  {"text": "...", "detected_language": "ta", ...}

    Wispr Flow is the primary speech-to-text of the platform:
      - the liveness challenge on every call (phone and web) — "repeat 4 7 2 9"
      - transcripts of what the pensioner said, shown to reviewing officers
      - officer dictation and voice-filled registration forms
    """

    name = "wispr-flow"

    def __init__(self, api_key: str, api_url: str) -> None:
        self.api_key = api_key
        self.api_url = api_url

    def transcribe_detail(self, x: np.ndarray, language: str | None, dictionary: list[str] | None = None,
                          app_type: str = "other") -> dict | None:
        """Returns {"text", "language", "ms"} or None on failure."""
        if len(x) < 1600:  # < 0.1 s of audio
            return None
        import base64
        import time
        from datetime import datetime, timezone

        import httpx

        from .audio import SR, to_wav_bytes

        langs = [language] if language in WISPR_DIGITS else ["en", "hi", "ta", "te", "kn", "ml", "mr", "bn"]
        body = {
            "audio": base64.b64encode(to_wav_bytes(x, SR)).decode(),
            "language": langs,
            "context": {"app": {"type": app_type},
                        "dictionary_context": dictionary if dictionary is not None else WISPR_DIGITS.get(language or "", [])},
        }
        WISPR_STATS["requests"] += 1
        t0 = time.perf_counter()
        try:
            r = httpx.post(self.api_url, headers={"Authorization": f"Bearer {self.api_key}"}, json=body, timeout=20)
            r.raise_for_status()
            data = r.json()
            ms = (time.perf_counter() - t0) * 1000
            WISPR_STATS["ok"] += 1
            WISPR_STATS["total_ms"] += ms
            WISPR_STATS["last_ok_at"] = datetime.now(timezone.utc).isoformat()
            log.info("Wispr Flow transcribed %.1fs of audio in %.0f ms", len(x) / SR, ms)
            return {"text": (data.get("text") or "").strip(), "language": data.get("detected_language") or language,
                    "ms": round(ms)}
        except Exception as exc:
            WISPR_STATS["failed"] += 1
            detail = getattr(getattr(exc, "response", None), "text", "")[:200]
            WISPR_STATS["last_error"] = f"{exc} {detail}".strip()[:300]
            log.warning("Wispr Flow STT failed (%s %s)", exc, detail)
            return None

    def transcribe(self, x: np.ndarray, language: str, hint: str | None = None,
                   dictionary: list[str] | None = None) -> str | None:
        d = self.transcribe_detail(x, language, dictionary)
        if d and d["text"]:
            return d["text"]
        return hint.strip() if hint else None


def wispr() -> WisprFlowSTT | None:
    s = get_settings()
    return WisprFlowSTT(s.wispr_flow_api_key, s.wispr_flow_api_url) if s.wispr_flow_api_key else None


def transcribe_meta(x: np.ndarray, language: str, hint: str | None = None,
                    dictionary: list[str] | None = None, hint_source: str = "browser") -> tuple[str | None, str]:
    """Transcribe with provenance: Wispr Flow first, then server Whisper, then the client/telephony hint.

    Returns (text, engine) where engine ∈ wispr-flow | faster-whisper | browser | twilio | none.
    """
    s = get_settings()
    if hint_source == "wispr-flow" and hint:  # already transcribed by Wispr Flow upstream (phone calls)
        return hint.strip(), "wispr-flow"
    if s.stt_engine in {"auto", "wispr"} and len(x) >= 1600:
        w = wispr()
        if w:
            d = w.transcribe_detail(x, language, dictionary)
            if d and d["text"]:
                return d["text"], w.name
    if s.stt_engine in {"auto", "whisper"} and len(x) >= 1600 and not (hint and hint.strip()):
        try:
            t = _whisper_stt().transcribe(x, language)
            if t:
                return t, "faster-whisper"
        except Exception as exc:  # pragma: no cover
            log.warning("whisper failed: %s", exc)
    if hint and hint.strip():
        return hint.strip(), hint_source
    return None, "none"


_PROBE: dict = {"at": 0.0, "result": None}


def wispr_probe(force: bool = False) -> dict:
    """Live connectivity check against the Wispr Flow API (cached 60 s)."""
    import time

    if not force and _PROBE["result"] and time.time() - _PROBE["at"] < 60:
        return _PROBE["result"]
    w = wispr()
    if not w:
        res = {"status": "mock", "detail": "WISPR_FLOW_API_KEY not set — browser speech recognition is used instead"}
    else:
        from .audio import SR

        t = np.arange(SR) / SR
        tone = (0.2 * np.sin(2 * np.pi * 220 * t) * np.hanning(len(t))).astype(np.float32)  # 1 s probe
        d = w.transcribe_detail(tone, "en")
        if d is not None:
            res = {"status": "live", "detail": f"Connected · {d['ms']} ms round-trip"}
        else:
            res = {"status": "error", "detail": f"Wispr Flow API error: {WISPR_STATS['last_error'] or 'unreachable'}"}
    _PROBE.update(at=time.time(), result=res)
    return res


@lru_cache
def get_stt() -> STT:
    s = get_settings()
    if s.stt_engine == "wispr" or (s.stt_engine == "auto" and s.wispr_flow_api_key):
        if not s.wispr_flow_api_key:
            log.warning("WISPR_FLOW_API_KEY not set; falling back to client-hint STT")
            return HintSTT()
        return WisprFlowSTT(s.wispr_flow_api_key, s.wispr_flow_api_url)
    if s.stt_engine == "whisper":
        return _whisper_stt()
    return HintSTT()


@lru_cache(maxsize=1)
def _whisper_stt() -> "WhisperSTT":
    return WhisperSTT(get_settings().whisper_model)


# ---------------------------------------------------------------- digit normalisation

_WORDS: dict[str, str] = {}


def _add(digit: int, *words: str) -> None:
    for w in words:
        _WORDS[unicodedata.normalize("NFC", w.lower())] = str(digit)


# English
_add(0, "zero", "oh", "o")
_add(1, "one", "won")
_add(2, "two", "to", "too")
_add(3, "three", "tree")
_add(4, "four", "for", "fore")
_add(5, "five")
_add(6, "six")
_add(7, "seven")
_add(8, "eight", "ate")
_add(9, "nine")
# Hindi (Devanagari + common romanisations)
_add(0, "शून्य", "जीरो", "ज़ीरो", "shunya", "sunya")
_add(1, "एक", "ek")
_add(2, "दो", "do")
_add(3, "तीन", "teen", "tin")
_add(4, "चार", "char", "chaar")
_add(5, "पांच", "पाँच", "panch", "paanch")
_add(6, "छह", "छः", "छे", "chhah", "chhe", "che")
_add(7, "सात", "saat", "sat")
_add(8, "आठ", "aath", "ath")
_add(9, "नौ", "nau", "now")
# Tamil
_add(0, "பூஜ்ஜியம்", "சுழியம்", "பூஜ்யம்", "poojyam")
_add(1, "ஒன்று", "ஒண்ணு", "onru", "onnu")
_add(2, "இரண்டு", "ரெண்டு", "irandu", "rendu")
_add(3, "மூன்று", "மூணு", "moonru", "moonu")
_add(4, "நான்கு", "நாலு", "naangu", "naalu")
_add(5, "ஐந்து", "அஞ்சு", "aindhu", "anju")
_add(6, "ஆறு", "aaru")
_add(7, "ஏழு", "ezhu", "yezhu")
_add(8, "எட்டு", "ettu")
_add(9, "ஒன்பது", "onbathu", "ombadhu")
# Telugu
_add(0, "సున్నా", "sunna")
_add(1, "ఒకటి", "okati")
_add(2, "రెండు", "rendu")
_add(3, "మూడు", "moodu", "mudu")
_add(4, "నాలుగు", "naalugu", "nalugu")
_add(5, "ఐదు", "aidu", "aidhu")
_add(6, "ఆరు", "aaru")
_add(7, "ఏడు", "edu", "yedu")
_add(8, "ఎనిమిది", "enimidi")
_add(9, "తొమ్మిది", "tommidi")

# Kannada
_add(0, "ಸೊನ್ನೆ", "sonne")
_add(1, "ಒಂದು", "ondu")
_add(2, "ಎರಡು", "eradu")
_add(3, "ಮೂರು", "mooru")
_add(4, "ನಾಲ್ಕು", "naalku", "nalku")
_add(5, "ಐದು", "aidu")
_add(6, "ಆರು")
_add(7, "ಏಳು", "elu", "yelu")
_add(8, "ಎಂಟು", "entu")
_add(9, "ಒಂಬತ್ತು", "ombattu")
# Malayalam
_add(0, "പൂജ്യം", "poojyam")
_add(1, "ഒന്ന്", "onnu")
_add(2, "രണ്ട്", "randu")
_add(3, "മൂന്ന്", "moonnu")
_add(4, "നാല്", "naalu")
_add(5, "അഞ്ച്", "anchu")
_add(6, "ആറ്")
_add(7, "ഏഴ്")
_add(8, "എട്ട്")
_add(9, "ഒൻപത്", "ഒമ്പത്", "onpathu", "ombathu")
# Marathi (Devanagari words that differ from Hindi)
_add(2, "दोन", "don")
_add(5, "पाच", "paach")
_add(6, "सहा", "saha")
_add(9, "नऊ")
# Bengali
_add(0, "শূন্য", "shunno")
_add(1, "এক")
_add(2, "দুই", "dui")
_add(3, "তিন")
_add(4, "চার")
_add(5, "পাঁচ", "পাচ")
_add(6, "ছয়", "ছয়", "chhoy", "choy")
_add(7, "সাত")
_add(8, "আট", "aat")
_add(9, "নয়", "নয়", "noy")

# English number words as Indian speech recognisers often write them in the local script
# (a pensioner saying "four seven" may come back as "ஃபோர் செவன்" / "फोर सेवन").
_add(0, "ஜீரோ", "जीरो", "ज़ीरो", "జీరో", "ಜೀರೋ", "സീറോ", "জিরো")
_add(1, "ஒன்", "वन", "వన్", "ವನ್", "വൺ", "ওয়ান")
_add(2, "டூ", "டு", "टू", "టూ", "ಟೂ", "ടൂ", "টু")
_add(3, "த்ரீ", "திரீ", "थ्री", "త్రీ", "ತ್ರೀ", "ത്രീ", "থ্রি")
_add(4, "ஃபோர்", "போர்", "फोर", "फ़ोर", "ఫోర్", "ಫೋರ್", "ഫോർ", "ফোর")
_add(5, "ஃபைவ்", "பைவ்", "फाइव", "फ़ाइव", "ఫైవ్", "ಫೈವ್", "ഫൈവ്", "ফাইভ")
_add(6, "சிக்ஸ்", "सिक्स", "సిక్స్", "ಸಿಕ್ಸ್", "സിക്സ്", "সিক্স")
_add(7, "செவன்", "सेवन", "సెవెన్", "ಸೆವೆನ್", "സെവൻ", "সেভেন")
_add(8, "எய்ட்", "एट", "ఎయిట్", "ಎಯ್ಟ್", "എയ്റ്റ്", "এইট")
_add(9, "நைன்", "नाइन", "నైన్", "ನೈನ್", "നൈൻ", "নাইন")
# Common Tamil spoken variants
_add(4, "நாலு", "நால்")
_add(9, "ஒம்பது", "ஒம்போது")
_add(2, "ரெண்")

_NATIVE_DIGITS = str.maketrans("०१२३४५६७८९௦௧௨௩௪௫௬௭௮௯౦౧౨౩౪౫౬౭౮౯೦೧೨೩೪೫೬೭೮೯൦൧൨൩൪൫൬൭൮൯০১২৩৪৫৬৭৮৯", "0123456789" * 6)


def extract_digits(text: str | None) -> str:
    if not text:
        return ""
    t = unicodedata.normalize("NFC", text.lower()).translate(_NATIVE_DIGITS)
    out: list[str] = []
    for tok in re.findall(r"\d+|[^\s\d,.\-–—।!?]+", t):
        if tok.isdigit():
            out.extend(tok)
        elif tok in _WORDS:
            out.append(_WORDS[tok])
        else:
            out.extend(_scan_words(tok))
    return "".join(out)


def _scan_words(tok: str) -> list[str]:
    """Number words run together or with a suffix ("நாலுஏழு", "fourseven", "ஏழுங்க"): greedy longest match."""
    found: list[str] = []
    i = 0
    words = sorted(_WORDS, key=len, reverse=True)
    while i < len(tok):
        for w in words:
            if len(w) >= 2 and tok.startswith(w, i):
                found.append(_WORDS[w])
                i += len(w)
                break
        else:
            i += 1
    return found


def digit_match(expected: str, heard: str) -> float:
    """Similarity of digit strings (1 - normalised edit distance)."""
    a, b = expected, heard
    if not a:
        return 0.0
    if not b:
        return 0.0
    dp = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev, dp[0] = dp[0], i
        for j, cb in enumerate(b, 1):
            cur = min(dp[j] + 1, dp[j - 1] + 1, prev + (ca != cb))
            prev, dp[j] = dp[j], cur
    return max(0.0, 1.0 - dp[len(b)] / max(len(a), len(b)))
