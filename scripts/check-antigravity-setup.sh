#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
skills_dir="${ANTIGRAVITY_SKILLS_DIR:-${HOME}/.gemini/config/skills}"
mode="${1:---all}"

required_skills=(
  using-superpowers
  brainstorming
  tlc-spec-driven
  writing-plans
  executing-plans
  systematic-debugging
  test-driven-development
  verification-before-completion
  pipeline-revisao-backend
  revisor-spring-sql
  pipeline-revisao-frontend
  frontend-design
  vercel-react-best-practices
  readme-java
)

check_skills() {
  local missing=()
  local skill

  for skill in "${required_skills[@]}"; do
    if [[ ! -f "$skills_dir/$skill/SKILL.md" ]]; then
      missing+=("$skill")
    fi
  done

  if (( ${#missing[@]} > 0 )); then
    printf 'ERRO: skills obrigatórias ausentes em %s:\n' "$skills_dir" >&2
    printf '  - %s\n' "${missing[@]}" >&2
    printf 'Instale ou restaure as skills globais do AntiGravity e execute novamente.\n' >&2
    return 1
  fi

  printf 'OK: %d skills obrigatórias disponíveis em %s\n' \
    "${#required_skills[@]}" "$skills_dir"
}

check_contract() {
  local contract="$project_dir/AGENTS.md"
  local required_sections=(
    '## Ordem de precedência'
    '## Matriz de ativação'
    '## Fluxo governado por `.specs/`'
    '## Autonomia local contínua'
    '## Operações que continuam protegidas'
    '## Evidência de conclusão'
  )
  local section

  [[ -f "$contract" ]] || {
    printf 'ERRO: contrato raiz ausente: %s\n' "$contract" >&2
    return 1
  }

  for section in "${required_sections[@]}"; do
    grep -Fqx "$section" "$contract" || {
      printf 'ERRO: seção obrigatória ausente em AGENTS.md: %s\n' "$section" >&2
      return 1
    }
  done

  if grep -Fq '/Users/' "$contract"; then
    printf 'ERRO: AGENTS.md contém caminho absoluto dependente da máquina.\n' >&2
    return 1
  fi

  printf 'OK: contrato raiz contém todas as seções obrigatórias\n'
}

check_lock() {
  python3 - "$project_dir/skills-lock.json" <<'PY'
import json
from pathlib import Path
import sys

lock_path = Path(sys.argv[1])
allowed = {"frontend-design", "vercel-react-best-practices"}

try:
    payload = json.loads(lock_path.read_text(encoding="utf-8"))
except (OSError, json.JSONDecodeError) as error:
    print(f"ERRO: não foi possível ler {lock_path}: {error}", file=sys.stderr)
    raise SystemExit(1)

skills = set(payload.get("skills", {}))
if payload.get("version") != 1:
    print("ERRO: skills-lock.json deve permanecer na versão 1", file=sys.stderr)
    raise SystemExit(1)
if skills != allowed:
    extras = sorted(skills - allowed)
    missing = sorted(allowed - skills)
    if extras:
        print("ERRO: skills locais não aprovadas: " + ", ".join(extras), file=sys.stderr)
    if missing:
        print("ERRO: skills locais obrigatórias ausentes: " + ", ".join(missing), file=sys.stderr)
    raise SystemExit(1)

print("OK: lock contém somente as duas skills locais aprovadas")
PY
}

case "$mode" in
  --skills)
    check_skills
    ;;
  --check-contract)
    check_contract
    ;;
  --check-lock)
    check_lock
    ;;
  --all)
    check_skills
    check_contract
    check_lock
    ;;
  *)
    printf 'Uso: bash scripts/check-antigravity-setup.sh [--skills|--check-contract|--check-lock|--all]\n' >&2
    exit 2
    ;;
esac
