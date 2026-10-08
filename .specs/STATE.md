# STATE

## Decisions

### AD-001: Executar a conformidade completa

- Data: 2026-10-08. Usuário: “pode prosseguir com tudo”.
- Decisão: executar as oito fases, incluindo recuperação de senha; instalar dependências de teste previstas e criar commits locais por tarefa. Abordagem híbrida aprovada.
- Delegação: usuário escolheu “Usar agentes por fase”; fases sequenciais e verificador independente ao fim.
- Limite: nenhum push/deploy ou migration em produção está autorizado por esta decisão.

### AD-002: Executar Oracle em outro chat isolado

- Data: 2026-10-08. O usuário pediu outro chat para avançar outras fases.
- Decisão: fase 5 T27–T31 executada em paralelo no chat `01a119ad-d3f3-73c3-8d6b-f0c8962c9db8`, checkout isolado a partir de `dca6a427a9c40edeac65e7b0fca18fd5f07729c5`.
- A solicitação altera explicitamente a sequência logística do TLC. Integração após T26, com revalidação do conjunto e revisão de conflitos.
- Não altera contrato funcional nem autoriza publicação.

## Handoff

- **Feature**: `.specs/features/conformidade-aplicacao/spec.md`.
- **Phase / Task**: Fase 2 autenticação, T7–T11 concluídas; T12 próxima.
- **Completed**: Fase 1 T1–T6, commits locais até dca6a42. Gate final fase 1: backend 352 total/351 aprovados/1 skip histórico PostgreSQL; frontend 51 aprovados nas duas bases; infra 14; lint/tipos/build aprovados. T7: backend 353 total/352 aprovados/1 skip e frontend 52 nas duas bases.
- **In-progress** (file:line): `.specs/features/conformidade-aplicacao/tasks.md:250`, T12 JWT/filtros/owner/CORS/RFC9457 e sessão expirada.
- **Next step**: Executar T8–T12 sequencialmente com commits locais por tarefa. Usuário aprovou recuperação, dependências previstas e execução por agentes por fase (AD-001).
- **Blockers**: Nenhum para fase 2. CI remoto, Oracle T27 e E2E T32+ pendentes. Smoke externo e ações remotas exigem autorização própria.
- **Uncommitted files**: Alterações concorrentes AGENTS/CLAUDE e docs preservadas fora dos commits da feature. Sem alteração em produção.
- **Branch**: `codex/corrige-cors-producao`, base inicial `2e9229d`.
