"""Server-side Text-to-Speech for real phone calls (Twilio Media Streams & Exotel Voicebot).

Supports:
- gemini:   Gemini API speech generation (GEMINI_API_KEY) — natural Hindi/Tamil/Telugu voices
- google:   Google Cloud Text-to-Speech (REST API with GOOGLE_TTS_API_KEY)
- azure:    Azure Cognitive Services Speech (AZURE_SPEECH_KEY + AZURE_SPEECH_REGION)
- none:     No-op fallback when no TTS provider key is configured
"""
from __future__ import annotations

import base64
import logging
from functools import lru_cache
from math import gcd
from typing import Protocol

import numpy as np
from scipy.signal import resample_poly

from ..config import get_settings
from .audio import decode

log = logging.getLogger("pzh.tts")

_VOICE_MAP_GOOGLE = {
    "en-IN": ("en-IN", "en-IN-Neural2-A"),
    "hi-IN": ("hi-IN", "hi-IN-Neural2-A"),
    "ta-IN": ("ta-IN", "ta-IN-Standard-A"),
    "te-IN": ("te-IN", "te-IN-Standard-A"),
    "kn-IN": ("kn-IN", "kn-IN-Standard-A"),
    "ml-IN": ("ml-IN", "ml-IN-Standard-A"),
    "mr-IN": ("mr-IN", "mr-IN-Standard-A"),
    "bn-IN": ("bn-IN", "bn-IN-Standard-A"),
}


def pcm16_to_mulaw(pcm_8k: np.ndarray) -> bytes:
    """Encode 8 kHz float32 [-1, 1] audio to G.711 μ-law bytes."""
    pcm = np.clip((pcm_8k * 32767.0).astype(np.int32), -32635, 32635)
    sign = np.where(pcm < 0, 0x80, 0x00)
    pcm = np.abs(pcm) + 0x84
    exp = np.clip(np.floor(np.log2(pcm)).astype(np.int32) - 7, 0, 7)
    mant = (pcm >> (exp + 3)) & 0x0F
    return (~(sign | (exp << 4) | mant) & 0xFF).astype(np.uint8).tobytes()


