# Validação — configuração compartilhada do AntiGravity e dos agentes

**Status**: PASS
**Data**: 2026-10-09
**Escopo validado**: configuração de agentes e permissões; nenhum gate de produto é
reivindicado por esta validação.

## Evidência por critério de aceite

| AC | Resultado | Evidência |
|---|---|---|
| AC-01 | PASS | `AGENTS.md` contém `.specs/` como fonte de verdade e a precedência completa. |
| AC-02 | PASS | O contrato registra brainstorming, TLC, spec, design, tasks, execução e validation. |
| AC-03 | PASS | A matriz encaminha falha para `systematic-debugging`, TDD e verificação final. |
| AC-04 | PASS | Há uma coordenadora por backend/frontend; complementos têm responsabilidade distinta. |
| AC-05 | PASS | `verification-before-completion` e `scripts/check-quality.sh` estão no contrato. |
| AC-06 | PASS | O contrato proíbe reescrita de migration, separa H2/Oracle e protege produção. |
| AC-07 | PASS | Paralelização exige autorização explícita e integração posterior. |
| AC-08 | PASS | `test_incomplete_setup_lists_every_missing_skill` falha de forma acionável e não modifica fixture. |
| AC-09 | PASS | `bash scripts/check-antigravity-setup.sh --all` confirmou as 14 skills globais. |
| AC-10 | PASS | Lock e workspace mantêm somente as duas skills locais oficiais de frontend. |
| AC-11 | PASS | Commits da feature alteram apenas contrato, verificador, testes, lock e `.specs/`; mudanças de produto simultâneas foram preservadas. |
| AC-12 | PASS | UI e JSON confirmam Turbo/Always Proceed no projeto e Default global. |
| AC-13 | PASS | A conversa ativa saiu da aprovação pendente e prosseguiu; o contrato concede continuidade local. |
| AC-14 | PASS | Projeto possui 15 regras Ask e 9 Deny; UI reconheceu 22 comandos e 3 regras de arquivo no total. |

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
