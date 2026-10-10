# Finalização e Blindagem do MVP Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/finalizacao-mvp-e-blindagem/design.md`  
**Status**: Draft

---

## Test Coverage Matrix

> Gerada a partir da base de código, diretrizes de qualidade do projeto e da especificação funcional. Diretrizes encontradas: `_backend/AGENTS.md`, `_frontend/vitest.config.mts`, `scripts/check-quality.sh`, `.github/workflows/quality.yml`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Backend Security Config | integration | Validação de cabeçalhos CORS com métodos permitidos (DELETE, PATCH) | `_backend/src/test/java/**/security/*Test.java` | `cd _backend && ./mvnw -Dtest=SecurityConfigTest test` |
| Backend Application Service | integration | Validação de cotas de upload (422) e concorrência em PDF sem rollback | `_backend/src/test/java/**/application/*IntegrationTest.java` | `cd _backend && ./mvnw -Dtest=VistoriaServiceIntegrationTest test` |
| Backend Analysis Calculator | unit | 1:1 com os ACs: gravidade ALTA com confiança BAIXA não reprova; limpeza não reprova | `_backend/src/test/java/**/analysis/*Test.java` | `cd _backend && ./mvnw -Dtest=ResultadoAnaliseCalculatorTest test` |
| Frontend API Client | unit | Timeout em 30s, cancelamento via AbortSignal e mapeamento de mensagens | `_frontend/src/lib/*.test.ts` | `cd _frontend && npx vitest run src/lib/api.test.ts` |
| Frontend Screens & Features | unit | Telas de erro com botão voltar/recuperação e conversão de formato de foto | `_frontend/src/features/**/*.test.tsx` | `cd _frontend && npx vitest run src/features/vistoria/` |
| Frontend Global Styles | unit | Verificação de regras de safe area inset no CSS compilado | `_frontend/src/app/*.test.ts` | `cd _frontend && npx vitest run src/app/globals.test.ts` |

---

## Gate Check Commands

> Comandos determinísticos de validação derivados da árvore de compilação e teste do projeto.

| Gate Level | When to Use | Command |
| --- | --- | --- |
| Quick | Após tarefas unitárias isoladas | Backend: `cd _backend && ./mvnw -Dtest=<TestClass> test` · Frontend: `cd _frontend && npx vitest run <test-file>` |
| Full | Após tarefas de integração / fluxo | Backend: `cd _backend && env -u JWT_SECRET ./mvnw -B test` · Frontend: `cd _frontend && npm test` |
| Build | Fim de fase ou conclusão de componentes | Backend: `cd _backend && env -u JWT_SECRET ./mvnw -B verify` · Frontend: `cd _frontend && npm run lint && npx tsc --noEmit && npm test && npm run build` |

---

## Execution Plan

Fases sequenciais ordenadas por criticidade técnica e dependência de arquitetura.

### Phase 1: Segurança e Persistência Backend

Blindagem de endpoints contra CORS restritivo, cotas de abuso e resiliência de concorrência.

```
T1 → T2 → T3
```

### Phase 2: Calibração da Análise de IA

Ajuste do algoritmo de resultado de ambientes para evitar falsos positivos de entrega de chaves.

```
T4
```

### Phase 3: Resiliência e UX Mobile

Timeouts de requisições, tratamento de erros sem telas cegas e adaptação para iPhones.

```
T5 → T6 → T7 → T8
```

---

## Task Breakdown

### Phase 1: Segurança e Persistência Backend

#### T1: Permitir métodos DELETE e PATCH no CORS

