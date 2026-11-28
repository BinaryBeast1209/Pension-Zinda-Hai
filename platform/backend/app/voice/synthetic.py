"""Synthetic voice generator (source-filter vowel model).

Used to (a) build a background population for the dependency-free lite engine and
(b) give seeded demo pensioners plausible voiceprints. Never used for real decisions.
"""
from __future__ import annotations

import numpy as np
from scipy.signal import lfilter

from .audio import SR

VOWELS = {"a": (730, 1090, 2440), "i": (270, 2290, 3010), "u": (300, 870, 2240), "e": (530, 1840, 2480), "o": (570, 840, 2410)}


def _resonator(x: np.ndarray, f: float, bw: float) -> np.ndarray:
    r = np.exp(-np.pi * bw / SR)
    th = 2 * np.pi * f / SR
    return lfilter([1 - r], [1, -2 * r * np.cos(th), r * r], x)


def voice(f0: float, scale: float, seq: str, seed: int, seg: float = 0.35, breath: float = 0.0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    out = []
    for v in seq:
        n = int(seg * SR)
        t = np.arange(n)
        f = f0 * (1 + 0.03 * np.sin(2 * np.pi * 3 * t / SR)) * (1 + rng.normal(0, 0.01))
        ph = np.cumsum(f / SR)
        src = (np.diff(np.floor(ph), prepend=0) > 0).astype(float)
        src = lfilter([1], [1, -0.95], src) + breath * rng.normal(0, 0.3, n)
        y = src
        for F, bw in zip(VOWELS[v], (80, 100, 140)):
            y = _resonator(y, F * scale, bw)
        y = y - np.mean(y)
        out.append(y * np.hanning(n))
        out.append(np.zeros(int(0.08 * SR)))
    x = np.concatenate(out)
    x = x - np.mean(x)
    x = x / (np.abs(x).max() + 1e-9) * 0.7
    x = x + rng.normal(0, 0.003, len(x))  # room noise ~ -45 dBFS
    return x.astype(np.float32)


def random_speaker(rng: np.random.Generator) -> tuple[float, float, float]:
    return float(rng.uniform(90, 240)), float(rng.uniform(0.92, 1.2)), float(rng.uniform(0, 0.1))


def utterance(spk: tuple[float, float, float], seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    seq = "".join(rng.permutation(list("aeiou"))) + "".join(rng.permutation(list("aeiou")))
    return voice(spk[0], spk[1], seq, seed, breath=spk[2])
