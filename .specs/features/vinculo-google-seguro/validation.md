# vinculo-google-seguro: relatório de validação

## Validation: vinculo-google-seguro - PASS ✅

_Rodada 1 (verificador independente): FAIL, 1 mutante sobrevivente. Rodada 2 (autor, enxuta): PASS. Ver seção final._

**Motivo principal**: o mutante M7 sobreviveu. Se a checagem de `email_verified` fosse movida para depois do caminho de conta existente, uma identidade Google **não verificada** assumiria a conta LOCAL (senha anulada, provedor trocado) e nenhum teste falharia. O Edge Case 1 da spec ("401 sem alterar nenhuma conta") só é testado com e-mail sem conta. O código atual está correto; falta a prova.

**Date**: 2026-10-09
**Spec**: `.specs/features/vinculo-google-seguro/spec.md`
**Diff range**: `a10a62a..da47f83` (commits `860d8f3`, `da47f83`), branch `claude/sweet-cori-kucm6b`
**Verifier**: sub-agente independente (autor ≠ verificador). O registro `execucao.md` foi tratado como alegação, não como evidência; toda linha citada abaixo foi aberta por mim.
**Decisão**: AD-010 em `.specs/STATE.md` (reversão autorizada do contrato QA-28/T51).

---

## Task Completion

Feature de escopo médio sem `tasks.md`; as tarefas são as etapas implícitas do `execucao.md`.

| Tarefa (implícita) | Status | Notas |
| ------------------ | ------ | ----- |
| `Usuario.vincularGoogle()` | ✅ Feito | `Usuario.java:104-108` |
| Novo fluxo em `loginComGoogle` + `respostaGoogle` | ✅ Feito | `UsuarioService.java:99-131` |
| Troca dos 4 testes do contrato 409 (AD-010) | ✅ Feito | ver Test Integrity |
| E2E `auth-google.spec.ts` | ✅ Feito (não executado) | só roda no CI com a stack Docker |
| AD-010 e notas em QA-28 / EMAIL-05 | ✅ Feito | `STATE.md`, `conformidade-aplicacao/spec.md:129`, `correcoes-pos-revisao/spec.md:152` |
| Prova do Edge Case 1 com conta existente | ❌ Faltando | ver Fix 1 |

---

