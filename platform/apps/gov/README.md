# @pzh/gov — Government Command Centre

Next.js 15 (App Router) console for State Directorate of Pensions officers: registration, voice enrolment, assisted verification calls, maker–checker case review, signed certificates, campaigns, tamper-evident audit and officer admin.

## Run

```bash
# from the monorepo root
npm install
cp apps/gov/.env.example apps/gov/.env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev:gov                                 # http://localhost:3001
```

Demo logins (password `Demo@1234`): `manager@pzh.gov.in` (L3), `officer@pzh.gov.in` (L2 maker), `checker@pzh.gov.in` (L2 checker), `operator@pzh.gov.in` (L1).

## Structure

| Path | Purpose |
|---|---|
| `app/login` | Split-screen sign-in with demo-account chips |
| `app/(console)/*` | Auth-guarded pages inside the shell (sidebar, ⌘K palette) |
| `components/ui.tsx` | Hand-built design system (Button, Card, Badge, Modal, Tabs, Table…) |
| `components/status.tsx` | Status chips, factor score bars, score ring |
| `components/call-console.tsx` | IVR turn loop: TTS prompt → mic capture with silence auto-stop → `ivr.turn` |
| `lib/recorder.ts` | MediaRecorder + Web Audio level meter, speech synthesis, optional SpeechRecognition hint |
| `lib/api.ts` | `createApi` singleton; JWT in `localStorage["pzh_gov_token"]` |

## Notes

- Role gating is client-side for UX only; the API enforces every permission.
- Microphone features need `https://` or `localhost` (browser secure-context rule).
- Browser transcript hints use the Web Speech API (Chrome/Edge); the server's STT is authoritative.
- Docker: `docker build -f apps/gov/Dockerfile --build-arg NEXT_PUBLIC_API_URL=... .` from the repo root.
