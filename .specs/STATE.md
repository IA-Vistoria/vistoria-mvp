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
- **Phase / Task**: Fases 1–2 concluídas; fase3 T13–T15 concluídas localmente.
- **Completed**: Base T1–T12 f39a28c; fase3 backend 431 total/430 aprovados/1 skip histórico PostgreSQL, evidências atuais em execucao-fase3.md.
- **In-progress** (file:line): `.specs/features/conformidade-aplicacao/tasks.md`, T16 próxima. Fase5 em outro chat isolado conforme AD-002.
- **Next step**: Executar T16–T19, integrar fase5 após T26, revalidar conjunto.
- **Blockers**: Nenhum local. Oracle, E2E, CI remoto e smoke externo permanecem separados/pending.
- **Uncommitted files**: Trabalho concorrente AGENTS/CLAUDE/docs preservado fora do stage.
- **Branch**: `codex/corrige-cors-producao`.
