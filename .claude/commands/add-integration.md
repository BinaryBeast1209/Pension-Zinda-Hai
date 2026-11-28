---
description: Add a new external integration behind an adapter with a mock
argument-hint: <service name and purpose>
---
Add the integration described in: $ARGUMENTS

Follow the project pattern:
1. Add settings to `platform/backend/app/config.py`. Use `_secret()` for keys, and leave the default unset.
2. Add a real adapter and a mock. "auto" selection uses the real adapter only when it is configured (see `adapters/providers.py`).
3. Report its status in `/readyz` and in `/gov/system`, and show it on the gov System & integrations page.
4. Add placeholders to `platform/.env.example` and a row to the README's Optional keys table.
5. Add a test in `backend/tests/test_api.py` with the external call faked.
6. Confirm the app still starts and the core flow passes with no key set.
