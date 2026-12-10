from app.verification.fusion import Factors, decide


def F(**kw):
    base = dict(voice=0.93, antispoof=0.9, liveness=1.0, speech_seconds=6.0, audio_ok=True)
    base.update(kw)
    return Factors(**base)


def test_all_factors_clear_auto_verifies():
    assert decide(F(), 1).decision == "verified"


def test_strong_voice_cannot_override_failed_liveness():
    out = decide(F(liveness=0.25), 1)
    assert out.decision == "retry" and "LIVENESS_FAILED" in out.reasons


def test_spoof_goes_to_human_with_priority():
    from app.config import get_settings

    settings = get_settings()
    object.__setattr__(settings, "antispoof_shadow", False)
    try:
        out = decide(F(antispoof=0.2), 1)
        assert out.decision == "review" and out.priority == "high"
    finally:
        object.__setattr__(settings, "antispoof_shadow", True)


def test_spoof_is_watch_only_by_default():
    # Default (shadow) mode: a low spoof score is recorded but never blocks or routes to review.
    out = decide(F(antispoof=0.2), 1)
    assert out.decision == "verified" and "SPOOF_SUSPECTED" not in out.reasons


def test_borderline_voice_goes_to_review_never_rejected():
    out = decide(F(voice=0.6), 1)
    assert out.decision == "review" and "VOICE_BORDERLINE" in out.reasons


def test_low_voice_retries_then_escalates():
    assert decide(F(voice=0.2), 1).decision == "retry"
    out = decide(F(voice=0.2), 3)
    assert out.decision == "review" and "REPEATED_ATTEMPTS" in out.reasons


def test_no_speech_is_retry():
    assert decide(F(voice=None, antispoof=None, liveness=None, speech_seconds=0), 1).decision == "retry"


def test_death_registry_hit_always_reviews():
    out = decide(F(death_registry_hit=True), 1)
    assert out.decision == "review" and out.reasons == ["DEATH_REGISTRY_HIT"]


def test_missing_liveness_transcript_goes_to_review():
    out = decide(F(liveness=None), 1)
    assert out.decision == "review" and "LIVENESS_UNAVAILABLE" in out.reasons


def test_speaker_change_goes_to_human_with_priority():
    out = decide(F(speaker_inconsistent=True), 1)
    assert out.decision == "review" and "SPEAKER_CHANGED" in out.reasons and out.priority == "high"
