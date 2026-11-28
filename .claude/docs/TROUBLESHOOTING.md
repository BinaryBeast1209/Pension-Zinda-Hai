# Troubleshooting: problems already hit and their fixes

| Symptom | Cause | Fix |
|---|---|---|
| `docker compose up` complains about `include` | Compose older than v2.20 | Update Docker Desktop, or `cd platform && docker compose up --build` |
| Twilio call connects but is silent | No TTS configured | Set `GEMINI_API_KEY`; `<Say>` fallback should still speak. Check `/readyz` → tts |
| Twilio webhook 403 | Signature mismatch; `API_PUBLIC_URL` ≠ the URL Twilio calls | Set `API_PUBLIC_URL` to the exact ngrok https URL and restart the api |
| Twilio never reaches the API | `API_PUBLIC_URL` is localhost | Start ngrok on 8000 and set the URL |
| SMS error **572002** | Twilio trial can't SMS unverified numbers | Verify the number in the Twilio console, set `DEMO_PHONE` to it, `docker compose down -v` to reseed |
| Demo pensioner still has the old phone | Seed only runs on an empty DB | `docker compose down -v && docker compose up --build` |
| `/readyz` says stt `wispr-flow` but nothing works | A comment was parsed as the key (`KEY=   # note`) | `_secret()` now ignores these. Keep comments on their own line in `.env` |
| Real voices always go to human review | spectral-lite engine is coarse | `WITH_ML=1 docker compose up --build` for ECAPA-TDNN. Review is the safe behaviour |
| Browser call: digits not recognised | Not Chrome, or the mic is blocked | Use Chrome, allow the mic. The digit hint comes from browser speech recognition |
| Portals show the "API offline" banner | API not up yet or wrong `PUBLIC_API_URL` at build | `docker compose logs api`; rebuild the portals after changing the URL (it's baked in at build) |
| Code edits don't show in Docker | Portals are production builds | `docker compose up -d --build <service>`, or use `npm run dev` |
| Dialer shows "unhealthy" | (fixed) old healthcheck | Healthcheck now checks the process via /proc |
| Events WebSocket closes immediately | Missing or expired officer token | Connect with `?token=<officer JWT>` |
| Git warnings "unable to unlink … Operation not permitted" | Sandboxed tool without delete rights on the folder | Run git from your own terminal |
| Every file shows modified in git from WSL/Linux | CRLF line endings from Windows checkout | Only trust `git status` in the terminal you commit from |
