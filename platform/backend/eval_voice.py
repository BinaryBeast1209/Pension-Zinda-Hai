#!/usr/bin/env python3
"""Speaker-verification evaluation harness.

Builds genuine (same-speaker) and impostor (different-speaker) trials from the
synthetic multi-speaker generator and scores every trial through the SAME path
the product uses in production:  engine.embed -> raw_score -> calibrate.
Then it reports the Equal Error Rate (EER) and the False-Accept / False-Reject
rates at the configured auto-verify threshold (TH_VOICE_AUTO).

HONEST SCOPE: the speakers here are synthetic, not real elderly callers on a
phone line. Treat the numbers as an INDICATIVE check of the method and the
operating point -- real calibration needs pilot data (elderly speakers, phone
channel, Hindi/Tamil/Telugu/...). This harness is what you use to produce those
numbers once you have that data: point it at real enrollment/trial audio.

Run inside the API container (where ECAPA-TDNN lives):
    sudo docker compose exec api python eval_voice.py --speakers 80
"""
from __future__ import annotations

import argparse
import json

import numpy as np

from app.config import get_settings
from app.voice.audio import phone_channel
from app.voice.engines import calibrate, get_engine, raw_score, reference_embedding
from app.voice.synthetic import random_speaker, utterance


def _enroll(eng, spk, k: int) -> np.ndarray:
    """One voiceprint per speaker, averaged from k enrollment utterances (seeds 1000..)."""
    embs = [eng.embed(phone_channel(utterance(spk, 1000 + j))) for j in range(k)]
    return reference_embedding(eng, embs)


def main() -> None:
    ap = argparse.ArgumentParser(description="Speaker-verification EER / FAR / FRR evaluation.")
    ap.add_argument("--speakers", type=int, default=80, help="number of distinct speakers to simulate")
    ap.add_argument("--enroll", type=int, default=3, help="enrollment utterances per speaker")
    ap.add_argument("--genuine-per", type=int, default=4, help="held-out genuine trials per speaker")
    ap.add_argument("--impostor-per", type=int, default=8, help="impostor trials per speaker")
    ap.add_argument("--seed", type=int, default=20261213)
    ap.add_argument("--json", type=str, default="", help="optional path to write metrics as JSON")
    args = ap.parse_args()

    s = get_settings()
    eng = get_engine()
    rng = np.random.default_rng(args.seed)

    speakers = [random_speaker(rng) for _ in range(args.speakers)]
    print(f"Engine: {eng.name}  (calibration k={eng.k}, c={eng.c})")
    print(f"Enrolling {args.speakers} speakers x {args.enroll} samples ...", flush=True)
    refs = [_enroll(eng, spk, args.enroll) for spk in speakers]

    # Background stats (cohort normalisation) for projecting engines such as ECAPA.
    bg = None
    if hasattr(eng, "project") and len(refs) >= 30:
        arr = np.asarray(refs, dtype=np.float64)
        bg = (arr.mean(0), arr.std(0) + 1e-6)

    genuine: list[float] = []
    impostor: list[float] = []

    # Genuine: new, held-out utterances from the same speaker (seeds 5000.., never enrolled).
    for i, spk in enumerate(speakers):
        for j in range(args.genuine_per):
            emb = eng.embed(phone_channel(utterance(spk, 5000 + j)))
            genuine.append(calibrate(eng, raw_score(eng, emb, refs[i], bg)))

    # Impostor: utterances from a DIFFERENT speaker scored against this speaker's voiceprint.
    idx = np.arange(args.speakers)
    for i in range(args.speakers):
        others = idx[idx != i]
        picks = rng.choice(others, size=min(args.impostor_per, len(others)), replace=False)
        for o in picks:
            emb = eng.embed(phone_channel(utterance(speakers[int(o)], 5000 + int(rng.integers(0, 100)))))
            impostor.append(calibrate(eng, raw_score(eng, emb, refs[i], bg)))

    g = np.asarray(genuine)
    im = np.asarray(impostor)

    def far(th: float) -> float:   # impostors wrongly accepted
        return float((im >= th).mean())

    def frr(th: float) -> float:   # genuine wrongly rejected
        return float((g < th).mean())

    # EER: threshold where FAR == FRR.
    ths = np.linspace(0.0, 1.0, 2001)
    best = min(((abs(far(t) - frr(t)), t) for t in ths), key=lambda x: x[0])
    eer_t = best[1]
    eer = (far(eer_t) + frr(eer_t)) / 2.0

    op = s.th_voice_auto

    print("\n" + "=" * 62)
    print("  SPEAKER-VERIFICATION EVALUATION  (synthetic, indicative)")
    print("=" * 62)
    print(f"  Trials:            {len(g)} genuine, {len(im)} impostor")
    print(f"  Genuine score:     mean {g.mean():.3f}  (min {g.min():.3f})")
    print(f"  Impostor score:    mean {im.mean():.3f}  (max {im.max():.3f})")
    print("-" * 62)
    print(f"  Equal Error Rate:  {eer * 100:.2f}%   (at threshold {eer_t:.3f})")
    print(f"  Operating point    TH_VOICE_AUTO = {op:.2f}")
    print(f"    False Accept (impostor let in):   {far(op) * 100:.2f}%")
    print(f"    False Reject (genuine sent to review): {frr(op) * 100:.2f}%")
    print("-" * 62)
    print("  FAR / FRR across thresholds:")
    print(f"    {'thresh':>8} {'FAR %':>8} {'FRR %':>8}")
    for t in (0.50, 0.60, 0.70, 0.80, 0.90):
        print(f"    {t:>8.2f} {far(t) * 100:>8.2f} {frr(t) * 100:>8.2f}")
    print("=" * 62)
    print("  NOTE: synthetic speakers, not real phone audio. Indicative only;")
    print("  re-run on pilot data for production calibration.")
    print("=" * 62)

    if args.json:
        out = {
            "engine": eng.name, "k": eng.k, "c": eng.c,
            "n_genuine": len(g), "n_impostor": len(im),
            "genuine_mean": float(g.mean()), "impostor_mean": float(im.mean()),
            "eer_pct": eer * 100, "eer_threshold": eer_t,
            "operating_threshold": op, "far_pct": far(op) * 100, "frr_pct": frr(op) * 100,
            "curve": [{"t": float(t), "far_pct": far(t) * 100, "frr_pct": frr(t) * 100}
                      for t in (0.50, 0.60, 0.70, 0.80, 0.90)],
            "synthetic": True,
        }
        with open(args.json, "w") as f:
            json.dump(out, f, indent=2)
        print(f"  wrote {args.json}")


if __name__ == "__main__":
    main()
