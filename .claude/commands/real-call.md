---
description: Walk through placing a real Twilio phone call against the local stack
---
Follow `platform/docs/REAL_CALL_TEST.md`. Help the user step by step, and never read or print `.env` values:

1. The user puts the Twilio SID, token and number, `GEMINI_API_KEY` and `DEMO_PHONE` (a Twilio-verified number) in `platform/.env` themselves.
2. Start ngrok on port 8000 and set `API_PUBLIC_URL` to the https URL.
3. `docker compose down -v && docker compose up --build` to reseed with the new `DEMO_PHONE`.
4. Check `http://localhost:8000/readyz`: telephony should be twilio and public_url should be the ngrok URL.
5. Gov portal: enroll the demo pensioner's voice. Then Pensioners → *Call pensioner's phone*, or the citizen portal → *Request a call*.
6. If the call fails, read `docker compose logs api` and the Twilio console debugger.
