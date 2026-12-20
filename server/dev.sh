#!/usr/bin/env bash
# Runs the backend on this computer: Postgres, Redis, migrations, then the server on port 8000.
#   ./dev.sh        start everything (Ctrl+C stops the server; the databases keep running)
#   ./dev.sh test   start the databases and run the tests
#   ./dev.sh stop   stop the databases
set -euo pipefail
cd "$(dirname "$0")"

PG_BIN="$(brew --prefix postgresql@17 2>/dev/null || true)/bin"
PG_DATA=.local/postgres
export LC_ALL=en_US.UTF-8

stop() {
  if [ -d "$PG_DATA" ]; then "$PG_BIN/pg_ctl" -D "$PG_DATA" stop -m fast || true; fi
  if [ -f .local/redis.pid ]; then redis-cli -p 6380 shutdown nosave || true; fi
}

listening() { nc -z localhost "$1" 2>/dev/null; }

start_databases() {
  mkdir -p .local
  # Already up, through Docker or an earlier run.
  if ! listening 5433; then
    [ -x "$PG_BIN/initdb" ] || { echo "Install them first: brew install uv postgresql@17 redis"; exit 1; }
    [ -d "$PG_DATA" ] || "$PG_BIN/initdb" -D "$PG_DATA" -U ngm --auth=trust -E UTF8 >/dev/null
    "$PG_BIN/pg_ctl" -D "$PG_DATA" -l .local/postgres.log -w \
      -o "-p 5433 -c listen_addresses=localhost -c unix_socket_directories=''" start >/dev/null
    "$PG_BIN/createdb" -h localhost -p 5433 -U ngm ngm 2>/dev/null || true
  fi
  if ! listening 6380; then
    redis-server --port 6380 --bind 127.0.0.1 --save '' --appendonly no --daemonize yes \
      --dir "$PWD/.local" --pidfile "$PWD/.local/redis.pid" --logfile "$PWD/.local/redis.log" >/dev/null
  fi
}

[ "${1:-}" = stop ] && { stop; exit; }

start_databases
uv sync --quiet
if [ "${1:-}" = test ]; then
  shift
  exec uv run pytest "$@"
fi
if [ ! -f .env ]; then
  (umask 077 && sed "s/^TOKEN_SECRET=$/TOKEN_SECRET=$(openssl rand -hex 32)/" .env.example > .env)
  echo "Created server/.env. Add ANTHROPIC_API_KEY there to switch the AI on."
fi
uv run alembic upgrade head
# The whole local network can reach it, so a phone running the app can too: HOST=0.0.0.0 ./dev.sh
exec uv run uvicorn --factory app.main:create_app --reload --reload-dir app --host "${HOST:-127.0.0.1}" --port 8000
