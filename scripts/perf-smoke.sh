#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:4000}"
WEB_URL="${WEB_URL:-http://localhost:3000}"

measure() {
  local label="$1"
  local url="$2"
  local t
  t=$(curl -s -o /dev/null -w "%{time_total}" "$url")
  printf "%s,%s,%s\n" "$label" "$url" "$t"
}

echo "label,url,time_total_seconds"
measure "api_health" "${BASE_URL}/api/health"
measure "web_home" "${WEB_URL}/"
measure "web_register" "${WEB_URL}/register"
measure "web_reports" "${WEB_URL}/reports"
measure "ops_readiness" "${BASE_URL}/api/ops/readiness"
