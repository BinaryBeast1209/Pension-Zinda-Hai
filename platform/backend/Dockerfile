# Pension Zinda Hai API
#   docker build -t pzh-api ./backend                       (lite engine: demo only)
#   docker build -t pzh-api --build-arg WITH_ML=1 ./backend (ECAPA-TDNN + faster-whisper)
FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt requirements-ml.txt requirements-ops.txt ./
ARG WITH_ML=0
ARG WITH_OPS=1
# WITH_ML=1: CPU-only PyTorch (≈200 MB instead of the ≈2.5 GB CUDA build), then ECAPA-TDNN (SpeechBrain) + faster-whisper.
RUN pip install -r requirements.txt && if [ "$WITH_ML" = "1" ]; then \
      pip install --index-url https://download.pytorch.org/whl/cpu torch==2.5.1 torchaudio==2.5.1 && \
      pip install -r requirements-ml.txt; fi
# Sentry / OpenTelemetry / Kafka clients: optional, so a mirror or wheel hiccup never breaks the image build.
RUN if [ "$WITH_OPS" = "1" ]; then pip install -r requirements-ops.txt || echo "WARNING: ops extras not installed"; fi
COPY app ./app
COPY alembic ./alembic
COPY alembic.ini ./
COPY eval_voice.py ./
RUN useradd -r -m -u 1001 pzh && mkdir -p /app/data && chown -R pzh /app/data
# Model caches (ECAPA-TDNN, Hugging Face, torch) live on the persistent data volume, writable by the app user.
ENV HF_HOME=/app/data/cache/hf XDG_CACHE_HOME=/app/data/cache TORCH_HOME=/app/data/cache/torch
USER pzh
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=3s --retries=5 --start-period=600s CMD curl -fsS http://localhost:8000/healthz || exit 1
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
