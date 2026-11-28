"""Life-certificate cycles.

A cycle runs 1 November (year Y) → 31 October (Y+1), matching the national life-certificate
calendar (submission window in November, from 1 October for pensioners aged 80+). A certificate
issued in cycle Y-(Y+1) is valid until 30 November Y+1, giving a grace month for the next one.
"""
from __future__ import annotations

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def today_ist() -> date:
    return datetime.now(IST).date()


def cycle_for(d: date | None = None) -> str:
    d = d or today_ist()
    y = d.year if d.month >= 11 else d.year - 1
    return f"{y}-{(y + 1) % 100:02d}"


def cycle_start(cycle: str) -> date:
    return date(int(cycle[:4]), 11, 1)


def valid_until_for(cycle: str) -> date:
    return date(int(cycle[:4]) + 1, 11, 30)


def age_on(dob: date, on: date | None = None) -> int:
    on = on or today_ist()
    return on.year - dob.year - ((on.month, on.day) < (dob.month, dob.day))


def now_utc() -> datetime:
    return datetime.now(timezone.utc)
