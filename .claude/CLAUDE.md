# Pension Zinda Hai: guide for Claude Code

Voice-based life certificates for Indian pensioners. A pensioner answers a call, says their name and repeats
4 random digits. A signed certificate is issued, or the case goes to human review. **The system never auto-rejects
and never stops a pension automatically.** Keep that invariant in every change.

Hackathon: Scaler × Wispr Flow, Round 2. Submission deadline 30 Nov, 11:59 pm IST. Rules that must stay true:
- `docker compose up --build` from the repo root starts everything with **no `.env` and no keys**.
- Never commit `.env`, keys, `platform/backend/data/`, or real phone numbers. `.env.example` holds placeholders only.

## Layout

```
docker-compose.yml          root entry; `include:`s platform/docker-compose.yml
platform/
  backend/app/              FastAPI modular monolith (SQLAlchemy 2.0 sync, Alembic)
    config.py               all settings from env; `_secret()` ignores blank/comment values
    main.py                 app, routers, /healthz, /readyz (reports stt/tts/telephony/sms)
    routers/                me (citizen), gov, pda (bank), telephony (Media Streams), twilio_voice (TwiML gather)
    verification/ivr.py     call state machine: greet → 4-digit challenge → fusion decision → retry/review
    voice/stt.py            Wispr Flow API (first) → faster-whisper → browser hint
    voice/tts.py            Gemini TTS → Google → Azure → NullTTS
    voice/                  speaker (spectral-lite demo | ECAPA-TDNN), anti-spoof (heuristic | AASIST ONNX)
    adapters/providers.py   Twilio/Exotel telephony + SMS, mocks when unconfigured ("auto" selection)
    services/               calls.place_now, voice_forms (Gemini field extraction + rules fallback)
    seed.py                 ~240 demo pensioners; demo pensioner phone from DEMO_PHONE
  backend/tests/test_api.py end-to-end API tests (fake Wispr fixture, Twilio gather flow, WS auth)
  apps/citizen              Next.js 15 / React 19 pensioner portal, port 3000, i18n EN/HI/TA/TE (i18n.ts)
  apps/gov                  government console, port 3001 (review queue, enrollment, system page)
  apps/pda                  bank / disbursing-agency console, port 3002 (verify QR, monthly runs)
  packages/api-client       typed API contract shared by all portals: change types.ts + index.ts together
  docs/                     ARCHITECTURE.md, INTEGRATIONS.md, REAL_CALL_TEST.md
architecture/               9 design diagrams (PNG); FULL_SCOPE.md is the full product scope
```

## Commands

```bash
# Everything (from repo root)
docker compose up --build
docker compose down -v                 # wipe DB and reseed (needed after changing DEMO_PHONE)

# Backend without Docker (from platform/backend; Python 3.11, ffmpeg on PATH)
pip install -r requirements-dev.txt
uvicorn app.main:app --reload          # SQLite + seed data
pytest -q

# Frontend (from platform/)
npm install
npm run dev                            # all three portals
npm run typecheck && npm run build     # what CI runs
```

CI (`.github/workflows/ci.yml`) runs pytest and the frontend typecheck and build on every push to main.

## Demo logins

- Citizen: phone `+91 98765 43210`, OTP `123456`.
- Gov: `officer@pzh.gov.in` / `Demo@1234`. Other roles: `checker@`, `manager@`, `operator@`.
- Bank: `bank@sbi.pzh.in` / `Demo@1234`.

## Conventions

- Every external service sits behind an adapter with a mock. New integrations follow the same pattern and must
  degrade gracefully when their key is missing. `/gov/system` and `/readyz` should report them.
- Security pieces are load-bearing. Don't weaken them:
  - Ed25519 certificate signing, hash-chained audit log, AES-GCM media encryption, HMAC-signed media URLs.
  - Maker–checker review, and officer JWT on the events WebSocket (`?token=`).
- `APP_ENV=prod` refuses the spectral-lite speaker engine and weak secrets (see `config.py`). Keep the dev defaults working.
- Blocking work inside async routes goes through `run_in_threadpool`.
- User-facing strings in the citizen app need all 4 languages in `i18n.ts`. Call prompts and SMS text live in `verification/ivr.py`.
- Twilio trial accounts only call and SMS verified numbers (SMS error 572002 means the number is unverified).
- Real calls need a public URL: set `API_PUBLIC_URL` to an ngrok https URL. See `platform/docs/REAL_CALL_TEST.md`.


## The .claude kit: read these

| File | What |
|---|---|
| `.claude/STATUS.md` | What's built, mocked or missing, service by service |
| `.claude/HANDOFF.md` | Session log: what was done last, what's next, what's waiting on the user |
| `.claude/docs/API.md` | Every endpoint and its purpose |
| `.claude/docs/ENV.md` | Every environment variable and its default |
| `.claude/docs/DECISIONS.md` | Why things are designed this way. Read before "fixing" something |
| `.claude/docs/TROUBLESHOOTING.md` | Problems already hit and their fixes |
| `.claude/docs/DEMO_SCRIPT.md` | 3-minute demo walkthrough |

Agents: `security-reviewer`, `voice-pipeline`, `portal-ui`, `test-writer`.
Commands: `/dev-up`, `/test`, `/review`, `/new-endpoint`, `/add-integration`, `/add-translation`, `/real-call`,
`/reseed`, `/submission-check`, `/handover`.

**Start of every session:** read `HANDOFF.md` (top entry) and `STATUS.md`. **End of every session:** run `/handover`.

## Status

What is built, mocked, or not started, service by service: see `.claude/STATUS.md`. Update it when you change something.

## Known gaps / next work

- Fraud signals (replay, behaviour, device, call pattern): designed, not merged.
- Refresh tokens, DPDP data-erase flow, PWA, Helm/Terraform: not started.
- The spectral-lite engine often sends real voices to human review. Install `requirements-ml.txt` (ECAPA-TDNN) for auto-verify.
