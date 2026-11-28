---
description: Run backend tests and frontend typecheck, then report failures
---
Run the project's checks and fix nothing unless asked:

1. In `platform/backend`: `pytest -q`
2. In `platform`: `npm run typecheck`

Report a short pass/fail summary. For each failure give the file, the test or type error, and the likely cause.
