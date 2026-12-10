"""Lightweight speaker diarization for a whole call.

Windows the recorded audio, makes an ECAPA voiceprint of each voiced window, and clusters the
windows into speakers with a cosine 2-means. If the audio splits into two well-populated clusters
whose centroids are clearly different voices, more than one person spoke during the call.

This is a *flagging* aid (it routes a call to a human), not a courtroom-grade diarizer — short,
noisy phone windows make it approximate. It never rejects anyone on its own.
"""
from __future__ import annotations

import numpy as np

from .audio import SR, vad_mask
from .engines import calibrate


def diarize(x: np.ndarray, engine, win_s: float = 1.5, hop_s: float = 0.75,
            same_prob_max: float = 0.45, min_cluster: int = 2) -> dict:
    """Return {windows, speakers, multi_speaker, same_prob}.

    multi_speaker is True only when the call splits into two clusters each with >= min_cluster
    windows and the two cluster centroids read as *different* speakers (calibrated prob < same_prob_max).
    """
    w, h = int(win_s * SR), int(hop_s * SR)
    out = {"windows": 0, "speakers": 1, "multi_speaker": False, "same_prob": 1.0}
    if x is None or len(x) < w or not hasattr(engine, "embed"):
        return out

    embs = []
    for i in range(0, len(x) - w + 1, h):
        seg = x[i : i + w]
        try:
            m = vad_mask(seg)
        except Exception:
            m = np.ones(1)
        if float(np.mean(m)) < 0.3:  # mostly silence
            continue
        embs.append(engine.embed(seg))
    out["windows"] = len(embs)
    if len(embs) < 4:
        return out

    E = np.asarray(embs, dtype=np.float64)
    En = E / (np.linalg.norm(E, axis=1, keepdims=True) + 1e-9)

    # init 2-means with the two most dissimilar windows
    sims = En @ En.T
    i, j = np.unravel_index(int(np.argmin(sims)), sims.shape)
    c0, c1 = En[i].copy(), En[j].copy()
    assign = None
    for _ in range(12):
        a0 = (En @ c0) >= (En @ c1)
        if a0.all() or (~a0).all():
            assign = a0
            break
        c0 = En[a0].mean(0); c0 /= (np.linalg.norm(c0) + 1e-9)
        c1 = En[~a0].mean(0); c1 /= (np.linalg.norm(c1) + 1e-9)
        assign = a0
    if assign is None:
        return out

    n0, n1 = int(assign.sum()), int((~assign).sum())
    same_prob = float(calibrate(engine, float(c0 @ c1)))
    out["same_prob"] = round(same_prob, 3)
    if n0 >= min_cluster and n1 >= min_cluster and same_prob < same_prob_max:
        out["speakers"] = 2
        out["multi_speaker"] = True
    return out
