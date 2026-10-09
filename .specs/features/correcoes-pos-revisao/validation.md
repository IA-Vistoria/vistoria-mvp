# Correções pós-revisão Validation

## Validation: correcoes-pos-revisao - PASS ✅

**Date**: 2026-10-09
**Spec**: `.specs/features/correcoes-pos-revisao/spec.md`
**Diff range**: `c06634d..HEAD` (HEAD = `302b366`, 23 commits)
**Verifier**: independent sub-agent (author ≠ verifier)

Veredito final (rodada 2): os 30 critérios têm evidência que bate com a spec, o gate está verde e os 3 mutantes que sobreviveram na rodada 1 agora morrem. Ficam só alertas para o usuário, que não bloqueiam: 2 spec-precision gaps, a sugestão opcional de fixture em retrato e uma observação de PDF fora dos ACs.

### Histórico de rodadas

| Rodada | HEAD | Veredito | Gate | Sensor | Gaps |
| ------ | ---- | -------- | ---- | ------ | ---- |
| 1 | `075899a` | FAIL ❌ | backend 659 executados, 0 falhas, 1 ignorado; Vitest 150/150; lint, typegen, tsc e build ok; E2E simulado 48/48 | 25/28 mortos; sobreviveram M11, F01 e F10 | VER-04 sem "mofo" isolado, CAP-03 sem FALHOU, PDF-03 sem ambiente misto |
| 2 | `302b366` | PASS ✅ | backend 660 executados, 0 falhas, 1 ignorado; Vitest 152/152; lint, typegen, tsc e build ok | M11, F01 e F10 mortos pelos testes novos; M01, M07, M09, F04, F09 e F14 continuam mortos | nenhum |

As correções da rodada 1 só mexeram em testes e documentos; nenhum código de produção mudou (`git diff 075899a..HEAD -- _backend/src/main _frontend/src` só traz arquivos de teste):

- `26abf85`: tira a duplicação de `tasks.md`, registra V1-1..V1-3 e atualiza `spec.md:263`.
- `6736489`: V1-1, PDF-03.
- `6f0b287`: V1-2, CAP-03.
- `302b366`: V1-3, VER-04.

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 | ✅ Done | commit `764543e` |
| T2 | ✅ Done | commit `4bf0587` |
| T3 | ✅ Done | commit `38e5de9`; caso misto completado em V1-1 |
| T4 | ✅ Done | commit `dd7677b` |
| T5 | ✅ Done | commit `fb17b9b` |
| T6 | ✅ Done | commit `7c60ec7` |
| T7 | ✅ Done | commit `6d77dc6` |
| T8 | ✅ Done | commit `d55c40a` |
| T9 | ✅ Done | commit `0041c71`; "mofo" isolado completado em V1-3 |
| T10 | ✅ Done | commit `87322ac` |
| T11 | ✅ Done | commit `3e63bbc`; o E2E só discrimina o defeito de forma probabilística (alerta 2) |
| T12 | ✅ Done | commit `0230c8b` |
| T13 | ✅ Done | commit `1e6c333` |
| T14 | ✅ Done | commit `ba071f8`; FALHOU completado em V1-2 |
| T15 | ✅ Done | commit `d622287` |
| T16 | ✅ Done | commit `075899a` |
| V1-1 | ✅ Done | commit `6736489` (PDF-03, mata M11) |
| V1-2 | ✅ Done | commit `6f0b287` (CAP-03, mata F10) |
| V1-3 | ✅ Done | commit `302b366` (VER-04, mata F01) |

`tasks.md` tem 16 tarefas T e 3 V1, sem caixa desmarcada. A duplicação foi removida e `spec.md:263` foi atualizado. `**Status**: In Progress` fica para o orquestrador ajustar depois deste veredito.

---

## Spec-Anchored Acceptance Criteria

