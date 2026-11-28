import numpy as np

from app.voice.audio import SR, decode, phone_channel, quality, speech_only, to_wav_bytes
from app.voice.engines import SpectralLiteEngine, calibrate, raw_score, reference_embedding
from app.voice.stt import digit_match, extract_digits
from app.voice.synthetic import random_speaker, utterance


def test_wav_roundtrip_and_quality():
    x = utterance((120, 1.0, 0.02), 1)
    y = decode(to_wav_bytes(x))
    assert abs(len(y) - len(x)) < SR // 100
    q = quality(y, min_speech_s=1.0)
    assert q.duration_s > 3 and q.speech_ratio > 0.3


def test_silence_is_flagged():
    q = quality(np.zeros(SR * 3, dtype=np.float32) + 1e-5)
    assert not q.ok and "too_quiet" in q.issues


def test_phone_channel_keeps_length_and_band():
    x = utterance((150, 1.05, 0.0), 2)
    y = phone_channel(x)
    assert abs(len(y) - len(x)) <= 4
    spec = np.abs(np.fft.rfft(y))
    freqs = np.fft.rfftfreq(len(y), 1 / SR)
    assert spec[freqs > 4500].mean() < 0.05 * spec[(freqs > 500) & (freqs < 3000)].mean()


def test_speech_only_removes_silence():
    x = np.concatenate([np.zeros(SR), utterance((130, 1.0, 0.0), 3), np.zeros(SR)])
    assert len(speech_only(x)) < len(x) - SR


def test_lite_engine_separates_speakers():
    e = SpectralLiteEngine()
    rng = np.random.default_rng(7)
    spks = [random_speaker(rng) for _ in range(5)]
    emb = lambda s, i: e.embed(phone_channel(utterance(s, i)))  # noqa: E731
    refs = [reference_embedding(e, [emb(s, i) for i in range(3)]) for s in spks]
    same = [calibrate(e, raw_score(e, emb(s, 99), refs[k])) for k, s in enumerate(spks)]
    diff = [calibrate(e, raw_score(e, emb(s, 99), refs[j])) for k, s in enumerate(spks) for j in range(5) if j != k]
    assert np.mean(same) > np.mean(diff) + 0.3
    # The lite engine is demo-grade (~15% false accepts on synthetic look-alikes); production refuses it.
    assert np.mean(np.array(diff) > 0.8) < 0.25


def test_digits_multilingual():
    assert extract_digits("four seven two nine") == "4729"
    assert extract_digits("चार सात दो नौ") == "4729"
    assert extract_digits("நான்கு ஏழு இரண்டு ஒன்பது") == "4729"
    assert extract_digits("నాలుగు ఏడు రెండు తొమ్మిది") == "4729"
    assert extract_digits("4 7 2 9") == "4729"
    assert extract_digits("४७२९") == "4729"
    assert digit_match("4729", "4729") == 1.0
    assert digit_match("4729", "4728") == 0.75
    assert digit_match("4729", "") == 0.0


def test_tts_phone_8k_roundtrip():
    from app.voice.tts import get_tts, to_phone_8k

    wav = to_wav_bytes(utterance((140, 1.0, 0.0), 5))
    mulaw = to_phone_8k(wav, encoding="mulaw")
    pcm16 = to_phone_8k(wav, encoding="pcm16")
    assert len(mulaw) > 8000 and len(pcm16) == len(mulaw) * 2
    assert get_tts().synthesize("hello", "en-IN") is None
