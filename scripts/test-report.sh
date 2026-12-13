#!/usr/bin/env bash
# Runs both test suites and writes TEST_REPORT.md. MongoDB must be running (docker compose up -d).
set -uo pipefail
cd "$(dirname "$0")/.."
OUT=TEST_REPORT.md
strip() { sed 's/\x1b\[[0-9;]*m//g'; }

{
  echo "# Test report"
  echo
  echo "Generated: $(date -u '+%Y-%m-%d %H:%M UTC')"
  echo
  echo "## Backend: pytest with coverage"
  echo '```'
  (cd backend && source .venv/bin/activate && pytest --cov=app --cov-report=term-missing -q 2>&1 | strip)
  echo '```'
  echo
  echo "## Frontend: Vitest"
  echo '```'
  (cd frontend && npx vitest run 2>&1 | strip)
  echo '```'
} > "$OUT"

echo "Wrote $OUT"
grep -E "passed|failed" "$OUT" || true
