#!/usr/bin/env bash
# Gate local e CI: primeiro erro interrompe a sequência e retorna seu exit code.
set -euo pipefail
PROJECT_DIR="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$PROJECT_DIR/_backend"
./mvnw verify
cd "$PROJECT_DIR/_frontend"
npm run lint
npx next typegen
npx tsc --noEmit
NEXT_PUBLIC_API_URL=http://localhost:8080/api npm test
NEXT_PUBLIC_API_URL=/api npm test
NEXT_PUBLIC_API_URL=/api npm run build
cd "$PROJECT_DIR"
python3 -m unittest discover -s _infra/tests -p 'test_*.py'
