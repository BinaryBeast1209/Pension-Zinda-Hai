# 0002: PostgreSQL JSON documents for voice metadata; DocumentDB/MongoDB when triggered

**Context.** Diagram 04 places voice metadata in a sharded MongoDB cluster.

**Decision.** Voice metadata (per-turn scores, transcripts, engine names, embeddings, audio object keys) lives in
JSON document columns (SQLAlchemy `JSON`; moving them to `JSONB` with GIN indexes is a one-line Alembic migration) on `verification_sessions`, `voiceprints` and `enrollment_samples`. Audio is never in a database: it is
AES-GCM encrypted in object storage (S3 with KMS in production).

**Why.** Every metadata write is part of the same transaction as the verification decision and the audit-chain
entry. Splitting it into a second database would make "decision recorded but metadata lost" possible, which is
unacceptable for a legal life certificate. At pilot scale (≈12 sessions per pensioner per year) Postgres with read
replicas handles this comfortably.

**Trigger.** Metadata >1 TB, or analytics workloads that hurt OLTP latency.
**Path.** `infra/terraform/modules/documentdb` (MongoDB-compatible, disabled by default) is provisioned and fed
from the `pzh.events` stream by a consumer (outbox pattern), keeping Postgres as the system of record.
