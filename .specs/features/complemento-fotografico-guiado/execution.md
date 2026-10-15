# Retomada da execução — complemento fotográfico e clareza

Plano: .specs/features/complemento-fotografico-guiado/tasks.md.
Plano associado: .specs/features/clareza-jornada-cliente/tasks.md.

## Base e autorização

- Usuário pediu conferir a branch do Claude e finalizar o trabalho local.
- Branch claude/complemento-fotografico, worktree existente
  .claude/worktrees/handoff-ia-vistoria-recovery-717587, base da retomada 12d59ae.
- Git log confirma commits de C01–C12 e U01–U04. Checkboxes são registro anterior,
  não prova independente de cada RED nesta sessão. Não repetir implementação.
- C13/U05 estavam abertos; não havia validation.md/handoff.md dessas features.
- Worktree sem alterações tracked; node_modules/ raiz untracked preservado.
  Checkout principal tem outros drafts, wallets e grafos: não serão movidos/staged.
- Ruling: reutilizar esse worktree e executar inline — pedido atual e AGENTS
  proíbem novos agentes/worktrees. Revisão final será local, não independente.
- Ruling: manter ledger durável nesta feature em .specs, para reunir C13 e U05
  sem confundir os dois planos homônimos tasks.md em scratch por basename.

## Pre-flight de contratos

| Produtor → consumidor | Conferência |
|---|---|
| C01 → C02/C05 | UUID/referência/hash, FK de imagem, claim PENDENTE e token persistidos |
| C03/C04 → C02/C05 | capacidade por flag/provider, par na mesma chamada, validação estruturada |
| C05/C06 → C07–C10 | resultado/listagem por solicitação; snapshot v3 e complementoAtualId |
| C06/C10 → C11 | resposta humana e comparação separadas; arquivo formalizado imutável |
| U01/U02/U04 → C09/C10 | commits já combinados; revalidar keyboard/modais e contagens juntos |

## Comandos e fatos da retomada

- Frontend NEXT_PUBLIC_API_URL=/api npm test: 56 arquivos, 580 testes pass, exit 0.
  Avisos jsdom de navegação em dois testes registrados; não são navegação real.
- Primeiro backend verify dentro do sandbox: exit 1, 1006 contabilizados,
  7 falhas/680 erros/1 skip. Causa predominante: Mockito/ByteBuddy sem permissão
  para self-attach; não alterar código/dependência para contornar isso. Reexecutar
  gate autorizado fora do sandbox.
- Processo Oracle do Claude ainda estava ativo: esperado encerrar antes de novo
  Maven. Log original recuperado em scratchpad/gate-oracle.log informado pelo usuário.
  Terminou BUILD SUCCESS/fim=0; 18 ITs/0 falhas/0 erros, mas dump mostra shutdown
  aguardando DefaultLifecycleProcessor e fork morto após 30s. Não chamar saída limpa.
- Gate canônico do Claude recuperado em gate-quality.log, fim=0; ainda será
  reexecutado nesta retomada. Não tomar texto do chat como prova isolada.
- Novo gate canônico com Java21 e JWT_SECRET neutralizado iniciado fora do sandbox,
  log temporário /tmp/vistoria-c13-quality.AtpVKM. Resultado ainda pendente.

## Fechamento da retomada

- Correções finais locais em b3a0959. Três defeitos comportamentais reproduzidos
  por RED/GREEN: alvo herdado da foto errada (3 casos), ciência omitida da comparação
  atual (2 casos), Escape/Tab em modais sobrepostos (2 componentes + E2E).
- Oracle original do Claude teve saída0, mas encerramento forçado. Causa observada
  nos dumps: contextos Spring ativos após teardown de containers. Fechamento
  AFTER_CLASS nas três classes Oracle resolve; gate Oracle completo repetido sem aviso.
- E2E completo falhou primeiro20 e depois2 casos por seletores/textos antigos.
  Corrigidos sem enfraquecer foco/consentimento/estado; rodada final completa exit0.
- Gate canônico final /tmp/vistoria-c13-quality-final.kl7TjR: exit0, backend1010
  contabilizados/1skip, Vitest582 nas duas bases, lint/typegen/tsc/build, infra78.
  Log inicial AtpVKM acima falhou em testes em evolução; não é a evidência final.
- Oracle /tmp/vistoria-c13-oracle-full.EWZLVB: verify1010/1skip +18 ITs sem falhas,
  exit0, encerramento limpo. Direcionado RED/GREEN em backend-red.tfwI7P e
  oracle-green.q3eP4l (prefixo /tmp/vistoria-c13-); sem provider real.
- Browser /tmp/vistoria-c13-browser-clean.WTpku2:229pass/1skip comum +2pass falha
  +6pass Google stub, exit0. Projeto próprio vistoria-codex-c13/8184; script
  encerrou somente seus containers/volume. Stacks8180/8181 não tocadas.
- Manual em stack própria vistoria-codex-ux/8185, demo/fake, mock: onboarding,
  Home/Plano/Ambientes, chat, insuficiente, checklist, detalhe vinculado, câmera
  cancelada por Escape/foco, galeria, resultado, verificação não avaliada,
  cancelamento/parcial com ciência, relatório/preparar envio sem pedidos.
  Capturas390×844/1280×720; viewport restaurado. Sem compartilhamento externo.
- PDF:16 páginas de cinco fixtures vistas, sem corte/sobreposição relevante.
  Review local dos contratos críticos e diff; não independente nem auditoria completa.
- Graphify reexecutado após b3a0959:7304 nós/20644 arestas/369 comunidades;
  semAPI, sem cópias de worktrees/node_modules/target. Parsers SQL/HCL ausentes,
  documentos/imagens não semanticamente indexados. Grafo não versionado.
- validation.md/handoff.md nas duas features e STATE atualizado. Não marcar
  U05 manual ampliado completo: leitor de tela, zoom200%, câmera física e demais
  casos listados pendentes. Matriz de precisão real/rollout documentada, não executada.
- Preservar branch/worktree; nenhuma publicação autorizada nesta retomada.
  Atualização posterior: usuário pediu explicitamente PR e deploy. Seguir CI/CD
  existente após gates, mantendo flag default false. Ver publication.md.
- Stack manual vistoria-codex-ux e seu volume descartável de fixtures removidos;
  só dados fictícios desta validação. Stacks alheias intactas; worktree preservado.
- Publicação autorizada concluída: docs54f9070, merge equivalente750110e,
  push/PR31. CI38663651842 success25m42s; squashad883cc, árvore idêntica.
  CI main38666084413 success23m21s. Deploy38668178391 success2m28s,
  readinessad883cc, provider Gemini preservado. Smoke pós-deploy4/4 HTTP200 e
  contratos válidos em2026-10-15T01:57:39.176Z. Evidência em publication.md.
- Não ativada a comparação; não confundir release de código com homologação de
  precisão/câmera/acessibilidade. Política segue rascunho. Evidência posterior em
  commit documental separado, sem novo deploy/main push.