Todos os `file:line` abaixo foram abertos pelo Verifier em `302b366`. Caminhos do backend relativos a `_backend/src/test/java/br/com/vistoriapredial/`; do front, a `_frontend/`.

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| VER-01: foto carrega → conversa rola até o fim, primeiro botão inteiro visível | `scrollTop = scrollHeight` no `load`; botão dentro da área visível do chat em 390×844 | `src/features/vistoria/VerificacaoScreen.test.tsx:136` - `expect(scrollTop).toBe(900)` (scrollHeight 900); `e2e/verificacao-visibilidade.spec.ts:76-77` - `caixa.top >= Math.max(chat.top, 0) && caixa.bottom <= Math.min(chat.bottom, window.innerHeight)` → `true` | ✅ PASS (⚠️ alerta 2) |
| VER-02: foto não carregada → área mínima de 200 px | `min-height: 200px` até o `load` | `src/features/vistoria/VerificacaoScreen.test.tsx:119` - `expect(foto.parentElement!.style.minHeight).toBe("200px")`; `:121` vazio após `load` | ✅ PASS |
| VER-03: tipo com fissura/trinca/rachadura (sem caixa e acento) → opções de fissura | as 5 opções de fissura | `src/features/vistoria/verification-options.test.ts:19-22` - "Rachadura", "RACHADURA na parede", "Trinca", "FISSURA_APARENTE" → `toEqual(FISSURA)` | ✅ PASS |
| VER-04: tipo com umidade/infiltracao/mofo/bolor → opções de umidade | as 5 opções de umidade para cada um dos 4 termos | `src/features/vistoria/verification-options.test.ts:26-29` - "Infiltração", "mancha de umidade", "bolor", "Mofo no teto", "UMIDADE_OU_MOFO_APARENTE" → `toEqual(UMIDADE)` | ✅ PASS (rodada 1: ❌ GAP) |
| VER-05: nenhum termo → opções padrão | "Confirmo", "Contestar", "Mais contexto" | `src/features/vistoria/verification-options.test.ts:34` - `expect(rotulos("Pintura descascada")).toEqual(["Confirmo","Contestar","Mais contexto"])` | ✅ PASS |
| VER-06: dois apontamentos da mesma foto → um download | `buscarEvidenciaUrl` chamado 1 vez | `src/features/vistoria/VerificacaoScreen.test.tsx:154` - `expect(buscarEvidenciaUrl).toHaveBeenCalledTimes(1)` | ✅ PASS |
| VER-07: desmontar → revogar todas as URLs criadas | `revokeObjectURL` para cada URL | `src/features/vistoria/VerificacaoScreen.test.tsx:184` - `toEqual(["blob:foto-8","blob:foto-9"])`; `:197` URL que chega após desmontar também é revogada | ✅ PASS |
| VER-08: opções padrão → concordância rotulada "Confirmo" | rótulo "Confirmo" com CONCORDO | `src/features/vistoria/verification-options.test.ts:34-35` - `PADRAO[0] = "Confirmo"`, `decisao` `toBe("CONCORDO")` | ✅ PASS |
| VER-09: fissura → 5 opções nesta ordem com as decisões | ["Confirmo, está assim" CONCORDO, "É só marca ou sujeira" CONTESTO, "É só na pintura" CONTEXTO_ADICIONAL, "Contestar com motivo", "Outra observação"] | `src/features/vistoria/verification-options.test.ts:22` - pares `[label, decisao]` `toEqual(FISSURA)` (linhas 4-10) | ✅ PASS |
| VER-10: opção com contexto pré-definido → bolha só com o rótulo | bolha = rótulo; payload com o contexto pré-definido | `src/features/vistoria/VerificacaoScreen.test.tsx:211-215` - `revisarAchado` com `contexto: "A fissura parece estar só na pintura."` e bolhas `toEqual(["É só na pintura"])`; `:231-232` texto digitado → "rótulo: texto" | ✅ PASS |
| CAP-01: foto nova confirmada → baixar só as sem miniatura | abrir com 3 e enviar 3 → exatamente 3 downloads | `src/features/vistoria/CapturaScreen.test.tsx:265-266` - `toHaveBeenCalledTimes(3)`, `not.toHaveBeenCalledWith(10, 103)`; `e2e/captura-downloads.spec.ts:66` - `expect(requisicoes.conteudo).toBe(3)` | ✅ PASS |
| CAP-02: foto enviada desta tela → miniatura do arquivo local | `src` = URL do arquivo, sem requisição | `src/features/vistoria/CapturaScreen.test.tsx:263-264` - `toBe("blob:local-103")`, `createObjectURL` `toHaveBeenCalledWith(expect.any(File))` | ✅ PASS |
| CAP-03: análise CONCLUIDA ou FALHOU → parar de consultar, inclusive após novos envios | nenhuma nova consulta para os dois estados terminais | `src/features/vistoria/CapturaScreen.test.tsx:211-226` - `it.each([["CONCLUIDA", …], ["FALHOU", …]])`, `consultasPorFoto(100)` `toHaveLength(1)` após o envio da 101; `e2e/captura-downloads.spec.ts:76,85` - 3 → 6 consultas | ✅ PASS (rodada 1: ❌ GAP) |
| CAP-04: sair da tela → revogar todas as URLs de miniatura | as 4 URLs revogadas só ao desmontar | `src/features/vistoria/CapturaScreen.test.tsx:273` - `not.toHaveBeenCalled()` com a tela aberta; `:277-278` - `toEqual(["blob:local-103","blob:servidor-100","blob:servidor-101","blob:servidor-102"])` | ✅ PASS |
| PDF-01: fora de RELATORIO_DISPONIVEL → 409 problem+json, sem documento | 409, `application/problem+json`, para cada um dos 4 outros estados | `vistoria/web/DownloadRelatorioIntegrationTest.java:93-99` - `@EnumSource(EXCLUDE RELATORIO_DISPONIVEL)`, `isConflict()`, `contentType(APPLICATION_PROBLEM_JSON)`, `$.type` = `urn:vistoria:problem:report-not-formalized` | ✅ PASS |
| PDF-02: PDF gerado → status "Relatório formalizado", sem nome técnico | contém o rótulo e não contém `RELATORIO_DISPONIVEL` | `vistoria/application/report/RelatorioPdfServiceTest.java:341` - `contains("Relatório formalizado").doesNotContain("RELATORIO_DISPONIVEL")`; `vistoria/web/DownloadRelatorioIntegrationTest.java:58` | ✅ PASS |
| PDF-03: **todas** as fotos analisadas do ambiente INSUFICIENTE → mensagem nova | mensagem nova só quando todas são insuficientes | `vistoria/application/report/RelatorioPdfServiceTest.java:354-355` - v2 INSUFICIENTE e v1 `usable=false` → `contains("As fotos deste ambiente não permitiram análise").doesNotContain("Sem apontamentos nesta área")`; `:386-387` - fotos 31 SUFICIENTE e 32 INSUFICIENTE no mesmo ambiente → `contains("Sem apontamentos nesta área").doesNotContain("As fotos deste ambiente não permitiram análise")`; `:365-366` foto suficiente sozinha | ✅ PASS (rodada 1: ❌ GAP) |
| FORM-01: apontamento sem manifestação → 409 `INCOMPLETE_REVIEW`, nada muda | 409, tipo incomplete-review, status/versão/data inalterados | `vistoria/web/FormalizacaoRelatorioIntegrationTest.java:33-40` - `isConflict()`, `$.type` = `urn:vistoria:problem:incomplete-review`, `getStatus()` = REVISAO_PENDENTE, `getVersion()` e `getDataConclusao()` iguais; `vistoria/application/VistoriaServiceTest.java:555-560` - `IncompleteReviewException`, `never().saveAndFlush` | ✅ PASS |
| FORM-02: tudo respondido → RELATORIO_DISPONIVEL | 200 e status RELATORIO_DISPONIVEL | `vistoria/web/FormalizacaoRelatorioIntegrationTest.java:41-42` - `isOk()`, `$.status` = RELATORIO_DISPONIVEL; `vistoria/application/VistoriaServiceTest.java:583` | ✅ PASS |
| FORM-03: análise sem apontamentos → formaliza sem exigir manifestação | status RELATORIO_DISPONIVEL | `vistoria/application/VistoriaServiceTest.java:618` - `assertThat(result.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL)` (teste anterior à feature, ainda verde) | ✅ PASS |
| EMAIL-01: cadastro LOCAL → e-mail sem espaços e em minúsculas | `" Fulano@Gmail.com "` gravado como `fulano@gmail.com` | `usuario/web/RegisterIntegrationTest.java:94-96` - `isCreated()`, e-mail gravado `containsExactly(normalizado)` | ✅ PASS |
| EMAIL-02: e-mail que difere só na caixa → 409 | 409, uma conta só | `usuario/web/RegisterIntegrationTest.java:105-106` - `isConflict()`, `$.status` 409, `findByEmailIgnoreCase(email)` `hasSize(1)` | ✅ PASS |
| EMAIL-03: login em qualquer caixa → autentica, inclusive conta antiga com maiúsculas | 200 com o id da conta antiga; JWT válido | `usuario/web/LoginIntegrationTest.java:68-72` - `isOk()`, `$.usuarioId` = id da conta "Fulano...@Gmail.com", GET `/api/vistorias/minhas` → 200 | ✅ PASS |
| EMAIL-04: recuperação em qualquer caixa → link para a conta LOCAL | e-mail enviado à conta antiga; reset funciona | `usuario/web/PasswordRecoveryAcceptanceTest.java:123-125` - `verify(mail).send(eq(antiga.getEmail()), anyString())`, reset 204, senha nova confere | ✅ PASS |
| EMAIL-05: Google com e-mail igual (sem caixa) a conta LOCAL → 409 sem criar conta | 409, contagem de contas igual | `usuario/web/GoogleLoginIntegrationTest.java:134-138` - `isConflict()`, `$.token` ausente, `users.count()` igual, só a conta LOCAL; `usuario/application/UsuarioServiceTest.java:119-121` - equivalentes ambíguos com LOCAL → `UsuarioConflictException`, `never().save` | ✅ PASS (⚠️ alerta 1) |
| EMAIL-06: duas contas antigas equivalentes → só a exata; sem ela, credencial inválida e sem link | 401 sem exata; exata → conta certa; nenhum link sem exata | `usuario/web/LoginIntegrationTest.java:82-86` - 401 "Credenciais inválidas", depois `$.usuarioId` = conta exata; `usuario/web/PasswordRecoveryAcceptanceTest.java:138-147` - `verify(mail, never())`, nenhum token, depois link só para a conta exata | ✅ PASS |
| REL-01: tela carrega → só RELATORIO_DISPONIVEL, 20 por página | `{ status: "RELATORIO_DISPONIVEL", page: 0, size: 20 }` | `src/features/reports/ReportsScreen.test.tsx:82` - `toHaveBeenCalledWith({ status: "RELATORIO_DISPONIVEL", page: 0, size: 20 })` | ✅ PASS |
| REL-02: existe próxima página → botão "Carregar mais" | botão presente com 2 páginas, ausente com 1 | `src/features/reports/ReportsScreen.test.tsx:83` - ausente com 1 página; `:95` - clique em "Carregar mais" com 2 páginas; `:99` some na última | ✅ PASS |
| REL-03: tocar "Carregar mais" → acrescenta a página seguinte sem repetir | página 1 pedida; lista 21, 22, 23 | `src/features/reports/ReportsScreen.test.tsx:97-98` - `toHaveBeenLastCalledWith({ ..., page: 1, size: 20 })`, `toEqual(["Rua 21","Rua 22","Rua 23"])` | ✅ PASS |
| PRIV-01: aviso de câmera → texto registrado em Assumptions | texto exato aprovado | `src/features/vistoria/CameraPermissionSheet.test.tsx:26-28` - `toBe("Eu procuro sinais de fissura, umidade e outros problemas nas suas fotos. Elas são analisadas por um serviço de inteligência artificial e ficam guardadas na sua vistoria.")` | ✅ PASS |

