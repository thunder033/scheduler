#!/usr/bin/env bash
# Validates the docker deployment (docker-compose.yml): builds the images with
# Nx, starts the stack in an isolated compose project and checks it through the
# published UI port. Exits non-zero when any check fails.
#
# Usage: tools/docker/validate-deployment.sh [--skip-build]

set -uo pipefail

readonly COMPOSE_PROJECT="scheduler-validate"
readonly UI_PORT="${SCHEDULER_UI_PORT:-18080}"
readonly UI_URL="http://localhost:${UI_PORT}"
readonly API_SERVICE="scheduler-api"
readonly UI_SERVICE="scheduler-ui"
readonly OVERRIDE_FILE="docker-compose.override.yml"
readonly LOOPBACK_ADDRESS="127.0.0.1"
readonly DB_SERVICE="postgres"
readonly DB_HOST_VARIABLE="DB_HOST"
readonly DB_PORT_VARIABLE="DB_PORT"
readonly DB_USER_VARIABLE="DB_USER"
readonly DB_PASSWORD_VARIABLE="DB_PASSWORD"
readonly DB_NAME_VARIABLE="DB_NAME"
# Logged by Nest once the TypeORM data source has connected
readonly MIGRATIONS_DIR="packages/scheduler-api/data/src/lib/migrations"
readonly MIGRATION_FILE_GLOB='[0-9]*-*.ts'
readonly MIGRATION_NAME_PATTERN='[0-9]{13}$'
readonly TYPEORM_READY_PATTERN='TypeOrmCoreModule dependencies initialized'
readonly DB_PROBE_TABLE="deployment_validation"
readonly DB_PROBE_VALUE="persisted"
readonly PUBLISHED_PORTS_FORMAT='{{range .Publishers}}{{.PublishedPort}} {{end}}'
readonly NONZERO_PORT_PATTERN='[1-9]'
readonly API_PATH="/api"
readonly API_BODY_PATTERN='Hello API'
readonly SPA_DEEP_ROUTE="/some/deep/route"
readonly MISSING_ASSET="/missing.js"
readonly IMMUTABLE_CACHE_PATTERN='max-age=31536000, immutable'
readonly NO_CACHE_PATTERN='no-cache'
readonly ASSET_PATTERN='src="(main-[^"]+\.js)"'
readonly STATUS_OK=200
readonly STATUS_NOT_FOUND=404
readonly STATUS_BAD_GATEWAY=502
readonly STATUS_SERVICE_UNAVAILABLE=503
readonly HEALTH_PATH="/api/health"
readonly HEALTH_OK_PATTERN='"status":"ok"'
readonly HEALTH_DATABASE_UP_PATTERN='"database":"up"'
readonly REQUEST_TIMEOUT_SECONDS=10
readonly READY_TIMEOUT_SECONDS=60
readonly POLL_INTERVAL_SECONDS=1
readonly ROOT_UID=0
readonly BUILD_TARGETS=(-t docker:build -p "$API_SERVICE" "$UI_SERVICE")
readonly DOCKER_DESKTOP_BIN="$HOME/.docker/bin"

readonly REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

passed=0
failed=0

# Docker Desktop installs the CLI outside the default PATH on some setups
if ! command -v docker >/dev/null 2>&1 && [[ -d "$DOCKER_DESKTOP_BIN" ]]; then
  export PATH="$DOCKER_DESKTOP_BIN:$PATH"
fi

export SCHEDULER_UI_PORT="$UI_PORT"

compose() {
  docker compose -p "$COMPOSE_PROJECT" -f "$REPO_ROOT/docker-compose.yml" "$@"
}

report() {
  local description="$1" outcome="$2"
  if [[ "$outcome" == "pass" ]]; then
    passed=$((passed + 1))
    echo "  ✔ $description"
  else
    failed=$((failed + 1))
    echo "  ✘ $description"
  fi
}

# check <description> <command...>: passes when the command succeeds
check() {
  local description="$1"
  shift
  if "$@" >/dev/null 2>&1; then report "$description" pass; else report "$description" fail; fi
}

http_status() {
  curl -s --max-time "$REQUEST_TIMEOUT_SECONDS" -o /dev/null -w '%{http_code}' "$UI_URL$1"
}

http_headers() {
  curl -s --max-time "$REQUEST_TIMEOUT_SECONDS" -D - -o /dev/null "$UI_URL$1"
}

http_body() {
  curl -s --max-time "$REQUEST_TIMEOUT_SECONDS" "$UI_URL$1"
}

status_is() {
  [[ "$(http_status "$1")" == "$2" ]]
}

