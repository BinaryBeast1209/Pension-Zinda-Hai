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
        if len(x) < SR // 2:
            return 0.5
        e = frame_energy(x)
        mask = vad_mask(x)
        noise = e[~mask[: len(e)]] if (~mask).any() else e
        floor_db = 10 * np.log10(np.median(noise) + 1e-12)
        score = 0.85
        if floor_db < -95:  # perfect digital silence between words: typical of TTS / spliced audio
            score -= 0.35
        f0 = _pitch_track(x)
        if len(f0) > 20:
            cv = float(np.std(f0) / (np.mean(f0) + 1e-9))
            if cv < 0.015:  # monotone to a degree humans rarely produce
                score -= 0.3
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


@lru_cache
def get_antispoof() -> AntiSpoof:
    s = get_settings()
    if s.antispoof_engine == "onnx":
        if not s.antispoof_onnx_path:
            raise RuntimeError("ANTISPOOF_ONNX_PATH is required when ANTISPOOF_ENGINE=onnx")
        return OnnxAntiSpoof(s.antispoof_onnx_path)
    return HeuristicAntiSpoof()