**Status**: ✅ All ACs covered (30/30) / ⚠️ 2 spec-precision gaps registrados como alertas para o usuário

### Alertas para o usuário (não bloqueiam)

1. **Spec-precision gap: EMAIL-05 com conta GOOGLE exata e conta LOCAL equivalente (dados antigos)**. A spec diz "e-mail igual, sem diferenciar maiúsculas, ao de uma conta LOCAL → 409". O design escolheu "exata primeiro" (`UsuarioService.java:103-108`): com a GOOGLE `fulano@gmail.com` e a LOCAL antiga `Fulano@Gmail.com`, o login Google entra na GOOGLE com 200. Esse par pode existir em dados gravados antes da feature. Nenhum teste fixa o comportamento. Decidir com o usuário e fixar em teste. Caso vizinho: com duas contas GOOGLE antigas equivalentes e nenhuma exata, o login cria uma terceira conta com o e-mail normalizado.
2. **Spec-precision gap: VER-01 depende do layout**. "Primeiro botão visível" só é medível em navegador e depende da ancoragem de rolagem do Chromium. Com a foto do fixture (1448×1086, cerca de 220 px de altura a 390 px de largura), o E2E falhou só 1 de 3 vezes contra o `VerificacaoScreen.tsx` de `c06634d`. Ele não matou o mutante F04 nem a combinação F04 + sem reserva. Os testes de unidade matam os dois de forma determinística, então o critério está coberto. O E2E sozinho não protege contra regressão.
3. **Sugestão opcional (antigo Fix 4)**: usar no `e2e/verificacao-visibilidade.spec.ts` uma foto em retrato (altura renderizada próxima de 340 px) e medir RED contra `c06634d` com `--repeat-each 5`.
4. **Observação fora dos ACs**: em `RelatorioPdfService.java:226-241`, um ambiente fotografado sem nenhuma imagem na análise (`imagensDoAmbiente` vazio) ainda imprime "Nada chamou atenção nas fotos enviadas.". PDF-01 reduz o risco, porque só sai PDF de vistoria formalizada. O Goal 3 ainda não cobre esse caso. Fica para decisão de produto.

