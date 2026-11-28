"""Audio decoding, phone-channel simulation, VAD and quality metrics."""
from __future__ import annotations

import shutil
import subprocess
from dataclasses import asdict, dataclass

import numpy as np
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 16000
_FFMPEG = shutil.which("ffmpeg")


class AudioError(ValueError):
    pass


def decode(data: bytes, sr: int = SR) -> np.ndarray:
    """Decode any container/codec (webm/opus, wav, mp3, ogg, amr...) to mono float32 at `sr`."""
    if not data:
        raise AudioError("empty audio")
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE" and _FFMPEG is None:
        return _decode_wav(data, sr)
    if _FFMPEG is None:
        raise AudioError("ffmpeg is not installed on the server")
    proc = subprocess.run(
        [_FFMPEG, "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", str(sr), "-f", "f32le", "pipe:1"],
        input=data,
        capture_output=True,
        timeout=60,
    )
    if proc.returncode != 0:
        raise AudioError(f"could not decode audio: {proc.stderr.decode(errors='ignore')[:200]}")
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def _decode_wav(data: bytes, sr: int) -> np.ndarray:
    import io
    import wave

    with wave.open(io.BytesIO(data)) as w:
        n, ch, width, rate = w.getnframes(), w.getnchannels(), w.getsampwidth(), w.getframerate()
        raw = w.readframes(n)
    if width != 2:
        raise AudioError("only 16-bit PCM wav supported without ffmpeg")
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    if rate != sr:
        from math import gcd

        g = gcd(rate, sr)
        x = resample_poly(x, sr // g, rate // g).astype(np.float32)
    return x


def to_wav_bytes(x: np.ndarray, sr: int = SR) -> bytes:
    import io
    import wave

    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())
    return buf.getvalue()


def phone_channel(x: np.ndarray, sr: int = SR) -> np.ndarray:
    """Simulate a narrowband G.711 phone channel: 300–3400 Hz band, 8 kHz, μ-law, back to `sr`.

    Enrollment captured on a browser mic is passed through this before embedding so that
    enrollment and phone verification audio live in the same acoustic channel (channel
    mismatch is the largest single source of speaker-verification error in telephony).
    """
    if len(x) < sr // 10:
        return x
    sos = butter(6, [300, 3400], btype="bandpass", fs=sr, output="sos")
    y = sosfiltfilt(sos, x)
    y8 = resample_poly(y, 1, sr // 8000)
    mu = 255.0
    y8 = np.clip(y8, -1, 1)
    comp = np.sign(y8) * np.log1p(mu * np.abs(y8)) / np.log1p(mu)
    comp = np.round(comp * 127) / 127  # 8-bit quantisation
    exp = np.sign(comp) * (np.power(1 + mu, np.abs(comp)) - 1) / mu
    return resample_poly(exp, sr // 8000, 1).astype(np.float32)


def frame_energy(x: np.ndarray, sr: int = SR, win: float = 0.025, hop: float = 0.010) -> np.ndarray:
    w, h = int(sr * win), int(sr * hop)
    if len(x) < w:
        return np.array([float(np.mean(x**2)) if len(x) else 0.0])
    n = 1 + (len(x) - w) // h
    idx = np.arange(w)[None, :] + h * np.arange(n)[:, None]
    return np.var(x[idx], axis=1)  # per-frame variance: immune to DC offset / mains hum drift


def vad_mask(x: np.ndarray, sr: int = SR) -> np.ndarray:
    """Energy VAD with an adaptive threshold. Returns a boolean mask per 10 ms frame."""
    e = frame_energy(x, sr)
    if e.size == 0:
        return np.zeros(0, dtype=bool)
    db = 10 * np.log10(e + 1e-10)
    noise = np.percentile(db, 15)
    peak = np.percentile(db, 95)
    thr = max(noise + 0.35 * (peak - noise), -55.0)
    mask = db > thr
    # smooth: fill gaps < 150 ms, drop blips < 80 ms
    from scipy.ndimage import binary_closing, binary_opening

    mask = binary_closing(mask, structure=np.ones(15))
    mask = binary_opening(mask, structure=np.ones(8))
    return mask


def speech_only(x: np.ndarray, sr: int = SR) -> np.ndarray:
    mask = vad_mask(x, sr)
    if not mask.any():
        return x[:0]
    h = int(sr * 0.010)
    keep = np.repeat(mask, h)
    keep = np.pad(keep, (0, max(0, len(x) - len(keep))))[: len(x)]
    return x[keep]


@dataclass
class Quality:
    duration_s: float
    speech_ratio: float
    snr_db: float
    clipping: float
    ok: bool
    issues: list[str]

    def dict(self) -> dict:
        return asdict(self)


def quality(x: np.ndarray, sr: int = SR, min_speech_s: float = 2.0) -> Quality:
    dur = len(x) / sr
    issues: list[str] = []
    if dur < 0.3:
        return Quality(round(dur, 2), 0.0, 0.0, 0.0, False, ["too_short"])
    mask = vad_mask(x, sr)
    e = frame_energy(x, sr)
    ratio = float(mask.mean()) if mask.size else 0.0
    speech_e = e[mask[: len(e)]] if mask.any() else np.array([1e-10])
    noise_e = e[~mask[: len(e)]] if (~mask).any() else np.array([np.percentile(e, 5) + 1e-10])
    snr = float(10 * np.log10((speech_e.mean() + 1e-10) / (noise_e.mean() + 1e-10)))
    clip = float(np.mean(np.abs(x) > 0.985))
    speech_s = ratio * dur
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    if peak < 0.02:
        issues.append("too_quiet")
    if speech_s < min_speech_s:
        issues.append("not_enough_speech")
    if snr < 10:
        issues.append("noisy")
    if clip > 0.01:
        issues.append("clipping")
    return Quality(round(dur, 2), round(ratio, 3), round(snr, 1), round(clip, 4), not issues, issues)


def normalise(x: np.ndarray) -> np.ndarray:
    x = x - np.mean(x) if len(x) else x
    peak = np.max(np.abs(x)) if len(x) else 0
    return (x / peak * 0.9).astype(np.float32) if peak > 1e-4 else x.astype(np.float32)
