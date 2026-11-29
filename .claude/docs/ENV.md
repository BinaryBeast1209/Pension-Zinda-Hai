# Environment variables

All variables are optional. With none set, the app runs in dev/demo mode with mocks. Source of truth: `platform/backend/app/config.py`.
Put real values in `platform/.env`, which is git-ignored. Never in `.env.example` or in chat.

| Variable | Default | Purpose |
|---|---|---|
| `APP_ENV` | `dev` | `prod` refuses weak secrets and the spectral-lite engine |
| `ISSUER_NAME`, `STATE_CODE` | Directorate of Pensions, TN (Pilot) / `TN` | Printed on certificates |
| `DATABASE_URL` | SQLite in `backend/data` | Compose sets Postgres |
| `REDIS_URL` | unset | Compose sets Redis |
| `POSTGRES_PASSWORD` | `pzh-local-only` | Compose only |
| `JWT_SECRET`, `JWT_TTL_MINUTES` | dev value / `480` | Change in prod |
| `MEDIA_SIGNING_SECRET` | dev value | HMAC for media URLs |
| `MEDIA_ENCRYPTION_KEY` | auto (dev) | AES-GCM key for stored audio; required in prod |
| `CERTIFICATE_SIGNING_KEY` | auto (dev) | Ed25519 private key; required in prod |
| `OTP_DEV_CODE` | `123456` | Dev OTP |
| `CITIZEN_PORTAL_URL` | `http://localhost:3000` | Links in certificates and SMS |
| `API_PUBLIC_URL` | `http://localhost:8000` | **Must be public https (ngrok) for real calls** |
| `STORAGE_BACKEND` | `local` | `s3` uses `S3_BUCKET`, `AWS_REGION`, `S3_KMS_KEY_ID` |
| `MEDIA_ROOT` | `backend/data/media` | Local media path |
| `SPEAKER_ENGINE` | `auto` | `lite` / `ecapa` |
| `ANTISPOOF_ENGINE`, `ANTISPOOF_ONNX_PATH` | `heuristic` | `onnx` with an AASIST model |
| `STT_ENGINE` | `auto` | Wispr → whisper → browser hint |
| `WHISPER_MODEL` | `large-v3` | faster-whisper model (ML extras) |
| `WISPR_FLOW_API_KEY`, `WISPR_FLOW_API_URL` | unset / official endpoint | Wispr Flow transcription and dictation |
| `TTS_PROVIDER` | `auto` | Gemini → Google → Azure → none |
| `GEMINI_API_KEY`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE` | unset / `gemini-3.1-flash-tts-preview` / `Kore` | Call voice + voice form-filling |
| `GOOGLE_TTS_API_KEY`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | unset | Alternative TTS |
| `TELEPHONY_PROVIDER` | `auto` | `simulator` / `twilio` / `exotel` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | unset | Twilio calls + SMS |
| `TWILIO_MODE` | `gather` | `stream` = Media Streams |
| `TWILIO_VALIDATE_SIGNATURE` | `true` | Keep on except for local debugging |
| `EXOTEL_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_SUBDOMAIN`, `EXOTEL_CALLER_ID`, `EXOTEL_FLOW_ID` | unset | Exotel |
| `SMS_PROVIDER` | `auto` | `console` / `twilio` / `msg91` |
| `MSG91_AUTH_KEY`, `MSG91_SENDER_ID`, `MSG91_TEMPLATE_OTP` | unset / `PZHGOV` | MSG91 SMS |
| `IDENTITY_PROVIDER`, `DEATH_REGISTRY_PROVIDER`, `PASSIVE_SIGNAL_PROVIDER` | `mock` | Only mocks exist today |
| `DEATH_REGISTRY_MOCK_NAMES` | empty | Comma-separated names the mock registry reports as deceased |
| `TH_VOICE_AUTO`, `TH_VOICE_REVIEW` | `0.80` / `0.40` | Fused-score thresholds: auto-verify / send to review |
| `TH_ANTISPOOF`, `TH_LIVENESS`, `TH_ADAPT` | `0.50` / `0.75` / `0.90` | Anti-spoof, challenge, voiceprint-adaptation thresholds |
| `MAX_ATTEMPTS`, `REVIEW_SLA_HOURS` | `3` / `24` | Retries before review; review SLA |
| `CALL_WINDOW_START`, `CALL_WINDOW_END` | `9` / `18` | Hours the dialer may call |
| `DEMO_PHONE` | `+919876543210` | Seeded demo pensioner's phone. Reseed (`docker compose down -v`) after changing it |
| `WITH_ML` | `0` | Compose build arg: `1` installs ECAPA + whisper |
| `PUBLIC_API_URL` | `http://localhost:8000` | Compose build arg → `NEXT_PUBLIC_API_URL` for the portals |
| `NEXT_PUBLIC_CITIZEN_URL` etc. | localhost ports | Cross-portal links (`packages/api-client` `PORTALS`) |

## Production operations (all optional)

| Variable | Default | Purpose |
|---|---|---|
| `LOG_FORMAT`, `LOG_LEVEL` | `text` / `INFO` | `json` = one JSON object per line with `request_id` and `trace_id` |
| `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE` | unset / `APP_ENV` / `0.1` | Error tracking (no PII sent) |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME` | unset / `pension-zinda-hai-api` | OpenTelemetry traces (OTLP/HTTP), e.g. `http://jaeger:4318` |
| `RELEASE` / `GIT_SHA` | `dev` | Release tag in logs, Sentry, traces |
| `EVENT_BUS` | `auto` | `memory` / `redis` / `kafka`; auto = redis when `REDIS_URL` is set |
| `KAFKA_BOOTSTRAP_SERVERS`, `EVENT_TOPIC` | unset / `pzh.events` | Kafka (MSK) producer |
| `REDIS_CLUSTER` | unset | `true` for ElastiCache cluster mode |
| `DATABASE_READ_URL` | unset | Read replica / reader endpoint for dashboards, stats, metrics |
| `DB_POOLER` | `none` | `pgbouncer` disables server-side prepared statements |
| `DATABASE_DIRECT_URL` | unset | Used by the Kubernetes migrations job (bypasses PgBouncer) |
| `METRICS_PORT` | unset | Dialer worker serves `/metrics` on this port |
| `WITH_OPS` | `1` | Docker build arg: install Sentry/OTel/Kafka clients (`requirements-ops.txt`) |
