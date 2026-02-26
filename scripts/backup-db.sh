#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="${ROOT_DIR}/backups"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
FILE="${BACKUP_DIR}/garageos_${TIMESTAMP}.sql"

mkdir -p "${BACKUP_DIR}"

if [ -n "${DATABASE_URL:-}" ] && command -v pg_dump >/dev/null 2>&1; then
  pg_dump "${DATABASE_URL}" --no-owner --no-privileges --format=plain > "${FILE}"
  echo "Backup created via local pg_dump: ${FILE}"
  exit 0
fi

if command -v docker >/dev/null 2>&1; then
  docker exec garageos-postgres pg_dump -U postgres -d garageos --no-owner --no-privileges --format=plain > "${FILE}"
  echo "Backup created via docker pg_dump: ${FILE}"
  exit 0
fi

echo "Backup failed: provide DATABASE_URL+pg_dump or running docker container garageos-postgres" >&2
exit 1
