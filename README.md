# 🎙️ Pension Zinda Hai: life certificates by voice

**Every November, about 2 crore Indian pensioners have to prove they are alive, or their pension stops.**
Many queue at a bank, travel to a centre, or struggle with a fingerprint or face app that needs a smartphone.
Pension Zinda Hai replaces that with **one phone call on any phone**. The pensioner says their name and speaks four
random digits in any of 8 languages: Hindi, Bengali, Marathi, Telugu, Tamil, Kannada, Malayalam or English.
A digitally signed life certificate is issued in about a minute, and the bank sees it instantly.
If the system isn't sure, **a human decides, and the pension is never stopped automatically.**

Built for the Scaler × Wispr Flow hackathon, Round 2 (voice-first prototype) by **Muzammil Sait** and **Bhuvanesh B S**.

---

## 🌐 Live demo

| Portal | URL |
|---|---|
| **Pensioner** portal | https://pzh.bhuvan.dev |
| **Government** command centre | https://gov.pzh.bhuvan.dev |
| **Bank** (pension disbursing agency) | https://bank.pzh.bhuvan.dev |
| **API** (OpenAPI docs) | https://api.pzh.bhuvan.dev/docs |

Running live on the demo server (AWS EC2, Mumbai):

- **Real phone calls** through Twilio: the pensioner's phone rings, the prompts are spoken in their language with a
  **Gemini** voice, the answer is recorded, and a **result SMS** is sent.
- **Speaker verification with ECAPA-TDNN** (open-weights SpeechBrain model) on the recorded voice.
- **Liveness:** 4 random digits that must be **spoken** (keypad entry is not accepted).
- **Bank live feed:** a verified pensioner appears on the bank dashboard within seconds and joins the next pay run automatically.
- 240+ demo pensioners across 9 states. To try the pensioner side,
  **register your own mobile** in the government console. **Gov portal → System & integrations** shows what is live and what is a mock.

## ▶️ Run it locally (no keys, no .env)

```bash
git clone https://github.com/BinaryBeast1209/Pension-Zinda-Hai.git && cd Pension-Zinda-Hai
docker compose up --build
```

Open **http://localhost:3000**, the pensioner portal (main screen). The first build takes a few minutes.

| Portal | URL | Login |
|---|---|---|
| **Pensioner** (and family) | http://localhost:3000 | your own mobile number, after registering yourself in the government console (Register → enrol voice). A random 6-digit OTP is sent by SMS when Twilio is set; without keys it is shown on the login screen |
| **Government** command centre | http://localhost:3001 | `officer@pzh.gov.in` / `Demo@1234` (also `checker@`, `manager@`, `operator@`) |
| **Bank** (pension disbursing agency) | http://localhost:3002 | `bank@sbi.pzh.in` / `Demo@1234` |
| **API** (OpenAPI docs) | http://localhost:8000/docs | n/a |

The stack runs Postgres, Redis, the FastAPI API, a dialer worker and three Next.js portals, with ~240 seeded pensioners.
Without keys, every external service (calls, SMS, government registries) runs as a built-in mock, so the whole
flow works offline. Docker Compose v2.20 or newer is needed for the root file. On older versions, run `cd platform && docker compose up --build`.

## 🎯 The core flow, end to end (≈3 min)

1. **Enrol once (Gov portal → Pensioners → Enrol voice):** the officer reads the consent in the pensioner's language
   and records three short voice samples (use the *Phone channel* option for people who will verify by phone).
2. **Verify by voice:** either **Gov portal → pensioner → "Call pensioner's phone"** (real call with Twilio keys) or
   **Pensioner portal → Verify now by voice** (the same call in the browser; use Chrome and allow the mic).
   - The pensioner hears a greeting in their language and **says their name**. The recording is matched against the voiceprint.
   - The system speaks **4 random digits**, and the pensioner **says them back**. This liveness check means a recording can't be replayed.
   - The decision fuses voice match, anti-spoofing and the digit challenge. A **signed certificate with a QR code** is issued and an SMS is sent.
3. **Bank portal:** the pensioner appears in **Live verifications** marked *In next pay run*. **Verify** checks any QR:
   the Ed25519 signature is validated offline.
4. **Gov portal → Review queue:** borderline calls land here instead of being rejected. The officer listens to the call next
   to the enrollment audio and approves, and a second officer confirms (maker–checker). **Audit trail → Verify chain integrity** proves nothing was altered.

## 🗣️ Where Wispr Flow fits

- **Built by voice.** This project was built voice-first: prompts, code changes, docs and this README were dictated with
  **Wispr Flow** instead of typed.
- **Inside the product (optional).** The API has a full Wispr Flow API adapter (`platform/backend/app/voice/stt.py`):
  - it can transcribe the pensioner's spoken digits on calls, with name and digit dictionaries in 8 languages;
  - officers can **register a pensioner by voice**, dictating the details while Gemini fills the form;
  - officers can dictate review notes and death reports.
  - Without a Wispr Flow key, calls use Twilio's speech recognition and the browser uses its own, so the app always works.
    **Gov portal → System & integrations** shows which engine is live.

## 🔑 Optional keys

Copy `platform/.env.example` to `platform/.env` and fill in only what you have. Everything is optional.

