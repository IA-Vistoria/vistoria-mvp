# Execução fase 7 — recuperação de senha

## Resultado

T37–T41 parcialmente implementados no worktree isolado. A subespecificação foi validada
antes do código. O adapter SMTP é configurável; a caixa local descartável só
existe no perfil de teste e SMTP de produção continua desativado.

## Evidências

| Critério | Evidência | Resultado |
| --- | --- | --- |
| QA-21 | `.specs/features/recuperacao-de-senha/spec.md:1-47`; migrations `V13` | contrato, TTL 30 min, hash, Google, falha e revogação definidos |
| QA-22 | `PasswordRecoveryService.java:11`; `PasswordRecoveryController.java:4`; `AuthForm.tsx:205`; rotas `/recuperar-senha` e `/reset-password` | fluxo local implementado; E2E real pendente do harness da fase 6 |

## Validações executadas

- `python3 /tmp/vistoria-tlc-spec-driven/scripts/validate_spec.py .../spec.md`: 0 erros, 0 avisos.
- `_backend/./mvnw -q -DskipTests compile`: aprovado.
- `_backend/./mvnw -q test -Dtest=UsuarioTest,AuthSecurityIntegrationTest`: contexto H2/Flyway v13 iniciado e testes focados executados; sem chamadas externas.
- `_frontend/npm ci`: dependências instaladas; auditoria reportou 5 vulnerabilidades preexistentes do lock/dependências.
- `_frontend/npm run lint`: aprovado.
- `_frontend/npm run build`: aprovado, incluindo as rotas novas.
- `_backend/./mvnw -q test -Dtest=PasswordRecoveryAcceptanceTest,AuthControllerTest`: 14 testes,
  14 aprovados, 0 falhas, 0 skips; cobre HTTP/JPA, hash-only, TTL exato, reuso,
  BCrypt, JWT anterior/novo, link fragmento, SMTP indisponível, limite por email/IP
  e reinício de janela, além de dois resets concorrentes com exatamente um sucesso.
- `_backend/./mvnw -P oracle-it -Dtest=NoSuchTest -Dsurefire.failIfNoSpecifiedTests=false
  -Dit.test=PasswordRecoveryOracleIT -DfailIfNoSpecifiedTests=false verify`: 1 teste
  Oracle, 1 aprovado, 0 falhas, 0 skips; Flyway executou V13 em Oracle Free 23.5.

## Limitações

Ainda não executei SMTP configurado com caixa local do harness, nem E2E real com
navegador; T41 permanece aberta. O
primeiro OracleIT falhou com ORA-01408 por índice redundante e foi corrigido
removendo o índice explícito, preservando a constraint `UNIQUE`.
