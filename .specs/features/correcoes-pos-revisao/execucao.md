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

---

## T5: Cadastro grava e-mail normalizado e recusa equivalente

**Premissas**: o `strip()` fica no construtor compacto dos records de cadastro, login e recuperação, porque o `@Email` roda depois da desserialização e recusava o e-mail com espaços (422). O `UsuarioService` passa a receber `BuscaUsuarioPorEmail`, que login (T6) e Google (T7) também vão usar.
**Arquivos**: `UsuarioService.java`, `RegisterRequestDto.java`, `LoginRequestDto.java`, `PasswordRecoveryRequestDto.java`; testes `RegisterIntegrationTest`, `LoginIntegrationTest`, `PasswordRecoveryAcceptanceTest`, `UsuarioServiceTest` (só o arranjo).
**RED**: 4 falhas esperadas: `Status expected:<201> but was:<422>` (cadastro com espaços), `Status expected:<409> but was:<201>` (duplicata por caixa), `expected:<200> but was:<422>` (login com espaços), `expected:<202> but was:<422>` (recuperação com espaços).
**Gate full**: `mvn -o -B test` → 652 testes, 0 falhas, 0 erros, 1 ignorado (+6 da T4, +4 desta).
**Testes alterados (só arranjo)**: `UsuarioServiceTest` recebe `new BuscaUsuarioPorEmail(usuarioRepository)` no construtor (5 pontos). Em `cadastroCriaCliente` e `emailDuplicadoLancaConflito`, o stub passa de `findByEmail` para `findByEmailIgnoreCase`, a consulta que o cadastro usa agora. As asserções continuam as mesmas: perfil cliente e conflito na duplicata.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| EMAIL-01 | `RegisterIntegrationTest.java:96` - e-mail gravado `containsExactly(normalizado)` a partir de "  Fulano.…@Gmail.com  " | sem espaços, minúsculo | ✅ |
| EMAIL-02 | `RegisterIntegrationTest.java:105-106` - `isConflict()` + `findByEmailIgnoreCase(email)).hasSize(1)` | 409 sem segunda conta | ✅ |
| Edge: espaços no login | `LoginIntegrationTest.java:60` - `$.usuarioId == user.getId()` | autentica a conta | ✅ |
| Edge: espaços na recuperação | `PasswordRecoveryAcceptanceTest.java:112` - `verify(mail).send(eq(local.getEmail()), anyString())` | link para a conta | ✅ |
| Concorrência (sweep) | `RegisterIntegrationTest` `corridaDeEmailCriaUmaContaEDevolveConflitoAosDemais` (inalterado) | uma conta, 409 nos demais | ✅ |

**Check C - Necessary**: `:96` → EMAIL-01; `:105-106` → EMAIL-02; login e recuperação com espaços → edge case "espaços nas pontas" da spec. Check B: asserções sobre o valor gravado no banco e sobre a conta autenticada, não sobre chamadas internas (o `verify` da recuperação observa a fronteira de saída, o envio). Check D: `_backend/AGENTS.md` §12 (MockMvc + H2 para contrato HTTP).
**Veredito**: EMAIL-01 e EMAIL-02 cobertos; o edge case de espaços está coberto nos três fluxos.

---

## T6: Login sem diferenciar maiúsculas

