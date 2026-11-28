"""Speaker-verification engines behind one interface.

- EcapaEngine:   SpeechBrain ECAPA-TDNN (192-d), the production engine. Requires torch + speechbrain.
- SpectralLiteEngine: dependency-free (numpy) MFCC statistics embedding. Good enough to run the
  full product end-to-end on a laptop; NOT accurate enough for real decisions. The server logs a
  warning and the UI shows the engine name on every score.

Raw cosine scores are mapped to a calibrated 0..1 "same speaker" probability with a logistic
curve per engine: p = 1 / (1 + exp(-k (cos - c))). k and c MUST be re-fitted on pilot data
(elderly speakers, phone channel, Hindi/Tamil/Telugu) before go-live — see docs/ARCHITECTURE.md.
"""
from __future__ import annotations

import logging
import math
import os
from functools import lru_cache
from typing import Protocol

import numpy as np
from scipy.fft import dct

from ..config import get_settings
from .audio import SR

log = logging.getLogger(__name__)


class SpeakerEngine(Protocol):
    name: str
    k: float
    c: float

    def embed(self, x: np.ndarray) -> np.ndarray: ...


def cosine(a: np.ndarray | list, b: np.ndarray | list) -> float:
    a, b = np.asarray(a, dtype=np.float64), np.asarray(b, dtype=np.float64)
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    if na == 0 or nb == 0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


def calibrate(engine: SpeakerEngine, cos: float) -> float:
    return 1.0 / (1.0 + math.exp(-engine.k * (cos - engine.c)))


def mean_embedding(embs: list[np.ndarray]) -> np.ndarray:
    m = np.mean([e / (np.linalg.norm(e) + 1e-9) for e in embs], axis=0)
    return m / (np.linalg.norm(m) + 1e-9)


# ----------------------------------------------------------------------------- lite engine

