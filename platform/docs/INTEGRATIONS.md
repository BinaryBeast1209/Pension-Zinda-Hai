# Integrations — what to buy, and where it plugs in

Everything runs today on built-in mocks. Each row below is a single env-var switch once you have the account.

| # | What | Why you need it | Recommended provider | Rough cost | Switch |
|---|------|-----------------|----------------------|-----------|--------|
| 1 | **Indian telephony (outbound + inbound, Indian caller ID)** | Twilio cannot place domestic Indian calls from Indian numbers; elderly people ignore foreign numbers | **Exotel** (or Ozonetel / Plivo India / Tata Tele) | ~₹0.6–1.2/min + number rental | `TELEPHONY_PROVIDER=exotel`, `EXOTEL_*` |
| 2 | **SMS with DLT registration** | OTP for the pensioner portal, "we'll call you tomorrow" notices. TRAI requires DLT-registered sender ID + templates | **MSG91** (or Gupshup, Kaleyra) | ~₹0.15–0.25/SMS | `SMS_PROVIDER=msg91`, `MSG91_*` |
| 3 | **GPU for server-side models** | ECAPA-TDNN speaker verification + Whisper large-v3 for challenge digits | AWS `g4dn.xlarge` / `g5.xlarge` in **ap-south-1 (Mumbai)** | ~$380–750/month | build API with `WITH_ML=1`, `SPEAKER_ENGINE=ecapa`, `STT_ENGINE=whisper` |
| 4 | **Anti-spoofing model** | Detect replayed / AI-cloned voices — the #1 attack by family members | AASIST trained on ASVspoof 2019/2021, exported to ONNX (open source) | free (compute only) | `ANTISPOOF_ENGINE=onnx`, `ANTISPOOF_ONNX_PATH` |
| 5 | **Server-side TTS for phone prompts** | Real calls need audio prompts (the web simulator uses the browser's voice) | Google Cloud TTS (asia-south1), Azure Speech (Central India) or **Bhashini** (GoI, free for govt) | low | add in `app/routers/telephony.py` stream handler |
| 6 | **AWS account (India region)** | Postgres (RDS), S3 + KMS for encrypted recordings, EKS/ECS | AWS ap-south-1 (MeitY-empanelled) | $1–3K/month at pilot | `STORAGE_BACKEND=s3`, `S3_BUCKET`, `S3_KMS_KEY_ID`, `DATABASE_URL` |
| 7 | **Domain + TLS** | Portals and API must be HTTPS (microphone access requires it) | any registrar + ACM / Let's Encrypt | small | `CITIZEN_PORTAL_URL`, `API_PUBLIC_URL`, `CORS_ORIGINS` |

## Later (needs a government partner — architecture is ready)

| What | Adapter | Notes |
|------|---------|-------|
| Aadhaar OTP / face authentication at enrollment | `app/adapters/providers.py → Identity` | Only via a licensed AUA/KUA (or the partner department's) |
| Civil Registration System death feed | `DeathRegistry` | A hit always routes to human review (`DEATH_REGISTRY_HIT`) |
| Passive life signals (bank txns, Aadhaar auth, hospital visits) | `PassiveSignal` table + provider | Used to *deprioritise* calls, never to auto-certify |
| Jeevan Pramaan Life Certificate Repository | export from `certificates` | Push signed certificates so every PDA can read them |
| Bank core systems for disbursement | `/pda/runs/{id}/export.csv` | CSV today; replace with the bank's file/API format |

## Exotel setup (when you have the account)

1. Buy a virtual number with Indian caller ID; complete KYC (India-registered entity required).
2. In App Bazaar create a flow: **Voicebot** applet → `wss://<api-host>/api/v1/telephony/exotel/stream`, then **Passthru** → `https://<api-host>/api/v1/telephony/exotel/status`.
3. Put the flow ID in `EXOTEL_FLOW_ID`, and set `TELEPHONY_PROVIDER=exotel`.
4. Finish the stream handler in `app/routers/telephony.py`: buffer 8 kHz PCM per turn with the existing VAD, call `ivr.handle_turn` (same state machine as the simulator), synthesise `prompt_text` with TTS and stream it back. Set `SIMULATE_PHONE_CHANNEL=true` so browser enrollments stay channel-matched to phone audio.

Tell me which accounts you've created and I'll wire them in.
