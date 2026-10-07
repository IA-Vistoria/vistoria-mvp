# Captura guiada personalizada por achado da IA — Tasks

**Design**: `docs/spec/vini/captura-guiada-personalizada/design.md`
**Status**: T1-T4 concluídos — recurso completo, validado automatizado e manualmente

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

### T2: Contrato e função de seleção no frontend ✅

**What**: Tipos TypeScript do novo endpoint (`AchadoAnaliseImagem`,
`ImagemAnaliseResponse`), `buscarAnaliseImagem` em `vistoria-service.ts`,
e a função pura `escolherAchadoGuia` em `guided-hint.ts`.
**Where**: `_frontend/src/features/vistoria/`
**Depends on**: T1
**Status**: Complete

**Done when**:

- [x] `escolherAchadoGuia` cobre: nenhum achado, só achados de baixa
      confiança, um achado relevante, múltiplos achados com gravidades
      diferentes, empate de gravidade (desempate por `indice`), achados
      espalhados por várias imagens de visão geral.
- [x] Tipos refletem exatamente o DTO do backend.
- [x] Gate quick frontend passa: `guided-hint.test.ts`, 6 testes, 0 falhas.

**Tests**: `guided-hint.test.ts` (6 cenários)
**Gate**: quick frontend — verde

**Commit**: incluído no commit de T2+T3 (ver abaixo)

---

### T3: Integrar polling e personalização na `CapturaScreen` ✅

**What**: Após envio da etapa 1, inicia polling curto (`POLL_INTERVAL_MS`
2s, `POLL_TIMEOUT_MS` 20s) das imagens de visão geral enviadas via
`buscarAnaliseImagem`; ao concluir (ou falhar, ou expirar o teto), decide
a mensagem da etapa 2 via `escolherAchadoGuia`; `mountedRef` cancela a
aplicação da mensagem se a tela desmontar antes.
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`
**Depends on**: T2
**Status**: Complete

**Done when**:

- [x] Com achado relevante (via mock), a etapa 2 mostra `mensagemGuiada`
      em vez do texto genérico.
- [x] Sem achado relevante, ou com falha na consulta, a etapa 2 mostra
      exatamente o texto genérico atual.
- [x] `mountedRef` impede atualização de estado após desmontagem.
- [x] Gate full frontend passa.

**Tests**: `CapturaScreen.test.tsx` (3 cenários novos — tela não tinha
nenhum teste antes)
**Gate**: full frontend — verde

**Commit**: `feat(captura): personaliza instrucao de detalhe com achado da ia`

---

### T4: Validação ponta a ponta e documentação ✅

**What**: Gates automatizados completos + smoke test manual real
(backend de verdade, perfil `demo`+`mock`, fluxo HTTP via curl).
**Where**: raiz do repositório
**Depends on**: T3
**Status**: Complete (validação automatizada e manual local; validação
contra o Gemini real — custo real — não foi autorizada nem necessária,
já que o contrato de resposta não mudou, só o texto do prompt)

**Done when**:

- [x] `mvn test` verde em `_backend`: 341 testes, 0 falhas, 0 erros.
- [x] `npm run lint && npm test -- --run && npm run build` verde em
      `_frontend` (1 falha pré-existente em `api.test.ts`, não
      relacionada — confirmada via `git stash` que já falhava antes
      desta feature).
- [x] Smoke test manual real: backend subido (`SPRING_PROFILES_ACTIVE=demo`,
      `APP_IA_PROVIDER=mock`) → registro → criar vistoria → upload de
      foto da visão geral → `GET .../imagens/{id}/analise` devolveu
      `statusAnalise: CONCLUIDA` com achado real (`FISSURA_APARENTE`,
      confiança `MEDIA`, `mensagemGuiada` e `areaMarcada` preenchidos) —
      exatamente o formato que `escolherAchadoGuia` consome.
- [ ] Doc movida pra `docs/architecture/` — adiado: convenção do
      repositório reserva essa pasta pra recursos validados no
      **ambiente real** (VM), não só localmente; mover agora seria
      prematuro. Revisitar depois do deploy.

**Tests**: build completo + smoke manual
**Gate**: full (backend + frontend) — verde

---

## Phase Execution Map

```text
T1 → T2 → T3 → T4
```

Execução estritamente sequencial — sem paralelismo entre tasks, porque
cada uma depende do contrato definido na anterior.
