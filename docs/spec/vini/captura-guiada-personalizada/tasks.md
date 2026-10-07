# Captura guiada personalizada por achado da IA — Tasks

**Design**: `docs/spec/vini/captura-guiada-personalizada/design.md`
**Status**: T1 concluído (backend); T2-T4 pendentes (frontend)

Este repositório segue o contrato de `AGENTS.md` (backend). As tasks
abaixo seguem o mesmo formato usado em specs anteriores
(`docs/spec/vini/interface-lente-operacional/tasks.md`), sem depender
da skill `tlc-spec-driven` (não habilitada nesta sessão) — execução
manual dos mesmos princípios: unidade lógica por vez, teste antes de
marcar concluído, gate proporcional ao risco.

## Test Coverage Matrix

| Code Layer | Required Test Type | Location Pattern | Run Command |
| --- | --- | --- | --- |
| Domain/service (backend) | unit (JUnit + Mockito) | `_backend/src/test/java/**/*Test.java` | `.\mvnw.cmd test` |
| Controller/contract (backend) | MockMvc | `_backend/src/test/java/**/*ControllerTest.java` | `.\mvnw.cmd test` |
| React stateful + função pura (frontend) | Vitest + Testing Library | `_frontend/src/**/*.test.ts(x)` | `npm test -- --run` |
| Build/lint | build | — | `npm run lint && npm run build` |

## Gate Check Commands

| Gate Level | Quando usar | Comando |
| --- | --- | --- |
| Quick backend | Service/endpoint focado | `.\mvnw.cmd "-Dtest=<Teste>" test` em `_backend` |
| Quick frontend | Função/componente focado | `npm test -- <arquivo>` em `_frontend` |
| Full | Fechamento de fase | `.\mvnw.cmd test` em `_backend`; `npm test -- --run` em `_frontend` |

---

## Execution Plan

```text
T1 → T2 → T3 → T4
```

Sequencial — T2 e T3 dependem do contrato exposto em T1.

---

## Task Breakdown

### T1: Expor o resultado de análise de uma imagem isolada ✅

**What**: Endpoint `GET /api/vistorias/{vistoriaId}/imagens/{imagemId}/analise`
+ `VistoriaService.buscarAnaliseImagem` (leitura pura, sem disparar
análise) + `ImagemAnaliseResponseDto`. Também aprofundado o prompt da
IA real (`OciGenAiIntegrationService`, `PROMPT_VERSION` v1→v2) com
checklist de categorias de vistoria predial e instrução explícita de
prudência (confiança só `ALTA` com evidência inequívoca).
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/{web,application}/`,
`_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/`
**Depends on**: None
**Reuses**: padrão de ownership de `buscarEvidencia`, desserialização
já existente em `ImagemAnaliseService`, `StatusAnaliseImagem`.
**Requirement**: ANALISE-IMG-01
**Status**: Complete

**Done when**:

- [x] Endpoint responde `200` com achados vazios para `PENDENTE`/
      `PROCESSANDO`/`FALHOU`, e achados preenchidos para `CONCLUIDA`.
- [x] Endpoint responde `404` pra imagem de outro cliente ou inexistente
      (403 pra outro cliente, 404 pra par vistoria/imagem incompatível —
      mesmo contrato de `buscarEvidencia`).
- [x] Chamar o endpoint nunca dispara nem espera uma análise (confirmado
      em teste: `verify(imagemAnaliseService, never()).obterResultado/processar`).
- [x] `MockIaIntegrationService` já gerava `mensagemGuiada` e confiança
      de forma determinística — confirmado, sem ajuste necessário.
- [x] Gate full passa: 341 testes, 0 falhas, 0 erros (suíte inteira
      exceto `PostgreSqlMigrationIntegrationTest`, que exige Docker).

**Tests**: unit (`VistoriaServiceTest`, +3 cenários) + MockMvc
(`VistoriaControllerTest`, +4 cenários) + 1 assertion atualizada em
`OciGenAiIntegrationServiceTest` (versão do prompt)
**Gate**: full backend — verde

**Commit**: pendente (aguardando autorização pra commitar)

---

### T2: Contrato e função de seleção no frontend

**What**: Tipos TypeScript do novo endpoint, `buscarAnaliseImagem` em
`vistoria-service.ts`, e a função pura `escolherAchadoGuia` (ver
`design.md`, Decisão 3).
**Where**: `_frontend/src/features/vistoria/`
**Depends on**: T1 (contrato precisa existir)
**Reuses**: padrão de `room-plan.ts` (função pura + teste isolado),
`ApiError`/`apiFetch` já existentes.
**Requirement**: CAPTURA-GUIADA-01

**Done when**:

- [ ] `escolherAchadoGuia` cobre: nenhum achado, só achados de baixa
      confiança, um achado relevante, múltiplos achados com gravidades
      diferentes, empate de gravidade (desempate por `indice`).
- [ ] Tipos refletem exatamente o DTO do backend (sem campos opcionais
      divergentes).
- [ ] Gate quick frontend passa.

**Tests**: unit (`guided-hint.test.ts`)
**Gate**: quick frontend

**Commit**: `feat(vistoria): adiciona selecao de achado guia no frontend`

---

### T3: Integrar polling e personalização na `CapturaScreen`

**What**: Após envio da etapa 1, iniciar polling curto (teto ~20s) dos
`imagemId`s enviados; ao concluir (ou expirar o teto), decidir a
mensagem da etapa 2 via `escolherAchadoGuia`; cancelar o polling se a
tela desmontar antes de concluir.
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`
**Depends on**: T2
**Reuses**: padrão de polling de `AmbientesScreen.tsx`.
**Requirement**: CAPTURA-GUIADA-01

