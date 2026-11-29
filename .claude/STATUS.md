# Build status: what is done and what isn't

Keep this file current. When you finish, mock or drop something, update its row and the date below.
Last updated: 2026-11-28 (production architecture pass).

Legend:
- ✅ **Done**: built, and covered by tests or verified in the running app.
- 🟡 **Built, not proven live**: the code exists, but it has only been tested with fakes, or it needs keys or a public URL.
- 🔁 **Mock**: a stand-in behind an adapter. The real version needs an account or government access.
- ❌ **Not built**: designed in `FULL_SCOPE.md` / `architecture/` only.

## Core verification

| Area | Status | Where | Notes |
|---|---|---|---|
| IVR state machine (greet → 4-digit challenge → decision → retry → review) | ✅ | `verification/ivr.py` | Never auto-rejects |
| Fusion decision (voice + anti-spoof + challenge + passive signals) | ✅ | `verification/fusion.py` | `tests/test_fusion.py` |
| Voice enrollment with quality checks + phone-channel simulation | ✅ | `services/voice_service.py`, gov `pensioners/[id]/enroll` | |
| Speaker model: spectral-lite (demo) | ✅ | `voice/engines.py` | Real voices often land in review; refused when `APP_ENV=prod` |
| Speaker model: ECAPA-TDNN | 🟡 | `voice/engines.py` `EcapaEngine` | Needs `requirements-ml.txt` / `WITH_ML=1` |
| Anti-spoofing: heuristic | ✅ | `voice/antispoof.py` | |
| Anti-spoofing: AASIST ONNX | 🟡 | `OnnxAntiSpoof` | Needs a model file |
| Fraud signals (replay, behaviour, device, call pattern) | ❌ | not in repo | A draft existed in an earlier build and was never merged |
| Maker–checker human review + SLA | ✅ | `services/cases.py`, gov `cases/` | |
| Ed25519 certificates, PDF + QR, revocation, public verify | ✅ | `services/certificates.py`, `routers/public.py` | |
| Hash-chained audit log + integrity check | ✅ | `audit.py`, gov `audit/` | |
| Monthly verification cycle / campaigns | ✅ | `services/cycle.py`, `worker.py` | |

## Voice and calling

| Area | Status | Where | Notes |
|---|---|---|---|
| Browser call simulator (citizen + gov) | ✅ | citizen `call/`, gov `call-console.tsx` | Chrome speech recognition supplies the digit hint |
| Twilio calls, TwiML gather mode (`<Play>/<Record>/<Gather>`) | 🟡 | `routers/twilio_voice.py` | Tested with fakes. A real call needs keys + ngrok (`docs/REAL_CALL_TEST.md`) |
| Twilio Media Streams mode | 🟡 | `routers/telephony.py` | `TWILIO_MODE=stream`, less tested than gather |
| Exotel telephony | 🟡 | `adapters/providers.py` `ExotelTelephony` | Written, never run |
| Inbound calls (pensioner calls in) | 🟡 | `twilio_voice.py /voice` | Number-change check applies to inbound only |
| "Request a call" / officer "Call pensioner's phone" | ✅ / 🟡 | `routers/me.py`, `routers/gov.py`, `services/calls.py` | Simulated without Twilio; live with Twilio |
| SMS outcome + OTP: console | ✅ | `ConsoleSMS` | OTP is `123456` in dev |
| SMS via Twilio | 🟡 | `TwilioSMS` | Trial accounts can only SMS verified numbers (error 572002) |
| SMS via MSG91 | 🟡 | `Msg91SMS` | Written, never run |
| TTS: Gemini (primary) | 🟡 | `voice/tts.py` `GeminiTTS` | Needs `GEMINI_API_KEY`; falls back to Twilio `<Say>` |
| TTS: Google / Azure | 🟡 | `GoogleTTS`, `AzureTTS` | Written, never run |
| STT: Wispr Flow API (primary) | 🟡 | `voice/stt.py` | Tested with a fake server. No real key yet (approval-only) |
| STT: faster-whisper | 🟡 | `voice/stt.py` | ML extras only |
| Voice registration (dictate → Gemini fills form) | 🟡 | `services/voice_forms.py`, gov `voice-fill.tsx` | The rules-based fallback works without keys |
| Officer dictation (notes, death reports) | 🟡 | gov `dictate.tsx`, `/gov/dictate` | Returns 503 without a Wispr key |