| Variable | Turns on |
|---|---|
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | Real outbound and inbound calls, plus `SMS_PROVIDER=twilio` for SMS. A Twilio **trial** account blocks call recording and custom SMS, so use an upgraded account |
| `API_PUBLIC_URL` | The public HTTPS address Twilio calls back (set automatically on the demo server) |
| `GEMINI_API_KEY` | Natural Gemini voice on calls and voice form-filling |
| `WISPR_FLOW_API_KEY` | Wispr Flow transcription for calls and dictation |
| `WITH_ML=1` (build arg) | ECAPA-TDNN speaker verification (CPU PyTorch); without it, a light demo engine is used |
| `DEMO_PHONE` | The phone number given to the demo pensioner |

## ☁️ Deploy your own (one server)

On a fresh Ubuntu server with ports 80/443 open (the demo uses AWS EC2 `m7i-flex.large`, Mumbai):

```bash
# first time
curl -fsSL https://raw.githubusercontent.com/BinaryBeast1209/Pension-Zinda-Hai/main/deploy/demo/setup.sh | sudo HOME=/root bash

# every update after a git push (keeps all data)
sudo HOME=/root bash -c 'cd /root/pzh && git pull && DOMAIN=pzh.bhuvan.dev bash deploy/demo/setup.sh'

# wipe all data and reseed fresh demo data
sudo HOME=/root bash -c 'cd /root/pzh && git pull && DOMAIN=pzh.bhuvan.dev RESET_DATA=1 bash deploy/demo/setup.sh'
```

- `DOMAIN` is your base domain. Point `DOMAIN` and `*.DOMAIN` (A records) at the server first. Without it, a free
  `<ip>.sslip.io` address is used. The script remembers the last domain.
- HTTPS certificates are issued automatically by Caddy. Keys go in `/root/pzh/platform/.env` on the server.
- Details: [`deploy/demo/DEPLOY.md`](deploy/demo/DEPLOY.md).

## 🏛️ Production architecture

The live demo runs on one server. The full production design in the 9 diagrams in [`architecture/`](architecture)
is written as code, ready to provision. See the map in [`docs/ARCHITECTURE_TRACEABILITY.md`](docs/ARCHITECTURE_TRACEABILITY.md).

| Layer | In this repo |
|---|---|
| App (scale-out ready) | Redis-shared rate limits + event fan-out, Kafka option, read replicas, PgBouncer mode, request IDs, JSON logs, Sentry, OpenTelemetry |
| Kubernetes | [`deploy/helm`](deploy/helm): HPA on CPU + concurrent calls, KEDA on queue lag, PDBs, NetworkPolicies, ExternalSecrets, ServiceMonitor/alerts, migrations job |
| GitOps | [`deploy/argocd`](deploy/argocd): dev auto-sync, staging on tag, prod manual approval |
| AWS (Terraform) | [`infra/terraform`](infra/terraform): VPC, EKS, RDS Multi-AZ + replicas, ElastiCache, S3 tiers, KMS, WAF, CloudFront, Route53 failover, MSK; Mumbai primary, Hyderabad DR, Singapore archive |
| CI/CD | [`.github/workflows`](.github/workflows): lint, secret/security scans, tests, image builds, Trivy, SonarQube, ECR push, GitOps bump, smoke tests |
| Observability | `docker compose --profile monitoring` (Prometheus, Grafana, AlertManager, Jaeger) and `--profile logging` (Fluent Bit, Elasticsearch, Kibana); off on the demo server to save memory |
| Decisions | [`docs/adr`](docs/adr): where and why the pilot differs from the diagrams, with migration triggers |

## 🏗️ What's inside

| Real, production-style (live on the demo server) | Still a mock, or a fallback when you run locally without keys |
|---|---|
| Real phone calls and SMS through Twilio, IVR state machine, retries, multi-factor decision, review SLA | **Mock:** Aadhaar, death registry, CPAO/PFMS feeds (need a government partner) |
| ECAPA-TDNN speaker verification (`WITH_ML=1`), phone-channel enrollment with quality checks | **Mock:** anti-spoofing is a heuristic until an AASIST ONNX model is supplied |
| Ed25519-signed certificates (PDF + QR), revocation, public verify | **Local fallback:** with no Twilio keys, the call runs in the browser and every OTP is shown on screen |
| Bank live verification feed, monthly pay runs with holds | **Local fallback:** built without `WITH_ML=1`, a lightweight demo speaker engine is used |
| Maker–checker review, hash-chained audit log, AES-GCM encrypted audio | |
| Role-based access, lockout, rate limits, signed media URLs, metrics | |

```
platform/
  backend/            FastAPI API + dialer worker, Alembic migrations, pytest suite
  apps/citizen        Next.js pensioner portal (8 languages)
  apps/gov            Next.js government command centre
  apps/pda            Next.js bank / disbursing-agency console
  packages/api-client Typed API contract shared by the portals
  docs/               Architecture, integrations, real-call test guide
deploy/demo/          One-server deployment (Docker Compose + Caddy HTTPS)
architecture/         System design diagrams
docs/pitch/           Pitch deck (PDF)
```

Developer setup without Docker, tests and design notes: [`platform/README.md`](platform/README.md) and
[`platform/docs/ARCHITECTURE.md`](platform/docs/ARCHITECTURE.md).