header_matches() {
  http_headers "$1" | grep -iq "^cache-control:.*$2"
}

body_matches() {
  http_body "$1" | grep -q "$2"
}

# Polls until the command succeeds or the timeout elapses
wait_until() {
  local deadline=$((SECONDS + READY_TIMEOUT_SECONDS))
  until "$@" >/dev/null 2>&1; do
    ((SECONDS >= deadline)) && return 1
    sleep "$POLL_INTERVAL_SECONDS"
  done
}

runs_unprivileged() {
  local uid
  uid="$(compose exec -T "$1" id -u 2>/dev/null | tr -d '\r')"
  [[ -n "$uid" && "$uid" != "$ROOT_UID" ]]
}

# An unpublished port is listed with PublishedPort 0
not_published() {
  local ports
  ports="$(compose ps --format "$PUBLISHED_PORTS_FORMAT" "$1" 2>/dev/null)" || return 1
  [[ -n "$ports" ]] && ! grep -qE "$NONZERO_PORT_PATTERN" <<<"$ports"
}

# The local override must only ever expose the database on the loopback interface
override_publishes_database_on_loopback_only() {
  docker compose -p "$COMPOSE_PROJECT" -f "$REPO_ROOT/docker-compose.yml" -f "$REPO_ROOT/$OVERRIDE_FILE" \
    config --format json 2>/dev/null |
    node -e "
      const ports = JSON.parse(require('fs').readFileSync(0, 'utf8')).services['$DB_SERVICE'].ports ?? [];
      process.exit(ports.length > 0 && ports.every((p) => p.host_ip === '$LOOPBACK_ADDRESS') ? 0 : 1);
    "
}

api_env() {
  compose exec -T "$API_SERVICE" printenv "$1" 2>/dev/null | tr -d '\r'
}

# Runs a statement against the database with the connection settings the api receives
db_query() {
  local host port user password name
  host="$(api_env "$DB_HOST_VARIABLE")"
  port="$(api_env "$DB_PORT_VARIABLE")"
  user="$(api_env "$DB_USER_VARIABLE")"
  password="$(api_env "$DB_PASSWORD_VARIABLE")"
  name="$(api_env "$DB_NAME_VARIABLE")"
  [[ -n "$host" && -n "$port" && -n "$user" && -n "$password" && -n "$name" ]] || return 1
  compose exec -T -e PGPASSWORD="$password" "$DB_SERVICE" \
    psql -h "$host" -p "$port" -U "$user" -d "$name" -tA -v ON_ERROR_STOP=1 -c "$1"
}

api_reaches_database() {
  local host port
  host="$(api_env "$DB_HOST_VARIABLE")"
  port="$(api_env "$DB_PORT_VARIABLE")"
  [[ -n "$host" && -n "$port" ]] || return 1
  compose exec -T "$API_SERVICE" node -e \
    "require('net').connect($port, '$host').on('connect', () => process.exit(0)).on('error', () => process.exit(1))"
}

# Captured before grepping: `grep -q` exiting early would fail the pipeline under pipefail
count_recorded_migrations() {
  db_query "select count(*) from migrations${1:+ where $1}"
}

count_migration_files() {
  find "$REPO_ROOT/$MIGRATIONS_DIR" -maxdepth 1 -name "$MIGRATION_FILE_GLOB" ! -name '*.spec.ts' | wc -l | tr -d ' '
}

# The api migrates on startup; a bundled build can mangle migration class names
api_applied_every_migration() {
  local recorded
  recorded="$(count_recorded_migrations)" || return 1
  [[ "$recorded" -gt 0 && "$recorded" == "$(count_migration_files)" ]]
}

# TypeORM reads a migration's timestamp from the end of its name
migration_names_survive_bundling() {
  local recorded intact
  recorded="$(count_recorded_migrations)" || return 1
  intact="$(count_recorded_migrations "name ~ '$MIGRATION_NAME_PATTERN'")" || return 1
  [[ "$recorded" -gt 0 && "$recorded" == "$intact" ]]
}

users_table_exists() {
  [[ "$(db_query "select to_regclass('public.users') is not null")" == "t" ]]
}

api_connected_through_typeorm() {
  local logs
  logs="$(compose logs "$API_SERVICE" 2>/dev/null)" || return 1
  grep -q "$TYPEORM_READY_PATTERN" <<<"$logs"
}

database_accepts_api_connection() {
  [[ "$(db_query 'select 1')" == "1" ]]
}

