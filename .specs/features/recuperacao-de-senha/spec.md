# Subespecificação: recuperação de senha

**Status:** aprovada para implementação local em 2026-10-08.

## Contrato

- `POST /api/auth/password-recovery-requests` recebe `{ "email": "..." }` e
  sempre retorna `202 Accepted` com a mesma mensagem pública, exista ou não a conta.
- `POST /api/auth/password-resets` recebe `{ "token": "...", "senha": "..." }`
  e retorna `204 No Content` somente quando o token é válido, não expirou e foi
  consumido atomicamente; casos inválidos retornam `400` sem revelar a causa.
- O token tem 32 bytes aleatórios, é enviado uma vez pelo adapter de email e
  somente seu SHA-256 é persistido. TTL fixo de 30 minutos usando `Clock`.
- O adapter padrão é SMTP configurável; testes usam caixa local descartável. Falha
  síncrona de entrega mantém a resposta `202` neutra para não enumerar contas,
  registra a falha no log seguro e invalida o token que não pôde ser entregue.
- A senha nova é armazenada somente como BCrypt. Contas `GOOGLE` não podem ser
  convertidas silenciosamente em contas locais e recebem resposta pública neutra.
- Cada reset incrementa `auth_version`; o JWT carrega essa versão e tokens
  anteriores deixam de ser aceitos, inclusive em requisições concorrentes.
- Há limite de solicitação por email e por IP configurável; a implementação
  local usa janela de 5 solicitações por hora. Atrás de proxy, o IP só é
  resolvido de `X-Forwarded-For` quando o salto imediato pertence a uma lista
  configurável de CIDRs confiáveis; clientes diretos não podem forjar esse
  header.

## Problem Statement

Contas locais precisam recuperar acesso sem enumeração, tokens persistidos em
claro ou invalidação incompleta de sessões.

## Out of Scope

Entrega em provedor pago e ativação de SMTP de produção.

## Assumptions & Open Questions

Os defaults acima foram aprovados; não há perguntas abertas para a execução local.
Open questions: none.

## User Stories

Como cliente, quero solicitar uma recuperação e definir nova senha com segurança.

## Requirement Traceability

| ID | Critério | Evidência |
| --- | --- | --- |
| QA-21 | Contrato fechado antes do código | Este arquivo |
| QA-22 | Jornada implementada e testável | T38–T41 |

## Aceite

- QA-21: os endpoints, adapter, TTL, uso único, conta Google, limite, falha de
  entrega e revogação estão definidos antes do código.
- QA-22: solicitação, email de teste, reset, reuso, expiração, senha anterior e
  login com senha nova são cobertos por testes; nenhum email real é usado.
