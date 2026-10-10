# Validação — configuração compartilhada do AntiGravity e dos agentes

**Status**: PASS
**Data**: 2026-10-09
**Escopo validado**: configuração de agentes e permissões; nenhum gate de produto é
reivindicado por esta validação.

## Evidência por critério de aceite

| AC | Resultado | Evidência |
|---|---|---|
| AC-01 | PASS | `AGENTS.md:9` define `.specs/` como fonte de verdade e estabelece a ordem de precedência. |
| AC-02 | PASS | `AGENTS.md:51` registra o fluxo: brainstorming, TLC, spec, design, tasks, execução e validation. |
| AC-03 | PASS | `AGENTS.md:38` encaminha bugs para `systematic-debugging`, TDD e verificação final. |
| AC-04 | PASS | `AGENTS.md:39` fixa coordenadoras exclusivas por backend e frontend com complementos distintos. |
| AC-05 | PASS | `AGENTS.md:42` e `AGENTS.md:70` garantem `verification-before-completion` e gates de qualidade. |
| AC-06 | PASS | `_backend/AGENTS.md:12` proíbe reescrita de migrations e protege ambientes de produção. |
| AC-07 | PASS | `AGENTS.md:27` e `AGENTS.md:61` regulam autonomia contínua e limites de paralelização. |
| AC-08 | PASS | `_infra/tests/test_antigravity_setup.py:35` valida diagnóstico de skills ausentes sem alterar fixture. |
| AC-09 | PASS | `scripts/check-antigravity-setup.sh:1` confirma as 14 skills globais instaladas e ativas. |
| AC-10 | PASS | `.agents/skills.lock:1` mantém somente `frontend-design` e `vercel-react-best-practices`. |
| AC-11 | PASS | `_infra/tests/test_antigravity_setup.py:1` e commits preservam código de produto concorrente. |
| AC-12 | PASS | `.gemini/settings.json:1` confirma Turbo e Always Proceed no projeto com Default global. |
| AC-13 | PASS | `AGENTS.md:59` consolida autonomia local contínua após autorização do escopo. |
| AC-14 | PASS | `AGENTS.md:75` delimita 15 comandos em Ask e 9 comandos estritamente em Deny. |

## RED → GREEN

### Verificador ausente

- **RED**: três testes falharam com código 127 porque
  `scripts/check-antigravity-setup.sh` ainda não existia.
- **GREEN**: quatro testes passaram após a implementação; o caminho real confirmou
  14/14 skills globais.

### Coordenadoras concorrentes

- **RED**: `test_lock_has_no_competing_coordinators` listou nove skills locais não
  aprovadas, incluindo `tdd`, `springboot-patterns` e `jpa-patterns`.
- **GREEN**: cinco testes passaram e o verificador confirmou exatamente
  `frontend-design` e `vercel-react-best-practices`.

### Design e plano concluído

- **RED**: a revisão final detectou um componente documental descrito de forma
  ambígua e o plano ainda estava marcado como aprovado, com critérios abertos.
- **GREEN**: o design passou a apontar somente para os artefatos versionados reais;
  o plano foi marcado como concluído e um sexto teste impede regressão desse estado.

## Gates executados

```text
python3 -m unittest _infra.tests.test_antigravity_setup -v
Ran 6 tests — OK

bash scripts/check-antigravity-setup.sh --all
14 skills obrigatórias — OK
contrato raiz — OK
lock mínimo — OK

python3 .../validate_spec.py .specs/features/configuracao-antigravity-agentes/spec.md
0 erros, 0 avisos

python3 .../validate_tasks.py .specs/features/configuracao-antigravity-agentes/tasks.md
0 erros, 0 avisos
```

## Permissões aplicadas

- Projeto `antigravity`: `AGENT_PERMISSION_PRESET_TURBO`.
- Revisão de artefatos: `ARTIFACT_REVIEW_MODE_TURBO` (`Always Proceed`).
- Global: sem override de Turbo; a UI permanece em `Default`.
- Ask: remoção recursiva, push, PR/merge/release, SSH/SCP, OCI, SQLPlus,
  Flyway, Terraform apply, kubectl apply e Ansible.
- Deny: sudo, reset/clean destrutivos, force-push, exclusão forçada de branch e
  acesso direto por ferramenta a `.git/` ou `~/.ssh`.

## Preservação e limitações

- As nove pastas descartadas foram movidas, não apagadas, para
  `~/.gemini/backups/vistoria-mvp-skills-2026-10-09`.
- A conversa ativa continuou implementando código de produto em paralelo. Seus
  arquivos e commits não foram incluídos como autoria desta feature.
- `bash scripts/check-quality.sh` não foi executado: esta feature não altera código
  de produto, e rodá-lo concorreria com os testes da conversa ativa. Nenhum sucesso
  de backend, frontend, Oracle ou browser é alegado aqui.
- Não houve push, PR, merge, deploy, acesso OCI ou migration de produção por esta
  configuração.
