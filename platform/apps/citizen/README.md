# Citizen portal (`@pzh/citizen`)

The pensioner-facing site for **Pension Zinda Hai**: landing page, phone/OTP login, home dashboard, the
browser-based verification call, certificates and public certificate checks. Available in English, हिन्दी,
தமிழ் and తెలుగు.

## Run

```bash
# from the monorepo root
npm install
cp apps/citizen/.env.example apps/citizen/.env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev:citizen                                      # http://localhost:3000
```

Demo login: `+91 98765 43210`. In dev the API returns the OTP (`dev_code`), and the login screen shows it.

## Pages

| Route | What it does |
| --- | --- |
| `/` | Landing page with live stats (`GET /public/stats`, with fallback), how it works, trust, FAQ, and certificate lookup |
| `/login` | Phone number, then a 6-box OTP. Handles paste, SMS autofill and the demo code |
| `/home` | Verification status, next call window, latest certificate with QR, call history, call-back request, call language |
| `/call` | Phone-call simulator: TTS prompts, mic capture with silence detection, optional on-device transcript hint, outcome screen |
| `/certificates` | Every certificate, with QR code and PDF download |
| `/verify/[number]?sig=` | Public check of a certificate's validity and signature |

## How the call simulator works

1. `POST /ivr/sessions` returns the first `IvrStep`.
2. The browser reads `prompt_text` aloud with `speechSynthesis` (`tts_lang`, 0.9× speed).
3. It records with `MediaRecorder` (`audio/webm;codecs=opus` when available). Recording stops after 1.2 s of
   silence once speech has started, at `max_seconds`, or when the user taps **I'm done speaking**.
4. Where available, `SpeechRecognition` runs in parallel and its text is sent as `transcript_hint`.
5. `POST /ivr/sessions/{id}/turn` returns the next step, until `kind === "done"`.

**Accessibility / demo mode** lets the user type answers instead. It sends a valid 0.6 s silent WAV plus
`transcript_hint`.

The microphone needs a secure context: `localhost` or HTTPS.

## Docker

```bash
docker build -f apps/citizen/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://api.example.in -t pzh-citizen .
docker run -p 3000:3000 pzh-citizen
```

`NEXT_PUBLIC_API_URL` is inlined at build time, so pass it as a build argument.
