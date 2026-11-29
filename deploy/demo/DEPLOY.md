# Public demo deployment (single server)

The judging demo runs the normal `docker compose` stack on one Ubuntu server, with **Caddy** in
front for HTTPS and one address per portal. No domain purchase is needed: the hostname is derived
from the server's IP via [sslip.io](https://sslip.io).

| URL | What |
|---|---|
| `https://<ip-dashes>.sslip.io/demo` | **Demo launcher** — one-click sign-in for all three roles |
| `https://<ip-dashes>.sslip.io` | Pensioner portal |
| `https://gov.<ip-dashes>.sslip.io` | Government console |
| `https://bank.<ip-dashes>.sslip.io` | Bank (PDA) portal |
| `https://api.<ip-dashes>.sslip.io/docs` | API + Twilio webhooks |

## 1. Server
AWS Lightsail → Create instance → **Mumbai (ap-south-1)** → Linux/Unix → **OS only: Ubuntu 24.04**
→ **4 GB** plan. Networking tab → IPv4 firewall → add **HTTPS (443)** (HTTP 80 and SSH 22 are open by default).

## 2. Install (browser SSH from the Lightsail console)
```bash
curl -fsSL https://raw.githubusercontent.com/BinaryBeast1209/Pension-Zinda-Hai/main/deploy/demo/setup.sh | bash
```
First build takes ~10 minutes. It prints the URLs when done.

## 3. Optional keys
`nano ~/pzh/platform/.env` — add `GEMINI_API_KEY`, Twilio or Wispr Flow keys (see `platform/.env.example`),
then re-run the setup command. Twilio voice webhooks: `https://api.<domain>/api/v1/ivr/twilio/voice`.

## 4. Update after a `git push`
Re-run the same setup command — it pulls and rebuilds.

## 5. After judging
Lightsail → delete the instance (and any static IP / snapshot) so nothing keeps billing.
