"""Observability and scale-out plumbing: must work, and must be harmless when nothing is configured."""
import json
import logging

import pytest

from app.observability import ActiveCalls, JsonFormatter, new_request_id, request_id_var


def test_request_id_accepts_sane_and_mints_otherwise():
    assert new_request_id("abc12345-edge") == "abc12345-edge"
    minted = new_request_id("bad id with spaces")
    assert minted != "bad id with spaces" and len(minted) == 32
    assert len(new_request_id(None)) == 32


def test_json_log_line_carries_request_id():
    token = request_id_var.set("req-123456")
    try:
        rec = logging.LogRecord("pzh.test", logging.INFO, __file__, 1, "hello %s", ("world",), None)
        rec.request_id = request_id_var.get()
        out = json.loads(JsonFormatter().format(rec))
    finally:
        request_id_var.reset(token)
    assert out["msg"] == "hello world" and out["request_id"] == "req-123456" and out["level"] == "INFO"


def test_active_calls_window_and_end():
    ac = ActiveCalls(window=60)
    ac.touch("s1"); ac.touch("s2"); ac.touch("s1"); ac.touch(None)
    assert ac.count() == 2
    ac.end("s1")
    assert ac.count() == 1
    ac.window = -1  # everything is now stale
    assert ac.count() == 0


@pytest.fixture(scope="module")
def client():
    pytest.importorskip("fastapi")
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as c:
        yield c


def test_api_sets_request_id_and_exposes_scaling_metrics(client):
    r = client.get("/healthz", headers={"X-Request-ID": "trace-abcdef12"})
    assert r.headers["X-Request-ID"] == "trace-abcdef12"
    assert len(client.get("/healthz").headers["X-Request-ID"]) == 32
    m = client.get("/metrics").text
    for name in ("pzh_calls_active", "pzh_dialer_queue_depth", "pzh_events_published_total", "pzh_ws_clients"):
        assert f"\n{name} " in m or m.startswith(f"{name} "), name
    ready = client.get("/readyz").json()
    assert ready["event_bus"] in {"memory", "redis", "kafka"} and ready["read_replica"] is False


def test_event_bus_without_broker_never_raises():
    pytest.importorskip("fastapi")
    from app.events import bus

    before = bus.published
    bus.publish("test.event", {"x": 1})  # no clients, no Redis: must be a silent no-op
    assert bus.published == before + 1
