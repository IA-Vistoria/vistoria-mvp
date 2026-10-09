# V1 Roteiro e Ambientes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This repository forbids commits without separate authorization; record validation instead of committing task checkpoints.

**Goal:** Eliminar o conteúdo cortado e alinhar as telas 08/09 ao V1 sem alterar a API ou impedir a jornada de fotos.

**Architecture:** Reusar `PlanoScreen` e `AmbientesScreen` com os dados atuais da vistoria. As telas mantêm uma única região vertical rolável, cards sem encolhimento e ação fixa acessível. A mensagem de roteiro distingue respostas do usuário de leitura de documento, inexistente nesta fase.

**Tech Stack:** Next.js 16, React 19, TypeScript, CSS global, Vitest, Playwright.

**Spec:** `.specs/features/v1-paridade-visual-conversa/spec.md` e `design.md`.

## Global Constraints

- Preservar `GET /api/vistorias/{id}`, `PUT /api/vistorias/{id}/roteiro` e a navegação de captura.
- Não afirmar que memorial/planta foi lido nem que houve agendamento.
- Usar dados autenticados e as referências `08-revisar-ambientes.png` e `09-vistoria-fotografar.png`.
- Cobrir 390×844, 768×1024 e 1440×900; nenhum card pode ocultar seu conteúdo.
- Não fazer commit, push, merge ou deploy sem solicitação específica do usuário.

## Review Focus

1. Roteiro com 30 ambientes: o último campo e a ação de salvar permanecem alcançáveis por rolagem (Task 1).
2. Roteiro com um ambiente: exclusão fica indisponível, mas renomear e continuar funcionam (Task 2).
3. Nove ambientes no celular: CTA, anel e etapas cabem no card, sem colidir com a grade (Task 1).
4. Foto em análise ou falha: o card indica status real e permite o caminho de recuperação já existente (Task 3).
5. Nome/endereço longo: textos não invadem o anel ou os controles; podem quebrar linha/truncar com nome completo acessível (Task 3).

---

### Task 1: Regressão automatizada dos cortes 08/09

**Files:**
- Create: `_frontend/e2e/v1-authenticated-layout.spec.ts`
- Modify: `_frontend/src/app/globals.css`

**Interfaces:**
- Consumes: `VistoriaResponse` atual via `GET /api/vistorias/21` interceptado no teste.
- Produces: layout com `.room-editor` e `.environment-hero` completos dentro de `.screen__body`; teste reutilizável para mudanças visuais posteriores.

- [ ] **Step 1: Escrever dois testes E2E que falham.** Com sessão cliente e resposta sintética de 30 ambientes, abrir `/imovel/21/plano` em 390×844 e verificar que `.room-editor` não recorta a lista (`scrollHeight <= clientHeight + 1`) e que o último campo é alcançável após rolar `.screen__body`. Com nove ambientes, abrir `/imovel/21/ambientes` e verificar que `.environment-hero` não recorta o CTA e que o anel fica dentro do card. Repetir medição de overflow horizontal nas três larguras.
- [ ] **Step 2: Executar só esses testes, esperar falha por altura/recorte.** `npm run test:e2e -- e2e/v1-authenticated-layout.spec.ts --project=chromium`, com frontend local em 8180. O teste não requer backend real.
- [ ] **Step 3: Corrigir CSS mínimo.** Tornar cards não encolhíveis na coluna flex, posicionar o anel relativo ao próprio elemento e preservar scroll no corpo. Não colocar `overflow:hidden` em conteúdo que precisa crescer.
- [ ] **Step 4: Reexecutar o teste focado e conferir 390/768/1440.** Esperado: testes verdes, sem recorte ou overflow horizontal.
- [ ] **Step 5: Registrar medidas e imagens sintéticas em `_frontend/design-qa-v1.md`.** Não chamar esta etapa de aceite das 17 telas.

### Task 2: Roteiro V1 com edição funcional