**Premissas**: o subject do JWT continua sendo o e-mail gravado (`usuario.getEmail()`), então a conta antiga com maiúsculas segue autenticando nas rotas protegidas sem mudança no filtro.
**Arquivos**: `UsuarioService.java` (`login` usa `buscaPorEmail.buscar`); teste `LoginIntegrationTest`.
**RED**: `contaAntigaComMaiusculasEntraComEmailEmMinusculas` → `Status expected:<200> but was:<401>`. `duasContasAntigasEquivalentesSoEntramPeloEmailExato` já passava antes (o login era só exato). Ele protege a EMAIL-06 contra quem trocasse a busca por "primeiro equivalente": nesse caso o login ambíguo devolveria 200 e o teste falharia na linha 82.
**Gate full**: `mvn -o -B test` → 654 testes, 0 falhas, 0 erros, 1 ignorado (+2).

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| EMAIL-03 | `LoginIntegrationTest.java:69` - `$.usuarioId == antiga.getId()` com "fulano.…@gmail.com" contra "Fulano.…@Gmail.com" | autentica a conta antiga | ✅ |
| EMAIL-03 (JWT usável) | `LoginIntegrationTest.java:72` - `GET /api/vistorias/minhas` → `isOk()` | sessão válida | ✅ |
| EMAIL-06 (sem exata → inválida) | `LoginIntegrationTest.java:82-84` - 401, `Credenciais inválidas`, sem token | credencial inválida | ✅ |
| EMAIL-06 (exata vence) | `LoginIntegrationTest.java:86` - `$.usuarioId == maiuscula.getId()` | conta exata | ✅ |

**Check C - Necessary**: `:69-72` → EMAIL-03; `:82-86` → EMAIL-06. Check B: asserções sobre a conta autenticada (id) e sobre a rota protegida, não sobre chamadas. Check D: `_backend/AGENTS.md` §12.
**Veredito**: EMAIL-03 e EMAIL-06 cobertos no login; a recuperação (EMAIL-04, EMAIL-06) fica na T8.

---

## T7: Login Google detecta conta LOCAL equivalente

**Premissas**: "exata, senão equivalentes" vira `buscar` (exata ou equivalente único) e, quando ele volta vazio, a checagem de conta com senha entre os equivalentes. Com dois ou mais equivalentes só GOOGLE e nenhum exato, a spec não define o caso: o código cria a conta com e-mail normalizado, e uma eventual colisão cai na constraint única (409 pelo handler existente).
**Arquivos**: `UsuarioService.java` (`loginComGoogle`); testes `GoogleLoginIntegrationTest` (helper `identity(String)` + 2 testes) e `UsuarioServiceTest` (1 teste).
**RED**: `Status expected:<409> but was:<200>` (LOCAL equivalente) e `$.criadoAgora expected:<false> but was:<true>` (GOOGLE em outra caixa). O teste unitário de equivalentes ambíguos foi escrito depois da implementação, para cobrir o ramo `orElseGet`. Discriminação conferida à mão: trocar esse ramo por `orElse(false)` faz o teste falhar; com o código restaurado, passa.
**Gate full**: `mvn -o -B test` → 657 testes, 0 falhas, 0 erros, 1 ignorado (+3).

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| EMAIL-05 (LOCAL equivalente) | `GoogleLoginIntegrationTest.java:134-138` - `isConflict()`, sem token, `users.count()` igual, só a conta LOCAL no e-mail | 409 sem criar conta | ✅ |
| EMAIL-05 (equivalentes ambíguos com LOCAL) | `UsuarioServiceTest.java:119-121` - `UsuarioConflictException`, `never().save`, sem JWT | 409 sem criar conta | ✅ |
| Done-when: GOOGLE reaproveitada | `GoogleLoginIntegrationTest.java:149-150` - `criadoAgora == false`, mesmo `usuarioId` | conta reaproveitada | ✅ |
| Done-when: conta nova normalizada | `GoogleLoginIntegrationTest.java:152` - `containsExactly("fulano.…@gmail.com")` | e-mail normalizado | ✅ |
| Regressão: LOCAL exata | `GoogleLoginIntegrationTest` `emailLocalExistenteRetornaConflitoSemJwtNemAlterarConta` (inalterado) | 409 | ✅ |

**Check C - Necessary**: `:134-138` e `UsuarioServiceTest:119-121` → EMAIL-05; `:149-152` → itens "Done when" da T7. Check B: asserções sobre contas persistidas (contagem, provedor, e-mail) e sobre o id devolvido. Check D: `_backend/AGENTS.md` §12.
**Veredito**: EMAIL-05 coberto nos caminhos de equivalente único e ambíguo.