---

## Discrimination Sensor

Profundidade P0 (auth e integridade do relatório), com mutações manuais em worktrees descartáveis (`git worktree add … HEAD`): `scratchpad/verifier-wt` na rodada 1 e `scratchpad/verifier-wt2` na rodada 2. Cada mutação é uma troca exata, roda os testes de cobertura e restaura o arquivo com `git checkout`. O backend rodou `mvn -o -B -q test -Dtest=…` e o front `vitest run <arquivos>`. Toda morte foi por falha de asserção do teste esperado, nenhuma por erro de compilação. Os logs estão em `scratchpad/logs/mut/` (rodada 1) e `scratchpad/logs/mut-r2/` (rodada 2).

| Mutation | File:line | Description | Killed? |
| -------- | --------- | ----------- | ------- |
| M01 | `usuario/application/BuscaUsuarioPorEmail.java:28` | `size() == 1` → `!isEmpty()` (escolhe o primeiro de dois equivalentes) | ✅ Killed nas rodadas 1 e 2 (BuscaUsuarioPorEmailTest:54, LoginIntegrationTest:82, PasswordRecoveryAcceptanceTest:138, UsuarioServiceTest:119) |
| M02 | `usuario/application/UsuarioService.java:107` | Google ignora equivalentes ambíguos com LOCAL (`.stream().limit(0)`) | ✅ Killed (UsuarioServiceTest:119; só o unitário cobre) |
| M03 | `usuario/application/UsuarioService.java:57` | cadastro grava `request.email()` sem normalizar | ✅ Killed (RegisterIntegrationTest:96) |
| M04 | `usuario/application/UsuarioService.java:75` | login volta a `findByEmail` exato | ✅ Killed (LoginIntegrationTest:68) |
| M05 | `usuario/application/PasswordRecoveryService.java:82` | entrega o e-mail em minúsculas em vez do digitado | ✅ Killed (PasswordRecoveryAcceptanceTest:143) |
| M06 | `usuario/application/PasswordRecoveryDelivery.java:45` | recuperação só aceita correspondência exata | ✅ Killed (PasswordRecoveryAcceptanceTest:121) |
| M07 | `vistoria/application/VistoriaService.java:317` | remove a checagem de manifestação ao formalizar | ✅ Killed nas rodadas 1 e 2 (VistoriaServiceTest:555,568; FormalizacaoRelatorioIntegrationTest:33) |
| M08 | `vistoria/application/VistoriaService.java:330` | confere só o índice 0 de cada imagem (`Math.min(1, size)`) | ✅ Killed (VistoriaServiceTest:555) |
| M09 | `vistoria/application/VistoriaService.java:463` | PDF liberado também em REVISAO_PENDENTE | ✅ Killed nas rodadas 1 e 2 (DownloadRelatorioIntegrationTest:96) |
| M10 | `vistoria/application/report/RelatorioPdfService.java:269` | rótulo volta a `status.name()` | ✅ Killed (RelatorioPdfServiceTest:341; DownloadRelatorioIntegrationTest:57) |
| M11 | `vistoria/application/report/RelatorioPdfService.java:275` | `allMatch` → `anyMatch` (uma foto insuficiente basta) | Rodada 1 sobreviveu → rodada 2 ✅ Killed (RelatorioPdfServiceTest:386, só o teste novo de V1-1) |
| M12 | `vistoria/application/report/RelatorioPdfService.java:277` | remove o ramo v1 (`utilizavel == false`) | ✅ Killed (RelatorioPdfServiceTest:354) |
| F01 | `src/features/vistoria/verification-options.ts:32` | remove "mofo" dos termos de umidade | Rodada 1 sobreviveu → rodada 2 ✅ Killed (verification-options.test.ts:26, só o caso "Mofo no teto") |
| F02 | `src/features/vistoria/verification-options.ts:37` | `normalizarTipo` sem remover acentos | ✅ Killed (3 testes, incl. "Infiltração") |
| F03 | `src/features/vistoria/verification-options.ts:11` | rótulo padrão volta a "Registrar" | ✅ Killed (7 testes) |
| F04 | `src/features/vistoria/VerificacaoScreen.tsx:357` | remove `onCarregada()` do `onLoad` | ✅ Killed nas rodadas 1 e 2 (VerificacaoScreen.test.tsx:136); o E2E sozinho não mata (alerta 2) |
| F05 | `src/features/vistoria/VerificacaoScreen.tsx:348` | reserva 200 → 100 px | ✅ Killed (VerificacaoScreen.test.tsx:119) |
| F06 | `src/features/vistoria/VerificacaoScreen.tsx:65` | desliga o cache de fotos | ✅ Killed (VerificacaoScreen.test.tsx:154) |
| F07 | `src/features/vistoria/VerificacaoScreen.tsx:57` | não revoga ao desmontar | ✅ Killed (VerificacaoScreen.test.tsx:184) |
| F08 | `src/features/vistoria/VerificacaoScreen.tsx:161` | bolha volta a "rótulo: contexto pré-definido" | ✅ Killed (VerificacaoScreen.test.tsx:214) |
| F09 | `src/features/vistoria/CapturaScreen.tsx:127` | não marca análise terminal | ✅ Killed nas rodadas 1 e 2 (CapturaScreen.test.tsx:225) |
| F10 | `src/features/vistoria/CapturaScreen.tsx:127` | só CONCLUIDA vira terminal (FALHOU volta a ser consultada) | Rodada 1 sobreviveu → rodada 2 ✅ Killed (CapturaScreen.test.tsx:211-225, só o caso FALHOU) |
| F11 | `src/features/vistoria/CapturaScreen.tsx:209` | não registra a miniatura local antes do `setVistoria` | ✅ Killed (CapturaScreen.test.tsx:265-266) |
| F12 | `src/features/vistoria/CapturaScreen.tsx:153` | não revoga miniaturas ao sair | ✅ Killed (CapturaScreen.test.tsx:277) |
| F13 | `src/features/reports/ReportsScreen.tsx:55` | remove a deduplicação por id | ✅ Killed (ReportsScreen.test.tsx:98) |
| F14 | `src/features/reports/ReportsScreen.tsx:17` | remove `status: "RELATORIO_DISPONIVEL"` | ✅ Killed nas rodadas 1 e 2 (ReportsScreen.test.tsx:82,97) |
| F15 | `src/features/reports/ReportsScreen.tsx:58` | "Carregar mais" nunca some | ✅ Killed (ReportsScreen.test.tsx:99) |
| F16 | `src/features/reports/ReportsScreen.tsx:35` | botão aparece com página única | ✅ Killed (ReportsScreen.test.tsx:83) |

