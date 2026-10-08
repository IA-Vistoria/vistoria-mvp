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

### AD-008: Mergear a main e acompanhar deploy

- Data: 2026-10-08. Usuário: “Tem que fazer o merge pra main”.
- Decisão: após gates e verificador, criar PR, observar CI do HEAD, mergear sem bypass e acompanhar qualidade/deploy do SHA main. A autorização inclui deploy automático e migrations versionadas do release.
- Preservar alterações alheias; sem force-push. Smoke externo Google/SMTP/OCI/celular continua evidência separada, nunca presumido por readiness.

### AD-009: Preservar a ocorrência de revisão sem atribuir correção

- Data: 2026-10-08. Decisão técnica após três tentativas de diagnóstico: browser4 registrou409 no segundo contexto; 20casos dirigidos+50relatório+100instrumentados passaram sem mudança funcional.
- Causa inconclusiva; não inventar versão enviada pela UI, retirar assertions ou retries para ocultar. T56 passa a registrar diagnóstico/logs; manter ocorrência como acompanhamento do mantenedor, sem declarar corrigida.
- Novo browser completo e CIHEAD continuam obrigatórios antes do merge. Qualquer repetição da falha bloqueia o gate; falha anterior não é apagada. A release não é garantia de ausência de intermitência.

## Handoff

- **Feature**: `.specs/features/conformidade-aplicacao/spec.md`.
- **Phase / Task**: release PR11 concluída; T61/T62 diagnóstico aprovados, T63 certificados corrigidos, T64 WWW aprovada localmente, publicação pendente; T65 verificação independente PASS local. T25/T26 canceladas por AD-006.
- **Completed**: PR11 merge9e27aed, CI37768230180/main37769744159:625/624+1skip,17Oracle,63front por base,33infra,62browser/0flaky; deploy37771227570 SHA exato. T61/T62:35infra,2mutantes detectados, workflow real37799624451 leu backend/nginx. T63:19Google e626backend/625PASS+1skip. Commits posteriores da main até2e72260 incorporados sem descarte.
- **In-progress**: T64 defaults apex+WWW, preservação de configuração explícita, CORS focado7PASS e infra35PASS; gate completo do autor aprovado629backend/628PASS+1skip,63front por base,lint/types/build e35infra. Log produtivo confirmou POST Google403 com referrerWWW; preflight externo confirmou WWW403/apex200/terceiro403 antes da correção. T65 fresh após66d25b6 passou: gate próprio completo,5mutantes mortos por assertions/0erros, controles26backend+35infra,602arquivos conferidos; somente2appends documentais autorizados.
- **Next step**: commit documental T65, push/PR autorizado e CI do HEAD; merge sem bypass, qualidade da main e deploy SHA exato; repetir smoke WWW e tentativa Google humana.
- **Limitations**: ação Claude3d25153e preservada sem integração; diagnóstico parcial não prova ausência de bug. Console informado usa duas origens autorizadas, mas branding de produção pendente; callback de redirecionamento não é usado pelo fluxo GIS atual. Google real após fix não atestado. SMTP, OCI e câmera física permanecem separados; ObjectStorage fora do escopo entregue. DNS local pode retornar respostas antigas do apex; certificado HTTPS nunca foi ignorado. T56 ocorrência409 anterior inconclusiva permanece em acompanhamento; segurança parcial117/552 com cincoP2, sem ampliar alegação de cobertura.
- **Uncommitted files**: trabalho alheio AGENTS/CLAUDE/docs preservado fora dos commits.
- **Branch**: `codex/debug-logs-producao`.
