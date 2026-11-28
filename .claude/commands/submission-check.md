---
description: Verify the repo still meets the hackathon Round 2 submission rules
---
Check each rule and report pass/fail with evidence:

1. `docker-compose.yml` exists at the repo root and the stack starts with **no `.env`**. Every `env_file` must be `required: false`,
   and no `${VAR:?}` must be required.
2. `.env.example` files contain placeholders only, with no real keys, tokens or phone numbers.
3. No secrets are tracked: run `git grep -nE "AC[0-9a-f]{32}|AIza[0-9A-Za-z_-]{30,}|AQ\.[A-Za-z0-9_-]{20,}"` and
   `git ls-files | grep -E "(^|/)\.env$"`. Both must be empty.
4. The README run steps, logins and ports match `platform/docker-compose.yml` and `platform/backend/app/seed.py`.
5. Backend config defaults let the API boot with an empty environment (`APP_ENV` defaults to dev).
6. The core flow works offline: the citizen login → voice call → certificate → bank verify path has no hard dependency on a key.
