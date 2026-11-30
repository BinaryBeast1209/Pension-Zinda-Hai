# 🎙️ Pension Zinda Hai: life certificates by voice

**Every November, about 2 crore Indian pensioners have to prove they are alive, or their pension stops.**
Many queue at a bank, travel to a centre, or struggle with a fingerprint or face app that needs a smartphone.
Pension Zinda Hai replaces that with **one phone call on any phone**. The pensioner says their name and repeats four
digits in any of 8 languages: Hindi, Bengali, Marathi, Telugu, Tamil, Kannada, Malayalam or English. A digitally signed life certificate is issued in under a minute.
If the system isn't sure, **a human decides, and the pension is never stopped automatically.**

Built for the Scaler × Wispr Flow hackathon, Round 2 (voice-first prototype).

---

## ▶️ Run it (no keys, no .env)

```bash
git clone https://github.com/BinaryBeast1209/Pension-Zinda-Hai.git && cd Pension-Zinda-Hai
docker compose up --build
```

Open **http://localhost:3000**, the citizen portal (main screen). The first build takes a few minutes.

| Portal | URL | Login |
|---|---|---|
| **Citizen** (pensioner and family) | http://localhost:3000 | phone `+91 98765 43210` (not yet verified) or `+91 98765 43211` (verified), OTP: random 6-digit code (sent by SMS; shown on the login screen when no SMS key is set) in dev mode |
| **Government** command centre | http://localhost:3001 | `officer@pzh.gov.in` / `Demo@1234` (also `checker@`, `manager@`, `operator@`) |
| **Bank** (pension disbursing agency) | http://localhost:3002 | `bank@sbi.pzh.in` / `Demo@1234` |
| **API** (OpenAPI docs) | http://localhost:8000/docs | n/a |

The stack runs Postgres, Redis, the FastAPI API, a dialer worker and three Next.js portals, with ~240 seeded pensioners.
Without keys, every external service (calls, SMS, government registries) runs as a built-in mock, so the whole
flow works offline. Docker Compose v2.20 or newer is needed for the root file. On older versions, run `cd platform && docker compose up --build`.

## 🎯 The core flow, end to end (≈3 min)

1. **Citizen portal:** log in and tap **Verify now by voice**. A simulated call opens in the browser (use Chrome and allow the mic).
   - The pensioner hears a greeting in their language and **says their name** (the voice is matched against the enrolled voiceprint).
   - The system speaks **4 random digits**, and the pensioner repeats them. This is a liveness check, so a recording can't be replayed.
   - The decision fuses voice match, anti-spoofing and challenge result. A **signed certificate with a QR code** is issued.
2. **Bank portal → Verify:** scan or paste the QR. The Ed25519 signature checks out, and the pensioner is *valid* for this month's run.
3. **Gov portal → Review queue:** borderline calls land here instead of being rejected. The officer listens to the call next
   to the enrollment audio and approves, and a second officer confirms (maker–checker). **Audit → Verify chain** proves nothing was altered.

With Twilio keys in `.env`, step 1 becomes a **real phone call** to the pensioner's number (see `platform/docs/REAL_CALL_TEST.md`).

## 🗣️ Where Wispr Flow fits

- **Built by voice.** This project was built voice-first: prompts, code changes, docs and this README were dictated with
  **Wispr Flow** instead of typed.
- **Inside the product (optional).** The API has a full Wispr Flow API adapter (`platform/backend/app/voice/stt.py`):
  - it transcribes the pensioner's spoken answers on calls, with name and digit dictionaries in 8 languages (Hindi, Bengali, Marathi, Telugu, Tamil, Kannada, Malayalam, English);
  - officers can **register a pensioner by voice**, dictating the details while Gemini fills the form;
  - officers can dictate review notes and death reports.
  - **Gov portal → System & integrations** shows whether Flow is live.
  - Without a key, the API falls back to other engines (browser speech, Whisper), so the app always works.

## 🔑 Optional keys

Copy `platform/.env.example` to `platform/.env` and fill in only what you have. Everything is optional.

| Variable | Turns on |
|---|---|
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `API_PUBLIC_URL` | Real outbound and inbound calls plus SMS (needs a public URL, e.g. ngrok) |
| `GEMINI_API_KEY` | Natural Gemini voice on calls and voice form-filling |
| `WISPR_FLOW_API_KEY` | Wispr Flow transcription for calls and dictation |
| `DEMO_PHONE` | The phone number given to the demo pensioner |

## 🏛️ Production architecture

The 9 diagrams in [`architecture/`](architecture) are implemented as code. See the full map in
[`docs/ARCHITECTURE_TRACEABILITY.md`](docs/ARCHITECTURE_TRACEABILITY.md).

| Layer | In this repo |
|---|---|
| App (scale-out ready) | Redis-shared rate limits + event fan-out, Kafka option, read replicas, PgBouncer mode, request IDs, JSON logs, Sentry, OpenTelemetry |
| Kubernetes | [`deploy/helm`](deploy/helm): HPA on CPU + concurrent calls, KEDA on queue lag, PDBs, NetworkPolicies, ExternalSecrets, ServiceMonitor/alerts, migrations job |
| GitOps | [`deploy/argocd`](deploy/argocd): dev auto-sync, staging on tag, prod manual approval |
| AWS (Terraform) | [`infra/terraform`](infra/terraform): VPC, EKS, RDS Multi-AZ + replicas, ElastiCache, S3 tiers, KMS, WAF, CloudFront, Route53 failover, MSK; Mumbai primary, Hyderabad DR, Singapore archive |
| CI/CD | [`.github/workflows`](.github/workflows): lint, secret/security scans, tests, image builds, Trivy, SonarQube, ECR push, GitOps bump, smoke tests |
| Observability | `docker compose --profile monitoring` (Prometheus, Grafana, AlertManager, Jaeger) and `--profile logging` (Fluent Bit, Elasticsearch, Kibana) |
| Decisions | [`docs/adr`](docs/adr): where and why the pilot differs from the diagrams, with migration triggers |

## 🏗️ What's inside

| Real, production-style | Mocked behind adapters (swap in when accounts exist) |
|---|---|
| IVR state machine, retries, multi-factor decision, review SLA | Aadhaar, death registry, CPAO/bank feeds |
| Voice enrollment with quality checks and phone-channel matching | Telephony and SMS (browser simulator / console OTP shown on the login screen, when no Twilio key) |
| Ed25519-signed certificates (PDF + QR), revocation, public verify | Speaker model: lightweight demo engine unless ECAPA-TDNN extras are installed |
| Maker–checker review, hash-chained audit log, AES-GCM encrypted audio | Anti-spoofing: heuristic unless an AASIST ONNX model is supplied |
| Role-based access, lockout, rate limits, signed media URLs, metrics | |

```
platform/
  backend/            FastAPI API + dialer worker, Alembic migrations, pytest suite
  apps/citizen        Next.js pensioner portal (EN / हिन्दी / தமிழ் / తెలుగు)
  apps/gov            Next.js government command centre
  apps/pda            Next.js bank / disbursing-agency console
  packages/api-client Typed API contract shared by the portals
  docs/               Architecture, integrations, real-call test guide
architecture/         System design diagrams
```

Developer setup without Docker, tests and design notes: [`platform/README.md`](platform/README.md) and
[`platform/docs/ARCHITECTURE.md`](platform/docs/ARCHITECTURE.md).