def to_phone_8k(audio_bytes: bytes, encoding: str = "mulaw") -> bytes:
    """Convert any WAV/MP3 TTS output to 8 kHz μ-law (Twilio) or 16-bit PCM (Exotel)."""
    x16 = decode(audio_bytes, sr=16000)
    g = gcd(16000, 8000)
    x8 = np.clip(resample_poly(x16, 8000 // g, 16000 // g), -1.0, 1.0).astype(np.float32)
    if encoding == "mulaw":
        return pcm16_to_mulaw(x8)
    return (x8 * 32767.0).astype(np.int16).tobytes()


class TTS(Protocol):
    name: str

    def synthesize(self, text: str, tts_lang: str, encoding: str = "mulaw") -> bytes | None: ...


class NullTTS:
    name = "none"

    def synthesize(self, text: str, tts_lang: str, encoding: str = "mulaw") -> bytes | None:
        return None


class GoogleTTS:  # pragma: no cover - needs API key
    name = "google"

    def __init__(self, api_key: str) -> None:
        self.api_key = api_key

    def synthesize(self, text: str, tts_lang: str, encoding: str = "mulaw") -> bytes | None:
        import httpx

        lang_code, voice_name = _VOICE_MAP_GOOGLE.get(tts_lang, ("en-IN", "en-IN-Neural2-A"))
        try:
            r = httpx.post(
                f"https://texttospeech.googleapis.com/v1/text:synthesize?key={self.api_key}",
                json={
                    "input": {"text": text},
                    "voice": {"languageCode": lang_code, "name": voice_name},
                    "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": 16000},
                },
                timeout=15,
            )
            r.raise_for_status()
            raw = base64.b64decode(r.json()["audioContent"])
            return to_phone_8k(raw, encoding=encoding)
        except Exception as exc:
            log.warning("Google TTS failed (%s)", exc)
            return None


class AzureTTS:  # pragma: no cover - needs API key
    name = "azure"

    def __init__(self, key: str, region: str) -> None:
        self.key = key
        self.region = region

    def synthesize(self, text: str, tts_lang: str, encoding: str = "mulaw") -> bytes | None:
        import httpx
        from xml.sax.saxutils import escape

        voice = {
            "en-IN": "en-IN-NeerjaNeural",
            "hi-IN": "hi-IN-SwaraNeural",
            "ta-IN": "ta-IN-PallaviNeural",
            "te-IN": "te-IN-ShrutiNeural",
            "kn-IN": "kn-IN-SapnaNeural",
            "ml-IN": "ml-IN-SobhanaNeural",
            "mr-IN": "mr-IN-AarohiNeural",
            "bn-IN": "bn-IN-TanishaaNeural",
        }.get(tts_lang, "en-IN-NeerjaNeural")
        ssml = f"<speak version='1.0' xml:lang='{tts_lang}'><voice name='{voice}'>{escape(text)}</voice></speak>"
        try:
            r = httpx.post(
                f"https://{self.region}.tts.speech.microsoft.com/cognitiveservices/v1",
                headers={
                    "Ocp-Apim-Subscription-Key": self.key,
                    "Content-Type": "application/ssml+xml",
                    "X-Microsoft-OutputFormat": "riff-16khz-16bit-mono-pcm",
                },
                content=ssml.encode("utf-8"),
                timeout=15,
            )
            r.raise_for_status()
            return to_phone_8k(r.content, encoding=encoding)
        except Exception as exc:
            log.warning("Azure TTS failed (%s)", exc)
            return None


GEMINI_STYLE = {
    "hi-IN": "Speak in Hindi, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
    "ta-IN": "Speak in Tamil, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
    "te-IN": "Speak in Telugu, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
    "en-IN": "Speak in Indian English, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
    "kn-IN": "Speak in Kannada, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
    "ml-IN": "Speak in Malayalam, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
    "mr-IN": "Speak in Marathi, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
    "bn-IN": "Speak in Bengali, slowly, warmly and clearly, like a respectful government officer talking to an elderly person:",
}
GEMINI_FALLBACK_MODELS = ("gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts")


class GeminiTTS:  # pragma: no cover - needs API key
    """Gemini API text-to-speech. Returns raw 24 kHz 16-bit mono PCM, which we resample for the phone."""

    name = "gemini"

    def __init__(self, api_key: str, model: str, voice: str) -> None:
        self.api_key = api_key
        self.models = [model] + [m for m in GEMINI_FALLBACK_MODELS if m != model]
        self.voice = voice

    def pcm24k(self, text: str, tts_lang: str) -> np.ndarray | None:
        import httpx

        body = {
            "contents": [{"parts": [{"text": f"{GEMINI_STYLE.get(tts_lang, GEMINI_STYLE['en-IN'])} {text}"}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": self.voice}}},
            },
        }
        for model in self.models:
            try:
                r = httpx.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
                    json=body, timeout=30,
                )
                if r.status_code == 404:
                    continue  # model name retired — try the next one
                r.raise_for_status()
                parts = r.json()["candidates"][0]["content"]["parts"]
                data = next(p["inlineData"]["data"] for p in parts if "inlineData" in p)
                pcm = np.frombuffer(base64.b64decode(data), dtype=np.int16).astype(np.float32) / 32768.0
                return pcm
            except Exception as exc:
                log.warning("Gemini TTS (%s) failed: %s %s", model, exc, getattr(getattr(exc, "response", None), "text", "")[:200])
                return None
        return None

    def synthesize(self, text: str, tts_lang: str, encoding: str = "mulaw") -> bytes | None:
        pcm = self.pcm24k(text, tts_lang)
        if pcm is None or not len(pcm):
            return None
        x8 = np.clip(resample_poly(pcm, 1, 3), -1.0, 1.0).astype(np.float32)  # 24k -> 8k
        if encoding == "mulaw":
            return pcm16_to_mulaw(x8)
        return (x8 * 32767.0).astype(np.int16).tobytes()

    def wav(self, text: str, tts_lang: str) -> bytes | None:
        pcm = self.pcm24k(text, tts_lang)
        if pcm is None or not len(pcm):
            return None
        from .audio import to_wav_bytes

        return to_wav_bytes(np.clip(resample_poly(pcm, 1, 3), -1, 1).astype(np.float32), 8000)


_WAV_CACHE: dict[str, bytes] = {}


def prompt_wav(text: str, tts_lang: str) -> bytes | None:
    """8 kHz WAV of a prompt for <Play>, cached in memory (prompts repeat across calls)."""
    import hashlib

    key = hashlib.sha256(f"{tts_lang}|{text}".encode()).hexdigest()
    if key in _WAV_CACHE:
        return _WAV_CACHE[key]
    tts = get_tts()
    wav: bytes | None = None
    if hasattr(tts, "wav"):
        wav = tts.wav(text, tts_lang)  # type: ignore[attr-defined]
    else:
        mulaw = tts.synthesize(text, tts_lang, encoding="pcm16")
        if mulaw:
            from .audio import to_wav_bytes

            wav = to_wav_bytes(np.frombuffer(mulaw, dtype=np.int16).astype(np.float32) / 32768.0, 8000)
    if wav:
        if len(_WAV_CACHE) > 500:
            _WAV_CACHE.clear()
        _WAV_CACHE[key] = wav
    return wav


@lru_cache
def get_tts() -> TTS:
    s = get_settings()
    if s.tts_provider in {"auto", "gemini"} and s.gemini_api_key:
        return GeminiTTS(s.gemini_api_key, s.gemini_tts_model, s.gemini_tts_voice)
    if s.tts_provider in {"auto", "google"} and s.google_tts_api_key:
        return GoogleTTS(s.google_tts_api_key)
    if s.tts_provider in {"auto", "azure"} and s.azure_speech_key and s.azure_speech_region:
        return AzureTTS(s.azure_speech_key, s.azure_speech_region)
    return NullTTS()


def _legacy_get_tts() -> TTS:  # kept for reference: explicit provider selection
    s = get_settings()
    if s.tts_provider == "google" and s.google_tts_api_key:
        return GoogleTTS(s.google_tts_api_key)
    if s.tts_provider == "azure" and s.azure_speech_key and s.azure_speech_region:
        return AzureTTS(s.azure_speech_key, s.azure_speech_region)
    return NullTTS()
