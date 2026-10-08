#!/usr/bin/env bash
# Todas as suítes desktop/mobile em três configurações de bordas locais.
set -euo pipefail
PROJECT_DIR="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$PROJECT_DIR"
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-vistoria-quality-$(printf '%s' "$PROJECT_DIR" | shasum | cut -c1-12)}"
export E2E_PORT="${E2E_PORT:-8180}"
export E2E_BASE_URL="http://127.0.0.1:$E2E_PORT"
export E2E_FAILURE_BASE_URL="$E2E_BASE_URL"
export E2E_GOOGLE_BASE_URL="$E2E_BASE_URL"
export E2E_GOOGLE_STUB=true
mkdir -p quality-results
cleanup() {
  local result=$?
  if [ "$result" -ne 0 ]; then
    bash scripts/e2e-stack.sh logs > "quality-results/stack-${CURRENT_SUITE:-startup}.log" 2>&1 || true
  fi
  bash scripts/e2e-stack.sh down || true
  exit "$result"
}
trap cleanup EXIT

run_suite() {
  local suite="$1"
  local filter="$2"
  CURRENT_SUITE="$suite"
  bash scripts/e2e-stack.sh up
  (
    cd _frontend
    export PLAYWRIGHT_BLOB_OUTPUT_DIR="$PROJECT_DIR/quality-results/browser-$suite"
    npx playwright test "$filter" --reporter=list,blob --output="$PROJECT_DIR/quality-results/traces-$suite" --fail-on-flaky-tests
  )
  bash scripts/e2e-stack.sh down
}

export APP_IA_MOCK_FAIL_ALL=false
export E2E_SPRING_PROFILES=demo,test,e2e
export E2E_GOOGLE_CLIENT_ID=""
run_suite common '/(?!auth-google\.spec\.ts$|relatorio-falha\.spec\.ts$)[^/]+\.spec\.ts$'

export APP_IA_MOCK_FAIL_ALL=true
run_suite failure relatorio-falha.spec.ts

export APP_IA_MOCK_FAIL_ALL=false
export E2E_SPRING_PROFILES=demo,e2e
export E2E_GOOGLE_CLIENT_ID=e2e-client.apps.googleusercontent.com
run_suite google auth-google.spec.ts