---

## T8: Recuperação de senha encontra conta equivalente

**Premissas**: o serviço entrega à fila o e-mail só com `strip`, para a busca exata reconhecer o que foi digitado (EMAIL-06). A chave do limite segue em minúsculas, agora com `Locale.ROOT` via `BuscaUsuarioPorEmail.normalizar`. A resposta HTTP não muda: 202 vazio para qualquer caso.
**Arquivos**: `PasswordRecoveryService.java`, `PasswordRecoveryDelivery.java` (troca `UsuarioRepository` por `BuscaUsuarioPorEmail`); teste `PasswordRecoveryAcceptanceTest`.
**RED**: os dois testes novos estouraram `ConditionTimeout` em `aguardarEntrega` (nenhum link entregue): conta antiga pedida em minúsculas e pedido pelo e-mail exato "A.…@x.com", que o serviço convertia para "a.…@x.com". A parte ambígua do segundo teste (sem link) já passava e serve de guarda.
**Gate full**: `mvn -o -B test` → 659 testes, 0 falhas, 0 erros, 1 ignorado (+2). `PasswordRecoveryAcceptanceTest` 16/16 e `PasswordRecoveryQueueTest` 2/2.
**Gate build (fim da Fase 2)**: `mvn -o -B -DskipTests verify` → exit 0, jar gerado, logo depois da suíte completa na mesma árvore. Front não foi tocado nesta fase.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| EMAIL-04 (link para a conta) | `PasswordRecoveryAcceptanceTest.java:123` - `verify(mail).send(eq(antiga.getEmail()), anyString())` | link para a conta LOCAL | ✅ |
| EMAIL-04 (reset funciona) | `PasswordRecoveryAcceptanceTest.java:124-125` - reset 204 e `passwords.matches("SenhaNova123!", …)` | senha trocada | ✅ |
| EMAIL-06 (ambíguo: 202 sem link) | `PasswordRecoveryAcceptanceTest.java:135-140` - 202 com corpo vazio, `never().send`, nenhum token das duas contas | sem link | ✅ |
| EMAIL-06 (exata vence) | `PasswordRecoveryAcceptanceTest.java:145-147` - envio para "A.…@x.com"; token só dessa conta | link da conta exata | ✅ |
| Regressão: resposta neutra e limite | `solicitaSemEnumerar…`, `limiteCombinaEmailEIp`, `burstConcorrente…` (inalterados) | 202 neutro, limite por e-mail e IP | ✅ |

**Check C - Necessary**: `:123-125` → EMAIL-04; `:135-147` → EMAIL-06. Check B: asserções sobre o destinatário real (fronteira SMTP), os tokens persistidos e a senha gravada. Check D: `_backend/AGENTS.md` §12.
**Veredito**: EMAIL-04 e EMAIL-06 cobertos na recuperação. Fase 2 completa.

---

## T9: Opções por categoria normalizada e novos textos

