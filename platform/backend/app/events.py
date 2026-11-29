"""Real-time event bus (architecture diagram 01, "Message Queue Layer").

Every domain event (call started, verified, review opened, …) goes through `bus.publish()`:

- **memory**: delivered to WebSocket clients of this process (single-node dev, tests).
- **redis**: PUBLISHed on channel `pzh:events` so *every* API pod pushes it to its own WebSocket clients
  (horizontal scaling), and appended to the capped stream `pzh:events` for replay/consumers.
- **kafka**: additionally produced to topic `pzh.events` (MSK in production) for downstream services
  (notifications, analytics, search indexing). Redis still does the WebSocket fan-out.

EVENT_BUS=auto picks redis when REDIS_URL is set. Any broker failure falls back to local delivery: the
dashboards may miss cross-pod updates for a moment, but nothing in the verification path ever fails.
"""
from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket

from .config import get_settings
from .redis_client import breaker, get_redis

log = logging.getLogger("pzh.events")
CHANNEL = "pzh:events"
STREAM = "pzh:events"
STREAM_MAXLEN = 10_000


class EventBus:
    def __init__(self) -> None:
        self._clients: set[WebSocket] = set()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._subscribed = False  # True while this process receives Redis fan-out
        self._sub_task: asyncio.Task | None = None
        self._kafka = None
        self._kafka_tried = False
        self.published = 0
        self.fanout_failures = 0

    # ------------------------------------------------------------ config
    @property
    def mode(self) -> str:
        s = get_settings()
        m = s.event_bus
        if m == "auto":
            return "redis" if s.redis_url else "memory"
        return m

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    # ------------------------------------------------------------ websocket clients
    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self._clients.add(ws)
        if self._loop is None:
            self._loop = asyncio.get_running_loop()

    def disconnect(self, ws: WebSocket) -> None:
        self._clients.discard(ws)

    async def _broadcast(self, payload: str) -> None:
        dead: list[WebSocket] = []
        for ws in list(self._clients):
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self._clients.discard(ws)

    def _deliver_local(self, msg: str) -> None:
        if not self._clients or self._loop is None or self._loop.is_closed():
            return
        try:
            running = asyncio.get_running_loop()
        except RuntimeError:
            running = None
        if running is self._loop:
            self._loop.create_task(self._broadcast(msg))
        else:
            asyncio.run_coroutine_threadsafe(self._broadcast(msg), self._loop)

    # ------------------------------------------------------------ publish
    def publish(self, event_type: str, data: dict[str, Any] | None = None) -> None:
        """Thread-safe; callable from sync routes, async handlers and the dialer worker. Never raises."""
        msg = json.dumps({"type": event_type, "at": datetime.now(timezone.utc).isoformat(), "data": data or {}})
        self.published += 1
        mode = self.mode
        fanned_out = False
        if mode in {"redis", "kafka"}:
            r = get_redis()
            if r is not None:
                try:
                    pipe = r.pipeline(transaction=False)
                    pipe.publish(CHANNEL, msg)
                    pipe.xadd(STREAM, {"event": msg}, maxlen=STREAM_MAXLEN, approximate=True)
                    pipe.execute()
                    fanned_out = self._subscribed
                except Exception as exc:
                    self.fanout_failures += 1
                    breaker.trip(exc)
        if mode == "kafka":
            self._produce_kafka(event_type, msg)
        if not fanned_out:
            self._deliver_local(msg)

    def _produce_kafka(self, key: str, msg: str) -> None:
        s = get_settings()
        if not s.kafka_bootstrap_servers:
            return
        if self._kafka is None and not self._kafka_tried:
            self._kafka_tried = True
            try:
                from confluent_kafka import Producer

                self._kafka = Producer({"bootstrap.servers": s.kafka_bootstrap_servers, "client.id": s.otel_service_name,
                                        "enable.idempotence": True, "acks": "all", "linger.ms": 20})
                log.info("Kafka producer ready → %s (topic %s)", s.kafka_bootstrap_servers, s.event_topic)
            except Exception as exc:
                log.warning("Kafka unavailable (%s); events stay on Redis/local", exc)
        if self._kafka is not None:
            try:
                self._kafka.produce(s.event_topic, key=key.encode(), value=msg.encode())
                self._kafka.poll(0)
            except Exception as exc:  # buffer full / broker down: never block verification
                log.warning("Kafka produce failed: %s", exc)

    # ------------------------------------------------------------ redis fan-out subscriber (one per API pod)
    async def start(self) -> None:
        if self.mode in {"redis", "kafka"} and get_settings().redis_url:
            self._sub_task = asyncio.create_task(self._subscribe_forever())

    async def stop(self) -> None:
        if self._sub_task:
            self._sub_task.cancel()
        if self._kafka is not None:
            try:
                self._kafka.flush(2)
            except Exception:
                pass

    async def _subscribe_forever(self) -> None:
        delay = 1.0
        while True:
            try:
                import redis.asyncio as aioredis

                client = aioredis.Redis.from_url(get_settings().redis_url, decode_responses=True)
                pubsub = client.pubsub()
                await pubsub.subscribe(CHANNEL)
                self._subscribed = True
                delay = 1.0
                log.info("event fan-out: subscribed to Redis channel %s", CHANNEL)
                async for item in pubsub.listen():
                    if item.get("type") == "message":
                        await self._broadcast(item["data"])
            except asyncio.CancelledError:
                self._subscribed = False
                raise
            except Exception as exc:
                self._subscribed = False
                log.warning("event fan-out lost (%s); local delivery until reconnect", exc)
                await asyncio.sleep(delay)
                delay = min(delay * 2, 30.0)


bus = EventBus()
