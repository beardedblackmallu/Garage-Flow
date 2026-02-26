#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LATEST="$(ls -1t "${ROOT_DIR}/backups"/*.sql 2>/dev/null | head -n 1 || true)"

if [ -z "${LATEST}" ]; then
  echo "No backup file found in backups/." >&2
  exit 1
fi

if [ ! -s "${LATEST}" ]; then
  echo "Latest backup is empty: ${LATEST}" >&2
  exit 1
fi

if ! rg -q "CREATE TABLE|INSERT INTO|COPY" "${LATEST}"; then
  echo "Backup content check failed: ${LATEST}" >&2
  exit 1
fi

echo "Backup verification passed: ${LATEST}"