**Premissas**: os contextos pré-definidos das opções de fissura não constavam no `context.md` (só os rótulos). Seguem o padrão das opções de umidade: "A fissura está como aparece na foto.", "É só uma marca ou sujeira, não uma fissura." e "A fissura parece estar só na pintura.". A comparação usa `includes` sobre o tipo normalizado, então "mancha de umidade" e "RACHADURA na parede" casam; umidade é avaliada antes de fissura, como no código anterior.
**Arquivos**: `verification-options.ts` (novo), `VerificacaoScreen.tsx` (importa o módulo); testes `verification-options.test.ts` (novo), `VerificacaoScreen.test.tsx` e `e2e/relatorio.spec.ts` (textos, troca autorizada).
**RED**: `verification-options.test.ts` falhou na importação (`Test Files 1 failed`, módulo inexistente).
**Gate quick**: `vitest run verification-options.test.ts VerificacaoScreen.test.tsx` → 2 arquivos, 24 testes, 0 falhas. ESLint nos arquivos alterados e `tsc --noEmit` limpos.
**Testes alterados (autorizado)**: "Registrar" virou "Confirmo" em 4 pontos de `VerificacaoScreen.test.tsx`. Os casos de fissura "Já existia" e "Não é fissura" viraram "É só na pintura" e "É só marca ou sujeira", mantendo a decisão e conferindo o novo contexto. No E2E, as regex das linhas 208, 220, 232 e 258 passaram a aceitar os novos rótulos e contextos. Nenhuma asserção removida.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| VER-03 | `verification-options.test.ts:22` - "Rachadura", "RACHADURA na parede", "Trinca", "FISSURA_APARENTE" → `toEqual(FISSURA)` | opções de fissura | ✅ |
| VER-04 | `verification-options.test.ts:29` - "Infiltração", "mancha de umidade", "bolor", "UMIDADE_OU_MOFO_APARENTE" → `toEqual(UMIDADE)` | opções de umidade | ✅ |
| VER-05 | `verification-options.test.ts:34` - "Pintura descascada", "TIPO_NOVO" → `toEqual(PADRAO)` | opções padrão | ✅ |
| VER-08 | `verification-options.test.ts:34-35` - primeiro rótulo "Confirmo" com `CONCORDO`; `VerificacaoScreen.test.tsx:72` persiste "Confirmo" como `CONCORDO` | "Confirmo" | ✅ |
| VER-09 | `verification-options.test.ts:22` - pares (rótulo, decisão) na ordem aprovada | ordem e decisões | ✅ |
| VER-09 (contexto enviado) | `VerificacaoScreen.test.tsx:95-96` + `:107-109` - `revisarAchado` com a decisão e o contexto pré-definido | resposta persistida | ✅ |
| Done-when: normalização | `verification-options.test.ts:51` - `"infiltracao em parede"` | sem acento e caixa | ✅ |

**Check C - Necessary**: `:39` (umidade antes de fissura) fixa a ordem de avaliação descrita no design; `:44-45` garante que nenhuma opção sem texto livre manda contexto vazio. As demais mapeiam para VER-03, VER-04, VER-05, VER-08 e VER-09. Check B: asserções sobre as opções devolvidas e o payload enviado à API. Check D: `_frontend/AGENTS.md` (Vitest + Testing Library; lógica pura fora do componente).
**Veredito**: VER-03 a VER-05, VER-08 e VER-09 cobertos. A VER-10 (bolha) fica na T10.

---

## T10: Bolha da pessoa sem texto duplicado

**Premissas**: o contexto enviado à API não muda: com texto digitado, vai o texto; sem ele, o contexto pré-definido da opção (ou nenhum, no "Confirmo" padrão).
**Arquivos**: `VerificacaoScreen.tsx` (`enviarDecisao(opcao, textoDigitado?)`); teste `VerificacaoScreen.test.tsx`.
**RED**: `mostra só o rótulo…` → `Expected "É só na pintura"`, `Received "É só na pintura: A fissura parece estar só na pintura."`. O teste do texto digitado já passava antes: ele protege o formato "rótulo: texto".
**Gate quick**: `vitest run src/features/vistoria/` → 12 arquivos, 74 testes, 0 falhas. ESLint e `tsc --noEmit` limpos.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| VER-10 (bolha) | `VerificacaoScreen.test.tsx:127` - bolhas da pessoa `toEqual(["É só na pintura"])` | só o rótulo | ✅ |
| Done-when: contexto enviado | `VerificacaoScreen.test.tsx:123-125` - `revisarAchado` com o contexto pré-definido | contexto preservado | ✅ |
| Done-when: texto livre | `VerificacaoScreen.test.tsx:144` - `toEqual(["Outra observação: A parede foi pintada semana passada."])` | "rótulo: texto" | ✅ |

