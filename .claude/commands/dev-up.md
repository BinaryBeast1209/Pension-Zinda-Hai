---
description: Start the full stack and confirm every service is healthy
---
1. From the repo root: `docker compose up -d --build`
2. `docker compose ps`: postgres, redis, api, dialer, citizen, gov and pda should all be running or healthy.
3. Check `http://localhost:8000/healthz` and `http://localhost:8000/readyz`. Report which providers are live
   (stt, tts, telephony, sms) and which are mocks.
4. If anything fails, show the relevant `docker compose logs <service> --tail 80` and check `.claude/docs/TROUBLESHOOTING.md`.
Never print `.env` values.