**What**: Adicionar DELETE e PATCH na lista de métodos permitidos da configuração de CORS para habilitar chamadas cross-origin de exclusão.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/config/security/SecurityConfig.java`  
**Depends on**: None  
**Reuses**: `CorsConfiguration` em `SecurityConfig.java`  
**Requirement**: SEC-01  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [x] Método DELETE é aceito em requisições CORS preflight OPTIONS sem rejeição.
- [x] Teste de integração confirma cabeçalho `Access-Control-Allow-Methods` contendo DELETE e PATCH.
- [x] Gate check passa: `cd _backend && ./mvnw -Dtest=SecurityConfigTest test`.

**Tests**: integration  
**Gate**: quick  
**Commit**: `fix(security): permita metodos DELETE e PATCH na configuracao CORS`

---

#### T2: Implementar cotas de upload de fotos por ambiente e vistoria

**What**: Validar limite de 30 fotos por ambiente e 120 fotos por vistoria antes de armazenar arquivo ou disparar IA, retornando HTTP 422.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`  
**Depends on**: T1  
**Reuses**: `buscarPorIdEValidarCliente`, `GlobalExceptionHandler`  
**Requirement**: SEC-02  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [x] Upload da 31ª foto em um mesmo ambiente lança QuotaExcedidaException e devolve HTTP 422 com `urn:vistoria:problem:quota-exceeded`.
- [x] Upload da 121ª foto na vistoria global lança QuotaExcedidaException e devolve HTTP 422.
- [x] Gate check passa: `cd _backend && ./mvnw -Dtest=VistoriaServiceIntegrationTest test`.

**Tests**: integration  
**Gate**: full  
**Commit**: `feat(vistoria): limite upload a 30 fotos por ambiente e 120 por vistoria`

---

#### T3: Resiliência contra UnexpectedRollbackException no download concorrente de PDF

**What**: Desacoplar transação externa de gerarRelatorioPdf para que StaleInspectionException recarregue a entidade sem marcar rollback-only.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`  
**Depends on**: T2  
**Reuses**: `salvarComControleConcorrencia`, `relatorioPdfService`  
**Requirement**: DOM-01, DOM-02  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Duas chamadas simultâneas de download de PDF formalizado servem o arquivo com sucesso (HTTP 200) para ambas as requisições.
- [ ] Nenhuma transação JPA é abortada com UnexpectedRollbackException ao tratar conflito otimista.
- [ ] Gate check passa: `cd _backend && env -u JWT_SECRET ./mvnw -B test`.

**Tests**: integration  
**Gate**: full  
**Commit**: `fix(relatorio): torne download de PDF resiliente a concorrencia sem rollback indevido`

---

### Phase 2: Calibração da Análise de IA

#### T4: Calibrar cálculo de resultado de ambiente para baixa confiança e limpeza

**What**: Exigir gravidade ALTA com confiança MEDIA ou ALTA para reprovar ambiente, alocando confiança BAIXA em APROVADO_COM_RESSALVAS e ignorando poeira de obra.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/analysis/ResultadoAnaliseCalculator.java`  
**Depends on**: T3  
**Reuses**: `AnaliseVistoria.AchadoIa`, `ConfiancaAchado`, `TipoDefeito`  
**Requirement**: IA-01, IA-02  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Ambiente com achado ALTA e confiança BAIXA resulta em APROVADO_COM_RESSALVAS.
- [ ] Ambiente contendo exclusivamente LIMPEZA_OBRA resulta em APROVADO.
- [ ] Gate check passa: `cd _backend && ./mvnw -Dtest=ResultadoAnaliseCalculatorTest test`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `fix(analise): nao reprove ambiente por achado de baixa confianca ou poeira de obra`

---

### Phase 3: Resiliência e UX Mobile

#### T5: Timeout configurável e tratamento de cancelamento no apiFetch

**What**: Adicionar AbortSignal com timeout de 30s no apiFetch nativo e converter TimeoutError em mensagem amigável de conexão expirada.  
**Where**: `_frontend/src/lib/api.ts`  
**Depends on**: T4  
**Reuses**: `ApiError`, `resolveEndpoint`  
**Requirement**: UX-01  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Requisições que demoram mais de 30s são abortadas automaticamente.
- [ ] Erro gerado possui mensagem clara orientando o usuário a verificar a rede.
- [ ] Gate check passa: `cd _frontend && npx vitest run src/lib/api.test.ts`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `feat(api): adicione timeout configuravel e cancelamento de requisicao pendurada`

---

#### T6: Recuperação de falha e navegação sem beco sem saída na captura

