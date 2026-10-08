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

### AD-003: Executar jornadas e recuperação em chats isolados

- Data: 2026-10-08. Usuário pediu explicitamente mais chats em paralelo.
- Decisão: fase6 no chat `01a119bf-a5cd-72e0-9bc6-8ccc00a23f81` e fase7 no chat `01a119bf-5c5e-7823-914f-8481effc8d42`, cada um com checkout próprio a partir de `f05b797`.
- Integração após fases predecessoras, com revalidação de dependências e gate do conjunto pelo orchestrador.
- Altera somente logística; contratos, autorização local AD-001 e limite de publicação permanecem.

### AD-004: Executar checklist e relatório em checkout isolado

- Data: 2026-10-08. Usuário solicitou fases em paralelo e autorizou coordenação.
- Decisão: fase 4 T20–T26 executada no checkout gerenciado `/Users/teste/.codex/worktrees/fase4-relatorio/vistoria-mvp`, a partir de `8352042`.
- Integração após T19, com revisão das sobreposições em VistoriaService e gate do conjunto pelo orchestrador.
- Altera somente a sequência logística; contratos e limites locais AD-001/002/003 permanecem. Nenhuma publicação está autorizada.

### AD-005: Retirar homologação de engenheiro do aceite do MVP

- Data: 2026-10-08. O usuário esclareceu que o Vistoria MVP vigente não possui engenheiro.
- Decisão: a jornada de aceite fica restrita a cliente, captura, análise IA, verificação, relatório e recuperação de acesso. `AGUARDANDO_ENGENHEIRO`, fila `/api/vistorias/pendentes` e parecer `/api/vistorias/{id}/analisar` são legado mantido por compatibilidade; T25/T26 ficam adiadas e não bloqueiam o aceite da jornada MVP.
- A decisão não autoriza remoção destrutiva do legado nesta etapa; o código existente continua compilável e classificado no inventário.

### AD-006: Remover o legado de engenharia

- Data: 2026-10-08. Usuário: “acho que é valido remover features legado (como o engenheiro)”; seguir essencialmente o escopo atualizado.
- Decisão: retirar papel, CREA/convite, fila, parecer e estados profissionais da API/domínio/interface. T25/T26 canceladas; T47 comprova a retirada.
- Dados: V14 arquiva campos/status antigos em tabelas sem entidade/API, converte estados para a jornada cliente e só depois remove colunas ativas. Conta, dono, fotos e IA original são preservados; recuperação exige migration corretiva e backup.
- Esta decisão substitui a manutenção por compatibilidade de AD-005.

### AD-007: Publicar após validação integrada

- Data: 2026-10-08. Usuário: “Execute tudo que for necessario pra finalizar o projeto e ao garantir o sucesso, faca o commit e push pro github”.
- Decisão: concluir o escopo aprovado, validar conjunto e verificador independente, criar commits e push da branch para GitHub, acompanhar CI. Não fazer force-push nem incorporar mudanças alheias.
- Limites: evidência local/CI e smoke real continuam separados. Não inventar sucesso Google/OCI/câmera física sem execução.

## Handoff

- **Feature**: `.specs/features/conformidade-aplicacao/spec.md`.
- **Phase / Task**: Fases1–3 T1–T19 e correçãoT45 e conferência documentalT46 concluídas localmente; T25/T26 canceladas; T47 remoção aprovada em andamento.
- **Completed**: Base T1–T12 f39a28c; fase3 adicionou103 casos backend. Gate final `bash scripts/check-quality.sh`:backend502 total/501aprovados/1skip históricoPostgreSQL, frontend56 por base absoluta e/api, infra14, lint/tipos/build. Evidências e commits em execucao-fase3.md.
- **In-progress** (file:line): `.specs/features/conformidade-aplicacao/tasks.md`, T20+ restantes. Fase4 em checkout separado base8352042; fase5 conformeAD-002; fases6/7 conformeAD-003, integração pelo orchestrador.
- **Next step**: Concluir T47, revalidar todas as fases já integradas, fechar T42/T43 e executar verificador T44. Após PASS, publicar branch e acompanhar CI conforme AD-007.
- **Blockers**: Nenhum da fase3. Oracle/E2E/smoke e CI remoto separados/pending. Sinal único de analiseJson null de T17 registrado, não reproduzido posteriormente; não declarada causa nem correção.
- **Uncommitted files**: Trabalho concorrente AGENTS/CLAUDE/docs preservado fora dos commits.
- **Branch**: `codex/corrige-cors-producao`.
