# Architecture traceability: diagram → code

Every box in `/architecture/*.png` and where it lives in this repo. **Runs** = exercised by the app and
tests today. **IaC** = infrastructure-as-code, ready to apply but not deployed. **ADR** = deliberate,
documented deviation with a migration trigger (`docs/adr`).

## 01 High-level architecture
| Diagram | Status | Where |
|---|---|---|
| Route53, WAF, DDoS (Shield), CloudFront | IaC | `infra/terraform/modules/edge`, `modules/waf`, `envs/global` |
| API Gateway (Kong) | ADR 0005 | ALB Ingress `deploy/helm/.../templates/ingress.yaml`; Kong optional |
| IVR Service | Runs (Python, ADR 0001) | `platform/backend/app/routers/twilio_voice.py`, `routers/telephony.py`, `verification/ivr.py` |
| Voice Processing | Runs | `app/voice/audio.py`, `voice/stt.py` (Wispr Flow → Whisper), `voice/tts.py` (Gemini) |
| Biometric Matching | Runs | `app/voice/engines.py` (ECAPA-TDNN / spectral-lite), `voice/antispoof.py` (AASIST / heuristic) |
| Verification Orchestrator | Runs | `app/verification/fusion.py`, `verification/ivr.py` |
| Notification / Certificate / Admin services | Runs | `adapters/providers.py` (SMS), `services/certificates.py` (Ed25519 + QR), `routers/gov.py`, `routers/pda.py` |
| Kafka / SNS / SQS | Runs (Redis) + IaC (MSK), ADR 0003 | `app/events.py`, `app/worker.py` (SKIP LOCKED queue), `infra/terraform/modules/msk` |
| PostgreSQL primary, Redis cache, S3 | Runs + IaC | `app/db.py` (primary + read replica), `app/redis_client.py`, `services/storage.py`; `modules/rds`, `modules/elasticache`, `modules/s3` |
| MongoDB (voice metadata) | ADR 0002 | JSON columns in `app/models.py`; `infra/terraform/modules/documentdb` (off) |
| Elasticsearch | Runs (logs) + ADR 0004 | `platform/observability/fluent-bit`; `modules/opensearch` (off) |
| Prometheus, Grafana | Runs | `/metrics` in `app/main.py`; `platform/observability/`; `templates/servicemonitor.yaml` |
| EKS | IaC | `infra/terraform/modules/eks`, `deploy/helm/pension-zinda-hai` |

## 02 Telephony / IVR, 03 Voice pipeline
Implemented in the app: `routers/twilio_voice.py` (TwiML gather), `routers/telephony.py` (Media Streams / Exotel),
`verification/ivr.py` (greet → random 4-digit challenge → fusion → retry → human review),
`services/voice_service.py` (enrollment quality control, phone-channel simulation, encrypted storage).

## 04 Database architecture
| Diagram | Status | Where |
|---|---|---|
| PostgreSQL Multi-AZ primary + read replicas | Runs + IaC | `DATABASE_READ_URL` → `app/db.py:get_read_db` (dashboards, stats, metrics); `modules/rds` |
| PgBouncer | IaC | `templates/pgbouncer.yaml`; `DB_POOLER=pgbouncer` in `app/db.py` |
| Redis cluster | Runs + IaC | `app/redis_client.py` (`REDIS_CLUSTER=true`), rate limits + event fan-out; `modules/elasticache` |
| S3 hot → warm → cold tiers, 7-year archive | IaC | `modules/s3` lifecycle, `envs/backup` |
| MongoDB shards, Elasticsearch 6-node | ADR 0002 / 0004 | `modules/documentdb`, `modules/opensearch` (flags off) |

## 05 Security architecture
| Layer | Where |
|---|---|
| Edge: WAF (SQLi/XSS/rate), Shield, CloudFront TLS | `modules/waf`, `modules/edge` |
| Network: VPC, private/DB subnets, ALB | `modules/network`, `templates/networkpolicy.yaml` (default-deny) |
| App: OAuth2/JWT, RBAC | `app/security.py`, `app/deps.py` (pensioner / officer L1–L3 / bank roles, lockout, rate limits) |
| Data protection: KMS, Secrets Manager, Vault | `modules/kms`, `modules/secrets`, `templates/externalsecret.yaml`, `deploy/k8s/cluster-secret-stores.yaml` |
| Encryption at rest: Postgres, S3 AES-256 | RDS/S3 KMS in Terraform; audio additionally AES-GCM in `services/storage.py` |
| mTLS service-to-service | Linkerd toggle in Helm values (`mtls.linkerd`) |

## 06 Multi-region DR
`infra/terraform/envs/primary` (Mumbai), `envs/dr` (Hyderabad warm standby, cross-region RDS replica, S3 CRR,
ECR replication), `envs/backup` (Singapore archive, opt-in per ADR 0006), Route53 failover in `envs/global`.
Helm overlay `values-prod-dr.yaml`; ArgoCD `app-prod.yaml`. Runbook in `infra/terraform/README.md`.

## 07 Observability
Metrics `/metrics` (+ dialer `METRICS_PORT`), JSON logs with request/trace IDs (`app/observability.py`),
OpenTelemetry → Jaeger, Sentry, Fluent Bit → Elasticsearch → Kibana, Grafana dashboard, AlertManager.
Local: `docker compose --profile monitoring|logging` (`platform/observability/README.md`). K8s: ServiceMonitor,
PodMonitor, PrometheusRule.

## 08 CI/CD
`.github/workflows/ci.yml` (lint, gitleaks/bandit/audits, tests, multi-stage builds, Trivy, SonarQube),
`cd.yml` (ECR/GHCR push, Helm OCI, GitOps tag bump, gated prod promotion), `smoke.yml` (+ `platform/scripts/smoke.sh`),
ArgoCD in `deploy/argocd` (dev auto-sync, staging on tag, prod manual).

## 09 Autoscaling
API HPA: CPU 70% + `pzh_calls_active` 500/pod (`templates/hpa.yaml`, prometheus-adapter rules in
`deploy/k8s/prometheus-adapter-values.yaml`). Dialer: KEDA on Kafka lag >1000 and `pzh_dialer_queue_depth`
(`templates/keda.yaml`). Database: PgBouncer replicas, RDS read replicas (`modules/rds`).