**Check C - Necessary**: `:127` → VER-10; `:123-125` e `:144` → itens "Done when" da T10. Check B: asserções no texto renderizado e no payload. Check D: `_frontend/AGENTS.md`.
**Veredito**: VER-10 coberto.

---

## T11: Opções visíveis após carregar a foto

**Premissas**: o defeito depende da ancoragem de rolagem do Chromium. Com mensagens curtas da IA ele some, então o E2E usa mensagens do tamanho real (as da sonda da revisão) e três itens. "Área visível da conversa" = interseção da caixa do chat com a janela.
**Arquivos**: `VerificacaoScreen.tsx` (componente `FotoApontamento` com `minHeight: 200` até o `onLoad`; `rolarConversaAteOFim` no efeito de mensagens e no `onLoad`); testes `VerificacaoScreen.test.tsx` (2 novos) e `e2e/verificacao-visibilidade.spec.ts` (novo, 390×844, mobile, fotos 202 e 203 atrasadas 1 s).
**RED**: unit `expected '' to be '200px'` e `expected +0 to be 900`. E2E `primeira opção do item 2 visível` → `Received: false`. As duas primeiras versões do E2E (mensagens curtas, critério só pela caixa do chat) passavam sem a correção e foram descartadas. A sonda de layout com 4 cenários marcava 6 estados com a opção fora da área visível.
**GREEN**: unit `vitest run src/features/vistoria/` → 12 arquivos, 76 testes, 0 falhas. E2E 3 execuções seguidas, 3 aprovadas, contra `next start` com o build corrigido. Sonda: 0 estados invisíveis. ESLint e `tsc --noEmit` limpos.
**Gate full**: a primeira execução foi interrompida pelo usuário; rodou depois na mesma árvore do commit `3e63bbc`. `vitest run` → 25 arquivos, 140 testes, 0 falhas. Playwright `v1-authenticated-layout.spec.ts` + `verificacao-visibilidade.spec.ts` (API simulada, `next start` local) → 46 aprovados, 0 falhas. `e2e/relatorio.spec.ts` depende do backend real e roda no CI (`check-browser.sh`).

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| VER-02 | `VerificacaoScreen.test.tsx:119` - `minHeight` `"200px"` antes do `load`; `:121` removido depois | reserva de 200 px | ✅ |
| VER-01 (rolagem no load) | `VerificacaoScreen.test.tsx:136` - `scrollTop` igual ao `scrollHeight` após `load` | conversa rola até o fim | ✅ |
| VER-01 (navegador real) | `verificacao-visibilidade.spec.ts:76-77` - primeira opção dos itens 2 e 3 dentro da área visível | botão inteiro visível | ✅ |

**Check C - Necessary**: `:119-121` → VER-02; `:136` e o E2E → VER-01. Check B: asserções sobre estilo, posição de rolagem e geometria real no navegador. Check D: `_frontend/AGENTS.md` (Vitest para o componente, Playwright com `page.route` como em `v1-authenticated-layout.spec.ts`).
**Veredito**: VER-01 e VER-02 cobertos.

---

## T12: Foto baixada uma vez e memória liberada na verificação