## Spec-Anchored Acceptance Criteria

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| GLINK-01: Google com e-mail verificado igual ao de conta LOCAL → autentica essa conta | 200, mesmo `usuarioId`, `criadoAgora = false`, nenhuma conta nova | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:116` - `status().isOk()`; `:117` - `jsonPath("$.usuarioId").value(local.getId())`; `:118` - `jsonPath("$.criadoAgora").value(false)`; `:127` - `assertThat(users.count()).isEqualTo(contasAntes)`; `:180-181` (mesmo id e `criadoAgora` false no fluxo de cadastro real); `UsuarioServiceTest.java:102` - `assertFalse(response.criadoAgora())` | ✅ PASS |
| GLINK-02a: invalidar a senha anterior | senha removida; login com a senha antiga recusado | `GoogleLoginIntegrationTest.java:122` - `assertThat(stored.getSenha()).isNull()` (lido do banco, teste sem `@Transactional`); `:188-190` - `POST /api/auth/login` com `SenhaAtacante123!` → `status().isUnauthorized()` e `jsonPath("$.token").doesNotExist()`; `UsuarioTest.java:23` - `assertThat(usuario.getSenha()).isNull()` | ✅ PASS |
| GLINK-02b: revogar os JWT emitidos antes | JWT do cadastro recusado; `auth_version` incrementado | `GoogleLoginIntegrationTest.java:186-187` - `get(.../vistorias/{id})` com `oldBearer` → `status().isUnauthorized()`; `:124` - `getAuthVersion()).isEqualTo(1L)`; `UsuarioServiceTest.java:107` - `verify(jwtService).generateToken("local@example.test", null, "ROLE_CLIENTE", 1L)` | ✅ PASS |
| GLINK-02c: passar a conta para GOOGLE | `auth_provider = GOOGLE` persistido | `GoogleLoginIntegrationTest.java:123` - `getAuthProvider()).isEqualTo(AuthProviderEnum.GOOGLE)`; `UsuarioTest.java:24`; `UsuarioServiceTest.java:104` | ✅ PASS |
| GLINK-03: preservar nome, perfil e vistorias | nome, perfil e vistorias inalterados | `GoogleLoginIntegrationTest.java:119` - `jsonPath("$.nome").value("Conta existente")`; `:125` - `getNome()).isEqualTo("Conta existente")`; `:126` - `getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE)`; `:191-192` - vistoria criada antes → `status().isOk()` e `jsonPath("$.endereco").value("Dados da conta local")` com o JWT Google; `:194` - `getCliente().getId()).isEqualTo(userId)`; `UsuarioTest.java:26-28` | ✅ PASS |
| GLINK-04: coincidência só sem diferenciar maiúsculas → 409 sem alterar a conta | 409; conta segue LOCAL, mesma senha, `auth_version` 0; nenhuma conta nova | `GoogleLoginIntegrationTest.java:137` - `status().isConflict()`; `:138` - `jsonPath("$.token").doesNotExist()`; `:139` - `users.count()).isEqualTo(before)`; `:140-142` - `containsExactly(tuple(AuthProviderEnum.LOCAL, "hash-local-preservado", 0L))`; `UsuarioServiceTest.java:120-127` - `assertThrows(UsuarioConflictException...)`, senha, provedor e versão preservados, `never().save`, `verifyNoInteractions(jwtService, passwordEncoder)` | ✅ PASS (⚠️ ver spec-precision 2) |

**Status**: ✅ GLINK-01 a GLINK-04 com evidência que bate com a spec. ❌ Edge Case 1 sem evidência para conta existente (abaixo). ⚠️ 3 lacunas de precisão da spec.

---

## Edge Cases

| Edge case | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| E-mail Google não verificado | 401 **sem alterar nenhuma conta** | `GoogleLoginIntegrationTest.java:214` - `status().isUnauthorized()`; `:217` - `users.findByEmail(email)).isEmpty()`; `UsuarioServiceTest.java:151-153`. Os dois testes usam e-mail **sem conta existente**. Nenhum teste combina e-mail não verificado com conta LOCAL de mesmo e-mail. Mutante M7 sobreviveu. | ❌ GAP |
| Conta já GOOGLE → login sem nova revogação | 200, mesmo id, JWT Google anterior segue válido, `auth_version` inalterado | `GoogleLoginIntegrationTest.java:197` - `status().isOk()` e `usuarioId` igual; `:198-199` - `googleBearer` anterior → `status().isOk()`; `:200` - `getAuthVersion()).isEqualTo(1L)` | ✅ PASS |
| Conta assumida pede recuperação de senha | 202 neutro, sem gerar link | `GoogleLoginIntegrationTest.java:203` - `mail.isAvailable()` true (caminho real); `:206` - `status().isAccepted()`; `:207-208` - fila drenada e `verify(mail, never()).send(anyString(), anyString())` | ✅ PASS |

- [ ] E-mail não verificado: comportamento correto no código (`UsuarioService.java:103-105` vem antes da busca), mas **sem teste que o prove para conta existente**.
- [x] Login Google repetido: sem nova revogação.
- [x] Recuperação de conta assumida: 202 sem link.

---

## Gate Check

- **Gate command**: `cd _backend && unset JWT_SECRET && mvn -o -B verify` (não há `tasks.md`; comando definido pelo orquestrador)
- **Result**: 662 executados, 0 falhas, 0 erros, 1 ignorado; `BUILD SUCCESS`, exit 0
- **Test count before feature**: 660
- **Test count after feature**: 662
- **Delta**: +2 (`UsuarioTest.vincularGoogleInvalidaSenhaRevogaSessoesEPreservaDados`, `UsuarioServiceTest.loginComGoogleRecusaContaLocalQueDifereSoNaCaixa`); 4 testes substituídos 1:1
- **Skipped tests**: `PostgreSqlMigrationIntegrationTest` - `@Disabled` preexistente ("PostgreSQL não é mais o banco-alvo"); fora do diff
- **Classes do escopo**: `GoogleLoginIntegrationTest` 10/0, `UsuarioServiceTest` 16/0, `UsuarioTest` 6/0
- **Frontend**: ESLint em `e2e/auth-google.spec.ts` exit 0; `tsc --noEmit` exit 0
- **E2E `auth-google.spec.ts`**: não executado (sem daemon Docker nesta sessão). CI-only (`scripts/check-browser.sh`). Revisão por leitura: o fluxo bate com `AuthForm.tsx:59` (`criadoAgora ? "/onboarding" : "/"`), com o 200 e o mesmo `usuarioId`, e prova JWT antigo 401, senha antiga 401 e JWT Google 200.

---

## Test Integrity

| Teste substituído | Novo teste | Estritamente sobre o comportamento revertido? |
| ----------------- | ---------- | --------------------------------------------- |
| `UsuarioServiceTest.loginComGoogleRecusaContaLocalSemModificarCredenciais` | `loginComGoogleAssumeContaLocalComMesmoEmail` (`:92-109`) + `loginComGoogleRecusaContaLocalQueDifereSoNaCaixa` (`:113-128`) | Sim. As asserções de "não altera / 409 / sem JWT" migraram para o caso de caixa diferente, que é onde o contrato antigo ainda vale. Nada enfraquecido. |
| `GoogleLoginIntegrationTest.emailLocalExistenteRetornaConflitoSemJwtNemAlterarConta` | `emailLocalExistenteEntraNaMesmaContaEPassaParaGoogle` (`:112-128`) | Sim. Observação menor: era o único teste HTTP que provava `application/problem+json` e o `detail` do 409 do Google. O 409 que sobrou (caixa diferente, `:137-138`) só confere status e ausência de token. O handler é genérico (`GlobalExceptionHandler.java:66-71`), então o risco é baixo. |
| `GoogleLoginIntegrationTest.cadastroAntecipadoNaoAssociaGoogleERecuperacaoRevogaAcessoAnterior` | `cadastroAntecipadoPerdeAcessoQuandoDonoDoEmailEntraComGoogle` (`:160-209`) | Sim no núcleo. Saíram duas asserções não ligadas à reversão: GET sem token → 401 e `Bearer google-test-token` (id_token cru) → 401. Ambas seguem cobertas de forma equivalente em outros testes (ex.: `DownloadRelatorioIntegrationTest.java:122`, token não-JWT → 401). O fluxo de reset de conta LOCAL que saiu segue coberto em `PasswordRecoveryAcceptanceTest.java:168-184` e `:355-378`. |
| E2E "Google com email LOCAL mostra conflito e não cria sessão" | "Google com o mesmo e-mail da conta com senha entra nela e invalida a senha antiga" (`auth-google.spec.ts:37-72`) | Sim. A antiga verificava o alerta de 409 na UI; a nova verifica 200, sessão, JWT antigo 401, senha antiga 401 e JWT novo 200. |
| Reforço: `contaLocalQueDifereSoNaCaixaRetornaConflitoSemCriarConta` | `GoogleLoginIntegrationTest.java:140-142` | Asserção fortalecida (provedor, hash e `auth_version`). |

Nenhum `@Disabled`, nenhuma asserção não relacionada enfraquecida sem cobertura equivalente. A contagem subiu de 660 para 662.

---

## Discrimination Sensor

Worktree descartável em `scratchpad/wt` (HEAD `da47f83`). Testes alvo: `UsuarioTest, UsuarioServiceTest, GoogleLoginIntegrationTest, GoogleUnconfiguredIntegrationTest, DeployCorsIntegrationTest` (40 testes; baseline sem mutação 40/0).

| Mutation | File:line | Description | Killed? |
| -------- | --------- | ----------- | ------- |
| M1 | `_backend/src/main/java/br/com/vistoriapredial/usuario/domain/Usuario.java:105` | `vincularGoogle` sem `this.senha = null` | ✅ Killed (UsuarioTest, UsuarioServiceTest, 2 testes de integração) |
| M2 | `Usuario.java:107` | sem incrementar `authVersion` | ✅ Killed (JWT antigo passou a valer; 4 testes) |
| M3 | `Usuario.java:106` | sem trocar o provedor para GOOGLE | ✅ Killed (4 testes) |
| M4 | `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java:108` | `findByEmail` → `buscaPorEmail.buscar` (vincula também com coincidência só de caixa) | ✅ Killed (`GoogleLoginIntegrationTest:137` 409→200; `UsuarioServiceTest:120`) |
| M5 | `UsuarioService.java:111-113` | revincula em todo login Google (sem o guarda `LOCAL`) | ✅ Killed (`GoogleLoginIntegrationTest:199` 200→401) |
| M6 | `UsuarioService.java:111-114` | cria conta nova em vez de reaproveitar o match exato LOCAL | ✅ Killed (`GoogleLoginIntegrationTest:180` id 7→8) |
| M7 | `UsuarioService.java:103-105` | checagem de `emailVerificado` movida para depois do caminho de conta existente | ❌ **Survived** → Fix 1 |
| M8 | `UsuarioService.java:99` | `@Transactional(readOnly = true)`: vínculo não persiste | ✅ Killed (`GoogleLoginIntegrationTest:122` e `:187`) |
| M9 | `UsuarioService.java:114` | `criadoAgora = true` para conta assumida | ✅ Killed (6 testes) |
| M10 | `UsuarioService.java:111-114` | JWT gerado com a `authVersion` antiga, antes do vínculo | ✅ Killed (`GoogleLoginIntegrationTest:192` 200→401) |

**Sensor depth**: P0-full (auth), 10 mutações manuais cobrindo todos os ramos novos.
**Result**: rodada 1 com 9/10 mortos e 1 sobrevivente; rodada 2 M7 killed pelo teste novo → 10/10 - PASS ✅
**Isolamento**: `git status --porcelain` do repositório real vazio antes e depois; worktree removida (`git worktree list` só mostra o repositório principal).

---

## Revisão de segurança do caminho de vínculo

O caminho de pre-hijacking está fechado no código atual:

- **Senha antiga**: `senha = null`; `BCryptPasswordEncoder.matches(raw, null)` devolve false (`SecurityConfig.java:87-88`); `LoginRequestDto` exige senha `@NotBlank`. Provado por `GoogleLoginIntegrationTest.java:188-190`.
- **JWT antigo**: `JwtAuthFilter.java:55-61` compara a claim `authVersion` (ausente = 0) com o valor do banco; o incremento derruba o token. Provado por `:186-187`.
- **Persistência**: dirty checking dentro de `@Transactional` (`UsuarioService.java:99`); o teste de integração não é `@Transactional` e lê do banco (`:121-124`). M8 confirma.
- **Login repetido**: guarda `LOCAL` em `UsuarioService.java:111` evita nova revogação. M5 confirma.
- **Recuperação de senha**: `PasswordRecoveryDelivery.java:46` só emite link para LOCAL. Links emitidos antes do vínculo também morrem, porque `UsuarioRepository.resetarSenhaAtomicamente` exige `authVersion == issuedAuthVersion` e o vínculo incrementa a versão. Esse último ponto não tem teste próprio nesta feature.
- **Outros emissores de token**: `register` bloqueia por equivalentes (`UsuarioService.java:54`); `login` falha com senha nula; não existem refresh tokens nem links de compartilhamento.

Achados residuais (não bloqueiam isoladamente, mas devem ser decididos):

1. **Menor - e-mail reservado da demo**: `loginComGoogle` não exclui `DemoDataSeeder.DEMO_EMAIL` (`demo@vistoria.app`). Antes, a conta demo (LOCAL) recebia 409. Agora, quem tiver uma identidade Google verificada desse endereço assume a conta demo: senha anulada, provedor trocado e todas as sessões demo revogadas uma vez. Com demo desligada, o JWT emitido é inútil (`JwtAuthFilter.java:50`), mas a conta é alterada e a API responde 200. `register` e `login` já tratam o endereço como reservado.
2. **Risco de desenho (decisão do usuário)**: AD-010 assume que `email_verified` prova posse atual do e-mail. A porta `GoogleIdentity` não expõe `hd`. Google só é autoritativo para `@gmail.com` e domínios Workspace (`hd`); numa conta Google criada com e-mail de terceiro, `email_verified` pode refletir uma posse antiga (ex.: ex-funcionário). Antes isso dava 409; agora essa identidade assume a conta e **tira a senha do dono atual**. Mitigação possível: assumir só quando o e-mail é `@gmail.com` ou o token traz `hd`; nos demais casos manter 409.
3. **Menor - concorrência**: dois logins Google simultâneos numa conta LOCAL disputam o `@Version`. Não há handler para `OptimisticLockingFailureException` no caminho de auth, então o perdedor deve receber 500. A spec declarou N/A; registro o efeito visível.

---

## Interactive UAT Results

| # | Test | Result | Details |
| - | ---- | ------ | ------- |
| 1 | Login Google na conta cadastrada com senha | ⏭️ Não realizado | Sem app acessível ao usuário nesta sessão |

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | ✅ Método de intenção de 3 linhas e fluxo de 20 linhas; nada além do pedido |
| Surgical changes | ✅ Só `Usuario.java`, `UsuarioService.java`, testes do escopo, E2E e specs/STATE |
| No scope creep | ✅ |
| Matches patterns | ✅ Mesmo estilo de `resetarSenha`; sem setter (`_backend/AGENTS.md` §6); `@Transactional` de escrita (§8) |
| Spec-anchored outcome check (asserted values match spec) | ✅ para GLINK-01..04 e Edge Cases 2-3 |
| Per-layer Coverage Expectation met (domain 1:1 ACs; routes happy+edge+error) | ❌ Caminho de erro "não verificado + conta existente" sem teste (M7) |
| Every test maps to a spec requirement - no unclaimed tests | ✅ |
| Documented guidelines followed: `_backend/AGENTS.md` §6, §8, §10, §12 | ✅ (domínio puro em `UsuarioTest`, Mockito na orquestração, MockMvc + H2 no contrato) |

Observações menores de estilo: `UsuarioServiceTest.java:104,124` usa o nome qualificado `br.com.vistoriapredial.usuario.domain.AuthProviderEnum` em vez de import (padrão já existente no arquivo); `GoogleLoginIntegrationTest.java:142` usa `org.assertj.core.groups.Tuple.tuple` qualificado. `UsuarioServiceTest.java:108` (`never().save(argThat(u -> u != local))`) é uma asserção fraca, mas os demais checks do teste compensam.

---

## Fix Plans

### Fix 1: Edge Case 1 sem prova para conta existente (mutante M7)

- **Root cause**: `emailNaoVerificadoRetorna401SemCriarConta` e `loginComGoogleRejeitaEmailNaoVerificado` usam e-mail sem conta. Nada prova que uma identidade não verificada não assume uma conta LOCAL.
- **Fix task**:
  - What: teste de integração que grava uma conta LOCAL com o e-mail, faz login Google com `emailVerificado = false` e confere 401, `detail` "E-mail do Google não verificado", ausência de token e conta intacta (LOCAL, mesmo hash, `auth_version` 0). Opcional: o mesmo no unitário, com `findByEmail` stubado e `verify(usuarioRepository, never()).findByEmail(any())`.
  - Where: `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java` (e `UsuarioServiceTest.java`).
  - Verify: reaplicar M7 em worktree descartável; o teste novo precisa falhar.
  - Done when: M7 morto e `mvn -o -B verify` verde.
- **Priority**: Major (P0 de auth; o comportamento é a premissa de toda a AD-010)

### Fix 2: Excluir o e-mail reservado da demo do login Google

- **Root cause**: `loginComGoogle` não trata `DEMO_EMAIL` como reservado, ao contrário de `register` e `login`.
- **Fix task**: recusar (401 ou 409, a definir na spec) login Google com `DEMO_EMAIL`, sem alterar a conta; teste de integração correspondente. Precisa de decisão do usuário sobre o status.
- **Priority**: Minor

### Fix 3 (decisão, não implementação): autoridade do Google sobre o domínio

- **Root cause**: AD-010 trata qualquer `email_verified` como prova de posse.
- **Fix task**: decidir se o vínculo automático fica restrito a `@gmail.com` ou tokens com `hd`; se sim, expor `hd` em `GoogleIdentity`, ajustar `loginComGoogle` e cobrir os dois ramos.
- **Priority**: a decidir pelo usuário (segurança)

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| GLINK-01 | Implementing | ✅ Verified |
| GLINK-02 | Implementing | ✅ Verified |
| GLINK-03 | Implementing | ✅ Verified |
| GLINK-04 | Implementing | ✅ Verified |
| Edge Case 1 (não verificado sem alterar conta) | - | ❌ Needs Fix (Fix 1) |

A feature não fica Done enquanto Fix 1 não for feito e revalidado. `spec.md` não foi editado por este verificador; a atualização fica para o orquestrador.

---

## Spec-precision gaps

1. O Edge Case 1 é preciso ("sem alterar nenhuma conta"), mas o teste cobre só o caso sem conta. É gap de teste, não de spec.
2. GLINK-04 diz "409" sem citar `application/problem+json` nem o `detail`. O contrato anterior (QA-28) exigia ambos, e o 409 restante do Google não os confere em nível HTTP.
3. A spec não trata o e-mail reservado da demo nem a autoridade do Google sobre o domínio (`hd`) no Implicit Requirements Sweep (linha "Auth boundaries").

---

## Summary

**Overall**: ✅ Ready (rodada 2 do autor; ver seção final)

**Spec-anchored check**: 4/4 ACs com evidência que bate com a spec; 2/3 Edge Cases; 3 lacunas de precisão
**Sensor**: 9/10 killed (M7 sobreviveu)
**Gate**: 662 executados, 0 falhas, 1 ignorado preexistente; lint e tsc do front limpos; E2E só no CI

**What works**: a conta LOCAL é assumida pelo mesmo id; a senha e os JWT antigos morrem de fato, inclusive no banco; o login repetido não revoga de novo; a recuperação fica neutra; contas legadas de caixa diferente seguem 409 sem alteração.

**Issues found**: Fix 1 (teste do e-mail não verificado com conta existente) bloqueia. Fix 2 e Fix 3 pedem decisão do usuário.

**Next steps**: implementar Fix 1, reaplicar M7 e revalidar; levar Fix 2 e Fix 3 ao usuário.

---

## Rodada 2 (autor, enxuta) — 2026-10-09

Por limite de orçamento do usuário, esta rodada foi executada pelo autor, e não por um verificador novo. Ela cobre só os gaps acima:

| Gap da rodada 1 | Correção | Evidência |
| --------------- | -------- | --------- |
| 1. Edge Case 1 sem conta LOCAL existente; M7 sobreviveu | Teste `emailNaoVerificadoNaoAssumeContaLocalExistente`: 401 com detalhe, sem token, conta LOCAL intacta (hash e `auth_version` 0) | Mutante M7 (checagem de verificado movida para depois do caminho de conta existente) aplicado com backup: `Tests run: 12, Failures: 1`, falha exatamente nesse teste; código restaurado |
| 2. E-mail reservado da demo | `loginComGoogle` responde 409 "Endereço reservado para a conta demo." antes de qualquer busca; Edge Case novo na spec | `emailReservadoDaContaDemoNaoEntraPeloGoogle`: RED `Status expected:<409> but was:<200>`, depois GREEN |
| 4. 409 restante sem problem+json/detalhe | Asserções de `contentType` problem+json e `detail` no teste da conta legada; GLINK-04 ficou precisa na spec | `GoogleLoginIntegrationTest` 12/12 |
| 3. Restringir vínculo a domínios em que o Google é autoritativo (`@gmail.com`/`hd`) | Não implementado: decisão do usuário, registrada como pendência | — |

**Gate**: `mvn -o -B verify` → 664 testes, 0 falhas, 0 erros, 1 ignorado preexistente; exit 0.
**Veredito da rodada 2**: PASS para GLINK-01 a 04 e Edge Cases, com a ressalva de que a reverificação foi feita pelo autor. A pendência 3 continua aberta para decisão.

