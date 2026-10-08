# Execução fase 7 — recuperação de senha

## Resultado

T37–T41 implementados no worktree isolado. A subespecificação foi validada
antes do código. O adapter SMTP é configurável; a caixa local descartável só
existe no perfil de teste e SMTP de produção continua desativado.

## Evidências

| Critério | Evidência | Resultado |
| --- | --- | --- |
| QA-21 | `.specs/features/recuperacao-de-senha/spec.md:1-47`; migrations `V13` | contrato, TTL 30 min, hash, Google, falha e revogação definidos |
| QA-22 | `PasswordRecoveryService.java`; `PasswordRecoveryController.java`; `AuthForm.tsx:205`; rotas `/recuperar-senha` e `/reset-password` | fluxo local implementado e exercitado por teste de navegador com caixa local |

## Validações executadas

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
- No checkout temporário do harness, `E2E_BASE_URL=http://127.0.0.1:8287 npx playwright test e2e/password-recovery.spec.ts --project=chromium`:
  1 teste de navegador aprovado; cadastro real, entrega na caixa local, reset,
  rejeição da senha anterior e login com a nova senha.
- `_backend/./mvnw -P oracle-it -Dtest=NoSuchTest -Dsurefire.failIfNoSpecifiedTests=false
  -Dit.test=PasswordRecoveryOracleIT -DfailIfNoSpecifiedTests=false verify`: 1 teste
  Oracle, 1 aprovado, 0 falhas, 0 skips; Flyway executou V13 em Oracle Free 23.5.

## Limitações

O teste E2E usou um checkout temporário do harness da fase 6, com porta exclusiva
e perfil `test`; SMTP pago/externo não foi acionado. O primeiro OracleIT falhou
com ORA-01408 por índice redundante e foi corrigido removendo o índice explícito,
preservando a constraint `UNIQUE`.
