#!/usr/bin/env bash
# ADR-113: run the fake-data test server on one Ubuntu 24.04 machine. See README.md.
#
#   sudo ./setup.sh install                       # once: installs Docker
#   ./setup.sh start xspeeria.com you@example.com # first start, and any later start
#   ./setup.sh update                             # after `git pull`: rebuild, migrate, restart
#   ./setup.sh codes                              # sign-in codes printed by the API
#   ./setup.sh stop
#   ./setup.sh wipe                               # deletes every test person and record
#
# Secrets are made HERE, on the server, into staging.env and db.env (mode 600). They are never
# printed, never committed (see .gitignore) and never needed anywhere else.
set -euo pipefail
cd "$(dirname "$0")"

DC=(docker compose)

say() { printf '\n== %s\n' "$*"; }
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }

install_docker() {
  [ "$(id -u)" -eq 0 ] || die "run 'sudo ./setup.sh install'"
  say "Installing Docker from Docker's own package source"
  apt-get update -q
  apt-get install -y -q ca-certificates curl
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  if [ -n "${SUDO_USER:-}" ]; then usermod -aG docker "$SUDO_USER"; fi
  say "Done. Log out and back in once, then run ./setup.sh start <domain> <email>"
}

# Writes .env (the domain, not secret), db.env and staging.env (secret, mode 600) once.
make_settings() {
  local domain="$1" email="$2"
  [[ "$domain" =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] || die "the domain looks wrong: $domain"
  [[ "$email" == *@*.* ]] || die "the email looks wrong: $email"
  printf 'DOMAIN=%s\nACME_EMAIL=%s\n' "$domain" "$email" > .env

  umask 077
  if [ ! -f db.env ]; then
    say "Making the database passwords (kept in db.env on this server only)"
    {
      echo "POSTGRES_USER=xspeeria_owner"
      echo "POSTGRES_DB=xspeeria"
      echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)"
      echo "API_DB_PASSWORD=$(openssl rand -hex 24)"
    } > db.env
  fi
  if [ ! -f staging.env ]; then
    say "Making the app's settings and keys (kept in staging.env on this server only)"
    local api_pw
    api_pw="$(grep '^API_DB_PASSWORD=' db.env | cut -d= -f2)"
    cat > staging.env <<EOF
# ADR-113: the fake-data test server. Made by setup.sh. Never copy these keys anywhere else.
APP_ENV=staging
DATABASE_URL=postgresql+asyncpg://xspeeria_api:${api_pw}@postgres:5432/xspeeria
JWT_SECRET_KEY=$(openssl rand -hex 32)
WEBHOOK_SHARED_SECRET=$(openssl rand -hex 32)
MFA_ENCRYPTION_KEY=$(openssl rand -base64 32)
BENEFICIARY_ENCRYPTION_KEY=$(openssl rand -base64 32)
PUBLIC_API_URL=https://test-api.${domain}
CORS_ALLOWED_ORIGINS=https://test-app.${domain},https://test-admin.${domain}
STAFF_KEY_RP_ID=test-admin.${domain}
STAFF_KEY_ORIGIN=https://test-admin.${domain}
SUPER_ADMIN_KEY_REQUIRED=false
TRUSTED_PROXIES=172.30.0.0/24
ENABLE_DOCS=false
OFFICIAL_RATE_FEED=off
# One process: the pretend bank lives in memory, and background jobs must run once.
WEB_CONCURRENCY=1
# The test helpers (allowed only because APP_ENV=staging; refused in production):
PRETEND_BANK=true
DEV_SMS=true
DEV_EMAIL=true
FACE_CHECK_DEV=true
KYC_DEV_BYPASS=true
BANK_CHECK_DEV=true
TEST_LIMITS_DEV=true
DEMO_AUTOPILOT=true
EOF
  fi
  umask 022
}

db_value() { grep "^$1=" db.env | cut -d= -f2; }

# Runs a one-off command in the API image as the database OWNER (the password goes through the
# environment, never the command line).
as_owner() {
  DATABASE_URL="postgresql+asyncpg://xspeeria_owner:$(db_value POSTGRES_PASSWORD)@postgres:5432/xspeeria" \
    "${DC[@]}" run --rm --no-deps -e DATABASE_URL api "$@"
}

# Migrations run as the database owner; the app then runs as xspeeria_api, a login role
# that only has the rights of xspeeria_app (ADR-094).
migrate() {
  say "Starting the database"
  "${DC[@]}" up -d --wait postgres
  say "Updating the tables (as the owner)"
  as_owner alembic -c /app/alembic.ini upgrade head
  say "Making sure the app's own database login exists"
  {
    printf "\\set pw '%s'\n" "$(db_value API_DB_PASSWORD)"
    cat <<'SQL'
SELECT format('CREATE ROLE xspeeria_api LOGIN PASSWORD %L IN ROLE xspeeria_app', :'pw')
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xspeeria_api') \gexec
ALTER ROLE xspeeria_api SET role = 'xspeeria_app';
SQL
  } | "${DC[@]}" exec -T postgres psql -q -v ON_ERROR_STOP=1 -U xspeeria_owner -d xspeeria
}

seed() {
  say "Adding currencies, the pretend banks and the demo people (safe to repeat)"
  "${DC[@]}" run --rm --no-deps api python -m app.cli.currency_definitions
  # The app's own login may not add partners (reference data), so the owner adds the pretend ones.
  as_owner python -m app.cli.pretend_bank
  "${DC[@]}" run --rm --no-deps api python -m app.cli.seed_demo
}

start() {
  [ $# -eq 2 ] || [ -f .env ] || die "usage: ./setup.sh start <domain> <email>"
  if [ $# -eq 2 ]; then make_settings "$1" "$2"; fi
  [ -f staging.env ] && [ -f db.env ] || die "settings missing: run ./setup.sh start <domain> <email>"
  say "Building (the first time takes several minutes)"
  "${DC[@]}" build
  migrate
  seed
  say "Starting everything"
  "${DC[@]}" up -d
  # shellcheck disable=SC1091
  . ./.env
  say "Running. Open https://test-app.${DOMAIN} and https://test-admin.${DOMAIN}"
  echo "Demo customers sign in with their phone number and the PIN printed above."
}

case "${1:-}" in
  install) install_docker ;;
  start) shift; start "$@" ;;
  update) start ;;
  codes) "${DC[@]}" logs --since 30m api | grep -E "\[DEV (SMS|EMAIL)" || echo "No codes in the last 30 minutes." ;;
  logs) "${DC[@]}" logs --tail 200 -f ;;
  stop) "${DC[@]}" down ;;
  wipe)
    read -r -p "Delete every test person, record and certificate on this server? Type WIPE: " ok
    [ "$ok" = "WIPE" ] || die "nothing deleted"
    "${DC[@]}" down -v
    echo "Wiped. db.env and staging.env are kept; ./setup.sh start makes a fresh database."
    ;;
  *) sed -n 2,11p "$0"; exit 1 ;;
esac
