---
description: Add a backend endpoint end to end (router, auth, audit, client, test)
argument-hint: <method> <path> <purpose>
---
Add the endpoint: $ARGUMENTS

1. Put it in the right router (`gov` officers, `me` pensioner, `pda` bank, `public`, `ivr`). Use the router's role dependency.
2. State-changing actions write an audit entry (`app/audit.py`).
3. Serialize with `app/serialize.py` patterns, not raw models.
4. Add types to `packages/api-client/src/types.ts` and a method in `index.ts`.
5. Add a test in `platform/backend/tests/test_api.py`.
6. Add the route to `.claude/docs/API.md`.
7. Run `pytest -q` and `npm run typecheck`.
