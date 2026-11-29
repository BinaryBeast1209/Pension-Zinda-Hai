# Architecture

```
            Pensioner (any phone / web)          Government officers              Bank pension cells
                     │                                   │                               │
         ┌───────────▼───────────┐          ┌────────────▼───────────┐       ┌───────────▼──────────┐
         │ Citizen portal :3000  │          │ Gov command centre     │       │ PDA console :3002    │
         │ Next.js · 8 languages │          │ :3001  Next.js         │       │ Next.js              │
         │ call simulator, certs │          │ enroll · review · audit│       │ verify · hold · runs │
         └───────────┬───────────┘          └────────────┬───────────┘       └───────────┬──────────┘
                     └──────────────── HTTPS / JSON (packages/api-client) ───────────────┘
                                                   │
 Exotel ─ webhooks/stream ─►  ┌────────────────────▼──────────────────────────────┐
                              │ API  (FastAPI modular monolith)  :8000            │
                              │  auth · gov · ivr · me · pda · public · telephony │
                              │  ┌─────────────┐ ┌──────────────┐ ┌────────────┐  │
                              │  │ IVR state   │ │ Voice engine │ │ Fusion +   │  │
                              │  │ machine     │ │ ECAPA / lite │ │ maker–     │  │
                              │  │             │ │ STT · spoof  │ │ checker    │  │
                              │  └─────────────┘ └──────────────┘ └────────────┘  │
                              │  Ed25519 certificates · hash-chained audit log    │
                              └───────┬───────────────┬──────────────┬────────────┘
                                      │               │              │
                               PostgreSQL        Redis         S3/local (AES-256-GCM
                               (RDS Multi-AZ)                  envelope + SSE-KMS)
                                      ▲
                              Dialer worker (python -m app.worker) — calls within 09:00–18:00 IST
```

## Why a modular monolith (not 7 microservices)

One deployable API with clean internal modules (`routers/`, `services/`, `verification/`, `voice/`, `adapters/`) plus one worker. For a solo developer and a 50K–500K-user pilot this removes service mesh, inter-service auth and distributed debugging, while every module boundary is a future service boundary. The voice engine is the first thing to split out (to a GPU pool) when load requires it.

## The verification call

1. **Greet** — the pensioner says their name and village (≈5–10 s of free speech, any language).
2. **Challenge** — four random digits to repeat (defeats replayed recordings). One in-call retry with new digits.
3. **Decide** — all speech from the call is concatenated into one embedding and compared with the enrollment voiceprint and (if present) one adapted voiceprint.

| Factor | Bar for auto-verify | Notes |
|---|---|---|
| Voice (calibrated) | ≥ 0.80 | 0.40–0.80 → human review; < 0.40 → retry, then review |
| Anti-spoof (bona fide) | ≥ 0.50 | below → **high-priority review**, never retry |
| Liveness (digits) | ≥ 0.75 | wrong digits → retry |
| Death registry | no hit | any hit → high-priority review |

Every factor must clear its own bar; a strong voice cannot compensate for failed liveness. **The system never rejects automatically**: low scores lead to a retry (+4 h, next day, +2 days), then to a human. Rejections need two officers and lead to a field visit, not a stopped pension.

## Voiceprints

- Enrollment: 3 prompts (name & place, family/morning, counting), each quality-checked (speech duration, SNR, clipping). Recorded in person; **browser audio is band-limited to the phone channel (300–3400 Hz, 8 kHz, μ-law)** before embedding, because enrollment/verification channel mismatch is the largest single source of error.
- Adaptation: after a high-confidence pass (≥ 0.90) a second "adapted" voiceprint is kept (max 2 active). Borderline or human-approved calls never update the voiceprint (prevents gradual poisoning).
- Engines: **ECAPA-TDNN** (SpeechBrain) in production; **spectral-lite** (numpy) only so the product runs on a laptop. Production startup refuses the lite engine.
- **Calibration must be re-fitted on pilot data** (elderly speakers, phone channel, Tamil/Telugu/Hindi; separately by gender): collect consented genuine/impostor pairs, fit `k, c` of the logistic in `voice/engines.py`, then set thresholds for the target false-accept rate.

## Security & compliance

- **Data residency**: AWS ap-south-1 only; no third-party processors outside India (browser speech recognition is used only in demo mode).
- **Encryption**: recordings and PDFs are AES-256-GCM encrypted per object (key bound to object path) and additionally SSE-KMS on S3; TLS everywhere.
- **Access**: JWT (8 h) with roles L1/L2/L3/PDA; account lockout; rate limits; audio served only by short-lived HMAC-signed URLs; banks see masked phone numbers and only their own pensioners.
- **Maker–checker**: approve/reject requires an L2+ maker and a *different* L2+ checker.
- **Audit**: every action is written to an append-only, SHA-256 hash-chained log (`/gov/audit/verify` proves integrity). Production: INSERT-only DB role + periodic export of the chain head to S3 Object Lock.
- **Consent (DPDP Act 2023)**: voice cannot be captured until informed consent is recorded (method, officer, version).
- **Certificates**: Ed25519-signed payload; QR → public verify page; revocation is live. Public key at `/api/v1/public/keys/certificate.pem`.

## Scaling path

| Pressure | Step |
|---|---|
| Voice CPU/GPU | move `voice/` behind a queue (Redis Streams → Kafka) and a GPU worker pool |
| Voiceprint search | pgvector column + HNSW index (same `embedding` data) |
| Read load | RDS read replica for dashboards |
| Multi-state | `STATE_CODE` per deployment, or tenant column on pensioners/officers |
| DR | cross-AZ now; Hyderabad region replica later |
