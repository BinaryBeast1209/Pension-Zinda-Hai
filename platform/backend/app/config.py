"""Runtime configuration, read from environment variables (12-factor).

Every external dependency is selected here by name so that a mock can be swapped
for a real provider without touching business logic.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path


def _secret(name: str) -> str | None:
    """Env secret, ignoring blanks and values that are really comments (e.g. 'KEY=   # optional')."""
    v = (os.getenv(name) or "").strip().strip('"').strip("'")
    return None if not v or v.startswith("#") else v


def _bool(name: str, default: bool) -> bool:
    v = os.getenv(name)
    if v is None:
        return default
    return v.strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str, default: str) -> list[str]:
    return [s.strip() for s in os.getenv(name, default).split(",") if s.strip()]


BASE_DIR = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Settings:
    env: str = field(default_factory=lambda: os.getenv("APP_ENV", "dev"))
    app_name: str = "Pension Zinda Hai"
    issuer_name: str = field(default_factory=lambda: os.getenv("ISSUER_NAME", "Pension Zinda Hai Pilot Issuing Authority (Demonstration)"))
    state_code: str = field(default_factory=lambda: os.getenv("STATE_CODE", "IN"))

    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'data' / 'pzh.db'}"))
    db_auto_create: bool = field(default_factory=lambda: _bool("DB_AUTO_CREATE", True))
    seed_demo: bool = field(default_factory=lambda: _bool("SEED_DEMO", True))
    redis_url: str | None = field(default_factory=lambda: os.getenv("REDIS_URL"))
    # Read replica (diagram 04): heavy read-only queries go here when set; falls back to DATABASE_URL.
    database_read_url: str | None = field(default_factory=lambda: os.getenv("DATABASE_READ_URL") or None)
    # Event bus (diagram 01): "memory" (single process), "redis" (pub/sub + stream), "kafka" (+ topic). "auto" = redis if REDIS_URL.
    event_bus: str = field(default_factory=lambda: (os.getenv("EVENT_BUS") or "auto").lower())
    kafka_bootstrap_servers: str | None = field(default_factory=lambda: os.getenv("KAFKA_BOOTSTRAP_SERVERS") or None)
    event_topic: str = field(default_factory=lambda: os.getenv("EVENT_TOPIC") or "pzh.events")
    # Observability (diagram 07): all optional, nothing changes when unset.
    log_format: str = field(default_factory=lambda: (os.getenv("LOG_FORMAT") or "text").lower())
    log_level: str = field(default_factory=lambda: (os.getenv("LOG_LEVEL") or "INFO").upper())
    sentry_dsn: str | None = field(default_factory=lambda: _secret("SENTRY_DSN"))
    sentry_environment: str = field(default_factory=lambda: os.getenv("SENTRY_ENVIRONMENT", os.getenv("APP_ENV", "dev")))
    sentry_traces_sample_rate: float = field(default_factory=lambda: float(os.getenv("SENTRY_TRACES_SAMPLE_RATE") or "0.1"))
    otel_endpoint: str | None = field(default_factory=lambda: os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT") or None)
    otel_service_name: str = field(default_factory=lambda: os.getenv("OTEL_SERVICE_NAME") or "pension-zinda-hai-api")
    release: str = field(default_factory=lambda: os.getenv("RELEASE", os.getenv("GIT_SHA", "dev")))

    # Security
    jwt_secret: str = field(default_factory=lambda: os.getenv("JWT_SECRET", "dev-only-change-me-0123456789abcdef"))
    jwt_ttl_minutes: int = field(default_factory=lambda: int(os.getenv("JWT_TTL_MINUTES", "480")))
    media_signing_secret: str = field(default_factory=lambda: os.getenv("MEDIA_SIGNING_SECRET", "dev-media-secret-change-me"))
    # 32-byte key, base64. Generated & stored under data/ in dev if not set.
    media_encryption_key: str | None = field(default_factory=lambda: os.getenv("MEDIA_ENCRYPTION_KEY"))
    # Ed25519 private key (PEM, or path to PEM). Generated in dev if not set.
    certificate_signing_key: str | None = field(default_factory=lambda: os.getenv("CERTIFICATE_SIGNING_KEY"))
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:3000,http://localhost:3001,http://localhost:3002"))

    # Public URLs (used in certificate QR codes)
    citizen_portal_url: str = field(default_factory=lambda: os.getenv("CITIZEN_PORTAL_URL", "http://localhost:3000"))
    api_public_url: str = field(default_factory=lambda: os.getenv("API_PUBLIC_URL", "http://localhost:8000"))

    # Storage
    storage_backend: str = field(default_factory=lambda: os.getenv("STORAGE_BACKEND", "local"))  # local | s3
    media_root: Path = field(default_factory=lambda: Path(os.getenv("MEDIA_ROOT", str(BASE_DIR / "data" / "media"))))
    s3_bucket: str | None = field(default_factory=lambda: os.getenv("S3_BUCKET"))
    s3_region: str = field(default_factory=lambda: os.getenv("AWS_REGION", "ap-south-1"))
    s3_kms_key_id: str | None = field(default_factory=lambda: os.getenv("S3_KMS_KEY_ID"))

    # Voice engines
    speaker_engine: str = field(default_factory=lambda: os.getenv("SPEAKER_ENGINE", "auto"))  # auto | ecapa | lite
    stt_engine: str = field(default_factory=lambda: os.getenv("STT_ENGINE", "auto"))  # auto | hint | wispr | whisper
    whisper_model: str = field(default_factory=lambda: os.getenv("WHISPER_MODEL", "large-v3"))
    wispr_flow_api_key: str | None = field(default_factory=lambda: _secret("WISPR_FLOW_API_KEY"))
    # Official endpoint: https://api-docs.wisprflow.ai/rest_api_transcribe (JSON, base64 16 kHz WAV)
    wispr_flow_api_url: str = field(default_factory=lambda: os.getenv("WISPR_FLOW_API_URL") or "https://platform-api.wisprflow.ai/api/v1/dash/api")
    # auto = gemini if GEMINI_API_KEY, else google/azure if keyed, else none (Twilio <Say> is used on calls)
    tts_provider: str = field(default_factory=lambda: os.getenv("TTS_PROVIDER", "auto"))  # auto | gemini | google | azure | none
    gemini_api_key: str | None = field(default_factory=lambda: os.getenv("GEMINI_API_KEY") or None)
    gemini_tts_model: str = field(default_factory=lambda: os.getenv("GEMINI_TTS_MODEL", "gemini-3.1-flash-tts-preview"))
    gemini_tts_voice: str = field(default_factory=lambda: os.getenv("GEMINI_TTS_VOICE", "Kore"))
    google_tts_api_key: str | None = field(default_factory=lambda: os.getenv("GOOGLE_TTS_API_KEY"))
    azure_speech_key: str | None = field(default_factory=lambda: os.getenv("AZURE_SPEECH_KEY"))
    azure_speech_region: str | None = field(default_factory=lambda: os.getenv("AZURE_SPEECH_REGION"))
    antispoof_engine: str = field(default_factory=lambda: os.getenv("ANTISPOOF_ENGINE", "heuristic"))  # heuristic | onnx | dhwani
    antispoof_shadow: bool = field(default_factory=lambda: _bool("ANTISPOOF_SHADOW", True))  # watch-only: score shown, never blocks
    reconfirm_voice: bool = field(default_factory=lambda: _bool("RECONFIRM_VOICE", False))  # ask for a 2nd recorded voice sample (phone speaker-change check)
    call_diarization: bool = field(default_factory=lambda: _bool("CALL_DIARIZATION", False))  # diarize the whole recorded call; flag if >1 speaker
    phone_record_all: bool = field(default_factory=lambda: _bool("PHONE_RECORD_ALL", False))  # record+transcribe digits/bank on phone (needs server Whisper) so every part is voice-checked
    antispoof_onnx_path: str | None = field(default_factory=lambda: os.getenv("ANTISPOOF_ONNX_PATH"))
    simulate_phone_channel: bool = field(default_factory=lambda: _bool("SIMULATE_PHONE_CHANNEL", True))
    kba_enabled: bool = field(default_factory=lambda: _bool("KBA_ENABLED", True))

    # Decision thresholds (calibrated probabilities, 0..1)
    th_voice_auto: float = field(default_factory=lambda: float(os.getenv("TH_VOICE_AUTO", "0.80")))
    th_voice_review: float = field(default_factory=lambda: float(os.getenv("TH_VOICE_REVIEW", "0.40")))
    th_antispoof: float = field(default_factory=lambda: float(os.getenv("TH_ANTISPOOF", "0.50")))
    th_liveness: float = field(default_factory=lambda: float(os.getenv("TH_LIVENESS", "0.75")))
    th_adapt: float = field(default_factory=lambda: float(os.getenv("TH_ADAPT", "0.90")))
    max_attempts_per_cycle: int = field(default_factory=lambda: int(os.getenv("MAX_ATTEMPTS", "3")))
    review_sla_hours: int = field(default_factory=lambda: int(os.getenv("REVIEW_SLA_HOURS", "24")))

    # Adapters
    telephony_provider: str = field(default_factory=lambda: os.getenv("TELEPHONY_PROVIDER", "auto"))  # auto | simulator | twilio | exotel
    twilio_account_sid: str | None = field(default_factory=lambda: os.getenv("TWILIO_ACCOUNT_SID") or None)
    twilio_auth_token: str | None = field(default_factory=lambda: os.getenv("TWILIO_AUTH_TOKEN") or None)
    twilio_phone_number: str | None = field(default_factory=lambda: os.getenv("TWILIO_PHONE_NUMBER") or None)
    # gather = classic TwiML turn-by-turn (<Play>/<Say> + <Record>/<Gather>) — works on Twilio trial accounts.
    # stream = bidirectional Media Streams WebSocket (needs server TTS; full accounts).
    twilio_mode: str = field(default_factory=lambda: os.getenv("TWILIO_MODE", "gather"))
    twilio_validate_signature: bool = field(default_factory=lambda: _bool("TWILIO_VALIDATE_SIGNATURE", True))
    exotel_sid: str | None = field(default_factory=lambda: os.getenv("EXOTEL_SID"))
    exotel_api_key: str | None = field(default_factory=lambda: os.getenv("EXOTEL_API_KEY"))
    exotel_api_token: str | None = field(default_factory=lambda: os.getenv("EXOTEL_API_TOKEN"))
    exotel_subdomain: str = field(default_factory=lambda: os.getenv("EXOTEL_SUBDOMAIN", "api.exotel.com"))
    exotel_caller_id: str | None = field(default_factory=lambda: os.getenv("EXOTEL_CALLER_ID"))
    exotel_flow_id: str | None = field(default_factory=lambda: os.getenv("EXOTEL_FLOW_ID"))
    sms_provider: str = field(default_factory=lambda: os.getenv("SMS_PROVIDER", "auto"))  # auto | console | twilio | msg91
    msg91_auth_key: str | None = field(default_factory=lambda: os.getenv("MSG91_AUTH_KEY"))
    msg91_sender_id: str = field(default_factory=lambda: os.getenv("MSG91_SENDER_ID", "PZHGOV"))
    msg91_template_otp: str | None = field(default_factory=lambda: os.getenv("MSG91_TEMPLATE_OTP"))
    identity_provider: str = field(default_factory=lambda: os.getenv("IDENTITY_PROVIDER", "mock"))  # mock | aadhaar
    death_registry_provider: str = field(default_factory=lambda: os.getenv("DEATH_REGISTRY_PROVIDER", "mock"))  # mock | crs
    passive_signal_provider: str = field(default_factory=lambda: os.getenv("PASSIVE_SIGNAL_PROVIDER", "mock"))

    # Calling window (IST) — never call elderly people outside it
    call_window_start_hour: int = field(default_factory=lambda: int(os.getenv("CALL_WINDOW_START", "9")))
    call_window_end_hour: int = field(default_factory=lambda: int(os.getenv("CALL_WINDOW_END", "18")))

    @property
    def is_dev(self) -> bool:
        return self.env in {"dev", "local", "test"}

    @property
    def data_dir(self) -> Path:
        return BASE_DIR / "data"


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if not s.is_dev:
        weak = [n for n, v in (("JWT_SECRET", s.jwt_secret), ("MEDIA_SIGNING_SECRET", s.media_signing_secret)) if "change-me" in v]
        if weak or not s.media_encryption_key or not s.certificate_signing_key:
            raise RuntimeError(
                "Production requires JWT_SECRET, MEDIA_SIGNING_SECRET, MEDIA_ENCRYPTION_KEY and "
                f"CERTIFICATE_SIGNING_KEY to be set (weak/missing: {weak or 'keys'})"
            )
    return s
