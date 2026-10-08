# Execução fase 7 — recuperação de senha

## Resultado

T37–T41 implementados no worktree isolado. A subespecificação foi validada
antes do código. O adapter SMTP é configurável; a caixa local descartável só
existe no perfil de teste e SMTP de produção continua desativado.

## Evidências

| Critério | Evidência | Resultado |
| --- | --- | --- |
| QA-21 | `.specs/features/recuperacao-de-senha/spec.md:1-47`; migrations `V13` | contrato, TTL 30 min, hash, Google, falha e revogação definidos |
| QA-22 | `PasswordRecoveryService.java`; `PasswordRecoveryController.java`; `AuthForm.tsx:205`; rotas `/recuperar-senha` e `/reset-password` | fluxo local implementado e exercitado por Vitest, SMTP descartável e navegador com caixa local |

## Validações executadas

Os critérios T37–T41 estão implementados e cobertos localmente; o fechamento
formal da tarefa T41 permanece dependente do Verifier T44, que deve gerar o
`validation.md` independente.

- `python3 /tmp/vistoria-tlc-spec-driven/scripts/validate_spec.py .../spec.md`: 0 erros, 0 avisos.
- `_backend/./mvnw -q -DskipTests compile`: aprovado.
- `_backend/./mvnw test`: 431 testes, 0 falhas, 0 erros, 1 skip; BUILD SUCCESS.
- `_backend/./mvnw -q test -Dtest=UsuarioTest,AuthSecurityIntegrationTest`: contexto H2/Flyway v13 iniciado e testes focados executados; sem chamadas externas.
- `_frontend/npm ci`: dependências instaladas; auditoria reportou 5 vulnerabilidades preexistentes do lock/dependências.
- `_frontend/npm run lint && npm test -- --run && npm run build`: lint aprovado; 9 arquivos e 56 testes Vitest aprovados; build aprovado, incluindo as rotas novas.
- `_backend/./mvnw -q test -Dtest=PasswordRecoveryAcceptanceTest,AuthControllerTest`: 16 testes,
  16 aprovados, 0 falhas, 0 skips; cobre HTTP/JPA, hash-only, TTL exato, reuso,
  BCrypt, JWT anterior/novo, link fragmento, SMTP indisponível, limite por email/IP
  e reinício de janela, falha de entrega sem enumeração, burst concorrente e dois
  resets concorrentes com exatamente um sucesso.
- `_backend/./mvnw -q -Dtest=ClientIpResolverTest,SmtpPasswordMailSenderIntegrationTest test`:
  5 testes aprovados; cobre spoofing de `X-Forwarded-For`, cadeia atrás de CIDR
  confiável, entrega com endereço/link em GreenMail e falha de conexão.
- `_backend/./mvnw test`: 436 testes executados, 0 falhas, 0 erros e 1 skip.
- `_frontend/npm run lint && npx tsc --noEmit && npm test -- --run && npm run build`:
  aprovado; 11 arquivos e 62 testes Vitest aprovados, além do build de produção.
- `_frontend/E2E_PORT=8183 E2E_BASE_URL=http://127.0.0.1:8183 npm run test:e2e -- --reporter=list`:
  12 testes de navegador aprovados em Chromium e mobile, incluindo os 3 cenários
  de recuperação em cada projeto: cadastro/entrega/reset/login, token inválido e
  reuso do token.
- `_frontend/npm test -- --run src/app/recuperar-senha/page.test.tsx src/app/reset-password/page.test.tsx`:
  6 testes de componente aprovados; cobre confirmação neutra, teclado, loading,
  erro, reenvio, reset válido e tokens inválido/expirado/reusado.
- `_frontend/npm run lint && npx tsc --noEmit && npx playwright test --list`:
  aprovado; 12 testes E2E descobertos em 3 arquivos.
- `_backend/./mvnw -P oracle-it -Dtest=NoSuchTest -Dsurefire.failIfNoSpecifiedTests=false
  -Dit.test=PasswordRecoveryOracleIT -DfailIfNoSpecifiedTests=false verify`: 1 teste
  Oracle, 1 aprovado, 0 falhas, 0 skips; Flyway executou V13 em Oracle Free 23.5.

## Limitações

O E2E versionado usa o harness da fase 6, porta configurável, rede Docker isolada,
perfil `test` e caixa local montada; SMTP pago/externo não foi acionado. O
verificador independente T44 ainda precisa gerar `validation.md`. O primeiro OracleIT falhou
com ORA-01408 por índice redundante e foi corrigido removendo o índice explícito,
preservando a constraint `UNIQUE`.

## Mapa T41 — critérios e assertivas

| Critério | Evidência e valor verificado |
| --- | --- |
| Sucesso via email, reset e nova senha | `page.test.tsx:28` confirma email; `reset-password/page.test.tsx:40` confirma token/senha; E2E `password-recovery.spec.ts:23,28,33` confirma navegação, rejeição da antiga e login novo. |
| Token inválido | `reset-password/page.test.tsx:60-64` e E2E `password-recovery.spec.ts:41-44` confirmam mensagem neutra e ausência de navegação. |
| Token expirado | `reset-password/page.test.tsx:45-64` parametriza o caso `expirado` com erro 400 e confirma a mesma mensagem pública; TTL real é validado no `PasswordRecoveryAcceptanceTest`. |
| Token reusado | `reset-password/page.test.tsx:45-64` parametriza `reusado`; E2E `password-recovery.spec.ts:47-63` consome o link e confirma rejeição posterior. |
| Falha de entrega sem sucesso falso | `PasswordRecoveryAcceptanceTest.falhaDeEntrega...` compara 202/corpo vazio para local, inexistente e Google e confirma token invalidado; `SmtpPasswordMailSenderIntegrationTest:28-49` prova entrega e falha no servidor descartável. |
| Loading, erro, reenvio e teclado | `recuperar-senha/page.test.tsx:25,51,55-62` confirma Enter, botão desabilitado, erro e três tentativas; `reset-password/page.test.tsx:39,64` confirma loading e reabilitação. |
| IP atrás de proxy sem spoofing | `ClientIpResolverTest:11-28` cobre cliente direto, CIDR confiável e salto fora da confiança; configuração efetiva está em `application.properties` e `docker-compose.e2e.yml`. |
