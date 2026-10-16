# STATE

## Plano final de melhoria — chat, IA, checklist e PDF (15/10/2026)

- Pedido do dono: vistoria bem guiada e assertiva, chat orgânico, checklist/PDF reais,
  melhor front-end sem quebrar o existente. Modo: auditoria + plano + correções provadas.
- Artefatos: `GUIA-FINAL-MELHORIAS-2026-10-15.md` (visão e decisões),
  `GUIA-MELHORIAS-UX-2026-10-15.md` (diagnóstico de tela) e
  `features/melhoria-final-ia-checklist-pdf-2026-10-15/` (`spec`/`design`/`tasks`/`validation`).
- **Onda 0 executada** (artigo no chat, inferência com palavra inteira e negação,
  temperatura do Gemini, contraste/ARIA/ícone/manifest). Backend 1038 testes/0 falhas;
  frontend 614/615 por base (1 falha preexistente de `Blob` Node22×jsdom, reproduzida na
  árvore limpa); E2E 141 pass; axe 0 em 10 rotas×2 viewports. Ver `validation.md`.
- **Ondas 1–6 planejadas, não executadas.** Ordem: medir (golden set) → playbook →
  catálogo/conferências → PDF → UX → encerramento. Não declarar precisão de IA: nada foi medido.
- Decisões abertas do dono: D1 (texto do modelo no chat; recomendado **não**), D2 (provedor
  de produção), D3 (ativar complemento), D4 (conferências no PDF), D5 (telemetria de
  decisões), D6 (assistente livre; fora do MVP). Detalhes no guia final.
- **Decisões do dono (15/10):** D2 — produção roda **Gemini `gemini-3.8-flash`** (o prompt
  `gemini-visual-v2` é o que importa melhorar primeiro; temperatura já fixada em 0,1). D7 —
  **o PDF não mostra provedor/modelo/prompt** (informação estratégica); T4.4 descartada.
- Executado depois da Onda 0: playbook (Onda 2), pedidos do playbook no PDF (T4.2), resumo na
  1ª página do PDF (T4.1), rolagem pelo começo da resposta nova na captura (T2.5), kit golden
  (T1.1, sem fotos reais). Evidências em `validation.md`.
- **15/10 (tarde):** D5 = não (T1.4 cancelada). D3 = ligar o complemento fotográfico,
  validado ponta a ponta (tela de retorno focada corrigida) e repassado pelo deploy
  (`APP_CAPTURA_COMPLEMENTO_ENABLED`, padrão `false`; o dono cria a variável no GitHub).
  **AD-018 — Interface premium (direção A, aprovada pelo dono):** o lilás sai, entra a família
  sálvia (`--tint*`), títulos em Fraunces (OFL, local), sombras em camadas e raios 12–20 px;
  tokens oficiais do v1 (`--ink`, `--canvas`, `--border`, `--primary`) mantidos. A referência
  `prototipo/v1/` passa a valer para estrutura e fluxo, não para o acabamento visual.
  Ver `features/interface-premium-2026-10-15/`.
- **AD-019 — Alto padrão v2 (pedido do dono):** superfícies de prestígio em verde-tinta com grão,
  champanhe como realce raro, fundo papel com aurora, Perfil em lista agrupada, agendamento em
  faixa de dias + horários; horário agendado lido/escrito sempre no fuso de São Paulo (corrige
  deslocamento fora de UTC-3). Spec `interface-premium-2026-10-15/spec-v2-alto-padrao.md`.
- **AD-020 — Painel do imóvel v3 (decisão delegada pelo dono):** após pesquisa com 37 apps, o
  verde fica como marca/ação e ganha camada de significado: cores de gravidade, tom e ícone por
  ambiente, herói do relatório com número dominante e frase-resumo derivada das contagens, Início
  com cabeçalho claro e blocos-filtro numéricos. Spec `interface-premium-2026-10-15/spec-v3-painel.md`.
- **AD-021 — Revisão final de ponta a ponta (pedido do dono):** gravidade com um vocabulário só
  (Atenção/Checar/Leve) em checklist, verificação, relatório e listas; textos do chat e do PDF com
  concordância e preposição contraída por elemento (front e back iguais); prompt do Gemini com listas
  fechadas de `elementCode`/`defectCode` (`gemini-visual-v3`); mostrar/ocultar senha; data das fotos no
  relatório sem tratá-la como data da visita (mantém U03). Spec `interface-premium-2026-10-15/spec-revisao-final.md`.
- **AD-022 — Acabamento de UX pós-deploy (auditoria do dono com outro agente, reproduzida no código):**
  "Hoje" nunca recebe horário passado; cabeçalho de Ambientes sem rolagem horizontal (era 395 px em telas
  de 320–390 px); textos funcionais ≥ 12 px; PDF com singular no cabeçalho e selo "Relatório parcial" no
  topo. **"Parcial" = mesma regra da tela de confirmação:** lacuna de cobertura, apontamento não avaliado,
  esclarecimento por foto sem conclusão ou ponto dispensado após falha técnica. **Item marcado como "não
  existe no imóvel" não torna o relatório parcial.** Selo só no PDF. Fora do escopo: PDF acessível
  (PDF/UA, exige teste de viabilidade por causa da fonte embutida) e data passada no campo nativo
  "Outra data e hora". Spec e validação em `features/acabamento-ux-2026-10-15/`.
