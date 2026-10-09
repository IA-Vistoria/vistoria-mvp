# Vínculo seguro entre cadastro com senha e login Google Specification

## Problem Statement

Quem se cadastra com e-mail e senha e depois toca "Entrar com Google" usando o mesmo e-mail recebe hoje 409 ("E-mail já cadastrado com senha"). O bloqueio veio da T51 (conformidade-aplicacao, QA-28). O cadastro com senha não comprova a posse do e-mail, e a associação automática permitiria que um cadastro antecipado malicioso dividisse a conta com o dono real. O usuário decidiu em 2026-10-09 liberar esse login, desde que sem reabrir essa brecha (AD-010).

## Goals

- [ ] O dono de um Gmail entra com Google na conta que ele mesmo cadastrou com senha, sem perder vistorias.
- [ ] Um cadastro antecipado feito por outra pessoa com esse e-mail perde todo acesso no primeiro login Google do dono.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Manter senha e Google ao mesmo tempo na mesma conta | Exige marcar o vínculo no banco (migration); decisão do usuário: a conta passa a entrar só com Google |
| Verificação de posse do e-mail no cadastro com senha | Feature própria |
| Vincular contas antigas cujo e-mail difere só em maiúsculas | Decisão do usuário: não liberar acesso com caixa diferente |
| Aviso na tela de que a conta passou a entrar com Google | Melhoria de UX separada |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Login Google com o mesmo e-mail de conta com senha | Entra na conta existente; no primeiro login a senha é invalidada, as sessões anteriores são revogadas e a conta passa a entrar com Google | Google comprova a posse do e-mail; invalidar a senha tira o acesso de um cadastro antecipado malicioso | y (2026-10-09) |
| Comparação de "mesmo e-mail" | E-mail do Google normalizado (trim e minúsculas) igual ao e-mail gravado | Contas novas já gravam o e-mail normalizado; o Google devolve o e-mail em minúsculas | y (2026-10-09) |
| Conta com senha cujo e-mail difere só em maiúsculas (dado legado) | Segue 409, sem alterar a conta (EMAIL-05) | Decisão do usuário: não liberar acesso com caixa diferente | y (2026-10-09) |

**Open questions:** none.

---

## User Stories

### P1: Entrar com Google na conta cadastrada com senha ⭐ MVP

**User Story**: Como pessoa que se cadastrou com e-mail e senha, quero entrar pelo botão do Google com o mesmo e-mail e continuar com as minhas vistorias.

**Why P1**: Pedido do usuário; o 409 atual impede um caminho natural de login.

**Acceptance Criteria**:

1. WHEN o login Google traz e-mail verificado igual ao e-mail gravado de uma conta LOCAL THEN o sistema SHALL autenticar essa conta, devolvendo o mesmo `usuarioId` e `criadoAgora = false`, sem criar conta.
2. WHEN essa conta LOCAL é assumida pelo login Google THEN o sistema SHALL invalidar a senha anterior, revogar os JWT emitidos antes e passar a conta para o provedor GOOGLE.
3. WHEN essa conta LOCAL é assumida pelo login Google THEN o sistema SHALL preservar nome, perfil e as vistorias da conta.
4. IF o e-mail do Google só coincide com o de uma conta LOCAL sem diferenciar maiúsculas THEN o sistema SHALL responder 409 `application/problem+json` com o detalhe "E-mail já cadastrado com senha. Entre com sua senha ou recupere o acesso." sem alterar a conta.

**Independent Test**: Integração com Google simulado: cadastro com senha, login Google com o mesmo e-mail (200, mesmo id), senha e JWT antigos recusados, vistoria preservada; conta legada com maiúscula segue 409.

---

## Edge Cases

- IF o Google informa e-mail não verificado THEN o sistema SHALL manter 401 sem alterar nenhuma conta.
- WHEN a conta já é GOOGLE THEN o sistema SHALL manter o login atual, sem nova revogação de sessões.
- IF o e-mail do Google é o endereço reservado da conta demo THEN o sistema SHALL responder 409 sem criar nem alterar conta.
- WHEN uma conta assumida pede recuperação de senha THEN o sistema SHALL manter a resposta neutra 202 sem gerar link, como para qualquer conta GOOGLE.

## Implicit Requirements Sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | Comparação pelo e-mail normalizado (GLINK-01) |
| Failure / partial-failure states | GLINK-04: 409 sem efeito colateral |
| Idempotency / retry / duplicates | Segundo login Google na conta assumida não revoga de novo (Edge Cases) |
| Auth boundaries & rate limits | GLINK-02 revoga senha e sessões do cadastro antecipado; rate limit N/A because o endpoint Google não tem limite próprio hoje |
| Concurrency / ordering | Dois logins Google simultâneos na mesma conta: `@Version` do usuário rejeita um; N/A para teste dedicado because exige corrida de transações fora do escopo |
| Data lifecycle / expiry | GLINK-02 (senha removida, `auth_version` incrementado) |
| Observability | N/A because nenhum processo novo |
| External-dependency failure | N/A because a verificação do id_token não muda |
| State-transition integrity | GLINK-02: LOCAL → GOOGLE só por identidade Google verificada |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| GLINK-01 | P1: Entrar com Google na conta cadastrada (AC1) | Execute | Verified |
| GLINK-02 | P1: Entrar com Google na conta cadastrada (AC2) | Execute | Verified |
| GLINK-03 | P1: Entrar com Google na conta cadastrada (AC3) | Execute | Verified |
| GLINK-04 | P1: Entrar com Google na conta cadastrada (AC4) | Execute | Verified |

**Coverage:** 4 total, 4 mapped to Execute, 0 unmapped.

---

## Success Criteria

- [ ] GLINK-01 a GLINK-04 com teste que falha sem a mudança e passa com ela.
- [ ] Gates verdes: `mvn verify` no backend; E2E `auth-google.spec.ts` atualizado para o novo contrato (roda no CI).
