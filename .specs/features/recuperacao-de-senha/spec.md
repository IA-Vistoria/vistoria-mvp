# Subespecificação: recuperação de senha

**Status:** aprovada para implementação local em 2026-10-08.

## Contrato

- `POST /api/auth/password-recovery-requests` recebe `{ "email": "..." }` e
  retorna `202 Accepted` com corpo vazio para conta local, Google ou inexistente.
  SMTP desativado retorna `503` para todas; quota excedida retorna `400`
  independentemente de existir conta; formato/DTO inválido segue `400`/`422`.
- `POST /api/auth/password-resets` recebe `{ "token": "...", "senha": "..." }`
  e retorna `204 No Content` somente quando o token é válido, não expirou e foi
  consumido atomicamente; casos inválidos retornam `400` sem revelar a causa.
- O token tem 32 bytes aleatórios, é enviado uma vez pelo adapter de email e
  somente seu SHA-256 é persistido. TTL fixo de 30 minutos usando `Clock`.
- O adapter padrão é SMTP configurável; testes usam caixa local descartável. Consulta e entrega executam em worker com fila de 100 e 1–2 threads, para
  todas as contas, inclusive ausentes/Google. A resposta `202` não espera SMTP
  nem consulta de conta; saturação devolve a mesma resposta neutra, com log
  seguro. A fila é volátil: reinício pode perder solicitações aceitas; o usuário
  pode solicitar de novo respeitando os limites. A confirmação pública não
  promete que o email foi entregue.
- O token é persistido antes do envio; SMTP executa fora da transação. Falha
  invalida o token em nova transação, com log sem conta/token. Defaults de
  produção exigem autenticação, STARTTLS, verificação de identidade e timeouts
  de conexão/leitura/escrita de 5 segundos. SMTP local de teste pode desligar
  autenticação/TLS explicitamente; ativação do provedor real permanece separada.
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

## Revogação após reset (T55)

O token registra a `authVersion` da conta no momento da emissão. O reset compara essa versão atomicamente e a incrementa na mesma transação do consumo. Portanto, todos os links emitidos antes de um reset bem-sucedido ficam inválidos, inclusive links irmãos ainda não usados. Nova solicitação após o reset usa a nova versão. Contas diferentes não se afetam. V15 invalida registros legados sem versão conhecida, preservando-os para histórico; esses usuários precisam solicitar novo link.

## Preparação operacional do SMTP (2026-10-08)

A escolha do provider foi delegada pelo usuário; a preparação local reutiliza
o adapter SMTP e não altera QA-21/QA-22, TTL, fila ou providers de conta.
A ativação real continua separada. Variáveis/secrets vazios preservam configuração
manual; o deploy recusa habilitação sem host, credenciais, remetente, URL HTTPS
e proxies confiáveis, com auth/STARTTLS ativos. O provider continua parametrizado,
sem hostname ou credenciais utilizáveis por padrão.

Execução: `tasks.md`. T1 comprovou 9 testes focados e 7 regressões do helper.
Não há evidência de quota OCI, domínio verificado ou entrega real.

T2/T3: encaminhamento e runbook aprovados localmente, com gate completo
629 backend total/628PASS+1skip,65front por base e53infra. Verificação
independente T4 ainda pendente; ativação e recebimento real não atestados.
