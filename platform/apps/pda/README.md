# Disbursing Agency Console (`@pzh/pda`)

Bank pension-cell portal for Pension Zinda Hai. Officers check life-certificate status before releasing monthly pensions.

## Pages

| Route | What it does |
|---|---|
| `/login` | Officer sign-in (role `PDA_OFFICER` only). Demo: `bank@sbi.pzh.in` / `Demo@1234` |
| `/dashboard` | KPIs (serviced, valid, expiring ≤30d, missing, on hold, monthly outflow), life-status mix, action lists, last run |
| `/pensioners` | Life-status register with filters, search, Hold / Release (human decisions, audited) |
| `/verify` | Certificate check by number, pasted QR link or camera scan (`BarcodeDetector`); shows signature + registry result. Deep link: `/verify?c=PZH-TN-2026-000123` |
| `/disbursement` | Build monthly runs, approve (locks list), download CSV |

`⌘K` / `Ctrl+K` opens quick lookup from anywhere.

## Run

```bash
# from repo root
npm install
cp apps/pda/.env.example apps/pda/.env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev -w @pzh/pda                        # http://localhost:3002
```

Docker (build context = repo root):

```bash
docker build -f apps/pda/Dockerfile --build-arg NEXT_PUBLIC_API_URL=http://localhost:8000 -t pzh-pda .
docker run -p 3002:3002 pzh-pda
```

## Notes

- All API calls go through `createApi` from `@pzh/api-client` (`lib/api.ts`). Token lives in `localStorage["pzh_pda_token"]`; a 401 clears it and returns to `/login`.
- `NEXT_PUBLIC_API_URL` is baked in at build time.
- QR scanning needs `BarcodeDetector` (Chrome/Edge/Android). Other browsers fall back to pasting the verification link.
- CSV export is fetched with the bearer token and saved as a blob (the endpoint is authenticated).
