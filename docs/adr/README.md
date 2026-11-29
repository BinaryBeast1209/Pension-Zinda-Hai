# Architecture Decision Records

The diagrams in `/architecture` describe the target national-scale system. These records explain where the
pilot implementation deliberately differs, why, and the trigger and path for converging on the diagram.

| # | Decision | Status |
|---|---|---|
| [0001](0001-modular-monolith-python.md) | Modular monolith in Python; Go IVR service later | Accepted |
| [0002](0002-postgres-jsonb-for-voice-metadata.md) | PostgreSQL JSON documents for voice metadata; DocumentDB/MongoDB when triggered | Accepted |
| [0003](0003-event-bus-redis-then-kafka.md) | Event bus: Redis pub/sub + Streams, Kafka (MSK) in production | Accepted |
| [0004](0004-search-postgres-then-opensearch.md) | Search: PostgreSQL indexes; OpenSearch when triggered | Accepted |
| [0005](0005-edge-alb-waf-instead-of-kong.md) | Edge: CloudFront + WAF + ALB; Kong optional | Accepted |
| [0006](0006-data-residency.md) | Data residency: India regions; offshore archive is opt-in | Accepted |
| [0007](0007-observability-stack.md) | Observability: Prometheus/Grafana/Jaeger/ELK + Sentry, all optional | Accepted |
| [0008](0008-never-auto-reject.md) | The system never auto-rejects a pensioner | Accepted |
