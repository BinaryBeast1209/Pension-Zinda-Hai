# 0003: Event bus: Redis pub/sub + Streams, Kafka (MSK) in production

**Context.** Diagram 01 has a message-queue layer (Kafka, SNS, SQS). Diagram 09 scales on Kafka lag.

**Decision.** `app/events.py` publishes every domain event through one interface with three modes:
`memory` (single process), `redis` (pub/sub for cross-pod WebSocket fan-out, plus the capped stream `pzh:events`
for replay), `kafka` (additionally produced to topic `pzh.events` on MSK). `EVENT_BUS=auto` picks redis when
`REDIS_URL` is set. The dialer queue itself is the `call_jobs` table with `FOR UPDATE SKIP LOCKED`: transactional,
exactly-once claiming without a broker.

**Why.** Verification must never fail because a broker is down. Every publish is fire-and-forget with a circuit
breaker and local fallback. Kafka is added where durable fan-out to other consumers matters (notifications,
analytics, search indexing), not on the critical path.

**Scaling.** KEDA scales the dialer on `pzh_dialer_queue_depth` (Prometheus) and on Kafka consumer lag when MSK
is enabled (`deploy/helm`, diagram 09).