**Premissas**: o cache guarda só downloads bem-sucedidos, então "Tentar novamente" depois de uma falha baixa de novo (o teste de retry segue esperando 2 chamadas). Uma URL que chega depois da desmontagem é revogada na hora, porque não há mais tela para exibi-la nem efeito de limpeza para liberá-la. O código chama `URL.revokeObjectURL?.()`, como `CapturaScreen`, porque o jsdom não implementa essa função.
**Arquivos**: `VerificacaoScreen.tsx` (`fotosRef` por `imagemId`, `montadaRef`, efeito de desmontagem); teste `VerificacaoScreen.test.tsx` (3 novos).
**RED**: `expected "vi.fn()" to be called 1 times, but got 2 times`; `expected [] to deeply equal ['blob:foto-8', 'blob:foto-9']`; `expected "vi.fn()" to be called with arguments: ['blob:foto-tardia']`.
**Gate quick**: `vitest run src/features/vistoria/` → 12 arquivos, 79 testes, 0 falhas. ESLint e `tsc --noEmit` limpos.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| VER-06 | `VerificacaoScreen.test.tsx:154` - `buscarEvidenciaUrl` chamado 1 vez com dois apontamentos da mesma foto | um download | ✅ |
| VER-07 | `VerificacaoScreen.test.tsx:180,184` - nada revogado com a tela aberta; ao desmontar, `blob:foto-8` e `blob:foto-9` | todas as URLs revogadas | ✅ |
| VER-07 (resposta tardia) | `VerificacaoScreen.test.tsx:197` - `revoke("blob:foto-tardia")` | nenhuma URL esquecida | ✅ |

**Check C - Necessary**: `:154` → VER-06; `:180-197` → VER-07. Check B: asserções sobre chamadas na fronteira com o navegador (download e `revokeObjectURL`), que é o efeito observável aqui. Check D: `_frontend/AGENTS.md`.
**Gate build (fim da Fase 3)**: `eslint .`, `next typegen`, `tsc --noEmit`, `vitest run` (25 arquivos, 143 testes, 0 falhas) e `next build` → todos com exit 0, em Node 24, na árvore do commit `0230c8b`. Backend não foi tocado nesta fase; o último `verify` (Fase 2) segue válido.
**Veredito**: VER-06 e VER-07 cobertos. Fase 3 completa.

---

## T13: Miniaturas sem download repetido e com arquivo local

**Premissas**: miniatura que falhou (`null`) não entra no mapa e volta a ser pedida na próxima confirmação de foto, porque "ainda não tem miniatura carregada" (CAP-01). O código usa `URL.createObjectURL?.(file)`, na convenção do arquivo para o jsdom; sem a função, a foto cai no download normal. A troca de ambiente também limpa o cache, pela dependência `[vistoriaId, ambienteId]` do efeito de limpeza.
**Arquivos**: `CapturaScreen.tsx` (`miniaturasRef`, `pendentesRef`, efeito de limpeza separado do efeito de download, URL local gravada antes de `setVistoria`); testes `CapturaScreen.test.tsx` (2 novos) e `e2e/captura-downloads.spec.ts` (novo).
**RED**: unit `expected 'blob:servidor-103' to be 'blob:local-103'` e `revogar … called 3 times` com a tela aberta. E2E `Expected: 3, Received: 18`, a mesma medida da revisão.
**Gate full**: `vitest run` → 25 arquivos, 145 testes, 0 falhas. Playwright `v1-authenticated-layout` + `verificacao-visibilidade` + `captura-downloads` → 47 aprovados. O E2E novo passou 3 vezes seguidas. ESLint e `tsc --noEmit` limpos.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| CAP-01 | `CapturaScreen.test.tsx:247` - `buscarEvidenciaUrl` 3 vezes; `e2e/captura-downloads.spec.ts:66` - 3 downloads de `/conteudo` | só fotos sem miniatura | ✅ |
| CAP-02 | `CapturaScreen.test.tsx:245-248` - `src` = `blob:local-103`, `createObjectURL(File)`, nenhum download do id 103 | arquivo local | ✅ |
| CAP-04 | `CapturaScreen.test.tsx:255,260` - nada revogado com a tela aberta; ao desmontar, as 4 URLs | todas revogadas ao sair | ✅ |

**Check C - Necessary**: cada asserção mapeia para CAP-01, CAP-02 ou CAP-04. Check B: asserções sobre o `src` exibido, a contagem de requisições reais no navegador e as URLs revogadas. Check D: `_frontend/AGENTS.md` (Playwright com `page.route`).
**Veredito**: CAP-01, CAP-02 e CAP-04 cobertos.

---

