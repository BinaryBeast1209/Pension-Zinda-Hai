# API map

All routes are under `/api/v1` unless marked *(root)*. Live docs at http://localhost:8000/docs.
Generated from the router files on 2026-11-28. Regenerate after adding routes:
`grep -nE "@(router|app)\.(get|post|put|patch|delete|websocket)\(" platform/backend/app/routers/*.py`

Rate limits: `/api/v1/auth/` 20 per 60 s, `/api/v1/ivr/` 120 per 60 s (`main.py` `LIMITS`).

## auth (`routers/auth.py`)
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/officer/login` | Officer / bank email + password → JWT (lockout on repeated failures) |
| GET | `/auth/me` | Current principal |
| POST | `/auth/pensioner/otp` | Send OTP to pensioner phone (dev OTP `123456`) |
| POST | `/auth/pensioner/verify` | OTP → pensioner JWT |

## me: pensioner (`routers/me.py`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/me` | Profile + current cycle status |
| GET | `/me/certificates` | Own certificates |
| GET | `/me/sessions` | Own call sessions |
| POST | `/me/request-call` | Real call now if telephony is configured (`mode: calling_now`), else scheduled |
| POST | `/me/language` | Preferred call language |

## ivr: browser call simulator (`routers/ivr.py`)
| Method | Path | Purpose |
|---|---|---|
| POST | `/ivr/sessions` | Start a call session |
| POST | `/ivr/sessions/{sid}/turn` | Send one turn's audio (+ browser STT hint) → next step; includes `last_heard` |
| GET | `/ivr/sessions/{sid}` | Session state |

## gov: officers (`routers/gov.py`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/gov/dashboard` | Cycle progress by district and language |
| GET/POST | `/gov/pensioners` | List / register |
| GET | `/gov/pensioners/{pid}` | Detail |
| POST | `/gov/pensioners/{pid}/consent` | Record DPDP consent |
| POST | `/gov/pensioners/{pid}/report-death` | Death report (stops future cycles; goes through review) |
| POST | `/gov/pensioners/{pid}/enrollment` | Start voice enrollment |
| POST | `/gov/enrollments/{eid}/samples` | Upload an enrollment sample (quality checked) |
| POST | `/gov/enrollments/{eid}/complete` | Build the voiceprint |
| POST | `/gov/pensioners/{pid}/phone-call` | Place a real phone call (Twilio/Exotel) |
| POST | `/gov/pensioners/{pid}/call` | Start a simulated call |
| GET | `/gov/cases`, `/gov/cases/{cid}` | Review queue / case |
| POST | `/gov/cases/{cid}/claim` · `/decision` · `/checker` | Maker claims → maker decides → checker confirms |
| GET | `/gov/sessions`, `/gov/sessions/{sid}` | Call sessions with turns and scores |
| GET | `/gov/certificates` · POST `/gov/certificates/{cid}/revoke` | Certificates |
| GET/POST | `/gov/campaigns` · POST `/gov/campaigns/{cid}/launch` | Call campaigns |
| GET | `/gov/audit` · `/gov/audit/verify` | Audit log / hash-chain integrity check |
| GET/POST | `/gov/officers` | Officer management |
| POST | `/gov/dictate` | Wispr Flow dictation (503 without a key) |
| POST | `/gov/dictate/pensioner` | Dictation → Gemini/rules extract registration fields |
| GET | `/gov/system` | Integration status incl. live Wispr probe |

## pda: bank / disbursing agency (`routers/pda.py`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/pda/dashboard`, `/pda/pensioners` | Overview / pensioners at this bank |
| POST | `/pda/verify` | Verify a certificate (number or QR payload, Ed25519) |
| POST | `/pda/pensioners/{pid}/hold` · `/release` | Hold / release a pension |
| GET/POST | `/pda/runs` · POST `/pda/runs/{rid}/approve` · GET `/pda/runs/{rid}/export.csv` | Monthly disbursement runs |

## public (`routers/public.py`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/public/stats` | Landing-page stats |
| GET | `/public/certificates/{number}/verify` · `/pdf` | Public verify / PDF |
| GET | `/public/keys/certificate.pem` | Certificate public key |
| *(root)* | media router | HMAC-signed, expiring media URLs |

## telephony webhooks
| Method | Path | Purpose |
|---|---|---|
| POST | `/telephony/twilio/voice?job=` | Call start (outbound or inbound) → TwiML |
| POST | `/telephony/twilio/record?sid=` · `/gather?sid=` · `/no-input?sid=` | Turn results |
| POST | `/telephony/twilio/call-status?job=` | Status callback |
| GET | `/telephony/twilio/prompt/{h}.wav` | Cached Gemini TTS prompt audio |
| POST/WS | `/telephony/twilio/twiml` · `/twilio/status` · WS `/twilio/stream` | Media Streams mode |
| POST/WS | `/telephony/exotel/status` · WS `/exotel/stream` | Exotel |

All Twilio webhooks validate `X-Twilio-Signature` unless `TWILIO_VALIDATE_SIGNATURE=false`.

## ops *(root)*
`/healthz`, `/readyz` (provider status), `/metrics` (Prometheus), WS `/api/v1/events/ws?token=<officer JWT>`.
