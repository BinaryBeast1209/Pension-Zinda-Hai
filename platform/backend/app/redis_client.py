"""Shared Redis access with a circuit breaker.

Redis is an accelerator, never a hard dependency: if REDIS_URL is unset or Redis is down, callers fall back to
in-process behaviour and the breaker stops retrying for `cooldown` seconds so requests are never slowed down.
"""
from __future__ import annotations

import logging
import threading
import time

from .config import get_settings

log = logging.getLogger("pzh.redis")


class _Breaker:
    def __init__(self, cooldown: float = 30.0) -> None:
        self.cooldown = cooldown
        self._open_until = 0.0
        self._lock = threading.Lock()

    def allow(self) -> bool:
        return time.monotonic() >= self._open_until

    def trip(self, exc: Exception) -> None:
        with self._lock:
            if self.allow():
                log.warning("Redis unavailable (%s); using in-process fallback for %ss", exc, int(self.cooldown))
            self._open_until = time.monotonic() + self.cooldown


breaker = _Breaker()
_client = None
_client_lock = threading.Lock()


def get_redis():
    """Sync client or None. Short timeouts: Redis must never add noticeable latency."""
    global _client
    url = get_settings().redis_url
    if not url or not breaker.allow():
        return None
    if _client is None:
        with _client_lock:
            if _client is None:
                try:
                    import os

                    import redis

                    opts = dict(socket_timeout=0.3, socket_connect_timeout=0.3, decode_responses=True)
                    if (os.getenv("REDIS_CLUSTER") or "").lower() in {"1", "true", "yes"}:
                        # ElastiCache cluster mode (diagram 04: sharded masters + replicas). Keys are routed per
                        # slot; PUBLISH reaches subscribers on every node, so the fan-out works unchanged.
                        from redis.cluster import RedisCluster

                        _client = RedisCluster.from_url(url, **opts)
                    else:
                        _client = redis.Redis.from_url(url, health_check_interval=30, **opts)
                except Exception as exc:  # pragma: no cover - import/config error
                    breaker.trip(exc)
                    return None
    return _client
