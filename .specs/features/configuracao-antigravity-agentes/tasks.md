# Configuração compartilhada do AntiGravity — plano de implementação

> **Para agentes executores:** usar `superpowers:executing-plans` para implementar
> este plano tarefa por tarefa. Não criar subagentes sem autorização explícita.

**Status**: Done — implementado e validado em 2026-10-09.
**Goal**: Tornar o fluxo local do Vistoria MVP autônomo, previsível e seguro, com
`.specs/` como fonte de verdade e uma única coordenadora por tipo de trabalho.
**Architecture**: O repositório versiona o contrato, o lock mínimo e um verificador
somente leitura; as skills coordenadoras permanecem globais. O projeto AntiGravity
usa Turbo com regras explícitas de proteção, sem mudar o preset global.
**Tech Stack**: Markdown, Bash, Python `unittest`, JSON e configurações nativas do
AntiGravity 2.0 no macOS.
**Spec**: `spec.md` e `design.md` neste diretório.

## Global Constraints

- `.specs/` é a fonte de verdade funcional e arquitetural.
- Não alterar código de produto do backend ou frontend.
- Preservar as alterações simultâneas da conversa ativa.
- Não executar push, PR, merge, deploy, OCI ou banco de produção.
- Não alterar o preset global do AntiGravity.
- Não editar `.specs/LESSONS.md` manualmente.
- No macOS, usar `./mvnw` quando Maven for necessário.

## Review Focus

- Instalação completa no caminho padrão: o verificador deve passar sem rede.
- Diretório alternativo incompleto: deve listar todas as skills ausentes e falhar.
- Caminho com espaços: deve ser tratado sem quebra ou expansão insegura.
- Lock restaurado em clone novo: não deve reinstalar coordenadoras concorrentes.
- Turbo no projeto: ações externas e destrutivas devem continuar em Ask ou Deny.

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `AGENTS.md` | Roteamento raiz, precedência, autonomia e gates |
| `scripts/check-antigravity-setup.sh` | Verificação somente leitura das skills globais |
| `_infra/tests/test_antigravity_setup.py` | Casos completo, incompleto e caminho com espaços |
| `skills-lock.json` | Dependências locais mínimas e não concorrentes |
| `.specs/features/configuracao-antigravity-agentes/validation.md` | Evidência final por critério de aceite |
| `.specs/STATE.md` | Decisão arquitetural e handoff resumido |

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
|---|---|---|---|---|
| Verificador de setup | integration | Completo, incompleto e caminho com espaços | `_infra/tests/test_antigravity_setup.py` | `python3 -m unittest _infra.tests.test_antigravity_setup -v` |
| Contrato raiz | static | Precedência, matriz, gates e autonomia | `AGENTS.md` | `bash scripts/check-antigravity-setup.sh --check-contract` |
| Lock de skills | static | Somente skills locais aprovadas; sem TDD concorrente | `skills-lock.json` | `bash scripts/check-antigravity-setup.sh --check-lock` |
| Permissões | inspection | Turbo por projeto, plano contínuo, Ask/Deny de alto risco | configuração AntiGravity | inspeção da UI e JSON do projeto |

## Gate Check Commands

| Gate Level | When to Use | Command |
|---|---|---|
| Quick | Durante T2 e T3 | `python3 -m unittest _infra.tests.test_antigravity_setup -v` |
| Full | Fechamento local | `bash scripts/check-antigravity-setup.sh --all && python3 -m unittest _infra.tests.test_antigravity_setup -v` |
| Build | Integridade documental | `python3 ~/.gemini/config/skills/tlc-spec-driven/scripts/validate_spec.py .specs/features/configuracao-antigravity-agentes/spec.md && python3 ~/.gemini/config/skills/tlc-spec-driven/scripts/validate_tasks.py .specs/features/configuracao-antigravity-agentes/tasks.md && git diff --check` |

## Execution Plan

### Phase 1: Autonomia e contrato

```text
T1 → T2 → T3
```

### Phase 2: Dependências e validação

```text
T3 → T4 → T5
```

## Task Breakdown

### T1: Aplicar autonomia segura no projeto AntiGravity

**What**: Configurar Turbo e revisão contínua somente no projeto `antigravity`,
adicionando regras explícitas de Ask/Deny para operações de alto impacto.
**Where**: configuração local do projeto AntiGravity
`~/.gemini/config/projects/5d7d2acc-925d-41e4-a043-e9d98fde2eac.json`, por meio
da interface nativa.
**Depends on**: None
**Requirement**: RF-08, RF-11; AC-12, AC-13, AC-14.
**Interfaces**:
- **Consumes**: preset global `Default` e engine com precedência
  `Deny > Ask > Allow > preset`.
- **Produces**: preset do projeto `Turbo`, revisão `Always Proceed` e proteções
  explícitas, sem alterar o global.
**Done when**:
- [x] O projeto mostra `Permission Preset: Turbo` e
  `Plan Review Policy: Always Proceed`.
- [x] `sudo`, alterações internas do Git/SSH, reset/clean destrutivos e push forçado
  estão negados.
- [x] remoção recursiva, push, PR/merge, deploy e migrations externas exigem revisão.
- [x] o preset global continua `Default` e a conversa ativa não é reiniciada.
**Tests**: inspeção da UI e dos campos não sensíveis do JSON após salvar; comparação
com o global antes/depois.
**Gate**: Quick — evidência de configuração, sem executar ações perigosas.

### T2: Criar o contrato raiz dos agentes

