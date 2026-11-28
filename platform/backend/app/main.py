from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy import func, select, text

from .config import get_settings
from .db import Base, SessionLocal, engine
from .events import bus
from .models import Certificate, Pensioner, ReviewCase, VerificationSession
from .routers import auth, gov, ivr, me, pda, public, telephony, twilio_voice

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("pzh")
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    import asyncio

    bus.bind_loop(asyncio.get_running_loop())
    if settings.db_auto_create:
        Base.metadata.create_all(engine)
    if settings.seed_demo:
        from .seed import seed_if_empty

        with SessionLocal() as db:
            seed_if_empty(db)
    from .voice.engines import get_engine

    eng = get_engine()
    if eng.name == "spectral-lite":
        log.warning("Speaker engine is spectral-lite (demo accuracy). Install requirements-ml.txt for ECAPA-TDNN.")
    yield


app = FastAPI(
    title="Pension Zinda Hai API",
    version="1.0.0",
    description="Voice-based life certificate verification for pensioners. All data stays in India.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["Content-Disposition"],
)

# --- simple sliding-window rate limit + Prometheus counters ---
_hits: dict[str, deque] = defaultdict(deque)
_req_count: dict[tuple[str, str, int], int] = defaultdict(int)
_req_dur_sum: dict[str, float] = defaultdict(float)
_req_dur_cnt: dict[str, int] = defaultdict(int)
LIMITS = {"/api/v1/auth/": (20, 60), "/api/v1/ivr/": (120, 60)}


@app.middleware("http")
async def security_middleware(request: Request, call_next):
    t0 = time.monotonic()
    path = request.url.path
    for prefix, (limit, window) in LIMITS.items():
        if path.startswith(prefix):
            ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0]
            q = _hits[f"{prefix}{ip}"]
            now = time.monotonic()
            while q and now - q[0] > window:
                q.popleft()
            if len(q) >= limit:
                return JSONResponse({"detail": "Too many requests, please slow down"}, status_code=429)
            q.append(now)
    response = await call_next(request)
    elapsed = time.monotonic() - t0
    group = "/".join(path.split("/")[:4]) or "/"
    _req_count[(request.method, group, response.status_code)] += 1
    _req_dur_sum[group] += elapsed
    _req_dur_cnt[group] += 1
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if not settings.is_dev:
        response.headers.setdefault("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
    return response


API = "/api/v1"
for r in (auth.router, public.router, gov.router, ivr.router, me.router, pda.router, telephony.router, twilio_voice.router):
    app.include_router(r, prefix=API)
app.include_router(public.media_router)


@app.get("/healthz", tags=["ops"])
def healthz():
    return {"ok": True}


@app.websocket("/api/v1/events/ws")
async def events_ws(ws: WebSocket):
    """Real-time event stream for the officer dashboards. Requires an officer token: ?token=<jwt>."""
    from .security import decode_token

    try:
        claims = decode_token(ws.query_params.get("token", ""))
        if claims.get("typ") != "officer":
            raise ValueError("officer token required")
    except Exception:
        await ws.close(code=1008)  # policy violation: unauthenticated
        return
    await bus.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        bus.disconnect(ws)


@app.get("/readyz", tags=["ops"])
def readyz():
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    from .voice.engines import get_engine

    from .adapters.providers import get_sms, get_telephony
    from .voice.stt import get_stt
    from .voice.tts import get_tts

    return {"ok": True, "speaker_engine": get_engine().name, "stt": get_stt().name, "tts": get_tts().name,
            "telephony": get_telephony().name, "twilio_mode": settings.twilio_mode, "sms": get_sms().name,
            "public_url": settings.api_public_url}


@app.get("/metrics", tags=["ops"], response_class=PlainTextResponse)
def metrics():
    """Prometheus-compatible operational metrics."""
    lines = [
        "# HELP pzh_http_requests_total Total HTTP requests handled",
        "# TYPE pzh_http_requests_total counter",
    ]
    for (method, group, status), count in sorted(_req_count.items()):
        lines.append(f'pzh_http_requests_total{{method="{method}",route="{group}",status="{status}"}} {count}')
    lines.extend([
        "# HELP pzh_http_request_duration_seconds_sum Cumulative HTTP request duration",
        "# TYPE pzh_http_request_duration_seconds_sum counter",
    ])
    for group, total_s in sorted(_req_dur_sum.items()):
        lines.append(f'pzh_http_request_duration_seconds_sum{{route="{group}"}} {total_s:.6f}')
        lines.append(f'pzh_http_request_duration_seconds_count{{route="{group}"}} {_req_dur_cnt[group]}')
    with SessionLocal() as db:
        pensioners = db.execute(select(func.count()).select_from(Pensioner)).scalar_one()
        valid_certs = db.execute(select(func.count()).select_from(Certificate).where(Certificate.status == "valid")).scalar_one()
        open_cases = db.execute(select(func.count()).select_from(ReviewCase).where(ReviewCase.status != "resolved")).scalar_one()
        decisions = db.execute(
            select(VerificationSession.decision, func.count()).where(VerificationSession.decision.is_not(None)).group_by(VerificationSession.decision)
        ).all()
    lines.extend([
        "# HELP pzh_pensioners_total Total registered pensioners",
        "# TYPE pzh_pensioners_total gauge",
        f"pzh_pensioners_total {pensioners}",
        "# HELP pzh_certificates_valid_total Currently valid life certificates",
        "# TYPE pzh_certificates_valid_total gauge",
        f"pzh_certificates_valid_total {valid_certs}",
        "# HELP pzh_review_cases_open_total Unresolved human-review cases",
        "# TYPE pzh_review_cases_open_total gauge",
        f"pzh_review_cases_open_total {open_cases}",
        "# HELP pzh_verification_sessions_total Completed verification sessions by decision",
        "# TYPE pzh_verification_sessions_total counter",
    ])
    for dec, cnt in decisions:
        lines.append(f'pzh_verification_sessions_total{{decision="{dec}"}} {cnt}')
    from .metrics_compat import CALLS_PLACED

    lines.extend(["# HELP pzh_calls_placed_total Outbound calls placed", "# TYPE pzh_calls_placed_total counter"])
    for (prov, st), cnt in sorted(CALLS_PLACED.items()):
        lines.append(f'pzh_calls_placed_total{{provider="{prov}",status="{st}"}} {cnt}')
    return "\n".join(lines) + "\n"
