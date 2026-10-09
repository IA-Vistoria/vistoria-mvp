# Correções pós-revisão: registro de execução

Execução inline, aprovada em 2026-10-09 (skill `tlc-spec-driven` 3.3.0, só TLC, push ao fim de cada fase). Gates locais: `mvn` no lugar de `./mvnw` (o wrapper não baixa a distribuição pelo proxy desta sessão); front com Node 24.

---

## T1: Exigir manifestação em todos os apontamentos ao formalizar

**Premissas**: índice do achado = posição na lista (mesmo critério de `PreLaudoParser.requireFinding`); `revisaoUsuario` nulo = nenhuma manifestação.
**Arquivos**: `VistoriaService.java`; testes `VistoriaServiceTest`, `FormalizacaoRelatorioIntegrationTest`, `RelatorioIntegrationSupport` (helper `reviewAll`), arranjo de `FormalizacaoTimestampIntegrationTest`, `RevisaoVistoriaIntegrationTest`, `DownloadRelatorioIntegrationTest`.
**RED**: 3 falhas esperadas antes da implementação (`Status expected:<409> but was:<200>`; `Expecting code to raise a throwable` ×2).
**Gate full**: `mvn -o -B test` → 639 testes, 0 falhas, 0 erros, 1 ignorado (antes 636: −1 substituído autorizado, +3 unitários, +1 integração).
**Testes alterados**: `shouldMakeLegacyPendingReportAvailableWithoutManifestation` substituído (autorizado no context.md); `formalizaComDataPreservando…` deixou de zerar as respostas e passou a responder antes (autorizado). Nenhuma asserção enfraquecida.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| FORM-01 (409 com pendência, unit) | `VistoriaServiceTest.java:556` - `.isInstanceOf(IncompleteReviewException.class)` | recusa | ✅ |
| FORM-01 (status inalterado) | `VistoriaServiceTest.java:558` - `isEqualTo(VistoriaStatus.REVISAO_PENDENTE)` | status inalterado | ✅ |
| FORM-01 (data inalterada) | `VistoriaServiceTest.java:559` - `getDataConclusao()).isNull()` | data inalterada | ✅ |
| FORM-01 (sem persistir) | `VistoriaServiceTest.java:560` - `verify(..., never()).saveAndFlush(any())` | nada gravado | ✅ |
| FORM-01 (nenhuma manifestação) | `VistoriaServiceTest.java:569` - `.isInstanceOf(IncompleteReviewException.class)` | recusa | ✅ |
| FORM-01 (HTTP 409 + tipo) | `FormalizacaoRelatorioIntegrationTest.java:33,35` - `status().isConflict()`, `$.type == urn:vistoria:problem:incomplete-review` | 409 `INCOMPLETE_REVIEW` | ✅ |
| FORM-01 (versão e data, HTTP) | `FormalizacaoRelatorioIntegrationTest.java:38-40` - status `REVISAO_PENDENTE`, versão e data iguais às anteriores | sem efeito | ✅ |
| FORM-02 (unit) | `VistoriaServiceTest.java:583,587` - status `RELATORIO_DISPONIVEL`, `revisaoUsuario` preservado | formaliza | ✅ |
| FORM-02 (HTTP) | `FormalizacaoRelatorioIntegrationTest.java:42` - `$.status == RELATORIO_DISPONIVEL` | formaliza | ✅ |
| FORM-03 | `VistoriaServiceTest.java:618` - `isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL)` sem manifestação e sem achados | formaliza | ✅ |
| Edge: repetição idempotente | `FormalizacaoRelatorioIntegrationTest.java:48-49` - resposta e versão iguais | idempotente | ✅ |
| Edge: 403/404/401 | `FormalizacaoRelatorioIntegrationTest` `donoAusenciaEJwtSaoValidadosSemFormalizar` (inalterado) | autorização mantida | ✅ |

**Check C - Necessary**

