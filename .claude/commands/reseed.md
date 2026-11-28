---
description: Wipe the database and reseed demo data (needed after changing DEMO_PHONE)
---
This deletes all local data (pensioners, calls, certificates). Confirm with the user before running.

1. `docker compose down -v`
2. `docker compose up -d --build`
3. Wait for the api to be healthy, then confirm the demo pensioner Lakshmi Ammal exists: gov portal → Pensioners.
