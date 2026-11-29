# 0007: Observability: Prometheus/Grafana/Jaeger/ELK + Sentry, all optional

**Decision.**
- **Metrics:** `/metrics` (Prometheus text): request counters + latency histogram, `pzh_calls_active` (HPA
  trigger), `pzh_dialer_queue_depth` (KEDA trigger), verification outcomes, review backlog, calls placed.
- **Logs:** `LOG_FORMAT=json` with `request_id` and `trace_id` on every line → Fluent Bit → Elasticsearch → Kibana.
- **Traces:** OpenTelemetry (FastAPI, SQLAlchemy, httpx) → OTLP → Jaeger.
- **Errors:** Sentry with `send_default_pii=False`. No pensioner data leaves the deployment in error reports.
- **Alerts:** PrometheusRule / AlertManager → PagerDuty.

Locally: `docker compose --profile monitoring up` (Prometheus, Grafana, AlertManager, Jaeger) and
`--profile logging` (Fluent Bit, Elasticsearch, Kibana). In Kubernetes: kube-prometheus-stack + ServiceMonitor
and PrometheusRule from the Helm chart. Every piece is off by default, so the app never depends on its own
monitoring being up.
