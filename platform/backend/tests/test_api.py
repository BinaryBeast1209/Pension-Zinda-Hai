"""End-to-end API tests: the full journey from registration to a signed certificate."""
import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.voice.audio import to_wav_bytes  # noqa: E402
from app.voice.synthetic import utterance  # noqa: E402

SPK = (128.0, 1.04, 0.03)


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def login(client, email):
    r = client.post("/api/v1/auth/officer/login", json={"email": email, "password": "Demo@1234"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def wav(seed):
    import numpy as np

    audio = np.concatenate([utterance(SPK, seed), utterance(SPK, seed + 1000)])
    return ("a.wav", to_wav_bytes(audio), "audio/wav")


def test_health(client):
    assert client.get("/healthz").json() == {"ok": True}


def test_wrong_password_is_rejected(client):
    r = client.post("/api/v1/auth/officer/login", json={"email": "officer@pzh.gov.in", "password": "nope"})
    assert r.status_code == 401


def test_full_journey(client):
    gov = login(client, "officer@pzh.gov.in")
    checker = login(client, "checker@pzh.gov.in")

    # register
    r = client.post("/api/v1/gov/pensioners", headers=gov, json={
        "ppo_number": "TN/TEST/0001", "full_name": "Test Pensioner", "dob": "1950-05-05", "gender": "M",
        "phone": "9000000001", "language": "ta", "address": "x", "district": "Chennai", "state": "Tamil Nadu",
        "pension_type": "service", "monthly_amount": 20000, "bank_name": "State Bank of India", "bank_branch": "Main",
        "bank_account_last4": "1234"})
    assert r.status_code == 201, r.text
    pid = r.json()["id"]

    # enrollment requires consent
    assert client.post(f"/api/v1/gov/pensioners/{pid}/enrollment", headers=gov, json={"channel": "browser"}).status_code == 409
    client.post(f"/api/v1/gov/pensioners/{pid}/consent", headers=gov, json={"method": "verbal_recorded"})
    e = client.post(f"/api/v1/gov/pensioners/{pid}/enrollment", headers=gov, json={"channel": "browser"}).json()
    for i, prompt in enumerate(e["prompts"][:3]):
        r = client.post(f"/api/v1/gov/enrollments/{e['enrollment_id']}/samples", headers=gov,
                        data={"prompt_id": prompt["id"]}, files={"audio": wav(100 + i)})
        assert r.status_code == 200, r.text
        assert r.json()["quality"]["ok"], r.json()
    r = client.post(f"/api/v1/gov/enrollments/{e['enrollment_id']}/complete", headers=gov)
    assert r.status_code == 200, r.text
    assert r.json()["pensioner"]["voiceprint_active"]

    # pensioner logs in and runs the call
    code = client.post("/api/v1/auth/pensioner/otp", json={"phone": "9000000001"}).json()["dev_code"]
    tok = client.post("/api/v1/auth/pensioner/verify", json={"phone": "9000000001", "code": code}).json()["access_token"]
    me = {"Authorization": f"Bearer {tok}"}
    step = client.post("/api/v1/ivr/sessions", headers=me, json={}).json()
    assert step["step_id"] == "greet"
    step = client.post(f"/api/v1/ivr/sessions/{step['session_id']}/turn", headers=me, files={"audio": wav(200)}).json()
    assert step["step_id"] == "challenge" and step["challenge"]
    digits = step["challenge"].replace(" ", "")
    step = client.post(f"/api/v1/ivr/sessions/{step['session_id']}/turn", headers=me, files={"audio": wav(201)},
                       data={"transcript_hint": " ".join(digits)}).json()
    if step["step_id"] == "kba":
        step = client.post(f"/api/v1/ivr/sessions/{step['session_id']}/turn", headers=me, files={"audio": wav(202)},
                           data={"transcript_hint": "1234"}).json()
    assert step["kind"] == "done"
    decision = step["outcome"]["decision"]
    assert decision in {"verified", "review"}

    if decision == "review":
        cases = client.get("/api/v1/gov/cases", headers=gov, params={"status": "open"}).json()["items"]
        case = next(c for c in cases if c["pensioner"]["id"] == pid)
        client.post(f"/api/v1/gov/cases/{case['id']}/claim", headers=gov)
        r = client.post(f"/api/v1/gov/cases/{case['id']}/decision", headers=gov, json={"decision": "approved", "notes": "Sounds right"})
        assert r.json()["status"] == "awaiting_checker"
        # maker cannot be their own checker
        assert client.post(f"/api/v1/gov/cases/{case['id']}/checker", headers=gov, json={"confirm": True}).status_code == 403
        r = client.post(f"/api/v1/gov/cases/{case['id']}/checker", headers=checker, json={"confirm": True, "notes": "ok"})
        assert r.json()["status"] == "resolved"

    ov = client.get("/api/v1/me", headers=me).json()
    assert ov["verified_this_cycle"]
    cert = ov["latest_certificate"]
    check = client.get(f"/api/v1/public/certificates/{cert['certificate_number']}/verify", params={"sig": cert["signature"]}).json()
    assert check["valid"] and check["signature_valid"]
    tampered = client.get(f"/api/v1/public/certificates/{cert['certificate_number']}/verify", params={"sig": "AAAA"}).json()
    assert not tampered["valid"]
    pdf = client.get(cert["pdf_url"])
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF"

    # bank sees the pensioner as valid and can verify via QR payload
    bank = login(client, "bank@sbi.pzh.in")
    r = client.post("/api/v1/pda/verify", headers=bank, json={"qr_payload": cert["verify_url"]}).json()
    assert r["valid"]

    # audit chain intact
    assert client.get("/api/v1/gov/audit/verify", headers=gov).json()["valid"]


def test_role_boundaries(client):
    bank = login(client, "bank@sbi.pzh.in")
    assert client.get("/api/v1/gov/dashboard", headers=bank).status_code == 403
    op = login(client, "operator@pzh.gov.in")
    assert client.get("/api/v1/gov/officers", headers=op).status_code == 403
    assert client.get("/api/v1/gov/dashboard").status_code == 401


def test_metrics_endpoint(client):
    r = client.get("/metrics")
    assert r.status_code == 200
    body = r.text
    assert "pzh_http_requests_total" in body
    assert "pzh_pensioners_total" in body
    assert "pzh_certificates_valid_total" in body


def test_exotel_stream_websocket(client):
    import base64

    import numpy as np
    from scipy.signal import resample_poly

    audio_16k = np.concatenate([utterance(SPK, 300), np.zeros(24000, dtype=np.float32)])
    audio_8k = resample_poly(audio_16k, 1, 2)
    pcm_8k = (np.clip(audio_8k, -1, 1) * 32767).astype(np.int16).tobytes()

    with client.websocket_connect("/api/v1/telephony/exotel/stream") as ws:
        ws.send_json({"event": "connected"})
        assert ws.receive_json()["event"] == "connected"
        ws.send_json({"event": "start", "start": {"call_sid": "EX-TEST-1", "from": "+919000000001"}})
        msg = ws.receive_json()
        assert msg["event"] == "prompt"
        assert msg["step"]["step_id"] == "greet"

        # Stream 8 kHz PCM media frames; VAD detects speech + trailing silence -> advances to challenge
        chunk_size = 3200  # 200 ms at 8 kHz 16-bit mono
        for i in range(0, len(pcm_8k), chunk_size):
            ws.send_json({"event": "media", "media": {"payload": base64.b64encode(pcm_8k[i : i + chunk_size]).decode()}})
        step_msg = ws.receive_json()
        assert step_msg["event"] == "prompt"
        assert step_msg["step"]["step_id"] == "challenge"
        ws.send_json({"event": "stop"})


def test_twilio_twiml_and_stream(client):
    import base64

    import numpy as np
    from scipy.signal import resample_poly

    r = client.post("/api/v1/telephony/twilio/twiml?session_ref=ref-1", data={"From": "+919000000001"})
    assert r.status_code == 200
    assert "<Stream url=" in r.text and "/api/v1/telephony/twilio/stream" in r.text

    audio_16k = np.concatenate([utterance(SPK, 301), np.zeros(24000, dtype=np.float32)])
    audio_8k = np.clip(resample_poly(audio_16k, 1, 2), -1, 1)
    # Standard G.711 μ-law encoding from float32 [-1, 1]
    pcm = np.clip((audio_8k * 32767.0).astype(np.int32), -32635, 32635)
    sign = np.where(pcm < 0, 0x80, 0x00)
    pcm = np.abs(pcm) + 0x84
    exp = np.clip(np.floor(np.log2(pcm)).astype(np.int32) - 7, 0, 7)
    mant = (pcm >> (exp + 3)) & 0x0F
    mulaw = (~(sign | (exp << 4) | mant) & 0xFF).astype(np.uint8).tobytes()

    with client.websocket_connect("/api/v1/telephony/twilio/stream") as ws:
        ws.send_json({"event": "connected"})
        assert ws.receive_json()["event"] == "connected"
        ws.send_json({"event": "start", "start": {"callSid": "CA-TEST-1", "customParameters": {"from": "+919000000001"}}})
        msg = ws.receive_json()
        assert msg["event"] == "prompt"
        assert msg["step"]["step_id"] == "greet"

        chunk_size = 1600  # 200 ms at 8 kHz μ-law
        for i in range(0, len(mulaw), chunk_size):
            ws.send_json({"event": "media", "media": {"payload": base64.b64encode(mulaw[i : i + chunk_size]).decode()}})
        step_msg = ws.receive_json()
        assert step_msg["event"] == "prompt"
        assert step_msg["step"]["step_id"] == "challenge"
        ws.send_json({"event": "stop"})


def test_realtime_events_websocket(client):
    import pytest as _pytest
    from starlette.websockets import WebSocketDisconnect

    with _pytest.raises(WebSocketDisconnect):  # unauthenticated sockets are refused
        with client.websocket_connect("/api/v1/events/ws") as ws:
            ws.receive_json()
    gov = login(client, "officer@pzh.gov.in")["Authorization"].split()[1]
    with client.websocket_connect(f"/api/v1/events/ws?token={gov}") as ws:
        code = client.post("/api/v1/auth/pensioner/otp", json={"phone": "9000000001"}).json()["dev_code"]
        tok = client.post("/api/v1/auth/pensioner/verify", json={"phone": "9000000001", "code": code}).json()["access_token"]
        me = {"Authorization": f"Bearer {tok}"}
        r = client.post("/api/v1/ivr/sessions", headers=me, json={})
        assert r.status_code == 200
        ev = ws.receive_json()
        assert ev["type"] == "session.started"
        assert ev["data"]["session_id"] == r.json()["session_id"]


def test_twilio_gather_flow(client, monkeypatch):
    """Real-call TwiML path: answer → record → gather digits → outcome, with Twilio <Say> fallback voice."""
    from app.routers import twilio_voice
    from app.config import get_settings

    monkeypatch.setattr(twilio_voice, "_download_recording", lambda url: to_wav_bytes(utterance(SPK, 400)))
    monkeypatch.setattr(twilio_voice, "prompt_wav", lambda text, lang: None)  # force <Say> fallback
    object.__setattr__(get_settings(), "twilio_validate_signature", False)

    gov = login(client, "officer@pzh.gov.in")
    pid = client.get("/api/v1/gov/pensioners", headers=gov, params={"q": "TN/TEST/0001"}).json()["items"][0]["id"]
    # inbound call from the registered number
    r = client.post("/api/v1/telephony/twilio/voice", data={"CallSid": "CA-GATHER-1", "From": "+919000000001",
                                                           "To": "+17372212163", "Direction": "inbound"})
    assert r.status_code == 200 and "<Record" in r.text and "<Say" in r.text, r.text
    sid = r.text.split("record?sid=")[1].split('"')[0].split("&")[0]
    r = client.post(f"/api/v1/telephony/twilio/record?sid={sid}", data={"CallSid": "CA-GATHER-1",
                    "RecordingUrl": "https://api.twilio.com/fake", "RecordingDuration": "6"})
    assert "<Gather" in r.text, r.text
    digits = r.text.split("repeat")[1] if "repeat" in r.text else ""
    from app.db import SessionLocal
    from app.models import VerificationSession

    with SessionLocal() as db:
        ch = db.get(VerificationSession, sid).challenge
    r = client.post(f"/api/v1/telephony/twilio/gather?sid={sid}", data={"CallSid": "CA-GATHER-1", "SpeechResult": " ".join(ch)})
    if "<Gather" in r.text:  # KBA step: speak the bank account last 4
        r = client.post(f"/api/v1/telephony/twilio/gather?sid={sid}", data={"CallSid": "CA-GATHER-1", "SpeechResult": "1 2 3 4"})
    assert "<Hangup/>" in r.text, r.text
    with SessionLocal() as db:
        s = db.get(VerificationSession, sid)
        assert s.status == "completed" and s.pensioner_id == pid
        assert "CHANNEL_CHANGE" not in (s.reason_codes or [])
    # unknown caller is politely refused
    r = client.post("/api/v1/telephony/twilio/voice", data={"CallSid": "CA-GATHER-2", "From": "+15550001111", "Direction": "inbound"})
    assert "not registered" in r.text


@pytest.fixture
def fake_wispr(monkeypatch):
    """Pretend Wispr Flow is configured and returns a fixed transcript."""
    from app.config import get_settings
    from app.voice import stt

    s = get_settings()
    old = s.wispr_flow_api_key
    object.__setattr__(s, "wispr_flow_api_key", "test-key")
    box = {"text": "Lakshmi Ammal from Mylapore"}
    monkeypatch.setattr(stt.WisprFlowSTT, "transcribe_detail",
                        lambda self, x, language, dictionary=None, app_type="other": {"text": box["text"], "language": language or "en", "ms": 42})
    yield box
    object.__setattr__(s, "wispr_flow_api_key", old)


def test_wispr_dictation_and_voice_registration(client, fake_wispr):
    gov = login(client, "officer@pzh.gov.in")
    r = client.post("/api/v1/gov/dictate", headers=gov, data={"dictionary": "[\"Lakshmi\"]"}, files={"audio": wav(500)})
    assert r.status_code == 200 and r.json() == {"text": "Lakshmi Ammal from Mylapore", "engine": "wispr-flow"}

    fake_wispr["text"] = ("Lakshmi Ammal, born 14th March 1946, female, PPO TN slash PEN slash 2009 slash 004213, "
                          "mobile 98765 43210, speaks Tamil, family pension rupees 18,450, State Bank of India, account ending 4821")
    r = client.post("/api/v1/gov/dictate/pensioner", headers=gov, files={"audio": wav(501)})
    body = r.json()
    assert r.status_code == 200 and body["engine"] == "wispr-flow"
    f = body["fields"]
    assert f["phone"] == "9876543210" and f["dob"] == "1946-03-14" and f["language"] == "ta"
    assert f["ppo_number"] == "TN/PEN/2009/004213" and f["bank_account_last4"] == "4821"


def test_wispr_transcribes_call_turns(client, fake_wispr):
    """In the simulator, the greeting and the challenge digits are transcribed by Wispr Flow (not the browser)."""
    from app.db import SessionLocal
    from app.models import VerificationSession

    code = client.post("/api/v1/auth/pensioner/otp", json={"phone": "9000000001"}).json()["dev_code"]
    tok = client.post("/api/v1/auth/pensioner/verify", json={"phone": "9000000001", "code": code}).json()["access_token"]
    me = {"Authorization": f"Bearer {tok}"}
    step = client.post("/api/v1/ivr/sessions", headers=me, json={}).json()
    step = client.post(f"/api/v1/ivr/sessions/{step['session_id']}/turn", headers=me, files={"audio": wav(600)},
                       data={"transcript_hint": "browser says something else"}).json()
    assert step["last_heard"] == {"text": "Lakshmi Ammal from Mylapore", "engine": "wispr-flow"}
    with SessionLocal() as db:
        ch = db.get(VerificationSession, step["session_id"]).challenge
    fake_wispr["text"] = " ".join(ch)
    step = client.post(f"/api/v1/ivr/sessions/{step['session_id']}/turn", headers=me, files={"audio": wav(601)}).json()
    if step["step_id"] == "kba":
        fake_wispr["text"] = "1234"
        step = client.post(f"/api/v1/ivr/sessions/{step['session_id']}/turn", headers=me, files={"audio": wav(602)}).json()
    assert step["kind"] == "done"
    with SessionLocal() as db:
        s = db.get(VerificationSession, step["session_id"])
        assert s.scores["stt_engine"] == "wispr-flow" and s.scores["liveness"] == 1.0
        assert any((t.get("scores") or {}).get("stt") == "wispr-flow" for t in s.turns)


def test_system_status_lists_wispr(client, fake_wispr):
    gov = login(client, "officer@pzh.gov.in")
    items = {i["key"]: i for i in client.get("/api/v1/gov/system?refresh=true", headers=gov).json()["integrations"]}
    assert items["wispr"]["status"] == "live" and "Connected" in items["wispr"]["detail"]


def test_otp_goes_by_sms_and_is_not_returned_with_a_real_provider(client, monkeypatch):
    from app.routers import auth

    sent = []

    class FakeSMS:
        name = "twilio"

        def send(self, to, template, variables):
            sent.append(variables["otp"])
            return True

    monkeypatch.setattr(auth, "get_sms", lambda: FakeSMS())
    phone = {"phone": "9876543210"}
    assert client.post("/api/v1/auth/pensioner/otp", json=phone).json() == {"sent": True, "dev_code": None}
    assert len(sent[0]) == 6 and sent[0].isdigit()
    assert client.post("/api/v1/auth/pensioner/verify", json={**phone, "code": sent[0]}).status_code == 200


def test_otp_for_unregistered_number_is_refused(client):
    r = client.post("/api/v1/auth/pensioner/otp", json={"phone": "9111111111"})
    assert r.status_code == 404
    assert "not registered" in r.json()["detail"]