**What**: Criar um roteador raiz conciso para precedência, skills, autonomia, gates
e limites externos.
**Where**: `AGENTS.md`.
**Depends on**: T1
**Requirement**: RF-01 a RF-08, RF-11; AC-01 a AC-07, AC-11, AC-13, AC-14.
**Interfaces**:
- **Consumes**: `.specs/STATE.md`, contrato `_backend/AGENTS.md`, aviso gerado
  `_frontend/AGENTS.md` e scripts de qualidade existentes.
- **Produces**: matriz de ativação e autorização contínua local consumidas por novas
  conversas do AntiGravity.
**Done when**:
- [x] `AGENTS.md` contém precedência, matriz de ativação, gates, autonomia contínua,
  limites externos e referências aos contratos específicos.
- [x] O documento nomeia as skills obrigatórias sem caminhos absolutos de máquina.
- [x] Operações locais autorizadas não introduzem novas aprovações de etapa.
- [x] Ações remotas, destrutivas e de produção continuam fora da autorização local.
**Tests**: revisão estática inicial; teste automatizado
`test_contract_contains_required_sections` será adicionado em T3.
**Gate**: Quick.

### T3: Criar o verificador testável de setup

**What**: Criar um verificador somente leitura com testes para ambientes completo,
incompleto e com espaços no caminho.
**Where**: `scripts/check-antigravity-setup.sh`.
**Depends on**: T2
**Requirement**: RF-05, RF-09; AC-05, AC-08, AC-09.
**Interfaces**:
- **Consumes**: variável opcional `ANTIGRAVITY_SKILLS_DIR`; padrão
  `${HOME}/.gemini/config/skills`.
- **Produces**: CLI `bash scripts/check-antigravity-setup.sh
  [--skills|--check-contract|--check-lock|--all]`, código zero em sucesso e código
  diferente de zero com diagnóstico acionável em falha.
**Done when**:
- [x] O teste incompleto falha primeiro, lista todas as skills ausentes e não altera
  o diretório de fixture.
- [x] O teste completo passa e o teste com espaços no caminho também passa.
- [x] Teste estático valida as seções obrigatórias do contrato raiz.
- [x] O verificador real confirma a instalação atual sem imprimir segredos.
**Tests**: `_infra/tests/test_antigravity_setup.py` com
`test_complete_setup_passes`, `test_incomplete_setup_lists_every_missing_skill`,
`test_skills_path_with_spaces` e `test_contract_contains_required_sections`.
O fechamento também executa `test_completed_plan_matches_versioned_design`.
**Gate**: Quick e Full.

### T4: Reduzir o conjunto local de skills

**What**: Manter no lock somente `frontend-design` e
`vercel-react-best-practices`, retirando coordenadoras concorrentes, skills fora da
stack e integrações externas não usadas.
**Where**: `skills-lock.json` e pastas ignoradas em `.agents/skills/`.
**Depends on**: T3
**Requirement**: RF-04, RF-10; AC-04, AC-10, AC-11.
**Interfaces**:
- **Consumes**: hashes e fontes atuais das duas skills oficiais de frontend.
- **Produces**: lock versão 1 com exatamente duas entradas; backup recuperável das
  pastas locais descartadas fora do workspace.
**Done when**:
- [x] O lock mantém apenas as duas entradas aprovadas, sem alterar fonte ou hash.
- [x] O verificador recusa `tdd`, `springboot-patterns`, `jpa-patterns` e outras
  coordenadoras descartadas no lock.
- [x] Depois de a conversa ativa terminar, pastas locais descartadas são movidas para
  backup recuperável; se ela ainda estiver ativa, a pendência fica registrada e não
  se move conteúdo em uso.
- [x] Nenhum código de produto é alterado por esta tarefa.
**Tests**: adicionar `test_lock_has_no_competing_coordinators`; auditoria JSON e
`git diff --name-only` limitado aos arquivos da feature/configuração.
**Gate**: Full.

### T5: Validar e registrar a decisão

**What**: Executar os gates, mapear os 14 ACs para evidências e registrar a decisão
arquitetural e qualquer limitação remanescente.
**Where**: `.specs/features/configuracao-antigravity-agentes/validation.md` e
`.specs/STATE.md`.
**Depends on**: T4
**Requirement**: todos os RFs e ACs.
**Interfaces**:
- **Consumes**: saídas dos gates T1–T3 e diff final.
- **Produces**: `validation.md` com PASS/FAIL por AC e AD nova em `STATE.md`.
**Done when**:
- [x] Validadores TLC terminam sem erro ou aviso.
- [x] Testes do verificador e checagens reais terminam com código zero.
- [x] O diff da feature não contém código de produto; mudanças simultâneas são
  identificadas como alheias e preservadas.
- [x] Não se declara o gate completo do produto executado, pois a feature não altera
  produto; essa limitação fica explícita.
- [x] O status final só é PASS se AC-01 a AC-14 possuírem evidência.
**Tests**: Build e revisão de evidência por critério.
**Gate**: Full e Build.

## Diagram-Definition Cross-Check

T1 não depende de outra tarefa; T2 depende de T1; T3 depende de T2; T4 depende de
T3; T5 depende de T4. O diagrama e os campos `Depends on` correspondem e não há
dependência futura.

## Test Co-location Validation

T2 cria o contrato e T3 adiciona os testes estáticos junto do verificador. T4
reutiliza os testes do lock antes da redução. T1 é configuração externa testada por
inspeção, e T5 registra apenas evidências produzidas pelos gates anteriores.
