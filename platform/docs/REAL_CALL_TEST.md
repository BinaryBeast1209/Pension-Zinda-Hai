# Real phone call test — step by step (≈15 minutes)

Your phone rings, a voice speaks to you in Tamil, you answer, repeat 4 digits, and a signed life
certificate is issued, followed by an SMS.

## What's already configured (`platform/.env`)
`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TELEPHONY_PROVIDER=twilio`,
`SMS_PROVIDER=twilio`, `GEMINI_API_KEY` (call voice), `WISPR_FLOW_API_KEY`, `DEMO_PHONE` (your verified mobile).

## 1. Make the backend reachable from Twilio (ngrok)
Twilio's servers must reach your laptop. In a new PowerShell window:
```powershell
ngrok http 8000
```
Copy the `https://xxxx.ngrok-free.app` address and set it in `platform/.env`:
```
API_PUBLIC_URL=https://xxxx.ngrok-free.app
```
(ngrok free gives a new address each time you restart it — update this line when it changes.)

## 2. Start fresh demo data (once) so "Lakshmi Ammal" has YOUR phone number
Stop the API, delete `platform/backend/data/pzh.db`, start it again:
```powershell
cd platform\backend
.venv\Scripts\activate
uvicorn app.main:app --reload --env-file ..\.env
```
Check http://localhost:8000/readyz — you want `"telephony": "twilio"`, `"tts": "gemini"`, `"stt": "wispr-flow"`,
`"public_url"` = your ngrok address.

## 3. Enroll your voice (Gov portal, http://localhost:3001)
Login `officer@pzh.gov.in` / `Demo@1234` → Pensioners → **Lakshmi Ammal** → **Record consent** →
**Enroll voice** → read the 3 prompts (speak naturally, ~8 s each) → **Create voiceprint**.

## 4. Ring your phone
Either:
- Gov portal → Lakshmi Ammal → **Call pensioner's phone**, or
- Citizen portal (http://localhost:3000) → login with your mobile, enter the 6-digit code (sent by SMS; shown on the login screen when no SMS key is set) → **Request a call back**.

## 5. Answer
1. Twilio trial: you'll hear a short trial notice — **press any key**.
2. The greeting plays (Gemini voice). After the beep **say your full name and village**, then stay silent.
3. You'll be asked to **repeat 4 digits** — say them (or type them on the keypad).
4. You hear the outcome; an SMS follows (trial SMS start with "Sent from your Twilio trial account").

Watch it live: Gov portal → Dashboard (live feed) and **Review queue** (if it went to an officer).

## If something goes wrong
| Symptom | Fix |
|---|---|
| Portal says "Call could not be placed: … unverified" | The number must be in Twilio → Phone Numbers → Verified Caller IDs |
| Call connects then "an application error has occurred" | API_PUBLIC_URL isn't your current ngrok URL, or the API isn't running. API log shows `Twilio signature mismatch` → fix the URL (or temporarily set `TWILIO_VALIDATE_SIGNATURE=false`) |
| You hear a robotic voice instead of Gemini | Gemini TTS failed — check the API log for `Gemini TTS`; the call still works with Twilio's voice |
| Result is "an officer will review" | Expected with the demo voice engine. Approve it in the Review queue (officer@ → checker@), or install `requirements-ml.txt` for ECAPA-TDNN |
| No SMS | Trial SMS only go to verified numbers; check the API log for `Twilio SMS rejected` |
