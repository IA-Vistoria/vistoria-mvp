#!/usr/bin/env bash
# Transfere apenas o commit do checkout aprovado, sem credencial de rede.
set -euo pipefail
SOURCE_DIR="$1"
TARGET_DIR="$2"
APPROVED_SHA="$3"
if [[ ! "$APPROVED_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Deploy exige SHA completo aprovado" >&2
  exit 1
fi
if [[ "$(git -C "$SOURCE_DIR" rev-parse HEAD)" != "$APPROVED_SHA" ]]; then
  echo "Checkout diverge do SHA aprovado" >&2
  exit 1
fi
git -C "$TARGET_DIR" fetch --no-tags "$SOURCE_DIR" "$APPROVED_SHA"
git -C "$TARGET_DIR" reset --hard "$APPROVED_SHA"
test "$(git -C "$TARGET_DIR" rev-parse HEAD)" = "$APPROVED_SHA"