Nas mutações da rodada 1 sem nota de rodada, os números de linha dos testes de `CapturaScreen.test.tsx` já estão em `302b366` (o `it.each` de V1-2 deslocou o arquivo em +3).

Checagem extra de VER-01 no navegador (rodada 1), com build de produção da worktree, `next start` na porta 8181 e Chromium pré-instalado:

- F04 sozinho: o E2E passou (1/1).
- F04 + sem reserva de 200 px: o E2E passou (1/1).
- `VerificacaoScreen.tsx` de `c06634d`: o E2E falhou 1 de 3 (`primeira opção do item 2 visível`, `Received: false`).
- HEAD `075899a`: `verificacao-visibilidade` + `captura-downloads` passaram 15/15 em 5 repetições.

**Sensor depth**: P0-full (28 mutações manuais na rodada 1; 3 sobreviventes e 6 checagens de regressão na rodada 2)
**Result**: 28/28 mortos após a rodada 2, nenhum sobrevivente - PASS ✅

Isolamento:

- Rodada 1: o porcelain da árvore real ficou vazio antes e depois. A linha de base mudou durante a verificação: o orquestrador pôs `_frontend/playwright.local.config.ts` em `.git/info/exclude`, então ela passou de `?? _frontend/playwright.local.config.ts` para vazio. A mudança é dele, não um vazamento da worktree.
- Rodada 2: a linha de base foi `?? .specs/features/correcoes-pos-revisao/validation.md` (este relatório) antes e depois do sensor.
- As duas worktrees foram removidas com `git worktree remove --force`, e `git worktree list` mostra só a árvore principal.
- Os servidores Next iniciados pelo Verifier (portas 8180 e 8181) foram encerrados.

