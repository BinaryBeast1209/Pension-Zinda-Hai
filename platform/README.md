# Pension Zinda Hai — voice life certificates for pensioners

A pensioner answers a phone call, speaks for under a minute in Tamil, Telugu, Hindi or English, and a digitally signed life certificate is issued, with no smartphone, fingerprint or bank queue. When the system isn't sure, a human decides, and the pension is never stopped automatically.

| Portal | For | URL (local) |
|---|---|---|
| **Citizen** | Pensioners & families: status, voice call, certificates, public certificate check | http://localhost:3000 |
| **Government command centre** | Officers: register, consent, voice enrollment, review queue (maker–checker), campaigns, audit | http://localhost:3001 |
| **Disbursing agency** | Bank pension cells: verify certificates (QR), hold/release, monthly runs | http://localhost:3002 |
| **API** | FastAPI, OpenAPI docs | http://localhost:8000/docs |

## Run it

**Docker (everything):**
```bash
cp .env.example .env   # optional, only for real keys; the app runs without it
docker compose up --build
```

**Or locally (faster for development):**
```bash
# API  (Python 3.11+, ffmpeg on PATH)
cd backend && python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload            # SQLite + demo data, no other services needed
pytest                                   # unit + end-to-end API tests

# Portals (Node 20+)
cd .. && npm install
npm run dev                              # all three portals
```
Optional real models: `pip install -r backend/requirements-ml.txt` (ECAPA-TDNN + faster-whisper), or `WITH_ML=1 docker compose up --build`.

## Demo script (≈5 minutes)

Logins (password `Demo@1234`): `officer@pzh.gov.in` (L2 maker), `checker@pzh.gov.in` (L2 checker), `manager@pzh.gov.in` (L3), `operator@pzh.gov.in` (L1), `bank@sbi.pzh.in` (bank).

1. **Gov portal → Dashboard:** this cycle's progress across ~240 seeded pensioners, by district and language.
2. **Pensioners → Lakshmi Ammal** (registered, not yet enrolled) → **Record consent** → **Enroll voice**: read 3 prompts aloud, watching the live quality checks, then create the voiceprint.
3. **Citizen portal** → login `+91 98765 43210`, enter the 6-digit code (sent by SMS; shown on the login screen when no SMS key is set) → **Verify now by voice**: answer the call, say your name, then repeat the 4 digits. The certificate is issued and the QR works. (Use Chrome: the demo uses the browser's speech recognition for the digits.)
4. **Bank portal → Verify:** paste the certificate link or scan the QR. The signature checks out, and the pensioner shows as *valid* in the monthly run.
5. **Gov → Review queue:** open a flagged case, listen to the call next to the enrollment audio, and approve it. Then sign in as `checker@` to confirm (maker–checker).
6. **Gov → Audit:** click **Verify chain integrity**.

> **For the live voice demo, install the ML extras** (`pip install -r backend/requirements-ml.txt`) so the API uses ECAPA-TDNN. With only the built-in *spectral-lite* engine, real voices often land in **human review** rather than auto-verify. That is safe behaviour, and you can show the review flow from step 5, but it isn't the "wow" path. The *Accessibility / demo mode* (typed answers) sends no voice, so it always ends in "we'll call you again".

## What's real and what's mocked

| Real (production-grade) | Mocked until you get the accounts (see [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)) |
|---|---|
| Call state machine, multi-factor decision, retries, review SLA | Telephony (web simulator instead of Exotel calls) |
| Enrollment with quality control and phone-channel matching | SMS (OTP printed in the API log, shown on the login screen in dev) |
| Ed25519-signed certificates, PDF + QR, revocation, public verify | Aadhaar, death registry and passive-signal feeds |
| Maker–checker review, hash-chained audit log, encrypted audio | Speaker model: *spectral-lite* demo engine unless ML extras are installed |
| Role-based access, lockout, rate limits, signed media URLs | Anti-spoofing: heuristic unless an AASIST ONNX model is supplied |

Design decisions and the security model are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Repository

```
backend/              FastAPI API + dialer worker (app/), tests/, alembic/
apps/citizen          Next.js pensioner portal (EN / हिन्दी / தமிழ் / తెలుగు)
apps/gov              Next.js government command centre
apps/pda              Next.js disbursing-agency console
packages/api-client   Typed API contract shared by all three portals
docs/                 Architecture, integrations
```