## Integrations (government / bank)

| Area | Status | Notes |
|---|---|---|
| Aadhaar / identity | 🔁 | `MockIdentity` |
| Death registry (CRS) | 🔁 | `MockDeathRegistry`; `DEATH_REGISTRY_MOCK_NAMES` |
| Passive "alive" signals (bank txns etc.) | 🔁 | Seeded data, scored by `passive_score()` |
| CPAO / bank pension feeds | 🔁 | Seeded; the bank portal runs the monthly disbursement from local data |
| Media storage: local encrypted disk | ✅ | `services/storage.py` (AES-GCM) |
| Media storage: S3 + KMS | 🟡 | `S3Storage`, written, never run |

## Platform

| Area | Status | Notes |
|---|---|---|
| Auth: OTP (citizen), password + lockout (officers), RBAC L1–L3, bank role | ✅ | `security.py`, `routers/auth.py` |
| Refresh tokens | ❌ | Access tokens only |
| Rate limits, signed media URLs | ✅ | |
| Realtime events WebSocket (officer JWT) | ✅ | gov dashboard toasts |
| Prometheus `/metrics`, `/healthz`, `/readyz` | ✅ | `/readyz` reports which providers are live |
| DPDP consent capture | ✅ | gov `consent.tsx` |
| DPDP data erase / export | ❌ | |
| Postgres + Alembic, Redis, Docker Compose | ✅ | SQLite when run without Docker |
| CI (pytest + typecheck + build) | ✅ | `.github/workflows/ci.yml` |
| Helm chart, ArgoCD, HPA/KEDA autoscaling | 🟡 | `deploy/`: written, never rendered with `helm template` or applied to a cluster |
| Terraform: VPC, EKS, RDS, Redis, S3, WAF, CloudFront, MSK, multi-region DR | 🟡 | `infra/terraform/`: written, never run through `terraform validate` or applied |
| Redis-shared rate limits + cross-pod event fan-out, Kafka option, read replica, PgBouncer mode | 🟡 | `app/redis_client.py`, `app/events.py`, `app/db.py`; memory path tested in CI, Redis path runs in docker compose, Kafka untested |
| Observability: request IDs, JSON logs, latency histogram, scaling gauges | ✅ | `app/observability.py`, `/metrics`; `tests/test_observability.py` |
| Sentry, OpenTelemetry → Jaeger | 🟡 | Switch on with `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT`; never run against a real backend |
| Local Prometheus/Grafana/AlertManager/Jaeger/ELK | 🟡 | `docker compose --profile monitoring|logging`; configs written, not yet started |
| CI: lint, gitleaks, bandit, audits, image builds, Trivy, SonarQube; CD: ECR/GHCR, Helm OCI, GitOps | 🟡 | `.github/workflows/`; first run may need small fixes |

## Portals

| Portal | Status | Pages |
|---|---|---|
| Citizen (3000), 4 languages | ✅ | landing + call preview, login, home, call, certificates, public verify |
| Government (3001) | ✅ | dashboard, pensioners (list/new/detail/enroll), cases, calls, certificates, campaigns, officers, audit, system |
| Bank (3002) | ✅ | dashboard, verify (QR), pensioners, disbursement |
| PWA / offline | ❌ | |
| Cross-portal dock + demo tour | ✅ | `PortalDock` in each app |

## Hackathon submission (deadline 30 Nov, 11:59 pm IST)

| Item | Status |
|---|---|
| Public GitHub repo, starts with no `.env` | ✅ pushed; fresh-clone test still to do |
| Pitch deck PDF | ❌ |
| 3-minute YouTube demo (include a clip of building with Wispr Flow) | ❌ |
| Live link (optional) | ❌ |
| One real phone call recorded for the demo | ❌ |