- **AD-023 — Captura ponto a ponto (pedido do dono, decisão delegada):** visão geral não cobre item; foto de
  detalhe cobre só o alvo pedido e só se a IA o listar (2ª foto suficiente do mesmo alvo cobre mesmo assim);
  prompt `gemini-visual-v4`; fotos ordenadas por id (`@OrderBy`). Substitui E11/“cobertura = IA disse que aparece”.
  Spec e validação em `features/captura-ponto-a-ponto-2026-10-15/`. Não publicado.
- Atenção (não alterado): a Política de Privacidade cita "OCI Generative AI" e "Google Gemini";
  remover nomes é decisão jurídica (LGPD, transparência sobre compartilhamento).
- Preservação: sem push de PR/deploy/DDL; `graphify-out/` fora do commit (regenerado:
  7332 nós/20953 arestas/354 comunidades, AST local).

## Entrega publicada — complemento fotográfico e clareza (14/10/2026)

- Usuário inicialmente autorizou finalizar localmente. Depois, nesta retomada,
  pediu explicitamente: “Quando finalizar, faça o pull request e o deploy”.
  Publicação e release pelo CI/CD existente estão agora autorizadas; sem bypass,
  SSH manual, novas credenciais ou ativação de complemento/provider pago.
- Worktree existente .claude/worktrees/handoff-ia-vistoria-recovery-717587,
  branch claude/complemento-fotografico, base da retomada 12d59ae.
- C01–C12/U01–U04 recuperados; correções finais b3a0959. C13 e documentação de
  U05 encerrados localmente. Item manual ampliado de U05 permanece parcial.
  Ler validation.md/handoff.md das duas features, sem reimplementar tarefas.
- Gate canônico atual exit0: backend1010 contabilizados/1skip/0falhas, Vitest582×2,
  lint/typegen/tsc/build Next/Turbopack e infra78. Browser237pass/1skip.
- Oracle local completo: 18 ITs pass, além do verify; fork encerra limpo após
  corrigir ciclo de vida dos contextos de teste, sem aumentar timeout.
- Revisão corrigiu alvo herdado errado, revisão sem ciência da comparação atual,
  teclado de modais sobrepostos e contratos E2E desatualizados de U01/U04.
- Manual local confirmou detalhe vinculado e parcial; PDF16 páginas conferidas.
  Pendem leitor de tela, zoom200%, câmera física e casos manuais ampliados.
  Mock não prova precisão: homologação anotada por provider e política operacional/
  jurídica continuam pendentes. Flag de complemento mantém default false.
- Grafo AST atualizado no worktree:7304 nós/20644 arestas/369 comunidades, sem API.
  SQL/Terraform e semântica de docs/imagens não cobertos; grafo fora do commit.
- Preservar checkout principal, stacks alheias 8180/8181, node_modules/ untracked
  e todos os commits prévios. Nenhum agente/worktree novo autorizado.
- Publicação: PR31 integrado sem bypass. Candidato750110e, CI38663651842 success;
  mainad883ccb7be2667a52a95234ced3630d707ddbbd, árvore idêntica ao candidato,
  CI38666084413 success. Deploy38668178391 success e readiness do mesmo SHA.
- Smoke pós-deploy2026-10-15T01:57:39.176Z: login/config apex eWWW,4/4 HTTP200 e
  contratos válidos, TLS normal. Ver publication.md da feature para evidência.
- Clareza publicada; comparação fotográfica instalada, NÃO ativada. Nenhuma
  flag/provider alterado. Homologações reais/manuais e política seguem pendentes;
  próximo passo é combinar esses aceites antes da ativação explícita.
- Evidência pós-publicação em commit documental separado na branch do PR já
  integrado; não causar novo deploy só para atualizar esse registro.

## Registro anterior — experiência cliente, PDF e preparação do PR

- **Data / feature**: 2026-10-14, `.specs/features/avaliacao-cliente-2026-10-14/`.
- **Implementação**: T01–T15 e código/conteúdo de T16 integrados no checkout principal
  `codex/captura-guiada-fluida`, até Claude `b236e0f`; ajustes finais `d2c903d`
  (A18) e `8881be0` (foco, parcialidade da rota direta e retry de foto integral).
- **Gates**: backend verify 902 contabilizados/0 falhas/1 skip; frontend 467/467
  nas duas configurações; lint/typegen/tsc aprovados; E2E completo 221 pass/1 skip;
  infra 78 OK. PDFs: 6 fixtures, todas as 31 páginas inspecionadas.
- **Limite obrigatório**: gate canônico deste host exit 1 no Turbopack/PostCSS
  (`Operation not permitted`); Webpack host e Turbopack Docker passaram, separados.
  AC23 parcial; não declarar CI, Oracle, providers reais ou homologação física verdes.
  T16/política segue rascunho, revisão operacional/jurídica pendente.
