#!/usr/bin/env bash
set -euo pipefail

VISTORIA_E2E_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT="${COMPOSE_PROJECT_NAME:-vistoria-e2e-$(printf '%s' "$VISTORIA_E2E_ROOT" | shasum | cut -c1-12)}"
export COMPOSE_PROJECT_NAME="$PROJECT"
export COMPOSE_FILE="$VISTORIA_E2E_ROOT/docker-compose.yml:$VISTORIA_E2E_ROOT/docker-compose.e2e.yml"
export E2E_PORT="${E2E_PORT:-8180}"
export E2E_BACKEND_IMAGE="${PROJECT}-backend:local"
export E2E_FRONTEND_IMAGE="${PROJECT}-frontend:local"
export JWT_SECRET="e2e-only-secret-with-at-least-32-bytes-long"
export ENGINEER_REGISTRATION_CODE="e2e-code"
export GOOGLE_CLIENT_ID="${E2E_GOOGLE_CLIENT_ID:-}"
export OCI_COMPARTMENT_ID=""

case "${1:-}" in
  up)
    docker compose up --build -d
    for attempt in $(seq 1 60); do
      if curl --fail --silent "http://127.0.0.1:${E2E_PORT}/api/config" >/dev/null; then exit 0; fi
      sleep 2
    done
    docker compose logs
    exit 1
    ;;
  down)
    docker compose down --volumes --remove-orphans
    ;;
  logs)
    docker compose logs
    ;;
  *)
    echo "uso: $0 {up|down|logs}" >&2
    exit 2
    ;;
esac