---

## Interactive UAT Results

| # | Test | Result | Details |
| - | ---- | ------ | ------- |
| 1 | Fluxos de verificação, captura, relatórios e aviso de câmera | ⏭️ Não realizado | Sessão em nuvem sem a pessoa diante do app. Os fluxos de tela têm E2E com API simulada (48 aprovados localmente na rodada 1) e testes de componente |

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | ✅ Mudanças locais; `BuscaUsuarioPorEmail` (38 linhas) e `verification-options.ts` (45 linhas) foram pedidos pelo design; as correções da rodada 1 só acrescentaram casos de teste |
| Surgical changes | ✅ Só os arquivos das tarefas; o bloco da foto foi movido para `FotoApontamento` sem mudar a marcação |
| No scope creep | ✅ O erro de "Carregar mais" (`ReportsScreen.tsx:46-63`) é o caminho de erro da rota nova, coerente com a Test Coverage Matrix ("estados de erro mantidos") |
| Matches patterns | ✅ Handler 409 + `ProblemTypes`; exceção em `application/exception`; consulta derivada sem regra em `persistence`; `URL.revokeObjectURL?.()` como no código existente. Detalhes: nomes totalmente qualificados em `VistoriaServiceTest.java:556,569` e `1 < resultado.totalPaginas` em `ReportsScreen.tsx:35` |
| Spec-anchored outcome check (asserted values match spec) | ✅ 30/30 após a rodada 2 |
| Per-layer Coverage Expectation met (domain 1:1 ACs; routes happy+edge+error) | ✅ Rotas de PDF e formalização com 200/409/403/404/401; serviços com unitários; E2E com contagem de requisições e viewport |
| Every test maps to a spec requirement - no unclaimed tests | ✅ Os testes extras mapeiam para edge cases, "Done when" ou V1-1..V1-3 |
| Documented guidelines followed: `_backend/AGENTS.md` §5-§9 e §12, `_frontend/AGENTS.md` | ✅ |

---

## Edge Cases

- [x] Outro usuário pede PDF ou formalização → 403; vistoria inexistente → 404. `vistoria/web/DownloadRelatorioIntegrationTest.java:118-122` (403 problem+json numa vistoria ainda não formalizada, o que prova que a autorização vem antes do 409; 404; 401) e `vistoria/web/FormalizacaoRelatorioIntegrationTest.java:61-64` (403, 404, 401, estado inalterado).
- [x] Formalização repetida em RELATORIO_DISPONIVEL segue idempotente. `vistoria/web/FormalizacaoRelatorioIntegrationTest.java:46-50` (resposta igual, versão e data iguais) e `vistoria/application/VistoriaServiceTest.java:599` (`isSameAs`, sem `saveAndFlush`).
- [x] Foto da verificação falha → aviso e "Tentar novamente". `src/features/vistoria/VerificacaoScreen.test.tsx:57-67` (alerta, opções desabilitadas, retry baixa de novo porque a falha não entra no cache).
- [x] Espaços nas pontas do e-mail ignorados no cadastro, no login e na recuperação. `usuario/web/RegisterIntegrationTest.java:93-96`, `usuario/web/LoginIntegrationTest.java:59-60`, `usuario/web/PasswordRecoveryAcceptanceTest.java:110-112`.

