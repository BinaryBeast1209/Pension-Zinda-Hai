# Demo script (≈3 minutes, for the video and live judging)

Before you start: `docker compose up --build`, open the 3 portals in Chrome tabs, allow the mic.
Optional: Twilio + ngrok ready for a real phone call (`/real-call`).

1. **Problem (15 s):** every November about 2 crore pensioners must prove they're alive or the pension stops. Show the
   citizen landing page and the call preview.
2. **Built with Wispr Flow (15 s):** a clip of dictating a prompt or feature with Wispr Flow while building.
3. **Register by voice (25 s):** gov portal → Pensioners → New → *Register by voice*: dictate the details and the form fills.
   Then consent → enroll voice (3 prompts, live quality checks).
4. **The call (50 s):** citizen portal → log in (`+91 98765 43210` / `123456`) → *Verify now by voice*, or a real phone call.
   Say the name, repeat the 4 digits. The certificate is issued and "Heard by Wispr Flow" shows.
5. **Bank verifies (20 s):** bank portal → Verify → scan or paste the QR → signature valid → pensioner is in this month's run.
6. **Safety net (30 s):** gov → Review queue: a borderline call, listen next to the enrollment audio, approve, then the checker confirms.
   Audit → *Verify chain integrity*.
7. **Close (15 s):** works on any phone, 4 languages, never auto-rejects, every external system behind an adapter.