## T14: Consulta de análise não se repete após estado terminal

**Premissas**: a CAP-03 cobre só análises terminais. Uma foto ainda PENDENTE/PROCESSANDO quando outra é confirmada continua sendo consultada de novo (o efeito reinicia), comportamento mantido. A consulta inicial acontece mesmo quando a vistoria já traz CONCLUIDA, porque a tela precisa dos achados e da qualidade.
**Arquivos**: `CapturaScreen.tsx` (`terminaisRef`); testes `CapturaScreen.test.tsx` (1 novo) e `e2e/captura-downloads.spec.ts` (1 novo).
**RED**: unit `expected [[10,100],[10,100]] to have a length of 1 but got 2`; E2E `Expected: 6, Received: 18`.
**Flakiness encontrada e corrigida no teste**: a primeira versão do E2E enviava as 3 fotos de uma vez e falhou 1 vez em 13 execuções. Se a análise de uma foto nova ainda não voltou quando a próxima é confirmada, ela é consultada de novo legitimamente (não era terminal). A versão final espera "Análise concluída" de cada foto antes do próximo envio. Discriminação conferida: build com a linha `if (terminaisRef.current.has(id)) continue;` removida → `Expected: 6, Received: 18`; build real → verde.
**Gate full**: `vitest run` → 25 arquivos, 146 testes, 0 falhas. Playwright `v1-authenticated-layout` + `verificacao-visibilidade` + `captura-downloads` → 48 aprovados em 2 execuções seguidas; `captura-downloads` isolado 5 de 5. ESLint e `tsc --noEmit` limpos.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| CAP-03 (unit) | `CapturaScreen.test.tsx:222-223` - foto 100 concluída consultada 1 vez após o envio da 101; a 101 consultada 1 vez | para de consultar | ✅ |
| CAP-03 (navegador) | `e2e/captura-downloads.spec.ts:76,85` - 3 consultas iniciais, 6 depois de 3 envios | 3 + 1 por foto nova | ✅ |

**Check C - Necessary**: `:222-223` e `:76,85` → CAP-03. Check B: contagem de chamadas na fronteira de rede, que é o efeito observável. Check D: `_frontend/AGENTS.md`.
**Veredito**: CAP-03 coberto.

---

## T15: Relatórios só formalizados e paginados

**Premissas**: o filtro de status já existia no endpoint (`GET /vistorias/minhas?status=`) e em `listarMinhasVistorias`, então a mudança fica só na tela; o filtro local por status saiu por ser redundante. Falha ao carregar a página seguinte mostra um aviso inline e mantém a lista e o botão, em vez de trocar a tela inteira pelo erro (sem essa tratativa, a promessa rejeitada ficaria sem captura).
**Arquivos**: `ReportsScreen.tsx`; teste `ReportsScreen.test.tsx` (3 novos).
**RED**: `expected "vi.fn()" to be called with arguments` (pedido sem status) e `Unable to find … "Carregar mais"` nos outros dois.
**Gate quick**: `vitest run src/features/reports/` → 6 testes, 0 falhas. ESLint e `tsc --noEmit` limpos.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| REL-01 | `ReportsScreen.test.tsx:82` - `{ status: "RELATORIO_DISPONIVEL", page: 0, size: 20 }` | só formalizados, 20 por página | ✅ |
| REL-02 | `ReportsScreen.test.tsx:83` (sem botão com 1 página), `:99` (botão some na última página), `:114` (botão presente com próxima página) | botão só com próxima página | ✅ |
| REL-03 | `ReportsScreen.test.tsx:97-98` - página 1 pedida; lista `Rua 21, Rua 22, Rua 23` sem repetir a 22 | acrescenta sem repetir | ✅ |
| Falha na página seguinte | `ReportsScreen.test.tsx:112-114` - aviso, lista mantida, botão disponível | lista preservada | ✅ |