Implicit Requirements Sweep:

- [x] Validação e limites: EMAIL-01, REL-01.
- [x] Falha sem efeito colateral: PDF-01 é leitura `readOnly`; FORM-01 confere status, versão e data.
- [x] Duplicidade: CAP-01, VER-06, EMAIL-02 e formalização repetida.
- [x] Fronteiras de acesso: inalteradas, edge case acima.
- [x] Corrida de cadastro: `usuario/web/RegisterIntegrationTest.java:140-142` prova a constraint mapeada para 409. A corrida com caixas diferentes não tem teste, mas o e-mail é normalizado antes do `save`, então cai na mesma constraint.
- [x] Ciclo de vida das URLs: CAP-04, VER-07.
- [x] Integridade de transição: PDF-01, PDF-03 (inclusive ambiente misto) e FORM-01..03.

---

## Gate Check

- **Gate command** (adaptado ao ambiente, como em `tasks.md`): backend `cd _backend && unset JWT_SECRET && mvn -o -B verify`; front com Node 24.21.0 via `npx -p node@24`: `eslint .`, `next typegen`, `tsc --noEmit`, `vitest run`, `next build`. Na rodada 1 também rodou o E2E com API simulada (`next start -p 8180` + `playwright.local.config.ts`).
- **Result**: rodada 2 (`302b366`): backend 660 executados, 0 falhas, 0 erros, 1 ignorado, BUILD SUCCESS. Front: lint exit 0, typegen ok, tsc exit 0, Vitest 25 arquivos e 152 testes aprovados, build exit 0.
- **E2E simulado**: rodada 1, 48 aprovados (45 `v1-authenticated-layout`, 2 `captura-downloads`, 1 `verificacao-visibilidade`), mais 15/15 em 5 repetições dos dois specs novos. Não foi rodado de novo na rodada 2 porque nenhum arquivo de produção nem de `e2e/` mudou desde `075899a`.
- **Test count before feature**: backend 636 (dado do orquestrador; o delta estático confere); front 123 testes em 24 arquivos (Vitest rodado pelo Verifier numa worktree em `c06634d`).
- **Test count after feature**: backend 660; front 152 em 25 arquivos.
- **Delta**:
  - Backend +24: +23 na rodada 1 (+2 VistoriaServiceTest, +4 RelatorioPdfServiceTest, −1 DownloadRelatorio porque o `@EnumSource` vai de 5 para 4 estados, +1 FormalizacaoRelatorio, +5 BuscaUsuarioPorEmail, +1 UsuarioService, +1 UsuarioRepository, +2 GoogleLogin, +3 Login, +3 PasswordRecovery, +2 Register) e +1 RelatorioPdfServiceTest na V1-1.
  - Front +29: +27 na rodada 1 (+13 verification-options, +7 VerificacaoScreen, +3 CapturaScreen, +3 ReportsScreen, +1 CameraPermissionSheet), +1 caso FALHOU na V1-2 e +1 caso "Mofo no teto" na V1-3.
- **Skipped tests**: `PostgreSqlMigrationIntegrationTest`, com `@Disabled` anterior à feature e fora do diff (PostgreSQL deixou de ser o banco-alvo).
- **Failures**: nenhuma.
- **Não rodados localmente** (precisam do backend real, só no CI): `relatorio.spec.ts` (inclui os regex de texto atualizados), `relatorio-falha.spec.ts`, `auth.spec.ts`, `auth-google.spec.ts`, `password-recovery.spec.ts`, `captura.spec.ts`, `smoke.spec.ts`, `mobile.spec.ts`, `paginas.spec.ts`, `fontes.spec.ts`, `v1-responsive.spec.ts`. Localmente só rodou o projeto `chromium`; o CI também roda `mobile-chromium`.

Integridade dos testes: nenhuma asserção ficou mais fraca.

- Rodada 1: todas as linhas removidas de testes (`git diff c06634d..HEAD -- '*Test.java' '*.test.ts*' '_frontend/e2e/*'`) caem num destes grupos:
  - Trocas autorizadas: `clientePodeObterDocumentoNosEstadosPermitidosAtuais` virou `pdfForaDoRelatorioFormalizadoRetorna409SemDocumento` (context.md:20). `"RELATORIO_DISPONIVEL"` virou `"Relatório formalizado"` no PDF (context.md:21). `formalizaComDataPreservando…` deixou de zerar as respostas (context.md:26). `shouldMakeLegacyPendingReportAvailableWithoutManifestation` virou o par recusa e aceite, e `getRevisaoUsuario().isNull()` virou `isEqualTo(manifestacoes)`, que é mais forte (design.md, riscos). Os textos "Registrar", "Já existia", "Aumentou" e "Não é fissura" foram trocados pelos aprovados (context.md, Textos).
  - Mudanças só de arranjo: `reviewAll` antes de formalizar, stubs `findByEmail` → `findByEmailIgnoreCase` e o novo argumento do construtor de `UsuarioService`.
