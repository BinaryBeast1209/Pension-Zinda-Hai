"""Observability (architecture diagram 07): structured logs, request IDs, errors, traces, live gauges.

Everything here is optional and degrades to a no-op:
- LOG_FORMAT=json             → one JSON object per log line (Fluent Bit / Elasticsearch ready)
- X-Request-ID                → accepted or generated per request, echoed back, stamped on every log line
- SENTRY_DSN                  → errors + performance traces to Sentry (needs `sentry-sdk`)
- OTEL_EXPORTER_OTLP_ENDPOINT → OpenTelemetry traces to Jaeger/Tempo/any OTLP collector (needs `opentelemetry-*`)
The optional packages are in requirements-ops.txt; the app runs without them.
"""
from __future__ import annotations

import contextvars
import json
import logging
import threading
import time
import uuid
from datetime import datetime, timezone

from .config import get_settings

request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")
log = logging.getLogger("pzh.observability")


def new_request_id(incoming: str | None) -> str:
    # Accept a caller/edge-supplied ID (ALB, CloudFront, Kong) if it looks sane, otherwise mint one.
    if incoming and 8 <= len(incoming) <= 128 and all(c.isalnum() or c in "-_.:" for c in incoming):
        return incoming
    return uuid.uuid4().hex


class _RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get()
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        s = get_settings()
        out = {
            "ts": datetime.fromtimestamp(record.created, timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "request_id": getattr(record, "request_id", "-"),
            "service": s.otel_service_name,
            "env": s.env,
            "release": s.release,
        }
        trace_id = _current_trace_id()
        if trace_id:
            out["trace_id"] = trace_id
        if record.exc_info:
            out["exc"] = self.formatException(record.exc_info)
        return json.dumps(out, ensure_ascii=False)


def setup_logging(service: str | None = None) -> None:
    """Idempotent logging setup for the API and the dialer worker."""
    s = get_settings()
    root = logging.getLogger()
    if getattr(root, "_pzh_configured", False):
        return
    handler = logging.StreamHandler()
    handler.addFilter(_RequestIdFilter())
    if s.log_format == "json":
        handler.setFormatter(JsonFormatter())
    else:
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s [%(request_id)s]: %(message)s"))
    root.handlers = [handler]
    root.setLevel(getattr(logging, s.log_level, logging.INFO))
    root._pzh_configured = True  # type: ignore[attr-defined]
    if service:
        logging.getLogger("pzh").info("logging configured (format=%s, service=%s)", s.log_format, service)


# ---------------------------------------------------------------- Sentry
def init_sentry(service: str) -> bool:
    s = get_settings()
    if not s.sentry_dsn:
        return False
    try:
        import sentry_sdk
    except ImportError:
        log.warning("SENTRY_DSN is set but sentry-sdk is not installed (pip install -r requirements-ops.txt)")
        return False
    sentry_sdk.init(
        dsn=s.sentry_dsn,
        environment=s.sentry_environment,
        release=s.release,
        traces_sample_rate=s.sentry_traces_sample_rate,
        send_default_pii=False,  # pensioner data must never leave India in error reports
        server_name=service,
    )
    sentry_sdk.set_tag("service", service)
    log.info("Sentry enabled (env=%s)", s.sentry_environment)
    return True


def sentry_tag_request(request_id: str) -> None:
    try:
        import sentry_sdk

        sentry_sdk.set_tag("request_id", request_id)
    except Exception:
        pass


# ---------------------------------------------------------------- OpenTelemetry
_otel_on = False


def init_tracing(app=None, engine=None, service: str | None = None) -> bool:
    """OTLP traces (Jaeger in docker-compose, any collector in Kubernetes). No-op when unset or not installed."""
    global _otel_on
    s = get_settings()
    if not s.otel_endpoint:
        return False
    try:
        from opentelemetry import trace
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        from opentelemetry.sdk.resources import Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor
    except ImportError:
        log.warning("OTEL_EXPORTER_OTLP_ENDPOINT is set but opentelemetry is not installed (requirements-ops.txt)")
        return False
    name = service or s.otel_service_name
    provider = TracerProvider(resource=Resource.create({"service.name": name, "deployment.environment": s.env,
                                                        "service.version": s.release}))
    endpoint = s.otel_endpoint.rstrip("/")
    if not endpoint.endswith("/v1/traces"):
        endpoint += "/v1/traces"
    provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint=endpoint)))
    trace.set_tracer_provider(provider)
    for mod, attr, kwargs in (
        ("opentelemetry.instrumentation.fastapi", "FastAPIInstrumentor", None),
        ("opentelemetry.instrumentation.sqlalchemy", "SQLAlchemyInstrumentor", None),
        ("opentelemetry.instrumentation.httpx", "HTTPXClientInstrumentor", None),
    ):
        try:
            cls = getattr(__import__(mod, fromlist=[attr]), attr)
            if attr == "FastAPIInstrumentor":
                if app is not None:
                    cls.instrument_app(app, excluded_urls="healthz,readyz,metrics")
            elif attr == "SQLAlchemyInstrumentor":
                if engine is not None:
                    cls().instrument(engine=engine)
            else:
                cls().instrument()
        except Exception as exc:  # an instrumentation lib missing must not stop the app
            log.info("tracing: %s not enabled (%s)", attr, exc)
    _otel_on = True
    log.info("OpenTelemetry tracing → %s (service=%s)", endpoint, name)
    return True


def _current_trace_id() -> str | None:
    if not _otel_on:
        return None
    try:
        from opentelemetry import trace

        ctx = trace.get_current_span().get_span_context()
        return format(ctx.trace_id, "032x") if ctx and ctx.trace_id else None
    except Exception:
        return None


# ---------------------------------------------------------------- live call gauge (HPA trigger, diagram 09)
class ActiveCalls:
    """Calls this pod has served a turn for in the last `window` seconds.

    Exposed as `pzh_calls_active`; the Kubernetes HPA scales the API on its per-pod average (target 500).
    Per-pod on purpose: a cluster-wide count reported by every pod would make the HPA scale forever.
    """

    def __init__(self, window: float = 90.0) -> None:
        self.window = window
        self._seen: dict[str, float] = {}
        self._lock = threading.Lock()

    def touch(self, session_id: str | None) -> None:
        if not session_id:
            return
        with self._lock:
            self._seen[session_id] = time.monotonic()

    def end(self, session_id: str | None) -> None:
        with self._lock:
            self._seen.pop(session_id or "", None)

    def count(self) -> int:
        cutoff = time.monotonic() - self.window
        with self._lock:
            for k in [k for k, t in self._seen.items() if t < cutoff]:
                del self._seen[k]
            return len(self._seen)


active_calls = ActiveCalls()
