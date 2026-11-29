# Observability: metrics, logs, traces, alerts

This is the local, runnable version of `architecture/07_observability.png`. Everything here is **opt-in**:
the normal `docker compose up` starts only the app. In Kubernetes the same configuration runs through
kube-prometheus-stack, the ECK operator and the Jaeger operator (see `deploy/`).

| Diagram 07 component | Local | Production |
|---|---|---|
| Prometheus: scrape metrics, store 7 days | `prometheus` service, `prometheus/prometheus.yml` | kube-prometheus-stack + ServiceMonitor |
| Thanos: store 1 year, global view | (not run locally) | Thanos sidecar + S3 bucket |
| Grafana: dashboards, alerts | `grafana` service, dashboard **Pension Zinda Hai – Operations** | Same dashboard JSON as a ConfigMap |
| AlertManager → PagerDuty | `alertmanager` service, `alertmanager/alertmanager.yml` (PagerDuty receiver commented in) | Same, with the routing key from Secrets Manager |
| Fluent Bit: log collector | `fluent-bit` service (`forward` input on :24224) | Fluent Bit DaemonSet |
| Logstash: parse and transform | Fluent Bit `parser` and `modify` filters (JSON logs) | Logstash or Fluent Bit filters |
| Elasticsearch: index and search | `elasticsearch` service (single node) | Amazon OpenSearch / ECK, 6 nodes |
| Kibana: log search and analysis | `kibana` service | Kibana / OpenSearch Dashboards |
| Jaeger collector + query UI | `jaeger` all-in-one with OTLP enabled | Jaeger operator, or Tempo |

## Run it

```bash
# Metrics, dashboards, alerts, tracing
docker compose --profile monitoring up -d

# Centralised logs (Elasticsearch needs about 1.5 GB of RAM)
docker compose --profile logging up -d elasticsearch kibana fluent-bit
docker compose -f docker-compose.yml -f docker-compose.logging.yml up -d   # route app logs to Fluent Bit
```

From the repo root, add `-f platform/docker-compose.yml` or run the commands inside `platform/`.

| URL | What |
|---|---|
| http://localhost:3005 | Grafana. Opens on the operations dashboard. Anonymous viewer, or `admin` / `admin` (set `GRAFANA_ADMIN_PASSWORD` to change it) |
| http://localhost:9090 | Prometheus. Check *Status → Targets* and *Alerts* |
| http://localhost:9093 | AlertManager |
| http://localhost:16686 | Jaeger traces |
| http://localhost:5601 | Kibana. Create the data view `pzh-logs-*` |
| http://localhost:8000/metrics | Raw API metrics |

### Tracing
The API exports OpenTelemetry traces when `OTEL_EXPORTER_OTLP_ENDPOINT` is set. Add it to `platform/.env`:

```
OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318
```

Restart the API with `docker compose up -d api`, make some requests, then open Jaeger and pick the `pension-zinda-hai-api` service.

### Structured logs
`LOG_FORMAT=json` makes the API and the dialer write one JSON object per line. Each line carries the request ID,
so a single call can be followed across services in Kibana. The logging override above sets it for you.

## What gets measured

**Business metrics:**
- pensioners registered, valid certificates, open review cases (24 h SLA);
- verification decisions;
- calls placed by provider and status;
- active calls, which is the HPA trigger at 500 per pod;
- dialer queue depth, which is the KEDA trigger.

**API metrics:** request rate by route, 5xx ratio, and average latency by route.

**Alerts (`prometheus/alerts.yml`):**

| Alert | Fires when |
|---|---|
| ApiDown | the API can't be scraped |
| HighErrorRate | more than 5% of requests return 5xx |
| HighAverageLatency | average latency is above 1 s |
| ReviewQueueBacklog | more than 200 open cases |
| CallsFailing | more than 20% of calls fail to be placed |
| DialerQueueGrowing | the dialer queue is deeper than 1000 |
| ConcurrentCallsHigh | concurrent calls are above 400 |