- Rodada 2: as únicas linhas removidas são o cabeçalho `it(...)` e os textos fixos "Análise concluída" de `CapturaScreen.test.tsx`. Eles viraram `it.each` sobre CONCLUIDA e FALHOU com as mesmas asserções, então o teste ficou mais forte.

---

## Fix Plans

As três correções da rodada 1 foram feitas e verificadas na rodada 2:

| Fix | Requisito | Commit | Evidência | Mutante |
| --- | --------- | ------ | --------- | ------- |
| Fix 1 (V1-3): caso "Mofo no teto" | VER-04 | `302b366` | `src/features/vistoria/verification-options.test.ts:26` | F01 morto |
| Fix 2 (V1-2): `it.each` CONCLUIDA/FALHOU | CAP-03 | `6f0b287` | `src/features/vistoria/CapturaScreen.test.tsx:211-226` | F10 morto |
| Fix 3 (V1-1): ambiente com foto boa e foto ruim | PDF-03 | `6736489` | `vistoria/application/report/RelatorioPdfServiceTest.java:371-388` | M11 morto |

Nenhum fix novo. A sugestão opcional de fixture em retrato para o E2E de VER-01 fica como alerta 3.

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| VER-01 | Implementing | ✅ Verified |
| VER-02 | Implementing | ✅ Verified |
| VER-03 | Implementing | ✅ Verified |
| VER-04 | Implementing (rodada 1: ❌ Needs Fix) | ✅ Verified |
| VER-05 | Implementing | ✅ Verified |
| VER-06 | Implementing | ✅ Verified |
| VER-07 | Implementing | ✅ Verified |
| VER-08 | Implementing | ✅ Verified |
| VER-09 | Implementing | ✅ Verified |
| VER-10 | Implementing | ✅ Verified |
| CAP-01 | Implementing | ✅ Verified |
| CAP-02 | Implementing | ✅ Verified |
| CAP-03 | Implementing (rodada 1: ❌ Needs Fix) | ✅ Verified |
| CAP-04 | Implementing | ✅ Verified |
| PDF-01 | Implementing | ✅ Verified |
| PDF-02 | Implementing | ✅ Verified |
| PDF-03 | Implementing (rodada 1: ❌ Needs Fix) | ✅ Verified |
| FORM-01 | Implementing | ✅ Verified |
| FORM-02 | Implementing | ✅ Verified |
| FORM-03 | Implementing | ✅ Verified |
| EMAIL-01 | Implementing | ✅ Verified |
| EMAIL-02 | Implementing | ✅ Verified |
| EMAIL-03 | Implementing | ✅ Verified |
| EMAIL-04 | Implementing | ✅ Verified |
| EMAIL-05 | Implementing | ✅ Verified (⚠️ alerta 1 aberto para o usuário) |
| EMAIL-06 | Implementing | ✅ Verified |
| REL-01 | Implementing | ✅ Verified |
| REL-02 | Implementing | ✅ Verified |
| REL-03 | Implementing | ✅ Verified |
| PRIV-01 | Implementing | ✅ Verified |

---

## Summary

**Overall**: ✅ Ready

**Spec-anchored check**: 30/30 ACs batem com o resultado da spec; 2 spec-precision gaps registrados como alertas (EMAIL-05 legado, E2E de VER-01)
**Sensor**: 28/28 mutações mortas (F01, F10 e M11 sobreviveram na rodada 1 e morreram na rodada 2)
**Gate**: backend 660 executados, 0 falhas, 1 ignorado anterior à feature; front 152/152, lint, typegen, tsc e build ok; E2E simulado 48/48 (rodada 1)

**What works**: guarda do PDF (409 problem+json, autorização antes do 409), rótulo de status, mensagem de ambiente sem análise só quando todas as fotos são insuficientes, recusa de formalização incompleta sem efeito colateral, toda a política de e-mail (cadastro, login, Google, recuperação, ambiguidade), opções e textos da verificação, cache e revogação de fotos na verificação e na captura, fim das consultas após CONCLUIDA ou FALHOU, contagem de downloads 18 → 3, paginação de Relatórios e aviso de câmera.

**Issues found**: nenhum bloqueante. Ficam 4 alertas para o usuário: spec-precision gap 1 (EMAIL-05 legado), spec-precision gap 2 (layout de VER-01), sugestão de fixture em retrato e observação do PDF fora dos ACs.

**Next steps**: o orquestrador atualiza a rastreabilidade em `spec.md` e o status de `tasks.md`. O usuário decide o alerta 1 (EMAIL-05 com GOOGLE exata e LOCAL equivalente) e, se quiser, os alertas 3 e 4.
