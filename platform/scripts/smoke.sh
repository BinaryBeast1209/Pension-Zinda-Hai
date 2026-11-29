#!/usr/bin/env bash
# Post-deployment smoke tests (architecture/08 → Post-Deployment → Smoke Tests).
# Usage: API_URL=http://localhost:8000 CITIZEN_URL=http://localhost:3000 GOV_URL=http://localhost:3001 PDA_URL=http://localhost:3002 ./smoke.sh
set -euo pipefail

API_URL="${API_URL:-http://localhost:8000}"
CITIZEN_URL="${CITIZEN_URL:-http://localhost:3000}"
GOV_URL="${GOV_URL:-http://localhost:3001}"
PDA_URL="${PDA_URL:-http://localhost:3002}"
RETRIES="${RETRIES:-60}"      # attempts while waiting for services to come up
SLEEP="${SLEEP:-5}"

fail=0
pass() { printf '  \033[32m✔\033[0m %s\n' "$1"; }
bad()  { printf '  \033[31m✘\033[0m %s\n' "$1"; fail=1; }

wait_for() {  # wait_for <url>
  local url="$1" i
  for ((i = 1; i <= RETRIES; i++)); do
    if curl -fsS -o /dev/null --max-time 5 "$url"; then return 0; fi
    sleep "$SLEEP"
  done
  return 1
}

expect_status() {  # expect_status <name> <url> <code>
  local name="$1" url="$2" want="$3" got
  got="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$url" || echo 000)"
  if [[ "$got" == "$want" ]]; then pass "$name ($got)"; else bad "$name: expected $want, got $got ($url)"; fi
}

expect_json_ok() {  # expect_json_ok <name> <url>
  local name="$1" url="$2" body
  body="$(curl -fsS --max-time 10 "$url" || true)"
  if grep -q '"ok":[[:space:]]*true' <<<"$body"; then pass "$name"; else bad "$name: $body"; fi
}

echo "Waiting for API at $API_URL ..."
wait_for "$API_URL/healthz" || { echo "API did not become healthy"; exit 1; }

echo "API"
expect_json_ok "GET /healthz" "$API_URL/healthz"
expect_json_ok "GET /readyz (database reachable)" "$API_URL/readyz"
expect_status  "GET /api/v1/public/stats" "$API_URL/api/v1/public/stats" 200
expect_status  "GET unknown certificate → 404" "$API_URL/api/v1/public/certificates/PZH-DOES-NOT-EXIST/verify" 404
expect_status  "GET /metrics" "$API_URL/metrics" 200
expect_status  "GET /docs" "$API_URL/docs" 200

echo "Portals"
for pair in "citizen|$CITIZEN_URL" "gov|$GOV_URL" "pda|$PDA_URL"; do
  name="${pair%%|*}"; url="${pair#*|}"
  wait_for "$url" || true
  expect_status "$name portal" "$url" 200
done

if [[ "$fail" -ne 0 ]]; then echo "Smoke tests FAILED"; exit 1; fi
echo "All smoke tests passed"