database_keeps_data_across_recreate() {
  db_query "create table $DB_PROBE_TABLE (value text); insert into $DB_PROBE_TABLE values ('$DB_PROBE_VALUE')" || return 1
  compose up -d --force-recreate --no-deps --wait --wait-timeout "$READY_TIMEOUT_SECONDS" "$DB_SERVICE" || return 1
  [[ "$(db_query "select value from $DB_PROBE_TABLE")" == "$DB_PROBE_VALUE" ]]
}

hashed_asset_path() {
  http_body / | grep -oE "$ASSET_PATTERN" | head -1 | sed -E 's/src="(.*)"/\/\1/'
}

hashed_asset_is_immutable() {
  local asset
  asset="$(hashed_asset_path)"
  [[ -n "$asset" ]] && header_matches "$asset" "$IMMUTABLE_CACHE_PATTERN"
}

cleanup() {
  compose down --volumes --remove-orphans >/dev/null 2>&1
}

if ! command -v docker >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  echo "Docker is not available or its daemon is not running" >&2
  exit 1
fi

if [[ "${1:-}" != "--skip-build" ]]; then
  echo "Building images"
  (cd "$REPO_ROOT" && npx nx run-many "${BUILD_TARGETS[@]}" --no-tui) || {
    echo "Image build failed" >&2
    exit 1
  }
fi

trap cleanup EXIT
cleanup

echo "Starting stack (${COMPOSE_PROJECT}, ${UI_URL})"
if ! compose up -d --wait --wait-timeout "$READY_TIMEOUT_SECONDS" >/dev/null 2>&1; then
  report "stack starts and the api becomes healthy" fail
  compose logs --tail 30 >&2
  echo "Results: $passed passed, $failed failed"
  exit 1
fi
report "stack starts and the api becomes healthy" pass

echo "UI"
check "serves the app at /" wait_until status_is / "$STATUS_OK"
check "serves index.html for client-side routes" status_is "$SPA_DEEP_ROUTE" "$STATUS_OK"
check "does not cache index.html" header_matches / "$NO_CACHE_PATTERN"
check "caches fingerprinted assets as immutable" hashed_asset_is_immutable
check "returns 404 for a missing asset" status_is "$MISSING_ASSET" "$STATUS_NOT_FOUND"

echo "API through the UI proxy"
check "proxies ${API_PATH} to the api" status_is "$API_PATH" "$STATUS_OK"
check "returns the api response body" body_matches "$API_PATH" "$API_BODY_PATTERN"
check "reports healthy at ${HEALTH_PATH}" status_is "$HEALTH_PATH" "$STATUS_OK"
check "reports the status as ok" body_matches "$HEALTH_PATH" "$HEALTH_OK_PATTERN"
check "reports the database as up" body_matches "$HEALTH_PATH" "$HEALTH_DATABASE_UP_PATTERN"

echo "Hardening"
check "api is not published to the host" not_published "$API_SERVICE"
check "database is not published to the host" not_published "$DB_SERVICE"
check "local override publishes the database on loopback only" override_publishes_database_on_loopback_only
check "api runs as non-root" runs_unprivileged "$API_SERVICE"
check "ui runs as non-root" runs_unprivileged "$UI_SERVICE"

echo "Database"
check "api can reach the database over the network" api_reaches_database
check "database accepts the api's ${DB_USER_VARIABLE} credentials" database_accepts_api_connection
check "api connects to the database through TypeORM at startup" api_connected_through_typeorm
check "api applies every migration at startup" api_applied_every_migration
check "migration names keep their timestamps in the built api" migration_names_survive_bundling
check "migrations create the users table" users_table_exists
check "data survives recreating the database container" database_keeps_data_across_recreate

echo "Resilience"
compose stop "$DB_SERVICE" >/dev/null 2>&1
check "${HEALTH_PATH} answers 503 while the database is down" status_is "$HEALTH_PATH" "$STATUS_SERVICE_UNAVAILABLE"
compose start "$DB_SERVICE" >/dev/null 2>&1
check "${HEALTH_PATH} recovers when the database returns" wait_until status_is "$HEALTH_PATH" "$STATUS_OK"

compose stop "$API_SERVICE" >/dev/null 2>&1
check "ui answers 502 for ${API_PATH} while the api is down" status_is "$API_PATH" "$STATUS_BAD_GATEWAY"
check "ui keeps serving the app while the api is down" status_is / "$STATUS_OK"
compose start "$API_SERVICE" >/dev/null 2>&1
check "proxy recovers when the api returns" wait_until status_is "$API_PATH" "$STATUS_OK"

echo "Results: $passed passed, $failed failed"
((failed == 0))