**Done when**:

- [ ] Com achado relevante (via mock), a etapa 2 mostra `mensagemGuiada`
      em vez do texto genérico.
- [ ] Sem achado relevante, com falha, ou com timeout, a etapa 2 mostra
      exatamente o texto genérico atual (sem regressão de comportamento
      pra quem não tem achado).
- [ ] Desmontar a tela ou avançar antes do polling concluir não causa
      atualização de estado após o desmonte (sem warning de efeito não
      limpo, sem mensagem atrasada aplicada).
- [ ] Gate full frontend passa.

**Tests**: unit/component (`CapturaScreen.test.tsx` — novo, hoje essa
tela não tem teste nenhum)
**Gate**: full frontend

**Commit**: `feat(captura): personaliza instrucao de detalhe com achado da ia`

---

### T4: Validação ponta a ponta e documentação

**What**: Rodar os dois gates full (backend + frontend), validar
manualmente contra `MockIaIntegrationService` (profile `demo`/`test`),
e — só com autorização explícita, por ter custo — contra o Gemini real.
Mover este diretório de `docs/spec/vini/` pra `docs/architecture/`
seguindo a convenção do repositório, só depois de validado.
**Where**: raiz do repositório
**Depends on**: T3
**Requirement**: ANALISE-IMG-01, CAPTURA-GUIADA-01

**Done when**:

- [ ] `.\mvnw.cmd test` verde em `_backend`.
- [ ] `npm run lint && npm test -- --run && npm run build` verde em
      `_frontend`.
- [ ] Fluxo manual local (mock): visão geral com achado simulado →
      etapa de detalhe personalizada; visão geral sem achado → etapa
      genérica.
- [ ] Doc movida/criada em `docs/architecture/` registrando o
      comportamento final (as-built), igual às features anteriores.

**Tests**: build completo
**Gate**: full (backend + frontend)

**Commit**: `docs(architecture): documenta captura guiada personalizada`

---

## Phase Execution Map

```text
T1 → T2 → T3 → T4
```

Execução estritamente sequencial — sem paralelismo entre tasks, porque
cada uma depende do contrato definido na anterior.
