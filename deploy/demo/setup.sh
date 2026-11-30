#!/usr/bin/env bash
# One-shot setup for the public demo on a fresh Ubuntu server (AWS Lightsail, 4 GB).
#   curl -fsSL https://raw.githubusercontent.com/BinaryBeast1209/Pension-Zinda-Hai/main/deploy/demo/setup.sh | bash
# Re-run any time to update: it pulls the latest code and rebuilds.
# RESET_DATA=1 also wipes the database so the demo data is seeded fresh.
set -euo pipefail
REPO="${REPO:-https://github.com/BinaryBeast1209/Pension-Zinda-Hai.git}"
DIR="${DIR:-$HOME/pzh}"

echo "==> Swap (keeps the three Next.js builds from running out of memory)"
if ! sudo swapon --show | grep -q /swapfile; then
  sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile >/dev/null && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "==> Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
fi

echo "==> Code"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only; else git clone "$REPO" "$DIR"; fi

echo "==> Public address"
IP="$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')"
# Keep the domain from the last run (e.g. a custom domain) unless DOMAIN is given explicitly.
if [ -z "${DOMAIN:-}" ] && [ -f "$DIR/deploy/demo/demo.env" ]; then
  DOMAIN="$(sed -n 's/^DOMAIN=//p' "$DIR/deploy/demo/demo.env" | head -1)"
fi
DOMAIN="${DOMAIN:-$(echo "$IP" | tr . -).sslip.io}"
echo "DOMAIN=$DOMAIN" > "$DIR/deploy/demo/demo.env"
# Real speaker verification (ECAPA-TDNN) in the API image. WITH_ML=0 builds the light demo engine instead.
echo "WITH_ML=${WITH_ML:-1}" >> "$DIR/deploy/demo/demo.env"
touch "$DIR/platform/.env"   # optional keys (Gemini, Twilio, Wispr Flow) go here

cd "$DIR/platform"
COMPOSE=(sudo docker compose -f docker-compose.yml -f ../deploy/demo/docker-compose.demo.yml --env-file ../deploy/demo/demo.env)
if [ "${RESET_DATA:-0}" = "1" ]; then
  echo "==> RESET_DATA=1: wiping database, recordings and cache (fresh demo data is seeded on start)"
  "${COMPOSE[@]}" down --remove-orphans
  sudo docker volume ls -q | grep -E '_(pgdata|apidata|redisdata)$' | xargs -r sudo docker volume rm
fi

echo "==> Build and start (first run takes ~10 minutes)"
"${COMPOSE[@]}" up -d --build

cat <<MSG

Pension Zinda Hai is starting.
  Demo launcher : https://$DOMAIN/demo
  Pensioner     : https://$DOMAIN
  Government    : https://gov.$DOMAIN
  Bank          : https://bank.$DOMAIN
  API docs      : https://api.$DOMAIN/docs
Logs: cd $DIR/platform && sudo docker compose logs -f --tail 50
MSG
