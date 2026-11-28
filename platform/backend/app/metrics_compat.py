"""Tiny counters kept in-process and exposed by /metrics (see main.py)."""
from collections import defaultdict

CALLS_PLACED: dict[tuple[str, str], int] = defaultdict(int)


def calls_placed(provider: str, status: str) -> None:
    CALLS_PLACED[(provider, status)] += 1