**Check C - Necessary**: `:82-99` → REL-01 a REL-03; `:112-114` cobre a tratativa de erro adicionada nesta tarefa. Check B: asserções sobre o pedido à API e a lista renderizada. Check D: `_frontend/AGENTS.md`.
**Veredito**: REL-01 a REL-03 cobertos.

---

## T16: Aviso de câmera preciso

**Premissas**: o texto do protótipo histórico em `docs/spec/joao/prototipo-fonte-extraida.html` fica como registro e não foi alterado.
**Arquivos**: `CameraPermissionSheet.tsx`; teste `CameraPermissionSheet.test.tsx` (1 novo).
**RED**: `expected 'É com a foto que eu detecto rachadura…' to be 'Eu procuro sinais de fissura, umidade…'`.
**Gate build final**:
- Front (Node 24): `eslint .`, `next typegen`, `tsc --noEmit`, `vitest run` (25 arquivos, 150 testes, 0 falhas) e `next build` → todos com exit 0. Playwright com API simulada contra o build final (`v1-authenticated-layout`, `verificacao-visibilidade`, `captura-downloads`) → 48 aprovados.
- Backend: `mvn -o -B verify` → 659 testes, 0 falhas, 0 erros, 1 ignorado; `jar` e `repackage` executados, exit 0.
- Fora do alcance local: os E2E que dependem do backend real (`relatorio.spec.ts`, `auth*.spec.ts`, `captura.spec.ts` e afins) rodam no CI via `scripts/check-browser.sh`.

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| PRIV-01 | `CameraPermissionSheet.test.tsx:26-28` - texto exatamente igual ao aprovado e sem "ficam só" | aviso com análise por IA | ✅ |

**Check C - Necessary**: `:26-28` → PRIV-01. Check B: asserção sobre o texto renderizado. Check D: `_frontend/AGENTS.md`.
**Veredito**: PRIV-01 coberto. Execução das 16 tarefas concluída.

---

## Correções da validação (rodada 1)

O verificador independente aprovou o gate e matou 25 de 28 mutações. Os 3 sobreviventes apontam testes que cobriam só um valor de um critério com vários valores ou com quantificador. Os testes novos passam no código atual. A discriminação de cada um foi conferida aplicando o mutante com backup do arquivo e restauração (diff vazio depois):

### V1-1: PDF-03 com fotos mistas

**Arquivo**: `RelatorioPdfServiceTest.java:371-389` (novo): ambiente sem achados com uma foto SUFICIENTE (31) e outra INSUFICIENTE (32) → `contains("Sem apontamentos nesta área")`, sem a mensagem de fotos insuficientes (`:386-387`).
**Mutante M11** (`allMatch` → `anyMatch` em `todasInsuficientes`): `Tests run: 18, Failures: 1`, falha exatamente no teste novo. Código restaurado.

### V1-2: CAP-03 com análise FALHOU

**Arquivo**: `CapturaScreen.test.tsx:211-227`, que virou `it.each` com CONCLUIDA e FALHOU (`:213`); asserção `consultasPorFoto(100)).toHaveLength(1)` em `:225`. A troca só acrescenta o caso FALHOU; nenhuma asserção mudou.
**Mutante F10** (só CONCLUIDA entra em `terminaisRef`): falha `não consulta de novo a análise FALHOU…`. Código restaurado.

### V1-3: VER-04 com "mofo" isolado

**Arquivo**: `verification-options.test.ts:26`, que passou a incluir o caso "Mofo no teto" (antes "mofo" só aparecia dentro de "UMIDADE_OU_MOFO_APARENTE", que já casava por "umidade").
**Mutante F01** (termo "mofo" removido): falha `oferece as opções de umidade para Mofo no teto`. Código restaurado.

**Gate das correções**: `RelatorioPdfServiceTest` 18/18; `vitest run CapturaScreen.test.tsx verification-options.test.ts` 33/33. Os gates full e build completos rodam de novo na revalidação.
