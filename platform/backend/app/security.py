"""Password hashing, JWT tokens and signed media URLs. Stdlib + PyJWT only."""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import time
from datetime import datetime, timedelta, timezone

import jwt

from .config import get_settings

_SCRYPT = {"n": 2**14, "r": 8, "p": 1, "dklen": 64}


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, **_SCRYPT)
    return "scrypt$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(dk).decode()


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, salt_b64, dk_b64 = stored.split("$")
        if algo != "scrypt":
            return False
        dk = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt_b64), **_SCRYPT)
        return hmac.compare_digest(dk, base64.b64decode(dk_b64))
    except (ValueError, TypeError):
        return False


def hash_otp(phone: str, code: str) -> str:
    s = get_settings()
    return hmac.new(s.jwt_secret.encode(), f"{phone}:{code}".encode(), hashlib.sha256).hexdigest()


def create_token(subject: str, typ: str, extra: dict | None = None) -> tuple[str, int]:
    s = get_settings()
    ttl = s.jwt_ttl_minutes * 60 if typ != "pensioner" else 60 * 60 * 24 * 7
    now = datetime.now(timezone.utc)
    payload = {"sub": subject, "typ": typ, "iat": now, "exp": now + timedelta(seconds=ttl), "jti": secrets.token_hex(8)}
    if extra:
        payload.update(extra)
    return jwt.encode(payload, s.jwt_secret, algorithm="HS256"), ttl


def decode_token(token: str) -> dict:
    return jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"])


# ---- Signed, expiring media URLs (so <audio src> works without exposing bearer tokens) ----

def _media_sig(key: str, exp: int) -> str:
    s = get_settings()
    mac = hmac.new(s.media_signing_secret.encode(), f"{key}|{exp}".encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(mac[:24]).decode().rstrip("=")


def signed_media_url(key: str | None, ttl_seconds: int = 3600) -> str | None:
    if not key:
        return None
    exp = int(time.time()) + ttl_seconds
    return f"/media/{key}?exp={exp}&sig={_media_sig(key, exp)}"


def verify_media_sig(key: str, exp: int, sig: str) -> bool:
    if exp < time.time():
        return False
    return hmac.compare_digest(_media_sig(key, exp), sig)
