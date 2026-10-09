# Correções pós-revisão Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Nesta sessão a skill não está instalada; a fonte oficial (pacote `@tech-leads-club/skills-catalog` 0.17.8, skill v3.3.0) foi lida por inteiro antes de executar, como manda o protocolo do projeto em `conformidade-aplicacao/tasks.md`.

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/correcoes-pos-revisao/design.md`
**Status**: In Progress

---

## Test Coverage Matrix

> Gerada do código, das diretrizes e da spec - confirmar antes do Execute. Diretrizes encontradas: `_backend/AGENTS.md` §12 (testes por camada), `_frontend/vitest.config.mts`, `_frontend/playwright.config.ts`, `scripts/check-quality.sh`, `scripts/check-browser.sh`, `.github/workflows/quality.yml`. Amostras: `VistoriaServiceTest`, `FormalizacaoRelatorioIntegrationTest`, `DownloadRelatorioIntegrationTest`, `RegisterIntegrationTest`, `UsuarioRepositoryTest`, `RelatorioPdfServiceTest`, `VerificacaoScreen.test.tsx`, `CapturaScreen.test.tsx`, `ReportsScreen.test.tsx`, `e2e/v1-authenticated-layout.spec.ts`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Backend application service | unit | Todos os ramos; 1:1 com os ACs; edge cases listados | `_backend/src/test/java/**/application/*Test.java` | `cd _backend && ./mvnw -Dtest=<Classe> test` |
| Backend web (endpoint) | integration (MockMvc + contexto) | Caminho feliz + erro + autorização de cada rota tocada | `_backend/src/test/java/**/web/*IntegrationTest.java` | `cd _backend && ./mvnw -Dtest=<Classe> test` |
| Backend repository | integration (`@DataJpaTest`, H2 MODE=Oracle) | Consultas novas, incluindo variação de maiúsculas | `_backend/src/test/java/**/persistence/*Test.java` | `cd _backend && ./mvnw -Dtest=<Classe> test` |
| Backend report renderer | unit | Cada regra de conteúdo nova | `_backend/src/test/java/**/report/*Test.java` | `cd _backend && ./mvnw -Dtest=RelatorioPdfServiceTest test` |
| Frontend componente e função | unit (Vitest + Testing Library) | 1:1 com os ACs da tela; estados de erro mantidos | `_frontend/src/**/*.test.ts(x)` | `cd _frontend && npx vitest run <arquivo>` |
| Frontend fluxo no navegador | e2e (Playwright com API simulada) | Medidas de viewport e contagem de requisições exigidas pela spec | `_frontend/e2e/*.spec.ts` | `cd _frontend && npx playwright test <spec>` |
| DTO record | none | build gate (coberto pelos testes de integração das rotas) | - | build gate only |

Ambiente desta sessão: `./mvnw` não baixa a distribuição pelo proxy; os mesmos goals rodam com o `mvn` instalado. O front roda com Node 24 (versão do CI). Os E2E com API simulada rodam contra `next start` local com o Chromium pré-instalado.

## Gate Check Commands

> Gerados do código - confirmar antes do Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | Backend: `cd _backend && ./mvnw -Dtest=<Classe> test` · Front: `cd _frontend && npx vitest run <arquivo>` |
| Full | Tarefas com integração ou e2e | Backend: `cd _backend && ./mvnw test` · Front: `cd _frontend && npm test` + `npx playwright test <spec>` |
| Build | Fim de cada fase | `cd _backend && ./mvnw verify` · `cd _frontend && npm run lint && npx next typegen && npx tsc --noEmit && npm test && npm run build` |

---

## Execution Plan

Fases em sequência; dentro da fase, tarefas em ordem.

### Phase 1: Backend do relatório

```
T1 → T2 → T3
```

### Phase 2: Backend do e-mail

```
T4 → T5 → T6 → T7 → T8
```

### Phase 3: Front da verificação

```
T9 → T10 → T11 → T12
```

### Phase 4: Front da captura, relatórios e aviso

```
T13 → T14 → T15 → T16
```

---

## Task Breakdown

### Phase 1: Backend do relatório

#### T1: Exigir manifestação em todos os apontamentos ao formalizar

**What**: `concluirRelatorio` lança `IncompleteReviewException` quando algum par (imagem, índice) da análise não tem `RevisaoAchado`; helper `reviewAll` nos testes que formalizam.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`
**Depends on**: None
**Reuses**: `PreLaudoParser.parse`, `RevisaoAchadoStore.read`, `RevisaoAchado.matches`, `IncompleteReviewException`
**Requirement**: FORM-01, FORM-02, FORM-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Unit: pendência → `IncompleteReviewException` sem `saveAndFlush`; tudo respondido → RELATORIO_DISPONIVEL; sem apontamentos → RELATORIO_DISPONIVEL. O teste "legacy sem manifestação" foi substituído (autorizado).
- [x] Integração: POST com pendência → 409 `INCOMPLETE_REVIEW`, status, versão e data de conclusão inalterados; após responder → 200.
- [x] Testes que formalizam passam a chamar `reviewAll` no arranjo, sem mudar asserções.
- [x] Gate full do backend verde; contagem de testes não diminui.

**Tests**: integration
**Gate**: full
**Commit**: `fix(relatorio): exija resposta em todos os apontamentos ao formalizar`

---

#### T2: Recusar PDF fora de RELATORIO_DISPONIVEL

**What**: Guarda de status em `gerarRelatorioPdf` com a nova `RelatorioNaoFormalizadoException` (409 `report-not-formalized` no `GlobalExceptionHandler`).
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`
**Depends on**: T1
**Reuses**: padrão dos handlers 409 e `ProblemTypes`
**Requirement**: PDF-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: todo estado diferente de RELATORIO_DISPONIVEL → 409 `application/problem+json` (substitui `clientePodeObterDocumentoNosEstadosPermitidosAtuais`, autorizado).
- [x] Integração: formalizado → 200 PDF; outro usuário → 403, inexistente → 404, sem JWT → 401.
- [x] Testes de download respondem e formalizam no arranjo.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(relatorio): recuse PDF de vistoria não formalizada`

---

#### T3: Rótulo de status e ambiente sem análise suficiente no PDF

**What**: `rotuloStatus` amigável e mensagem "As fotos deste ambiente não permitiram análise" quando todas as fotos analisadas do ambiente são insuficientes.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfService.java`
**Depends on**: T2
**Reuses**: `cardSimples`, `AnaliseVistoria.QualidadeImagem`
**Requirement**: PDF-02, PDF-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Unit: PDF de vistoria formalizada contém "Relatório formalizado" e não contém "RELATORIO_DISPONIVEL".
- [x] Unit: ambiente com fotos INSUFICIENTE (v2) e `utilizavel=false` (v1) → mensagem nova, sem "Sem apontamentos nesta área"; ambiente com foto suficiente sem achado mantém o texto atual.
- [x] Asserção do status cru em `DownloadRelatorioIntegrationTest` trocada pelo rótulo (autorizado).
- [x] Gate full do backend verde.

**Tests**: unit
**Gate**: full
**Commit**: `fix(relatorio): mostre status legível e ambiente sem análise no PDF`

---

### Phase 2: Backend do e-mail

#### T4: Busca de usuário por e-mail equivalente

**What**: `BuscaUsuarioPorEmail` (exata primeiro, depois equivalente único, `normalizar`) e `findByEmailIgnoreCase` no repository.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/BuscaUsuarioPorEmail.java`
**Depends on**: None
**Reuses**: `UsuarioRepository.findByEmail`
**Requirement**: EMAIL-03, EMAIL-06

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Unit: exata vence; equivalente único encontrado; dois equivalentes sem exata → vazio; espaços nas pontas ignorados; `normalizar(" Fulano@Gmail.COM ")` = `fulano@gmail.com`.
- [x] Repository: `findByEmailIgnoreCase` encontra "Fulano@Gmail.com" por "fulano@gmail.com".
- [x] Gate quick verde.

**Tests**: unit
**Gate**: quick
**Commit**: `feat(usuario): busque conta por e-mail sem diferenciar maiúsculas`

---

#### T5: Cadastro grava e-mail normalizado e recusa equivalente

**What**: `register` grava o e-mail normalizado e responde 409 para equivalente; records de cadastro, login e recuperação aplicam `strip()` no e-mail.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`
**Depends on**: T4
**Reuses**: `UsuarioConflictException`, handler 409 existente
**Requirement**: EMAIL-01, EMAIL-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: cadastro com " Fulano@Gmail.com " grava `fulano@gmail.com` e devolve 201.
- [x] Integração: cadastro de "FULANO@gmail.com" depois de "fulano@gmail.com" → 409, sem segunda conta.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(usuario): normalize o e-mail no cadastro`

---

#### T6: Login sem diferenciar maiúsculas

**What**: `login` usa `BuscaUsuarioPorEmail.buscar`.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`
**Depends on**: T5
**Reuses**: `BuscaUsuarioPorEmail`
**Requirement**: EMAIL-03, EMAIL-06

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: conta antiga "Fulano@Gmail.com" entra com "fulano@gmail.com" e o JWT funciona em rota protegida.
- [x] Integração: duas contas antigas "A@x.com" e "a@X.com": login com "a@x.com" (sem exata) → 401; login com "A@x.com" → conta exata.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(usuario): aceite login com e-mail em qualquer caixa`

---

#### T7: Login Google detecta conta LOCAL equivalente

**What**: `loginComGoogle` usa exata, depois equivalentes: qualquer LOCAL → 409; um GOOGLE → reaproveita; nenhum → cria com e-mail normalizado.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`
**Depends on**: T6
**Reuses**: `BuscaUsuarioPorEmail`, `GoogleTokenVerifier`
**Requirement**: EMAIL-05

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: Google com "fulano@gmail.com" e conta LOCAL "Fulano@Gmail.com" → 409, sem conta nova.
- [x] Integração: conta GOOGLE criada é reaproveitada no segundo login mesmo com o e-mail em outra caixa.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(usuario): detecte conta local equivalente no login Google`

---

### Phase 3: Front da verificação

```
T9 → T10 → T11 → T12
```

### Phase 4: Front da captura, relatórios e aviso

```
T13 → T14 → T15 → T16
```

---

## Task Breakdown

### Phase 1: Backend do relatório

#### T1: Exigir manifestação em todos os apontamentos ao formalizar

**What**: `concluirRelatorio` lança `IncompleteReviewException` quando algum par (imagem, índice) da análise não tem `RevisaoAchado`; helper `reviewAll` nos testes que formalizam.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`
**Depends on**: None
**Reuses**: `PreLaudoParser.parse`, `RevisaoAchadoStore.read`, `RevisaoAchado.matches`, `IncompleteReviewException`
**Requirement**: FORM-01, FORM-02, FORM-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Unit: pendência → `IncompleteReviewException` sem `saveAndFlush`; tudo respondido → RELATORIO_DISPONIVEL; sem apontamentos → RELATORIO_DISPONIVEL. O teste "legacy sem manifestação" foi substituído (autorizado).
- [x] Integração: POST com pendência → 409 `INCOMPLETE_REVIEW`, status, versão e data de conclusão inalterados; após responder → 200.
- [x] Testes que formalizam passam a chamar `reviewAll` no arranjo, sem mudar asserções.
- [x] Gate full do backend verde; contagem de testes não diminui.

**Tests**: integration
**Gate**: full
**Commit**: `fix(relatorio): exija resposta em todos os apontamentos ao formalizar`

---

#### T2: Recusar PDF fora de RELATORIO_DISPONIVEL

**What**: Guarda de status em `gerarRelatorioPdf` com a nova `RelatorioNaoFormalizadoException` (409 `report-not-formalized` no `GlobalExceptionHandler`).
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`
**Depends on**: T1
**Reuses**: padrão dos handlers 409 e `ProblemTypes`
**Requirement**: PDF-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: todo estado diferente de RELATORIO_DISPONIVEL → 409 `application/problem+json` (substitui `clientePodeObterDocumentoNosEstadosPermitidosAtuais`, autorizado).
- [x] Integração: formalizado → 200 PDF; outro usuário → 403, inexistente → 404, sem JWT → 401.
- [x] Testes de download respondem e formalizam no arranjo.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(relatorio): recuse PDF de vistoria não formalizada`

---

#### T3: Rótulo de status e ambiente sem análise suficiente no PDF

**What**: `rotuloStatus` amigável e mensagem "As fotos deste ambiente não permitiram análise" quando todas as fotos analisadas do ambiente são insuficientes.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfService.java`
**Depends on**: T2
**Reuses**: `cardSimples`, `AnaliseVistoria.QualidadeImagem`
**Requirement**: PDF-02, PDF-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Unit: PDF de vistoria formalizada contém "Relatório formalizado" e não contém "RELATORIO_DISPONIVEL".
- [x] Unit: ambiente com fotos INSUFICIENTE (v2) e `utilizavel=false` (v1) → mensagem nova, sem "Sem apontamentos nesta área"; ambiente com foto suficiente sem achado mantém o texto atual.
- [x] Asserção do status cru em `DownloadRelatorioIntegrationTest` trocada pelo rótulo (autorizado).
- [x] Gate full do backend verde.

**Tests**: unit
**Gate**: full
**Commit**: `fix(relatorio): mostre status legível e ambiente sem análise no PDF`

---

### Phase 2: Backend do e-mail

#### T4: Busca de usuário por e-mail equivalente

**What**: `BuscaUsuarioPorEmail` (exata primeiro, depois equivalente único, `normalizar`) e `findByEmailIgnoreCase` no repository.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/BuscaUsuarioPorEmail.java`
**Depends on**: None
**Reuses**: `UsuarioRepository.findByEmail`
**Requirement**: EMAIL-03, EMAIL-06

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Unit: exata vence; equivalente único encontrado; dois equivalentes sem exata → vazio; espaços nas pontas ignorados; `normalizar(" Fulano@Gmail.COM ")` = `fulano@gmail.com`.
- [x] Repository: `findByEmailIgnoreCase` encontra "Fulano@Gmail.com" por "fulano@gmail.com".
- [x] Gate quick verde.

**Tests**: unit
**Gate**: quick
**Commit**: `feat(usuario): busque conta por e-mail sem diferenciar maiúsculas`

---

#### T5: Cadastro grava e-mail normalizado e recusa equivalente

**What**: `register` grava o e-mail normalizado e responde 409 para equivalente; records de cadastro, login e recuperação aplicam `strip()` no e-mail.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`
**Depends on**: T4
**Reuses**: `UsuarioConflictException`, handler 409 existente
**Requirement**: EMAIL-01, EMAIL-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: cadastro com " Fulano@Gmail.com " grava `fulano@gmail.com` e devolve 201.
- [x] Integração: cadastro de "FULANO@gmail.com" depois de "fulano@gmail.com" → 409, sem segunda conta.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(usuario): normalize o e-mail no cadastro`

---

#### T6: Login sem diferenciar maiúsculas

**What**: `login` usa `BuscaUsuarioPorEmail.buscar`.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`
**Depends on**: T5
**Reuses**: `BuscaUsuarioPorEmail`
**Requirement**: EMAIL-03, EMAIL-06

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: conta antiga "Fulano@Gmail.com" entra com "fulano@gmail.com" e o JWT funciona em rota protegida.
- [x] Integração: duas contas antigas "A@x.com" e "a@X.com": login com "a@x.com" (sem exata) → 401; login com "A@x.com" → conta exata.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(usuario): aceite login com e-mail em qualquer caixa`

---

#### T7: Login Google detecta conta LOCAL equivalente

**What**: `loginComGoogle` usa exata, depois equivalentes: qualquer LOCAL → 409; um GOOGLE → reaproveita; nenhum → cria com e-mail normalizado.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`
**Depends on**: T6
**Reuses**: `BuscaUsuarioPorEmail`, `GoogleTokenVerifier`
**Requirement**: EMAIL-05

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Integração: Google com "fulano@gmail.com" e conta LOCAL "Fulano@Gmail.com" → 409, sem conta nova.
- [x] Integração: conta GOOGLE criada é reaproveitada no segundo login mesmo com o e-mail em outra caixa.
- [x] Gate full do backend verde.

**Tests**: integration
**Gate**: full
**Commit**: `fix(usuario): detecte conta local equivalente no login Google`

---

#### T8: Recuperação de senha encontra conta equivalente

**What**: `PasswordRecoveryDelivery` usa `BuscaUsuarioPorEmail.buscar`; `PasswordRecoveryService` entrega o e-mail só com trim e mantém o minúsculo como chave do limite.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/usuario/application/PasswordRecoveryDelivery.java`
**Depends on**: T7
**Reuses**: `BuscaUsuarioPorEmail`
**Requirement**: EMAIL-04, EMAIL-06

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Integração: conta "Fulano@Gmail.com" recebe o link pedido por "fulano@gmail.com" e o reset funciona.
- [ ] Integração: com duas contas antigas equivalentes e nenhuma exata, nenhum link é gerado e a resposta segue 202.
- [ ] Gate full do backend verde (inclui `PasswordRecoveryAcceptanceTest`).

**Tests**: integration
**Gate**: full
**Commit**: `fix(usuario): recupere senha de conta com e-mail em outra caixa`

---

### Phase 3: Front da verificação

#### T9: Opções por categoria normalizada e novos textos

**What**: Extrair `normalizarTipo` e `opcoesParaAchado` para `verification-options.ts` com grupos ampliados e os textos aprovados; atualizar asserções de texto antigas (autorizado).
**Where**: `_frontend/src/features/vistoria/verification-options.ts`
**Depends on**: None
**Reuses**: tipos `AchadoIa`, `DecisaoRevisao`
**Requirement**: VER-03, VER-04, VER-05, VER-08, VER-09

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Unit: "Rachadura" e "Trinca" → opções de fissura na ordem aprovada; "Infiltração", "mancha de umidade" e "bolor" → umidade; "Pintura descascada" → padrão com "Confirmo".
- [x] `VerificacaoScreen.test.tsx` e regex de `e2e/relatorio.spec.ts` usam os textos aprovados.
- [x] Gate quick verde.

**Tests**: unit
**Gate**: quick
**Commit**: `fix(verificacao): reconheça a categoria do achado sem acento ou sinônimo`

---

#### T10: Bolha da pessoa sem texto duplicado

**What**: `enviarDecisao` recebe a opção e o texto digitado; a bolha mostra só o rótulo quando o contexto é pré-definido.
**Where**: `_frontend/src/features/vistoria/VerificacaoScreen.tsx`
**Depends on**: T9
**Reuses**: `GuidedOption`
**Requirement**: VER-10

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Unit: opção pré-definida → bolha igual ao rótulo e `contexto` enviado igual ao pré-definido; texto livre → bolha "rótulo: texto".
- [ ] Gate quick verde.

**Tests**: unit
**Gate**: quick
**Commit**: `fix(verificacao): mostre só o rótulo da resposta escolhida`

---

#### T11: Opções visíveis após carregar a foto

**What**: Componente `FotoApontamento` reserva 200 px até o `onLoad` e rola a conversa ao carregar.
**Where**: `_frontend/src/features/vistoria/VerificacaoScreen.tsx`
**Depends on**: T10
**Reuses**: padrão `manterUltimaOrientacaoVisivel` da captura
**Requirement**: VER-01, VER-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Unit: antes do `load` o contêiner da foto tem `min-height: 200px`; o evento `load` ajusta `scrollTop` do chat para `scrollHeight`.
- [ ] E2E (`e2e/verificacao-visibilidade.spec.ts`, 390×844, foto atrasada 1 s): após responder o item 1, o primeiro botão do item 2 fica dentro da área visível do chat.
- [ ] Gate full do front verde.

**Tests**: e2e
**Gate**: full
**Commit**: `fix(verificacao): mantenha as opções visíveis após carregar a foto`

---

#### T12: Foto baixada uma vez e memória liberada na verificação

**What**: Cache de URL por `imagemId` em `loadPhoto` e revogação de todas as URLs ao desmontar.
**Where**: `_frontend/src/features/vistoria/VerificacaoScreen.tsx`
**Depends on**: T11
**Reuses**: `buscarEvidenciaUrl`
**Requirement**: VER-06, VER-07

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Unit: dois apontamentos da mesma imagem → `buscarEvidenciaUrl` chamado uma vez; desmontar → `URL.revokeObjectURL` chamado para cada URL criada.
- [ ] Gate quick verde.

**Tests**: unit
**Gate**: quick
**Commit**: `perf(verificacao): baixe cada foto uma vez e libere a memória`

---

### Phase 4: Front da captura, relatórios e aviso

#### T13: Miniaturas sem download repetido e com arquivo local

**What**: Cache de miniaturas por id, URL do arquivo local para a foto confirmada e revogação ao sair da tela.
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`
**Depends on**: None
**Reuses**: `buscarEvidenciaUrl`, `enviarImagem`
**Requirement**: CAP-01, CAP-02, CAP-04

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Unit: abrir com 3 fotos e enviar 1 → `buscarEvidenciaUrl` chamado 3 vezes no total e nenhuma vez para o id novo; `URL.createObjectURL` chamado com o arquivo; desmontar revoga as URLs.
- [ ] E2E (`e2e/captura-downloads.spec.ts`): abrir com 3 e enviar 3 → exatamente 3 downloads de `/conteudo`.
- [ ] Gate full do front verde.

**Tests**: e2e
**Gate**: full
**Commit**: `perf(captura): não baixe de novo as fotos já exibidas`

---

#### T14: Consulta de análise não se repete após estado terminal

**What**: Conjunto de ids terminais que o efeito de consulta pula, inclusive após novos envios.
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`
**Depends on**: T13
**Reuses**: efeito de polling existente
**Requirement**: CAP-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Unit: análise CONCLUIDA de uma foto não é consultada de novo após o envio de outra foto.
- [ ] E2E (`e2e/captura-downloads.spec.ts`): abrir com 3 concluídas e enviar 3 → 3 consultas iniciais + 1 por foto nova.
- [ ] Gate full do front verde.

**Tests**: e2e
**Gate**: full
**Commit**: `perf(captura): pare de consultar análises já concluídas`

---

#### T15: Relatórios só formalizados e paginados

**What**: `ReportsScreen` pede `status=RELATORIO_DISPONIVEL`, 20 por página, com "Carregar mais".
**Where**: `_frontend/src/features/reports/ReportsScreen.tsx`
**Depends on**: T14
**Reuses**: `listarMinhasVistorias`
**Requirement**: REL-01, REL-02, REL-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Unit: primeira chamada com `{ status: "RELATORIO_DISPONIVEL", page: 0, size: 20 }`; botão só quando há próxima página; tocar acrescenta a página 1 sem repetir ids.
- [ ] Gate quick verde.

**Tests**: unit
**Gate**: quick
**Commit**: `fix(relatorios): liste todos os relatórios formalizados`

---

#### T16: Aviso de câmera preciso

**What**: Texto aprovado no `CameraPermissionSheet`.
**Where**: `_frontend/src/features/vistoria/CameraPermissionSheet.tsx`
**Depends on**: T15
**Reuses**: componente existente
**Requirement**: PRIV-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [ ] Unit: o aviso exibe exatamente o texto aprovado e não contém "ficam só".
- [ ] Gate build final verde (backend e front).

**Tests**: unit
**Gate**: build
**Commit**: `fix(captura): explique que as fotos passam por análise de IA`

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4

Phase 1:  T1 → T2 → T3
Phase 2:  T4 → T5 → T6 → T7 → T8
Phase 3:  T9 → T10 → T11 → T12
Phase 4:  T13 → T14 → T15 → T16
```

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1 | 1 método de caso de uso | ✅ Granular |
| T2 | 1 guarda + 1 exceção/handler | ⚠️ Coeso (mesmo contrato de erro) |
| T3 | 2 regras no mesmo renderizador | ⚠️ Coeso (mesmo arquivo) |
| T4 | 1 serviço + 1 consulta derivada | ⚠️ Coeso (a consulta só existe para o serviço) |
| T5–T8 | 1 fluxo cada | ✅ Granular |
| T9 | 1 módulo de funções | ✅ Granular |
| T10–T12 | 1 comportamento cada | ✅ Granular |
| T13–T16 | 1 comportamento cada | ✅ Granular |

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | início da fase 1 | ✅ |
| T2 | T1 | T1 → T2 | ✅ |
| T3 | T2 | T2 → T3 | ✅ |
| T4 | None | início da fase 2 | ✅ |
| T5 | T4 | T4 → T5 | ✅ |
| T6 | T5 | T5 → T6 | ✅ |
| T7 | T6 | T6 → T7 | ✅ |
| T8 | T7 | T7 → T8 | ✅ |
| T9 | None | início da fase 3 | ✅ |
| T10 | T9 | T9 → T10 | ✅ |
| T11 | T10 | T10 → T11 | ✅ |
| T12 | T11 | T11 → T12 | ✅ |
| T13 | None | início da fase 4 | ✅ |
| T14 | T13 | T13 → T14 | ✅ |
| T15 | T14 | T14 → T15 | ✅ |
| T16 | T15 | T15 → T16 | ✅ |

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | application service + endpoint | unit + integration | integration (com unit) | ✅ OK |
| T2 | application service + endpoint | integration | integration | ✅ OK |
| T3 | report renderer | unit | unit (com ajuste de integração) | ✅ OK |
| T4 | application service + repository | unit + integration | unit (com teste de repository) | ✅ OK |
| T5 | application service + endpoint + DTO | integration | integration | ✅ OK |
| T6 | application service + endpoint | integration | integration | ✅ OK |
| T7 | application service + endpoint | integration | integration | ✅ OK |
| T8 | application service + endpoint | integration | integration | ✅ OK |
| T9 | front função | unit | unit | ✅ OK |
| T10 | front componente | unit | unit | ✅ OK |
| T11 | front componente + fluxo | unit + e2e | e2e (com unit) | ✅ OK |
| T12 | front componente | unit | unit | ✅ OK |
| T13 | front componente + fluxo | unit + e2e | e2e (com unit) | ✅ OK |
| T14 | front componente + fluxo | unit + e2e | e2e (com unit) | ✅ OK |
| T15 | front componente | unit | unit | ✅ OK |
| T16 | front componente | unit | unit | ✅ OK |
