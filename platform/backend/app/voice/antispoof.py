"""Presentation-attack (replay / synthetic voice) detection.

- OnnxAntiSpoof: runs an AASIST-style countermeasure exported to ONNX (input: 1 x 64600 raw
  16 kHz waveform, output: logits [spoof, bona fide]). This is the recommended pilot engine.
- HeuristicAntiSpoof: lightweight signal checks (digital silence, unnaturally flat pitch,
  missing breath noise). It catches only crude attacks and exists so the pipeline runs
  without a model file. Its scores are labelled "heuristic" in reason codes.
"""
from __future__ import annotations

import logging
from functools import lru_cache
from typing import Protocol

import numpy as np

from ..config import get_settings
from .audio import SR, frame_energy, vad_mask

log = logging.getLogger(__name__)


class AntiSpoof(Protocol):
    name: str

    def bona_fide(self, x: np.ndarray) -> float: ...


class HeuristicAntiSpoof:
    name = "heuristic"

    def bona_fide(self, x: np.ndarray) -> float:
        """Heuristic 'liveness of the voice' score in [0,1]; higher = more likely a real human.

        Combines a few cues that replayed, synthesised or voice-converted audio tends to disturb:
        the inter-word noise floor (spliced / TTS audio is often digitally silent), how much the
        pitch varies over the utterance (clones are often flatter), and short-term pitch jitter
        (real voices micro-wobble period to period; resynthesised audio is unnaturally smooth).
        Phone-robust: all cues are F0- or energy-based and survive band-limiting. It is a HEURISTIC,
        not a trained deepfake detector — a convincing clone can still pass. Used watch-only.
        """
        if len(x) < SR // 2:
            return 0.5
        e = frame_energy(x)
        mask = vad_mask(x)
        noise = e[~mask[: len(e)]] if (~mask).any() else e
        floor_db = 10 * np.log10(np.median(noise) + 1e-12)
        score = 0.9

        # 1. Inter-word noise floor: perfect digital silence is typical of TTS / spliced audio.
        if floor_db < -95:
            score -= 0.30
        elif floor_db < -80:
            score -= 0.12

        f0 = _pitch_track(x)
        if len(f0) > 20:
            mean_f0 = float(np.mean(f0)) + 1e-9
            # 2. Overall pitch variation: humans rarely hold a near-constant pitch.
            cv = float(np.std(f0)) / mean_f0
            if cv < 0.015:
                score -= 0.28
            elif cv < 0.03:
                score -= 0.10
            # 3. Short-term jitter: natural voices wobble period to period; resynthesis smooths it out.
            jitter = float(np.mean(np.abs(np.diff(f0)))) / mean_f0
            if jitter < 0.004:
                score -= 0.18
            elif jitter < 0.008:
                score -= 0.07

        return float(np.clip(score, 0.0, 1.0))


def _pitch_track(x: np.ndarray, sr: int = SR) -> np.ndarray:
    """Crude autocorrelation pitch per 40 ms voiced frame (70–400 Hz)."""
    w, h = int(0.04 * sr), int(0.02 * sr)
    out = []
    lo, hi = sr // 400, sr // 70
    for i in range(0, len(x) - w, h):
        f = x[i : i + w] - np.mean(x[i : i + w])
        if np.mean(f**2) < 1e-4:
            continue
        ac = np.correlate(f, f, "full")[w - 1 :]
        if ac[0] <= 0:
            continue
        seg = ac[lo:hi]
        lag = int(np.argmax(seg)) + lo
        if ac[lag] / ac[0] > 0.45:
            out.append(sr / lag)
    return np.asarray(out)


class OnnxAntiSpoof:  # pragma: no cover - needs model file
    name = "aasist-onnx"

    def __init__(self, path: str):
        import onnxruntime as ort

        self.sess = ort.InferenceSession(path, providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
        self.inp = self.sess.get_inputs()[0].name
        self.n = 64600

    def bona_fide(self, x: np.ndarray) -> float:
        if len(x) < self.n:
            x = np.tile(x, int(np.ceil(self.n / max(len(x), 1))))
        scores = []
        for start in range(0, max(1, len(x) - self.n + 1), self.n):
            seg = x[start : start + self.n][None, :].astype(np.float32)
            logits = self.sess.run(None, {self.inp: seg})[0][0]
            e = np.exp(logits - np.max(logits))
            scores.append(float(e[1] / e.sum()))
        return float(np.mean(scores))


class DhwaniAntiSpoof:  # pragma: no cover - needs model file
    """Dhwani multilingual (EN/HI/TA/TE/ML) wav2vec2-XLS-R + AASIST deepfake detector (ONNX).

    Matches that model's published contract: 16 kHz mono float32, 48000 samples (3 s, pad/truncate),
    normalised to zero mean / unit variance, input shape (1, 48000). Output is two logits; after
    softmax, index 1 is the spoof probability, so bona-fide = 1 - spoof.
    """

    name = "dhwani-w2v2-aasist"

    def __init__(self, path: str):
        import onnxruntime as ort

        self.sess = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
        self.inp = self.sess.get_inputs()[0].name
        self.n = 48000

    def bona_fide(self, x: np.ndarray) -> float:
        a = np.asarray(x, dtype=np.float32)[: self.n]
        if len(a) < self.n:
            a = np.pad(a, (0, self.n - len(a)))
        a = (a - a.mean()) / np.sqrt(a.var() + 1e-5)
        logits = self.sess.run(None, {self.inp: a.reshape(1, self.n).astype(np.float32)})[0]
        e = np.exp(logits - logits.max(axis=1, keepdims=True))
        p = e / e.sum(axis=1, keepdims=True)
        return float(1.0 - p[0, 1])


@lru_cache
def get_antispoof() -> AntiSpoof:
    s = get_settings()
    if s.antispoof_engine in {"onnx", "dhwani"}:
        if not s.antispoof_onnx_path:
            raise RuntimeError(f"ANTISPOOF_ONNX_PATH is required when ANTISPOOF_ENGINE={s.antispoof_engine}")
        if s.antispoof_engine == "dhwani":
            return DhwaniAntiSpoof(s.antispoof_onnx_path)
        return OnnxAntiSpoof(s.antispoof_onnx_path)
    return HeuristicAntiSpoof()