- **Git**: main remota `498fc7a` é árvore idêntica à base `2b38d52`; reconciliação
  `ad5c12c` tornou main ancestral sem alterar a árvore validada. Sem rebase/force-push.
- **Autorização atual**: usuário disse “pode fazer o push e o pr”. Publicar a branch
  e abrir PR rascunho para revisão/CI está autorizado. Não inclui merge nem deploy,
  novos agentes/worktrees, banco de produção ou operações destrutivas.
- **Publicação**: push normal realizado; [PR #30](https://github.com/IA-Vistoria/vistoria-mvp/pull/30)
  aberto como rascunho, sem conflitos e com CI iniciada. Aprovação remota pendente.
  GitHub sinalizou alerta alto de dependência na main; não tratado nesta entrega.
- **Retomada**: `handoff.md`, `validation.md` e `execution.md` atuais. Não recomeçar
  T05 com base nos handoffs históricos. Grafo final: 6651 nós/17672 arestas/353
  comunidades no snapshot `c960d19`, incluindo cabeçalhos Markdown determinísticos;
  fontes semânticas e parsers ausentes têm limites.
- **Preservação**: wallets/handoffs antigos/graphify-out fora dos commits; stack
  mock 8180 disponível, stacks temporárias Google/falha paradas sem apagar volumes,
  Claude 8181 preexistente intacta. Memória no projeto `default/ia-vistoria-vistoria-mvp`.

## Handoff histórico — avaliação cliente e melhorias, T01–T04

- **Data / feature**: 2026-10-14, `.specs/features/avaliacao-cliente-2026-10-14/`.
- **Autorização atual**: usuário pediu prosseguir com implementação e preparar
  transferência quando o limite se aproximasse. “Checkout” foi tratado como handoff,
  não troca de branch. Sem agentes paralelos, novo worktree, push, PR ou deploy.
- **Estado**: auditoria/17 tarefas registradas em `3dbd2ee`; T01 `c8bb10e`,
  T02 `7724442`, T03 `9dc1a4f`, T04 `032e185`, na branch
  `codex/captura-guiada-fluida`. T05–T17 não executadas; melhorias de PDF T10/T11 pendentes.
- **Entregue neste bloco**: fixtures determinísticas/18 rotas, checklist sob demanda
  com foco e layout mobile, respostas históricas estáveis e controladas, aguardar
  análise com captura opcional, retomada dos detalhes pelas fotos persistidas.
- **Validação atual**: frontend 374/374, lint/typecheck exit 0; E2E captura+jornada
  25 pass + 1 skip mobile-only no desktop; build Docker/Next mock aprovado.
  Não confundir com aprovação final do gate integrado T17, ainda pendente.
- **Retomada**: ler `handoff.md`, `execution.md`, spec/design/tasks da feature;
  próxima tarefa T05. Grafo AST está no commit da auditoria `2b38d52`, anterior
  às mudanças deste bloco; atualizar novamente no gate final ou antes de consultá-lo.
- **Preservação**: handoffs anteriores, Wallet e graphify-out não incluídos em
  commit. Sem provider real, Oracle real, câmera física ou envio externo.

## Handoff — captura guiada e fluida

- **Data / feature**: 2026-10-13, `.specs/features/captura-guiada-fluida/`.
- **Estado local**: T1–T9 concluídas; branch `codex/captura-guiada-fluida` com 8
  commits atômicos (`1989474` T1, `9e5b74b` T2, `329a449` T3, `02702ac` T4,
  `5d4cef9` T5, `a17a3ff` T6, `d540530` T7, `f39dc9a` T8) à frente de `main`.
- **Continuidade**: T1–T5 vieram do Codex; a sessão parou por limite de uso no
  meio da T6. T6–T9 foram concluídas no Kimi Work a partir do handoff `.specs/`
  e do diff pendente, reconciliando os testes de tela ao contrato novo do
  roteiro (meta de 4 visões gerais, salto persistido, instruções do módulo puro)
  sem enfraquecer assertions; 2 testes novos da T6 tiveram o setup corrigido
  (foto de detalhe já existia na carga inicial, contradizendo a premissa).
- **Entregue**: roteiro `roteiro-captura.ts` como fonte única de etapa/alvo/
  estado; checklist com 4 estados, dicas e dispensa persistida (V19/V20);
  respostas "Marquei X no checklist. Próximo: Y." controladas pela aplicação;
  card de foto com uma ação direta + menu "Mais ações"; `aria-live` restrito à
  última fala, com andamento da análise em `role="status"` separado.
- **Evidência**: `validation.md` com 22/22 ACs cobertos; sensor de discriminação
  2/2 mutantes mortos; gate por estágios verde: backend 894 testes (0 falhas,
  1 skip preexistente), frontend 359/359 nas duas bases de API, lint/typegen/
  tsc limpos, build Webpack aprovado, infra 78/78.
- **Limitações de ambiente**: Turbopack no host segue com `Operation not
  permitted` (limitação preexistente; build comprovado via Webpack, CI/Docker
  cobrem Turbopack); testes de infra exigem Python sem espaços no path
  (`/usr/bin/python3`) por causa do shebang do docker falso; backend rodou com
  JDK 21 do SDKMAN.
- **Preservação / limites**: `Wallet_VISTORIADB/`, `graphify-out/` e
  `.specs/handoffs/` fora dos commits. Sem push, PR, merge ou deploy sem
  confirmação explícita.
- **Próximo passo**: revisar o diff, depois push/PR/CI conforme AD-007/AD-008,
  somente com autorização explícita do usuário.

## Handoff anterior — fluidez do chatbot e checklist visual

- **Data / feature**: 2026-10-13, `.specs/features/fluidez-chat-e-checklist/`.
- **Estado local**: AC-01–12 implementados; branch `feat/fluidez-chat-e-checklist` com 3 commits atômicos (T1: `13eabdf`, T2: `8e4f0fa`, T3: `d733c36`) à frente de `main`.
- **Entregue**:
  - Respostas acolhedoras e humanizadas no chat de captura citando elementos visíveis e apontamentos detectados com empatia, sem jargões ou isenções de responsabilidade.
  - Componente `RoomChecklistBar` com chips visuais e barra de progresso no topo da captura, atualizado dinamicamente com base nas análises de IA e preservado mesmo quando há defeitos no ambiente.
  - Timeline de chat fluida e compacta: miniaturas alinhadas à direita no padrão mensageiro moderno, envio sem layout shift, remoção do rótulo cinza `.chat-citacao` e da caixa isolada `chat-bubble--proximo-passo` (instrução integrada na conversa).
  - Ação dinâmica de conclusão de ambiente no rodapé quando a cobertura sugerida for completada.
- **Evidência**:
  - Verificador Independente PASS em `validation.md` com 12/12 ACs cobertos por evidências `file:line`.
  - Sensor de discriminação: 2 mutantes injetados em scratch isolado e ambos eliminados (100% mortos), porcelain intacto.
  - Gate determinístico `validate_state.py`: exit 0 (0 erros).
  - Frontend completo: 43 arquivos de teste, 332 testes executados, 332 PASS (0 falhas); ESLint 0 erros/0 avisos, TypeScript 0 erros.
- **Preservação / limites**: `Wallet_VISTORIADB/` e diretórios `graphify-out/` preexistentes mantidos fora dos commits. Sem push, PR ou deploy remoto sem confirmação explícita.

## Handoff anterior — melhoria da conversa guiada

- **Data / feature**: 2026-10-13, `.specs/features/melhoria-conversa-guiada/`.
- **Estado local**: AC-01–13 implementados; checkpoint `c90fc32` na branch
  `codex/corrige-schema-gemini`. AC-14 mantém medição de memória/tempo em aparelho
  físico pendente; nenhuma miniatura foi criada.
- **Entregue**: scroll contextual; progresso e selos agregados; confirmação acessível;
  verificação sem atraso artificial, com contagem global, rodapé e transição contínua;
  linguagem controlada sem usar prosa livre do provider como próximo passo; endpoint
  autorizado de análises por ambiente e polling frontend sequencial com backoff.
- **Evidência**: backend 870 testes (0 falhas/erros, 1 skip); frontend 325/325 em
  cada uma das duas bases de API; lint, typegen e TypeScript aprovados; 17/17 E2E
  mobile dirigidos; 78/78 infra; build Webpack no host e Turbopack no Docker aprovados.
  O gate canônico foi executado, mas o Turbopack no host recebeu `Operation not
  permitted` ao abrir porta interna; detalhes completos em `validation.md`.
- **Preservação / limites**: `Wallet_VISTORIADB/` e diretórios `graphify-out/`
  preexistentes foram mantidos fora dos commits. Sem provider real, Oracle real,
  câmera física, push, PR, merge ou deploy nesta execução.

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

### AD-010: Login Google assume conta com senha de mesmo e-mail, sem manter a senha

- Data: 2026-10-09. Decisão do usuário: quem se cadastrou com senha e entra pelo Google com o mesmo e-mail deve acessar a própria conta. Substitui QA-28/T51 (409 para LOCAL×Google) quando o e-mail normalizado do Google é exatamente o gravado; EMAIL-05 segue valendo para contas legadas que só diferem na caixa (409).
- Para não reabrir a brecha do cadastro antecipado, o primeiro login Google invalida a senha, incrementa `auth_version` (revoga JWT anteriores) e passa a conta para GOOGLE. Dados, nome, perfil e vistorias permanecem.
- Alternativas descartadas: manter o 409 (atrito para o dono real) e associar mantendo a senha (quem cadastrou antes manteria acesso). Manter senha e Google juntos exigiria marcar o vínculo no banco; fica fora. Feature: `.specs/features/vinculo-google-seguro/`.

### AD-011: AntiGravity autônomo localmente com limites explícitos

- Data: 2026-10-09. Usuário aprovou configuração compartilhada e pediu que o
  AntiGravity prossiga sem aprovações repetidas.
- Decisão: `.specs/features/configuracao-antigravity-agentes/` e `AGENTS.md` raiz
  coordenam o fluxo. O projeto local usa `Turbo` e `Always Proceed`; o preset global
  permanece `Default`.
- Dependências: Superpowers, TLC e pipelines de domínio ficam globais. O lock local
  preserva somente `frontend-design` e `vercel-react-best-practices`; skills
  descartadas foram movidas para backup recuperável em
  `~/.gemini/backups/vistoria-mvp-skills-2026-10-09`.
- Limites: push, PR/merge, deploy, acesso remoto, produção e operações destrutivas
  continuam em Ask ou Deny. Autonomia vale para especificação, edição, testes,
  validação e commits locais dentro do escopo autorizado.

### AD-012: Blindagem técnica e finalização do MVP

- Data: 2026-10-10. Usuário exigiu uso de Superpowers e TLC Spec-Driven para desenhar especificações e executar linearmente correções e blindagem do MVP.
- Decisão: implementar e validar formalmente as 8 tarefas críticas de blindagem (SEC-01 CORS DELETE/PATCH, SEC-02 cota de upload 30/120 com HTTP 422, DOM-01/DOM-02 resiliência concorrente no download de PDF sem rollback nem exclusão acidental, IA-01/IA-02 calibração para não reprovar ambientes por baixa confiança ou limpeza de obra, UX-01 timeout 30s no frontend, UX-02 recuperação em erro de captura com Voltar e Tentar Novamente, UX-03 orientação para HEIC e UX-04 safe-area-inset-bottom no rodapé iOS).
- Limites: branch local `claude/sweet-cori-kucm6b`. Commits locais atômicos com Conventional Commits. Nenhum push, PR, merge ou deploy remoto executado sem autorização explícita.

### AD-013: Precisão da IA e Fluxo do Chatbot Mobile

- Data: 2026-10-10. Usuário relatou alucinações na IA, retângulos deslocados no PDF e desordem no fluxo conversacional do chatbot na captura de fotos.
- Decisão: implementar plano com metodologia TLC Spec-Driven na branch `feat/precisao-ia-e-fluxo-chatbot`:
  1. Suporte nativo ao formato `box_2d` do Gemini com conversão para `AreaMarcada`.
  2. Calibração avançada do prompt v6 (`oci-gemini-evidencia-v6`) com Chain-of-Thought (`visualAssessment`), distinção de escopo macro vs detalhe e regras anti-falso-positivo.
  3. Redimensionamento inteligente no servidor para 1920px antes da chamada multimodal.
  4. Auto-rotação EXIF de fotos via `metadata-extractor` no backend Java antes da renderização no PDF.
  5. Supressão estrita de caixas de destaque quando a coordenada for nula ou degenerada.
  6. Timeline encadeada no chatbot móvel (`CapturaScreen.tsx`) com citação visual da foto e próximo passo destacado.
- Validação: Verificador Independente PASS com 17/17 ACs comprovados com evidência `file:line`, backend 835 testes PASS, frontend 302 testes PASS, 2 mutantes eliminados pelo sensor de discriminação.

### AD-014: Autoridade da aplicação nas respostas de IA

- Data: 2026-10-12.
- Decisão: integrar Google AI Studio como provider opt-in, mantendo OCI e documento
  v2. A aplicação controla certeza da conversa e decisões de revisão; o modelo
  fornece observações visuais, não autoriza aprovação por resposta descartada.
- Motivo: trocar o modelo não elimina incoerências no consumo de suas respostas.
- Trade-off: menor liberdade textual e rejeição de respostas parcialmente inválidas.
- Escopo: `.specs/features/ia-gemini-e-coerencia/`. Complementa AD-013; preserva
  boxes, 1920px e fluxo guiado. Substitui tolerância a achados ilegíveis e confiança
  implícita no texto livre do modelo. Nenhuma ativação externa autorizada.

### AD-015: Ativar Gemini na aplicação web pelo deploy governado

- Data: 2026-10-12. Usuário esclareceu que quer produção, não execução local, e
  respondeu “pode” à autorização de usar GEMINI_API_KEY do .env como secret GitHub,
  ajustar o deploy e abrir/mergear PR após CI. Aceitou envio das novas fotos ao
  Google e consumo de cota/créditos.
- Decisão: publicar pelo runner/gates existentes, transferindo somente essa chave
  por stdin sem exibi-la/versioná-la e selecionando Gemini por vars de deploy.
- Escopo: `.specs/features/deploy-gemini-web/`; complementa AD-014, revogando sua
  ausência de autorização externa somente para este release. Sem SSH, bypass,
  alteração de banco/wallet ou benchmark pago. Subagentes/worktrees não autorizados.

### AD-016: Corrigir rejeição do contrato Gemini e republicar

- Data: 2026-10-13. Usuário: “prossiga”, após proposta de corrigir backend,
  testar, abrir PR e publicar; pedido anterior de limpar branches permanece.
- Evidência: AI Studio mostrou HTTP 400 `INVALID_ARGUMENT` nas chamadas reais;
  restrição de 8627 acima do máximo 5888. Chave e modelo chegam ao Google.
- Decisão: usar modo JSON da API sem `responseSchema` aninhado, descrever o
  formato no prompt v2 e manter validação local estrita. Sondagem com imagem
  sintética confirmou HTTP 200; precisão em foto real continua não comprovada.
- Escopo: `.specs/features/correcao-schema-gemini/`. PR/merge/deploy pelo CI
  normal são autorizados para este hotfix, sem bypass, SSH, alteração de chave,
  banco ou wallet. Apagar apenas branches cujos commits estiverem na main.

## Handoff

- **Data / Feature atual**: 2026-10-13; `correcao-schema-gemini`.
- **Estado**: schema complexo causava HTTP 400 na API real; correção local usa
  JSON mode + prompt v2 + parser estrito. RED/GREEN, probe sintético HTTP 200 e
  gate integrado exit 0 (869 backend/1 skip, 307 frontend por base, 78 infra).
- **Próximo**: revisar diff, commit, PR/CI, merge/main CI/deploy, smoke e limpeza
  de branches. Não presumir sucesso em foto pessoal sem nova tentativa humana.
- **Preservação**: `Wallet_VISTORIADB/` preexistente continua intocado e fora do
  commit; `.env` ignorado e chave nunca exibida/versionada.

## Handoff anterior — Gemini publicado

- **Data / Features**: 2026-10-12; `ia-gemini-e-coerencia` e `deploy-gemini-web`.
- **Phase / Task**: IA T1–T7 local concluída; deploy T1/T2/T5/T6/T7 local concluído,
  T3 revalidado após fixture E2E, T4 publicada/comprovada. AD-015 autorizou externo.
- **Completed**: integração Google AI Studio/coerência/EXIF e avaliador offline;
  workflow transmite secret privado, updater valida/preserva configuração e
  readiness exige provider/chave. Gate descobriu corrida de reanálise: resposta
  antiga não pode mais encerrar o retry (T5, RED→GREEN determinístico).
- **Gates**: integrado exit 0 após correção: 866 backend aprovados/1 skip antigo,
  307 frontend por base, lint/tipos/build, 78 infra. Offline adicional 4/4;
  sensor deploy 2/2 eliminado/controles aprovados/porcelain intacto. Revisão do
  autor, não independente; subagentes/worktrees não autorizados. Aviso Surefire
  preexistente e falhas iniciais estão em deploy-gemini-web/validation.md;
  L-005/L-006/L-007 candidatas. T7 fixture E2E: RED e 90/90 GREEN, sem enfraquecer
  assertions; novo gate local e sensor após T7 aprovados.
- **Publication**: PR24 mergeado após CI38334756441 completo, candidato `e7a8a79`.
  Merge `aed28687299849a1c34b9b6e827823e5d7ceebdb` tem árvore idêntica;
  main CI38336297493 aprovado (17 Oracle/176 browser, 0 flaky). Deploy38337615779
  success em `2026-10-13T02:37:56Z`, readiness registra esse SHA/provider gemini.
  HTTPS pós-deploy `02:39:22.690Z`: login/config apex+WWW 4/4 aprovados, TLS normal.
  Secret Gemini via stdin e vars configurados; evidência em publication.md.
- **Next step**: usuário pode testar nova captura na aplicação web. Acurácia real
  exige fotos consentidas/rótulos/orçamento; não há prova de superioridade do modelo.
- **Limitations**: inferência real/cota/qualidade visual/câmera não testadas;
  benchmark consentido com orçamento separado. Identidade física estruturada,
  planejador de captura e reprovisionamento Ansible ficam fora desta entrega.
- **Branch / Preservation**: `codex/ia-gemini-coerente`, base `ec4be05`, candidato
  `e7a8a79`, código publicado `aed2868`; encerramento documental separado nessa
  branch sem novo deploy. Wallet local preexistente intocado/não versionado; .env ignorado, chave
  nunca impressa/versionada. Banco e infraestrutura fora do ajuste CI/CD preservados.

## Handoff anterior — conformidade e publicação

- **Feature**: `.specs/features/conformidade-aplicacao/spec.md`; preparação SMTP na subspec de recuperação.
- **Phase / Task**: T63–T73 concluídas localmente; T25/T26 canceladas por AD-006. PR13 Google/WWW publicada. PR14 preparação SMTP mergeada, mas mainCI falhou antes de Playwright e bloqueou deploy. Fonte local T72/T73 validada, publicação ainda pendente.
- **Completed**: PR13 CI37820267583 e mainCI37822265058:629backend/628PASS+1skip,17IT,65front por base,36infra,62browser/0flaky. Deploy37824042457 success/readinessSHA1042b7fecfc72a459a280b588f2dcca327b80dd7 em2026-10-08T18:27:16Z. PR14 HEAD20d3382 CI37826564148 PASS:629/17/65porbase/53infra/62browser semflaky; mergea7f685a1a3bf12e37079755ec19df68023f271e8 árvore idêntica. SMTP T1–T4 independente PASS, sem ativação ou envio. T72/T73 candidato c358f97d482b9819a19dce653bd8c93a2fef7b27: Docker frio semrede PASS,65front por base/53infra/64browser semflaky; verificador distinto matou5sensores/5controles PASS, fonte/licença upstream idênticas; execucao-fontes.md preserva prova e limites.
- **In-progress**: publicar fonte local para eliminar dependência GoogleFonts da compilação. MainCI37828259232 falhou no resolver NextFontGoogleFontFileReplacer antes de Playwright, produção permanece1042b7f. Gatilho específico inconclusivo; não atribuir ao OAuth/SMTP/CDN. Nova tentativa humanaGoogle solicitada após deploy corrigido, sem resposta de sucesso/erro. Debug37830281660 tail100 contém apenas chamadas controladas disponíveis, não substitui tentativa humana.
- **Next step**: push/PR da fonte local, CIHEAD exato, merge/mainCI e deploy autorizados sem bypass; smokeHTTPS após publicação. Capturar logs frescos após nova tentativa humanaGoogle. Configurar conta/remetente/domínio/credenciais/proxies e smokeSMTP autorizado separadamente; nenhuma criação/envioreal feito. OCIquota read-only404NotAuthorizedOrNotFound não prova zero ou viabilidade; não ampliar IAM nem assumir free tier.
- **Limitations**: DNS local antigo paraWWW agora resolvido nesta máquina: sistema/1.1.1.1/8.8.8.8 apontamCloudflare; smoke normal semoverride/semrelaxarTLS em2026-10-08T19:53:13Z passou6checks porapex/WWW (página/config/CORS/DTO/401), semloginGoogle real. SMTP/OCI/câmera física separados. ObjectStorage adapter ausente, demo ativo, branding pendente. T56intermitência409 anterior inconclusiva. Segurança parcial117/552/cincoP2 históricos; sem revisão integral. CincoHIGH ferramentasdev, auditprodução0. Claude3d25153e preservado sem integração.
- **Uncommitted files**: trabalho alheio AGENTS/CLAUDE/docs preservado fora dos commits.
- **Branch**: codex/corrige-fontes-publicacao, baseorigin/maina7f685a1; implementação c358f97 byte idêntica ao commit autor ea5be2b do worktree corrige-fontes-locais. T73 executada em scratch independente preservando HEAD/porcelain principal.

## Handoff posterior — paridade visual e conversa guiada V1

- **Data**: 2026-10-08. O pedido atual exige seguir a pasta `prototipo/v1/`,
  preservar o backend/fluxo existente e manter o bot personalizado porém
  estruturado, nunca chat livre.
- **Fonte**: `.specs/features/v1-paridade-visual-conversa/` e
  `_frontend/design-qa-v1.md`. Esta seção descreve o trabalho novo e não
  substitui as evidências históricas de deploy acima.
- **Isolamento**: branch local `codex/v1-fidelidade-visual` no worktree
  `/Users/teste/.codex/worktrees/v1-fidelidade/vistoria-mvp`, partindo de
  `4d703cd`. O checkout original, com alterações preexistentes, foi preservado.
- **Resultado local**: telas web 01–10 e 13–17 alinhadas à hierarquia V1,
  usando os SVGs originais de marca/IA. Captura consulta análises por foto e
  exibe `mensagemGuiada` confiável após upload/reload; a verificação mantém
  escolhas persistidas, sem chat livre. Nenhum arquivo-fonte do backend ou
  contrato HTTP foi alterado.
- **Gates**: frontend lint, 108 unidades, build e TypeScript passaram;
  backend 629 testes, 0 falhas/erros, 1 ignorado; 154 cenários Playwright
  passaram em seus ambientes locais apropriados. A matriz visual refeita
  após os SVGs passou 84/84. O E2E com backend demo/mock confirmou a
  orientação personalizada após reload. Detalhes em `design-qa-v1.md`.
- **Abertos**: telas 11–12/câmera física e parecer visual independente final.
  Memorial, agendamento, envio à construtora e controle de flash/qualidade
  dependem de capacidades não presentes no backend/browser atual e não são
  anunciados como operacionais. O revisor paralelo final parou por limite de
  uso. Não declarar paridade pixel a pixel ou funcionamento em produção.
- **Publicação**: registrar apenas um commit local de checkpoint desta rodada,
  sem push, PR, merge ou deploy. Uma eventual integração requer revisão visual
  independente final, CI do SHA e smoke do ambiente publicado; este handoff
  não presume que a produção mudou.

## Handoff posterior — correções pós-revisão

- **Data**: 2026-10-09. Feature `.specs/features/correcoes-pos-revisao/`
  (defeitos F0-1 a F0-10 do relatório de revisão), executada com a skill
  `tlc-spec-driven` 3.3.0, inline, com push ao fim de cada fase.
- **Branch**: `claude/sweet-cori-kucm6b`, base `c06634d` (main). Sem PR, merge
  ou deploy; nada foi enviado a produção.
- **Entregue**: 16 tarefas em 4 fases (formalização exige resposta em todo
  apontamento e PDF só de relatório formalizado; e-mail sem diferenciar
  maiúsculas em cadastro, login, Google e recuperação; verificação com opções
  visíveis, categorias normalizadas, textos aprovados e fotos em cache; captura
  sem downloads e consultas repetidos; Relatórios paginados; aviso de câmera
  sobre análise por IA) e 3 correções de teste da validação.
- **Validação**: verificador independente, rodada 1 FAIL (3 mutantes
  sobreviventes), rodada 2 PASS em `302b366`: 30/30 critérios com evidência,
  backend 660 testes (1 ignorado preexistente), front 152, build verde.
  Sensor: 28 mutações na rodada 1 (3 sobreviveram) e 9 na rodada 2, todas
  derrubadas, incluindo as 3 anteriores. Detalhes em `validation.md`.
- **Abertos para o usuário**: (1) EMAIL-05 com dados legados: conta GOOGLE com
  e-mail exato e conta LOCAL que só difere na caixa hoje entra na GOOGLE (design
  "exata vence"); a spec sugere 409; decidir. (2) PDF ainda escreve "Nada chamou
  atenção" para ambiente fotografado sem imagem analisada (fora dos ACs).
  (3) Fixture em retrato tornaria o E2E de VER-01 discriminante; os testes
  unitários já cobrem.
- **Limitações**: E2E que dependem do backend real (`relatorio.spec.ts`,
  `auth*.spec.ts`, `captura.spec.ts`) não rodaram localmente; ficam para o CI.
  `./mvnw` não baixa a distribuição pelo proxy desta sessão; usou-se `mvn`.
- **Lições**: L-001 a L-004 registradas como candidatas em `.specs/LESSONS.md`.

## Handoff posterior — finalização do MVP e blindagem

- **Data**: 2026-10-10. Feature `.specs/features/finalizacao-mvp-e-blindagem/` executada via metodologia `tlc-spec-driven` e `superpowers`.
- **Branch**: `claude/sweet-cori-kucm6b`, 10 commits à frente de `origin/claude/sweet-cori-kucm6b`. Sem push ou deploy.
- **Entregue**: 8 tarefas atômicas concluídas (T1 a T8) e 1 correção de concorrência/fixtures (`5d76e53`).
- **Validação**: verificador independente PASS (`validation.md`); 10/10 critérios com evidência direta `file:line`; backend 825 testes (824 PASS, 1 skip pré-existente documentação, 0 falhas, 0 erros); frontend 300 testes (300 PASS, 0 falhas); ESLint 0 erros, TypeScript 0 erros, `next build` concluído com sucesso (Turbopack).
- **Sensores de Discriminação**: Mutantes em backend (cota de upload de fotos) e frontend (código de erro de timeout 504) eliminados com falhas estritas nos testes e restauração do baseline com working tree perfeitamente limpa.
- **Abertos / Próximos Passos**: Submeter alterações ao repositório remoto (`git push`) ou abrir PR para `main` mediante confirmação explícita do usuário.

## Handoff posterior — precisão da IA e fluxo do chatbot mobile

- **Data**: 2026-10-10. Feature `.specs/features/precisao-ia-e-fluxo-chatbot/` executada via metodologia `tlc-spec-driven` e `superpowers`.
- **Branch**: `feat/precisao-ia-e-fluxo-chatbot`, base origin/main `a2f39e8`.
- **Entregue**: 7 tarefas atômicas concluídas (T1 a T7), contemplando:
  - T1: Adoção do formato nativo `box_2d` do Gemini e conversão clamping para `AreaMarcada`.
  - T2: Calibração avançada do prompt v6 (`oci-gemini-evidencia-v6`) com Chain-of-Thought `visualAssessment`, diretrizes anti-falsos positivos e distinção por categoria (`VISAO_GERAL` vs `DETALHE`).
  - T3: Redimensionamento inteligente no servidor limitando imagens a 1920px no maior lado antes do envio para OCI GenAI.
  - T4: Integração de `metadata-extractor` e auto-rotação de fotos com `AffineTransformOp` baseada em EXIF `Orientation` no backend Java.
  - T5: Renderização precisa e supressão estrita de caixas pontilhadas e rótulos quando as coordenadas forem nulas ou degeneradas no PDF.
  - T6: Reestruturação da linha do tempo no frontend (`CapturaScreen.tsx`) com status no card da foto e remoção de balões estáticos repetitivos.
  - T7: Citação visual da foto correspondente e destaque do próximo passo orientado pela IA no chat.
- **Validação**: Verificador Independente PASS (`validation.md`); 17/17 critérios com evidência direta `file:line`; backend 836 testes (835 PASS, 1 skip pré-existente documentação, 0 falhas, 0 erros); frontend 302 testes (302 PASS, 0 falhas).
- **Sensores de Discriminação**: Mutantes em backend (inversão de coordenadas do `box_2d`) e frontend (alteração de texto de citação da foto) prontamente eliminados com falhas estritas nos testes e restauração do baseline com working tree perfeitamente limpa.
- **Abertos / Próximos Passos**: Submeter alterações ao repositório remoto (`git push`), abrir PR e avançar para o deploy mediante autorização explícita.

