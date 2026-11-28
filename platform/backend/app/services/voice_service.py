"""Glue between raw uploads, the voice engines and stored voiceprints."""
from __future__ import annotations

import time

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Pensioner, Voiceprint
from ..voice.audio import SR, decode, normalise, phone_channel, quality, speech_only, to_wav_bytes
from ..voice.engines import calibrate, get_engine, raw_score
from .storage import get_storage, new_key

_BG_CACHE: dict[str, tuple[float, tuple[np.ndarray, np.ndarray] | None]] = {}


def load_upload(data: bytes) -> np.ndarray:
    return normalise(decode(data))


def for_embedding(x: np.ndarray, browser_channel: bool) -> np.ndarray:
    """Speech-only, and channel-matched to the phone network when audio came from a browser mic."""
    sp = speech_only(x)
    if browser_channel and get_settings().simulate_phone_channel:
        sp = phone_channel(sp)
    return sp


def sniff_ext(data: bytes) -> str:
    if data[:4] == b"RIFF":
        return "wav"
    if data[:4] == b"OggS":
        return "ogg"
    if data[:4] == b"\x1a\x45\xdf\xa3":
        return "webm"
    if data[4:8] == b"ftyp":
        return "m4a"
    if data[:3] == b"ID3" or data[:2] == b"\xff\xfb":
        return "mp3"
    return "bin"


def store_original(data: bytes, prefix: str) -> str:
    return get_storage().put(new_key(prefix, sniff_ext(data)), data)


def store_processed(x: np.ndarray, prefix: str) -> str:
    return get_storage().put(new_key(prefix, "wav"), to_wav_bytes(x))


def load_processed(key: str) -> np.ndarray:
    return decode(get_storage().get(key))


def background(db: Session) -> tuple[np.ndarray, np.ndarray] | None:
    """Cohort statistics for the lite engine: from stored voiceprints when there are enough."""
    eng = get_engine()
    if not hasattr(eng, "project"):
        return None
    cached = _BG_CACHE.get(eng.name)
    if cached and time.time() - cached[0] < 300:
        return cached[1]
    embs = db.execute(select(Voiceprint.embedding).where(Voiceprint.engine == eng.name, Voiceprint.active.is_(True)).limit(5000)).scalars().all()
    bg = None
    if len(embs) >= 30:
        arr = np.asarray(embs, dtype=np.float64)
        bg = (arr.mean(0), arr.std(0) + 1e-6)
    _BG_CACHE[eng.name] = (time.time(), bg)
    return bg


def score(db: Session, pensioner: Pensioner, emb: np.ndarray) -> tuple[float | None, float | None, str | None]:
    """Best calibrated match against the pensioner's active voiceprints (enrollment + adapted)."""
    eng = get_engine()
    vps = [v for v in pensioner.voiceprints if v.active and v.engine == eng.name]
    if not vps:
        return None, None, None
    bg = background(db)
    best = max(((raw_score(eng, emb, v.embedding, bg), v.id) for v in vps), key=lambda t: t[0])
    return round(calibrate(eng, best[0]), 4), round(best[0], 4), best[1]


def adapt(db: Session, pensioner: Pensioner, emb: np.ndarray) -> Voiceprint:
    """Keep at most 2 active voiceprints: the enrollment one + one adapted from a high-confidence call."""
    eng = get_engine()
    enrol = next((v for v in pensioner.voiceprints if v.active and v.kind == "enrollment" and v.engine == eng.name), None)
    for v in pensioner.voiceprints:
        if v.active and v.kind == "adapted":
            v.active = False
    base = np.asarray(enrol.embedding) if enrol else emb
    if hasattr(eng, "project"):
        new = 0.5 * base + 0.5 * emb
    else:
        new = base / (np.linalg.norm(base) + 1e-9) + emb / (np.linalg.norm(emb) + 1e-9)
        new = new / (np.linalg.norm(new) + 1e-9)
    vp = Voiceprint(pensioner_id=pensioner.id, kind="adapted", engine=eng.name, embedding=[float(v) for v in new],
                    quality_score=1.0, samples=(enrol.samples if enrol else 0) + 1, channel="phone", active=True)
    db.add(vp)
    return vp


__all__ = ["SR", "quality", "load_upload", "for_embedding", "store_original", "store_processed", "load_processed", "score", "adapt"]