| Asserção | Mapeia para | Manter? |
| -------- | ----------- | ------- |
| `VistoriaServiceTest.java:556-560` | FORM-01 | ✅ |
| `VistoriaServiceTest.java:569-570` | FORM-01 (lista vazia) | ✅ |
| `VistoriaServiceTest.java:583-587` | FORM-02 | ✅ |
| `FormalizacaoRelatorioIntegrationTest.java:33-42` | FORM-01, FORM-02 | ✅ |

Check B: asserções sobre estado e valor (status, data, versão, tipo do problema), não só sobre chamadas. Check D: `_backend/AGENTS.md` §12 seguido (unit Mockito para orquestração, MockMvc para contrato HTTP).
**Veredito**: critérios cobertos com evidência; resultados da spec conferidos; nenhum teste fora da spec.

---

## T2: Recusar PDF fora de RELATORIO_DISPONIVEL

**Premissas**: a autorização (403/404/401) vem antes da guarda de status, porque `buscarVistoria` autoriza primeiro.
**Arquivos**: `VistoriaService.java` (guarda), `RelatorioNaoFormalizadoException.java` (novo), `ProblemTypes.java`, `GlobalExceptionHandler.java`; teste `DownloadRelatorioIntegrationTest`.
**RED**: 4 falhas esperadas (`Status expected:<409> but was:<200>`, um por estado não formalizado).
**Gate full**: `mvn -o -B test` → 638 testes, 0 falhas, 0 erros, 1 ignorado. A redução de 1 vem da troca autorizada: `clientePodeObterDocumentoNosEstadosPermitidosAtuais` rodava os 5 estados; o novo teste roda os 4 não formalizados. O caso formalizado segue coberto em `:52`.
**Testes alterados**: arranjo de `fotoIndisponivelPreservaTextoSemInventarFigura` e `achadoLegadoUsaAmbienteDaFotoSemInventarRecomendacao` passa a responder e formalizar antes do download; asserções inalteradas.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| PDF-01 (409 fora do estado) | `DownloadRelatorioIntegrationTest.java:96` - `status().isConflict()` para EM_RASCUNHO, AGUARDANDO_IA, FALHA_IA, REVISAO_PENDENTE | 409 | ✅ |
| PDF-01 (problem+json) | `DownloadRelatorioIntegrationTest.java:97-98` - `APPLICATION_PROBLEM_JSON`, `$.type == urn:vistoria:problem:report-not-formalized` | problem+json, sem documento | ✅ |
| PDF-01 (formalizado gera PDF) | `DownloadRelatorioIntegrationTest.java:52` - `status().isOk()` + `contentType(APPLICATION_PDF)` | documento | ✅ |
| Edge: 403/404/401 | `DownloadRelatorioIntegrationTest.java:118-122` | autorização mantida | ✅ |

**Check C - Necessary**: as asserções de `:96-98` mapeiam para PDF-01; o restante é arranjo. Check B: asserções no status e no tipo do problema. Check D: `_backend/AGENTS.md` §9 (RFC 9457) seguido.
**Veredito**: PDF-01 coberto com evidência; nenhum teste fora da spec.

---

## T3: Rótulo de status e ambiente sem análise suficiente no PDF

