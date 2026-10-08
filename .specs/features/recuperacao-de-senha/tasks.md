# Preparação de SMTP de produção

**Status**: Completed (preparação local; ativação real pendente)
**Spec**: `spec.md`, QA-21/QA-22; operação do adapter existente, sem envio real.
**Autorização**: usuário delegou escolha SMTP e autorizou implementação local;
OCI Email Delivery é o provider escolhido, ainda sem quota/endpoint atestados.

## Execution Protocol

Usar `tlc-spec-driven` para entregas/commits e TDD para os testes. Não alterar
backend, UI, outbox, migrations ou gates existentes. Não acessar produção.

## Test Coverage Matrix

Diretrizes: contrato AGENTS fornecido pelo usuário, subspec e testes infra existentes.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Deploy env | integration | Preservação, valores literais, permissões, idempotência e habilitação completa | `_infra/tests/test_smtp_deploy.py` | `python3 -m unittest discover -s _infra/tests -p test_smtp_deploy.py` |
| Wiring Ansible/workflow | integration | Configuração renderizada chega ao consumer Compose; ausências preservam configuração | `_infra/tests/test_smtp_deploy.py` | mesmo comando focado |
| Runbook | none | Conferência contra código e fontes oficiais; sem alegação de envio | docs | gate infra completo |

## Gate Check Commands

| Gate Level | When to Use | Command |
| --- | --- | --- |
| Quick | Helper | `python3 -m unittest discover -s _infra/tests -p test_smtp_deploy.py` |
| Full | Wiring | `python3 -m unittest discover -s _infra/tests -p 'test_*.py'` |
| Build | Fechamento | `bash scripts/check-quality.sh` |

## Execution Plan

### Phase 1: Preparar configuração

```text
T1 → T2 → T3 → T4
```

## Task Breakdown

### T1: Gerenciar recuperação no helper

**What**: Atualizar configuração SMTP sem apagar valores manuais nem habilitar conjunto incompleto.
**Where**: `_infra/scripts/update-deploy-env.py`
**Depends on**: None
**Requirement**: QA-21/QA-22, operabilidade do adapter.
**Done when**:
- [x] Recovery vars não vazias atualizam o arquivo; ausentes/vazias preservam manual.
- [x] Habilitação exige host, usuário, senha, remetente, URL pública HTTPS e proxies confiáveis; auth/STARTTLS ficam ativos.
- [x] Falha ocorre antes de substituir o arquivo e não revela valores; escrita é literal, idempotente e 0600.
**Tests**: integration, `_infra/tests/test_smtp_deploy.py`
**Gate**: Quick

### T2: Encaminhar configuração no deploy

**What**: Conectar GitHub vars/secrets e Ansible ao contrato do helper, preservando manual no Ansible.
**Where**: `.github/workflows/deploy.yml` (wiring de um único contrato).
**Depends on**: T1
**Requirement**: QA-21/QA-22.
**Done when**:
- [x] Workflow lê usuário/senha dos secrets e demais parâmetros de vars; campos vazios não apagam manual.
- [x] Ansible omite recovery ausente, preserva recovery privado existente e renderiza configuração explícita com quoting literal.
- [x] Compose real recebe mesmos valores; não muda backend, portas nem mounts.
**Tests**: integration, `_infra/tests/test_smtp_deploy.py`; arquivos associados defaults/template/tasks Ansible.
**Gate**: Full

### T3: Registrar ativação e limites

**What**: Documentar configuração, gates e pendências de ativação real.
**Where**: `docs/architecture/deploy-na-vm.md`
**Depends on**: T2
**Requirement**: QA-21/QA-22 e QA-20 (smoke separado).
**Done when**:
- [x] Runbook registra vars/secrets, remetente operacional, OCI/DNS/quota, proxy e smoke humano pendente.
- [x] Gate próprio passa; fontes não prometem gratuidade nem endpoint literal validado.
**Tests**: revisão documental contra código e fontes oficiais; nenhum teste automatizado novo, conforme matriz Runbook=none.
**Gate**: Build

### T4: Verificar preparação SMTP independentemente

**What**: Revalidar o diff de preparação e matar falhas de preservação/habilitação/literal em scratch isolado.
**Where**: `.specs/features/recuperacao-de-senha/validation.md`
**Depends on**: T3
**Requirement**: QA-21/QA-22 e QA-20.
**Done when**:
- [x] Verificador diferente do autor executa gate infra próprio (53 testes) e rederiva evidência por critério.
- [x] Sensores de apagar SMTP manual com vars ausentes, habilitação incompleta e corrupção de senha literal são mortos; controles passam; checkout autor preservado.
- [x] Report registra ausência de Ansible CLI e de prova real OCI/DNS/credenciais/envio, sem declarar SMTP produtivo pronto.
**Tests**: integration, gate infra e sensores em scratch sem externo.
**Gate**: Full

## Diagram-Definition Cross-Check

T1 sem dependência; T2 depende T1; T3 depende T2; T4 depende T3. Diagrama corresponde.

## Test Co-location Validation

T1/T2 levam testes de integração no mesmo commit. T3 é documental e usa gate build. T4 executa testes/sensores existentes de forma independente.
