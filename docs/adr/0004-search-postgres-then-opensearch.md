# 0004: Search: PostgreSQL indexes; OpenSearch when triggered

**Context.** Diagrams 01/04 include Elasticsearch for search and analytics.

**Decision.** Officer search (name, native-script name, PPO number, phone) uses PostgreSQL `ILIKE` queries; at
scale a `pg_trgm` GIN index makes these index-backed without new infrastructure. Logs go to
Elasticsearch through Fluent Bit (diagram 07, `platform/observability`). That is the Elasticsearch footprint we
run today.

**Trigger.** Fuzzy, multilingual name search across >1 crore records, or search p95 >300 ms.
**Path.** `infra/terraform/modules/opensearch` (6 nodes in prod, disabled by default), indexed from the
`pzh.events` topic.