**Premissas**: na análise v1, a qualidade só traz `utilizavel`; insuficiente = `nivel == INSUFICIENTE` ou (`nivel == null` e `utilizavel == false`). O parser exige resultado coerente, então os fixtures declaram INCONCLUSIVO para fotos insuficientes e APROVADO para foto suficiente sem achados.
**Arquivos**: `RelatorioPdfService.java`; testes `RelatorioPdfServiceTest` e a asserção de rótulo em `DownloadRelatorioIntegrationTest:58` (troca autorizada).
**RED**: 3 falhas esperadas (rótulo e os dois formatos de foto insuficiente); o controle "foto suficiente sem achado" já passava.
**Gate full**: `mvn -o -B test` → 642 testes, 0 falhas, 0 erros, 1 ignorado (+4).
**Gate build (fim da Fase 1)**: `mvn -B -DskipTests verify` → exit 0, `vistoria-predial-0.0.1-SNAPSHOT.jar` gerado; suíte completa rodada logo antes na mesma árvore. Front não foi tocado nesta fase.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| PDF-02 | `RelatorioPdfServiceTest.java:341` - `contains("Relatório formalizado").doesNotContain("RELATORIO_DISPONIVEL")` | rótulo sem enum | ✅ |
| PDF-02 (HTTP) | `DownloadRelatorioIntegrationTest.java:58` - `contains(... "Relatório formalizado" ...)` | rótulo no PDF baixado | ✅ |
| PDF-03 (v2 e v1) | `RelatorioPdfServiceTest.java:354-355` - `contains("As fotos deste ambiente não permitiram análise").doesNotContain("Sem apontamentos nesta área")` | mensagem nova | ✅ |
| Done-when: foto suficiente sem achado mantém texto | `RelatorioPdfServiceTest.java:365-366` | texto atual | ✅ |

**Check C - Necessary**: `:341` → PDF-02; `:354-355` → PDF-03; `:365-366` → critério "Done when" da T3. Check B: asserções sobre o texto extraído do PDF real. Check D: `_backend/AGENTS.md` §12.
**Veredito**: PDF-02 e PDF-03 cobertos; nenhum teste fora da spec.

---

## T4: Busca de usuário por e-mail equivalente

**Premissas**: o e-mail digitado só recebe `strip` antes da busca exata, porque contas antigas podem ter maiúsculas gravadas; `normalizar` (strip + minúsculas em `Locale.ROOT`) fica para o cadastro e o Google (T5, T7).
**Arquivos**: `BuscaUsuarioPorEmail.java` (novo), `UsuarioRepository.java` (`findByEmailIgnoreCase` derivado); testes `BuscaUsuarioPorEmailTest` (novo) e `UsuarioRepositoryTest`.
**RED**: falha de compilação esperada (`symbol: class BuscaUsuarioPorEmail`, `symbol: method findByEmailIgnoreCase(java.lang.String)`).
**Gate quick**: `mvn -o -B -Dtest='BuscaUsuarioPorEmailTest,UsuarioRepositoryTest' test` → 8 testes, 0 falhas.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| EMAIL-03/06 (exata vence) | `BuscaUsuarioPorEmailTest.java:36` - `containsSame(exato)` | conta exata | ✅ |
| EMAIL-03 (equivalente único) | `BuscaUsuarioPorEmailTest.java:45` - `containsSame(antigo)` | conta antiga encontrada | ✅ |
| EMAIL-06 (dois equivalentes) | `BuscaUsuarioPorEmailTest.java:54` - `isEmpty()` | nenhuma conta escolhida | ✅ |
| Done-when: espaços nas pontas | `BuscaUsuarioPorEmailTest.java:62` - `containsSame(conta)` com stub em `"fulano@gmail.com"` | busca sem espaços | ✅ |
| Done-when: `normalizar` | `BuscaUsuarioPorEmailTest.java:67` - `isEqualTo("fulano@gmail.com")` | minúsculo sem espaços | ✅ |
| Done-when: repository | `UsuarioRepositoryTest.java:36-38` - `containsExactly("Fulano@Gmail.com")` contra o H2 | consulta sem diferenciar maiúsculas | ✅ |

**Check C - Necessary**: cada asserção acima mapeia para EMAIL-03, EMAIL-06 ou um item "Done when" da T4. Check B: asserções sobre a conta devolvida (identidade) e sobre o valor normalizado; o teste de repository roda a consulta real no H2. Check D: `_backend/AGENTS.md` §12 (unit Mockito para regra de aplicação, `@DataJpaTest` para consulta derivada).
**Veredito**: critérios da T4 cobertos; os fluxos HTTP de login e recuperação são cobertos nas T6 e T8.