**Files:**
- Modify: `_frontend/src/features/vistoria/PlanoScreen.tsx`
- Modify: `_frontend/src/app/globals.css`
- Modify: `_frontend/src/features/vistoria/PlanoScreen.test.tsx`
- Modify: `_frontend/e2e/v1-authenticated-layout.spec.ts`

**Interfaces:**
- Consumes: `atualizarRoteiro(vistoriaId, { version, tipoImovel, ambientes })` existente.
- Produces: lista individual editável, inclusão de ambiente `OUTRO`, atalhos existentes e ação de continuar; `Salvar e sair` continua disponível sem prometer agendamento.

- [ ] **Step 1: Escrever testes de comportamento.** Exigir título/cabeçalho do V1, mensagem honesta de lista montada pelas respostas, botão explícito `Adicionar ambiente`, inclusão e persistência de um nome manual, limite de 30, exclusão bloqueada em um só ambiente e `Salvar e sair` sem texto de agendamento.
- [ ] **Step 2: Rodar testes focados e confirmar falha por controles ausentes.** `npm test -- --run src/features/vistoria/PlanoScreen.test.tsx`.
- [ ] **Step 3: Reestruturar componente e estilos.** Cabeçalho com endereço e passo, avatar/mensagem, linhas autônomas, inclusão manual e atalhos, um CTA principal de continuar. Preservar `PUT /roteiro`, validação de nomes e retorno à página inicial ao salvar.
- [ ] **Step 4: Rodar teste focado e E2E de layout.** Ambos passam; depois `npm test` e `npm run lint`.
- [ ] **Step 5: Comparar referência 08 vs screenshot real em 390/768/1440; registrar diferenças remanescentes.**

### Task 3: Hero e grade de ambientes V1

**Files:**
- Modify: `_frontend/src/features/vistoria/AmbientesScreen.tsx`
- Modify: `_frontend/src/app/globals.css`
- Modify: `_frontend/src/features/vistoria/AmbientesScreen.test.tsx`
- Modify: `_frontend/e2e/v1-authenticated-layout.spec.ts`

**Interfaces:**
- Consumes: `VistoriaResponse.ambientes`, `imagens`, `statusAnalise` e `submeterVistoria` atuais.
- Produces: card V1 com endereço real, progresso e CTA integralmente visíveis; grade com estados pendente, em análise, falhou e concluído, sem estado inventado.

- [ ] **Step 1: Escrever testes de comportamento e layout.** Nove ambientes em celular, endereço longo, card completo, etapa e CTA; foto pendente/processando/falhou com feedback correto; ação de abrir ambiente/gerar checklist preservada.
- [ ] **Step 2: Rodar testes focados e confirmar falha específica.** `npm test -- --run src/features/vistoria/AmbientesScreen.test.tsx` e E2E da nova condição de grade.
- [ ] **Step 3: Reestruturar hero/grade e CSS com dados reais.** O anel vive dentro do hero; a grade segue a referência, com estados visuais distintos e alvos de toque >=44 px. Endereço longo não se sobrepõe ao progresso.
- [ ] **Step 4: Reexecutar testes focados, E2E e gates frontend.** `npm run lint`, `npm test`, `npm run build` verdes.
- [ ] **Step 5: Comparar referência 09 em 390/768/1440; registrar QA.**

### Task 4: Revisão da fatia 08/09

**Files:**
- Modify: `_frontend/design-qa-v1.md`
- Modify: `.specs/features/v1-paridade-visual-conversa/tasks.md`

**Interfaces:**
- Consumes: evidências dos Tasks 1–3.
- Produces: status honesto da fatia, sem marcar as 17 telas aceitas.

- [ ] **Step 1: Conferir diff e telas em três larguras.** Registrar resultados por severidade, evidência de rolagem/anel/CTA e limitações.
- [ ] **Step 2: Executar gates completos atuais.** Frontend lint/test/build e backend `./mvnw test`; backend é gate de regressão, mesmo sem mudanças nele.
- [ ] **Step 3: Solicitar revisão independente do diff e corrigir P1/P2 antes de avançar para captura.** Nenhum commit ou deploy nesta etapa.
