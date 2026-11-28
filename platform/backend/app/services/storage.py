"""Encrypted object storage for voice recordings and certificate PDFs.

Local backend: AES-256-GCM envelope per object, key from MEDIA_ENCRYPTION_KEY.
S3 backend:    SSE-KMS (bucket in ap-south-1) + the same client-side envelope, so a
               leaked bucket listing never exposes raw audio.
"""
from __future__ import annotations

import base64
import os
import secrets
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from ..config import get_settings

_MAGIC = b"PZH1"


@lru_cache
def _key() -> bytes:
    s = get_settings()
    if s.media_encryption_key:
        k = base64.b64decode(s.media_encryption_key)
    else:
        path = s.data_dir / "media.key"
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            path.write_bytes(base64.b64encode(AESGCM.generate_key(bit_length=256)))
        k = base64.b64decode(path.read_bytes())
    if len(k) != 32:
        raise RuntimeError("MEDIA_ENCRYPTION_KEY must be 32 bytes (base64)")
    return k


def encrypt(data: bytes, aad: bytes) -> bytes:
    nonce = os.urandom(12)
    return _MAGIC + nonce + AESGCM(_key()).encrypt(nonce, data, aad)


def decrypt(blob: bytes, aad: bytes) -> bytes:
    if not blob.startswith(_MAGIC):
        raise ValueError("not an encrypted PZH object")
    nonce, ct = blob[4:16], blob[16:]
    return AESGCM(_key()).decrypt(nonce, ct, aad)


def new_key(prefix: str, ext: str) -> str:
    d = datetime.now(timezone.utc)
    return f"{prefix}/{d:%Y/%m/%d}/{secrets.token_hex(12)}.{ext}"


class LocalStorage:
    def __init__(self, root: Path):
        self.root = root
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        p = (self.root / key).resolve()
        if self.root.resolve() not in p.parents:
            raise ValueError("invalid key")
        return p

    def put(self, key: str, data: bytes) -> str:
        p = self._path(key)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(encrypt(data, key.encode()))
        return key

    def get(self, key: str) -> bytes:
        return decrypt(self._path(key).read_bytes(), key.encode())

    def exists(self, key: str) -> bool:
        return self._path(key).exists()


class S3Storage:  # pragma: no cover - requires AWS
    def __init__(self, bucket: str, region: str, kms_key_id: str | None):
        import boto3  # lazy: only needed in AWS deployments

        self.bucket = bucket
        self.kms = kms_key_id
        self.s3 = boto3.client("s3", region_name=region)

    def put(self, key: str, data: bytes) -> str:
        extra = {"ServerSideEncryption": "aws:kms", **({"SSEKMSKeyId": self.kms} if self.kms else {})}
        self.s3.put_object(Bucket=self.bucket, Key=key, Body=encrypt(data, key.encode()), **extra)
        return key

    def get(self, key: str) -> bytes:
        return decrypt(self.s3.get_object(Bucket=self.bucket, Key=key)["Body"].read(), key.encode())

    def exists(self, key: str) -> bool:
        try:
            self.s3.head_object(Bucket=self.bucket, Key=key)
            return True
        except Exception:
            return False


@lru_cache
def get_storage() -> LocalStorage | S3Storage:
    s = get_settings()
    if s.storage_backend == "s3":
        if not s.s3_bucket:
            raise RuntimeError("S3_BUCKET is required when STORAGE_BACKEND=s3")
        return S3Storage(s.s3_bucket, s.s3_region, s.s3_kms_key_id)
    return LocalStorage(s.media_root)