def _mel_filterbank(n_fft: int, n_mels: int, sr: int, fmin: float = 100.0, fmax: float = 3800.0) -> np.ndarray:
    def hz2mel(f):
        return 2595 * np.log10(1 + f / 700)

    def mel2hz(m):
        return 700 * (10 ** (m / 2595) - 1)

    mels = np.linspace(hz2mel(fmin), hz2mel(fmax), n_mels + 2)
    bins = np.floor((n_fft + 1) * mel2hz(mels) / sr).astype(int)
    fb = np.zeros((n_mels, n_fft // 2 + 1))
    for i in range(1, n_mels + 1):
        l, c, r = bins[i - 1], bins[i], bins[i + 1]
        if c > l:
            fb[i - 1, l:c] = (np.arange(l, c) - l) / (c - l)
        if r > c:
            fb[i - 1, c:r] = (r - np.arange(c, r)) / (r - c)
    return fb


class SpectralLiteEngine:
    """MFCC statistics + background (cohort) normalisation, compared with cosine."""

    name = "spectral-lite"
    k = float(os.getenv("LITE_CAL_K", "14"))
    c = float(os.getenv("LITE_CAL_C", "0.60"))

    def __init__(self, n_mfcc: int = 20, n_mels: int = 40):
        self.n_fft = 512
        self.win = int(0.025 * SR)
        self.hop = int(0.010 * SR)
        self.n_mfcc = n_mfcc
        self.fb = _mel_filterbank(self.n_fft, n_mels, SR)
        self.window = np.hamming(self.win)

    def _mfcc(self, x: np.ndarray) -> np.ndarray:
        x = np.append(x[0], x[1:] - 0.97 * x[:-1]) if len(x) > 1 else x
        if len(x) < self.win:
            x = np.pad(x, (0, self.win - len(x)))
        n = 1 + (len(x) - self.win) // self.hop
        idx = np.arange(self.win)[None, :] + self.hop * np.arange(n)[:, None]
        frames = x[idx] * self.window
        spec = np.abs(np.fft.rfft(frames, self.n_fft)) ** 2
        mel = np.log(spec @ self.fb.T + 1e-8)
        return dct(mel, type=2, axis=1, norm="ortho")[:, 1 : self.n_mfcc]

    def embed(self, x: np.ndarray) -> np.ndarray:
        m = self._mfcc(x)
        if len(m) < 3:
            return np.zeros(4 * (self.n_mfcc - 1), dtype=np.float32)
        d = np.diff(m, axis=0)
        feat = np.concatenate([m.mean(0), m.std(0), d.std(0), np.percentile(m, 75, axis=0) - np.percentile(m, 25, axis=0)])
        return feat.astype(np.float32)

    _prior: tuple[np.ndarray, np.ndarray] | None = None

    def prior_background(self) -> tuple[np.ndarray, np.ndarray]:
        """Background statistics from a synthetic population (used until enough real voiceprints exist)."""
        if SpectralLiteEngine._prior is None:
            from .audio import phone_channel
            from .synthetic import random_speaker, utterance

            rng = np.random.default_rng(1234)
            bg = np.array([self.embed(phone_channel(utterance(random_speaker(rng), i))) for i in range(48)])
            SpectralLiteEngine._prior = (bg.mean(0), bg.std(0) + 1e-6)
        return SpectralLiteEngine._prior

    def project(self, v: np.ndarray, background: tuple[np.ndarray, np.ndarray] | None = None) -> np.ndarray:
        mu, sd = background or self.prior_background()
        return (np.asarray(v, dtype=np.float64) - mu) / sd


# ----------------------------------------------------------------------------- ECAPA engine

class EcapaEngine:  # pragma: no cover - needs torch/speechbrain
    name = "ecapa-tdnn"
    # Starting point from VoxCeleb-style scores; re-fit on pilot data.
    k = 14.0
    c = 0.30

    def __init__(self) -> None:
        import torch
        from speechbrain.inference.speaker import EncoderClassifier

        device = "cuda" if torch.cuda.is_available() else "cpu"
        self._torch = torch
        self.model = EncoderClassifier.from_hparams(
            source="speechbrain/spkrec-ecapa-voxceleb",
            savedir=str(get_settings().data_dir / "models" / "ecapa"),
            run_opts={"device": device},
        )

    def embed(self, x: np.ndarray) -> np.ndarray:
        with self._torch.no_grad():
            t = self._torch.from_numpy(x.astype(np.float32)).unsqueeze(0)
            e = self.model.encode_batch(t).squeeze().cpu().numpy()
        return e.astype(np.float32)


def raw_score(engine: SpeakerEngine, probe: np.ndarray | list, ref: np.ndarray | list,
              background: tuple[np.ndarray, np.ndarray] | None = None) -> float:
    if hasattr(engine, "project"):
        return cosine(engine.project(np.asarray(probe), background), engine.project(np.asarray(ref), background))  # type: ignore[attr-defined]
    return cosine(probe, ref)


def reference_embedding(engine: SpeakerEngine, embs: list[np.ndarray],
                        background: tuple[np.ndarray, np.ndarray] | None = None) -> np.ndarray:
    """Average several enrollment samples into one voiceprint (in the engine's raw space)."""
    if hasattr(engine, "project"):
        return np.mean(np.asarray(embs, dtype=np.float64), axis=0)
    return mean_embedding(embs)


@lru_cache
def get_engine() -> SpeakerEngine:
    choice = get_settings().speaker_engine
    if choice in {"auto", "ecapa"}:
        try:
            eng = EcapaEngine()
            log.info("speaker engine: ECAPA-TDNN")
            return eng
        except Exception as exc:  # ImportError or model download failure
            if choice == "ecapa":
                raise
            log.warning("ECAPA unavailable (%s); falling back to spectral-lite (demo accuracy only)", exc)
    if not get_settings().is_dev and os.getenv("ALLOW_LITE_ENGINE", "false").lower() != "true":
        raise RuntimeError("spectral-lite is a demo engine and is refused outside dev. Install requirements-ml.txt (ECAPA-TDNN).")
    return SpectralLiteEngine()
