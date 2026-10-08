# Execução fase 7 — recuperação de senha

## Resultado

T37–T41 parcialmente implementados no worktree isolado. A subespecificação foi validada
antes do código. O adapter padrão grava uma caixa local descartável; SMTP de
produção continua desativado.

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

## Limitações

Não executei Oracle isolado, testes específicos de aceitação, concorrência,
SMTP configurado nem E2E real com navegador + caixa SMTP porque os harnesses
estão em outros checkouts; T38–T41 permanecem abertas.
