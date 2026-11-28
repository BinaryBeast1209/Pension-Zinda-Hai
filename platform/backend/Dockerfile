# Pension Zinda Hai API
#   docker build -t pzh-api ./backend                       (lite engine: demo only)
#   docker build -t pzh-api --build-arg WITH_ML=1 ./backend (ECAPA-TDNN + faster-whisper)
FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt requirements-ml.txt ./
ARG WITH_ML=0
RUN pip install -r requirements.txt && if [ "$WITH_ML" = "1" ]; then pip install -r requirements-ml.txt; fi
COPY app ./app
COPY alembic ./alembic
COPY alembic.ini ./
RUN useradd -r -u 1001 pzh && mkdir -p /app/data && chown -R pzh /app/data
USER pzh
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=3s --retries=5 CMD curl -fsS http://localhost:8000/healthz || exit 1
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
