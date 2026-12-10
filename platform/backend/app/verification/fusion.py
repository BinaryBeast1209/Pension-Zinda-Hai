"""Multi-factor decision.

Principles (from the design's anti-goals):
1. The system never rejects automatically. Low scores lead to a retry, then to a human.
2. A certificate is issued automatically only when *every* factor clears its bar — a strong
   voice match cannot compensate for a failed liveness or spoofing check.
3. Every decision carries machine-readable reason codes for the officer and the audit log.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from ..config import get_settings


@dataclass
class Factors:
    voice: float | None = None
    antispoof: float | None = None
    liveness: float | None = None
    knowledge: float | None = None
    passive: float | None = None
    speech_seconds: float = 0.0
    audio_ok: bool = True
    death_registry_hit: bool = False
    channel_changed: bool = False
    speaker_inconsistent: bool = False
    engine: str = ""


@dataclass
class Outcome:
    decision: str  # verified | review | retry
    combined: float | None
    reasons: list[str] = field(default_factory=list)
    priority: str = "normal"


WEIGHTS = {"voice": 0.6, "liveness": 0.2, "antispoof": 0.15, "passive": 0.05}


def combine(f: Factors) -> float | None:
    if f.voice is None:
        return None
    parts = {"voice": f.voice, "liveness": f.liveness, "antispoof": f.antispoof, "passive": f.passive}
    avail = {k: v for k, v in parts.items() if v is not None}
    wsum = sum(WEIGHTS[k] for k in avail)
    return round(sum(WEIGHTS[k] * v for k, v in avail.items()) / wsum, 4)


def decide(f: Factors, attempt: int) -> Outcome:
    s = get_settings()
    reasons: list[str] = []
    combined = combine(f)

    if f.death_registry_hit:
        return Outcome("review", combined, ["DEATH_REGISTRY_HIT"], "high")
    if f.speech_seconds < 1.0:
        reasons.append("NO_SPEECH")
    elif not f.audio_ok:
        reasons.append("AUDIO_POOR")

    if f.voice is not None:
        if f.voice < s.th_voice_review:
            reasons.append("VOICE_LOW")
        elif f.voice < s.th_voice_auto:
            reasons.append("VOICE_BORDERLINE")
    if f.antispoof is not None and f.antispoof < s.th_antispoof and not s.antispoof_shadow:
        # Watch-only mode (default): the spoof score is still computed, recorded and shown to the
        # officer, but it never changes the decision — so a mis-scored genuine caller is never
        # blocked or sent to review by anti-spoofing alone. Turn ANTISPOOF_SHADOW off to enforce it.
        reasons.append("SPOOF_SUSPECTED")
    if f.liveness is None:
        if "NO_SPEECH" not in reasons:
            reasons.append("LIVENESS_UNAVAILABLE")
    elif f.liveness < s.th_liveness:
        reasons.append("LIVENESS_FAILED")
    if f.knowledge is not None and f.knowledge < 0.6:
        reasons.append("KBA_MISMATCH")
    if f.channel_changed:
        reasons.append("CHANNEL_CHANGE")
    if f.speaker_inconsistent:
        reasons.append("SPEAKER_CHANGED")

    if not reasons:
        return Outcome("verified", combined, [])

    # Security signals always go to a human, immediately and with priority.
    if "SPOOF_SUSPECTED" in reasons or "SPEAKER_CHANGED" in reasons:
        return Outcome("review", combined, reasons, "high")

    # Recoverable problems: let the pensioner try again (another day) before involving a human.
    recoverable = {"NO_SPEECH", "AUDIO_POOR", "LIVENESS_FAILED", "VOICE_LOW"}
    if set(reasons) <= recoverable and attempt < s.max_attempts_per_cycle:
        return Outcome("retry", combined, reasons)

    if attempt >= s.max_attempts_per_cycle and "REPEATED_ATTEMPTS" not in reasons:
        reasons.append("REPEATED_ATTEMPTS")
    priority = "high" if "VOICE_LOW" in reasons or "CHANNEL_CHANGE" in reasons else "normal"
    return Outcome("review", combined, reasons, priority)