**What**: Garantir que estados de erro de carregamento e envio exibam cabeçalho com botão Voltar e ação Tentar Novamente funcional.  
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`  
**Depends on**: T5  
**Reuses**: `AppHeader`, `.screen__header`  
**Requirement**: UX-02  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Tela em estado de erro não fica em branco nem sem opção de retorno.
- [ ] Botão de tentar novamente recarrega o estado do ambiente e retoma o fluxo.
- [ ] Gate check passa: `cd _frontend && npx vitest run src/features/vistoria/CapturaScreen.test.tsx`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `fix(captura): exiba botao voltar e opcao de recuperacao em erros de rede`

---

#### T7: Suporte e orientação preventiva para fotos HEIC do iOS

**What**: Detectar formato HEIC na seleção de arquivo e orientar captura direta pela câmera caso o navegador não suporte conversão nativa.  
**Where**: `_frontend/src/features/vistoria/photo-prep.ts`  
**Depends on**: T6  
**Reuses**: `FormatoNaoSuportadoError`, `prepararFoto`  
**Requirement**: UX-03  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Falha ao processar arquivo HEIC lança mensagem específica orientando a tirar a foto pela câmera.
- [ ] Formatos JPEG e PNG continuam convertidos e otimizados normalmente.
- [ ] Gate check passa: `cd _frontend && npx vitest run src/features/vistoria/photo-prep.test.ts`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `fix(foto): aprimore orientacao para fotos HEIC selecionadas da galeria`

---

#### T8: Adaptação de safe-area-inset-bottom no rodapé da aplicação

**What**: Adicionar suporte a safe-area-inset-bottom no padding inferior de .screen__footer para evitar botões cobertos pela barra de navegação no iPhone.  
**Where**: `_frontend/src/app/globals.css`  
**Depends on**: T7  
**Reuses**: Variáveis CSS e classes de container  
**Requirement**: UX-04  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Classe `.screen__footer` inclui `calc(24px + env(safe-area-inset-bottom, 0px))`.
- [ ] Teste unitário valida a declaração de safe-area no CSS compilado.
- [ ] Gate check passa: `cd _frontend && npm run lint && npx tsc --noEmit && npm test && npm run build`.

**Tests**: unit  
**Gate**: build  
**Commit**: `style(layout): adapte rodape da aplicacao para a safe area do iOS`

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3

Phase 1:  T1 → T2 → T3
Phase 2:  T4
Phase 3:  T5 → T6 → T7 → T8
```

---

## Task Granularity Check

| Task | Scope | Status |
| --- | --- | --- |
| T1 | 1 classe de configuração de segurança | ✅ Granular |
| T2 | 1 validação de negócio no serviço | ✅ Granular |
| T3 | 1 controle de transação em método de download | ✅ Granular |
| T4 | 1 cálculo determinístico puro | ✅ Granular |
| T5 | 1 cliente HTTP compartilhado | ✅ Granular |
| T6 | 1 tela de captura com tratamento de erro | ✅ Granular |
| T7 | 1 módulo utilitário de pré-processamento | ✅ Granular |
| T8 | 1 folha de estilos globais | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| --- | --- | --- | --- |
| T1 | None | início da Phase 1 | ✅ Match |
| T2 | T1 | T1 → T2 | ✅ Match |
| T3 | T2 | T2 → T3 | ✅ Match |
| T4 | T3 | início da Phase 2 | ✅ Match |
| T5 | T4 | início da Phase 3 | ✅ Match |
| T6 | T5 | T5 → T6 | ✅ Match |
| T7 | T6 | T6 → T7 | ✅ Match |
| T8 | T7 | T7 → T8 | ✅ Match |

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| --- | --- | --- | --- | --- |
| T1 | Backend Security Config | integration | integration | ✅ OK |
| T2 | Backend Application Service | integration | integration | ✅ OK |
| T3 | Backend Application Service | integration | integration | ✅ OK |
| T4 | Backend Analysis Calculator | unit | unit | ✅ OK |
| T5 | Frontend API Client | unit | unit | ✅ OK |
| T6 | Frontend Screens & Features | unit | unit | ✅ OK |
| T7 | Frontend Screens & Features | unit | unit | ✅ OK |
| T8 | Frontend Global Styles | unit | unit | ✅ OK |
