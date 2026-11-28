# Design decisions (why things are the way they are)

Add a new entry when you make a decision that someone might otherwise "fix".

1. **Never auto-reject.** A failed or uncertain call leads to a retry, then human review. The pension is never stopped by the
   machine. Elderly voices, bad lines and illness are normal, and a false rejection cuts someone's income.
2. **Name + 4 random digits.** The name gives free speech for the speaker match. The random digits are the liveness check,
   so a recording can't be replayed. Digits work in every language and on 8 kHz phone audio.
3. **Fusion, not a single score.** Voice match, anti-spoof, challenge correctness and passive "alive" signals are combined
   (`verification/fusion.py`). Thresholds live in env (`TH_*`) so a pilot can tune them without code changes.
4. **Maker–checker.** A human approval needs a second officer. This stops a single insider from issuing certificates.
5. **Ed25519 signed certificates + public key endpoint.** Banks verify offline from the QR, without calling our API.
6. **Hash-chained audit log.** Each entry includes the previous hash, so tampering shows up in `/gov/audit/verify`.
7. **Audio encrypted at rest (AES-GCM), served through short-lived HMAC URLs.** Voice is biometric data under DPDP.
8. **Adapters with mocks for every external system.** This was the user's requirement: a self-contained product with no
   government APIs. It's also the hackathon rule that the app must start without keys. "auto" picks the real adapter only when configured.
9. **Modular monolith (FastAPI) + 3 Next.js portals + shared typed client.** One deployable for a pilot. The API contract
   in `packages/api-client` keeps the portals and the backend in step.
10. **Twilio gather mode as default** (`<Record>`/`<Gather>`), not Media Streams. It works on trial accounts and
    behind simple tunnels. Stream mode is kept for production latency.
11. **Wispr Flow first in the STT chain, with fallbacks.** Wispr Flow is the hackathon partner. Its API key is approval-only,
    so the app must work without it.
12. **Gemini TTS for prompts, cached as WAV and served to Twilio `<Play>`.** It sounds natural in Tamil/Telugu/Hindi.
    Falls back to `<Say>`, so a call is never silent.
13. **Spectral-lite speaker engine for demos only.** It has no heavy ML dependencies, so Docker builds fast. `APP_ENV=prod` refuses it.
