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
- **Phase / Task**: Fases 1 e 2 concluídas localmente (T1–T12); T13 próxima.
- **Completed**: Fase1 T1–T6 até dca6a42: backend352/351aprovados/1skip, frontend51 nas duas bases, infra14, lint/tipos/build. Fase2 T7–T12: backend399/398aprovados/1skip históricoPostgreSQL, frontend56 nas duas bases, infra14, lint/tipos/build. Corrigidos conflito de email concorrente500→409 e perda do motivo de sessão expirada. Gates atuais registrados em execucao-fase2.md.
- **In-progress** (file:line): `.specs/features/conformidade-aplicacao/tasks.md:321`, T13 criação de vistoria a iniciar. Fase5 T27–T31 em outro chat/check-out isolado conforme AD-002.
- **Next step**: Executar fase3 T13–T19, depois fase4; integrar fase5 após T26 e revalidar. Usuário aprovou recuperação, dependências previstas e commits locais por tarefa (AD-001).
- **Blockers**: Nenhum para fase3. CIremoto/E2ET32+ pendentes. Oracle está em execução separada; nenhuma prova de Oracle inferida de H2. Smoke externo e ações remotas exigem autorização própria.
- **Uncommitted files**: Alterações concorrentes AGENTS/CLAUDE e docs preservadas fora dos commits da feature. Sem alteração em produção.
- **Branch**: `codex/corrige-cors-producao`, base inicial `2e9229d`.
