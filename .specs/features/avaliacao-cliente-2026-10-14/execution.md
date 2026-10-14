# Execução do plano — experiência confiável

Autorizada pelo usuário em 14/10/2026. Base: `2b38d52`. Sem push/PR/deploy.
Ledger detalhado: `.superpowers/sdd/tasks-avaliacao-cliente-2026-10-14/progress.md`.

## T01 — Fixtures e matriz

- RED: Playwright não encontra o helper planejado (`task-1-red.log`).
- GREEN: 8/8 E2E nos projetos desktop/mobile; 18 rotas visitadas por cenário;
  rascunho, parcial com dois ambientes sem fotos, decisões e PDF, upload+recarga.
- PDF existente: 36/36; frontend completo 359/359; lint/typecheck exit 0.
- Rulings: testes de PDF existentes reutilizados, expansões de texto/layout em T10/T11;
  falha/pending de transporte em T04/T07. Provider mock não foi alterado para produzir
  falhas artificiais. Corrigida premissa qualidade.nivel e CTA por fase no teste.
- Nenhum teste Oracle/provider real/câmera física e nenhum produto alterado por T01.

## T02 — Conversa prioritária e checklist sob demanda

- RED: três assertions de componente e os dois viewports falharam; em 390×844,
  conversa = 173,9 px para mínimo esperado 337,6 px. Scope de diálogo também teve RED.
- GREEN: resumo compacto, painel rolável, seleção/dispensa, foco/Escape/restauração
  e fechamento na troca de ambiente. Botão da câmera e footer sem sobreposição.
- Frontend completo: 363/363, lint/typecheck exit 0. E2E captura+jornada: 21/21
  executados passaram; 1 caso exclusivamente mobile é ignorado no projeto desktop.
- Screenshots 360×640, 390×844 e desktop inspecionados em `evidencias-implementacao/`.
- Ruling: fixture antiga de recaptura alinhava IDs do mock na própria vistoria e
  às vezes já tinha quatro gerais; agora usa vistoria de controle para começar com
  uma geral insuficiente. Assertions de recaptura/pulo preservadas.
- Testes antigos de chips agora abrem o painel antes de inspecionar/selecionar;
  mesmas assertions de cobertura/seleção/dispensa, sem enfraquecimento.

## Limites da execução

T05–T17 ainda pendentes. Spec atual autoriza execução local, sem agentes/worktrees.
TLC ausente: fallback documental registrado; não afirmar que skill ausente rodou.
Ao fechar sessão, manter estado aqui/validation e registrar handoff no ai-memory.

## T03 — Resultados estáveis e fala local

- RED: seis testes de comportamento e E2E de seleção falharam; a mesma foto mudava
  de “Próximo: janela” para “Próximo: porta”. Tipo livre/enum e “tudo em ordem” também
  tiveram falhas discriminantes antes do código.
- GREEN: resposta factual fica vinculada apenas ao resultado/alvo da foto; próximo
  passo só na orientação atual. Não há snapshot duplicado de transcript.
- Categorias têm rótulos locais; códigos desconhecidos de elemento e tipo não viram
  comandos. Localização continua dado citado, não instrução. Sem achados não aprova imóvel.
- Frontend 369/369, lint/typecheck exit 0; E2E captura+jornada 23 pass + 1 skip
  exclusivamente mobile no projeto desktop. Build Docker/Next da stack mock passou.
- Ruling: contexto `proximo` fica deprecated/ignorado para compatibilidade interna;
  a tela não o envia. Teste de elemento usa comparação sem distinguir capitalização,
  preservando a assertion de presença do rótulo e ausência de aprovação.

## T04 — Analisar, repetir ou avançar

- RED: cinco testes novos falharam antes do código: esperar a última foto, não pedir
  um item pendente inexistente e retomar detalhes sem preferência local disponível.
- GREEN: enquanto a última foto está pendente/processando, a orientação recomenda
  aguardar; continuar fotografando permanece liberado como ação secundária.
  Fotos de detalhe persistidas determinam a etapa, sem depender do storage de pulo.
  Recaptura insuficiente mantém precedência e meta/pulo existentes foram preservados.
- Regressões preexistentes de alvo insuficiente/em análise, multifoto sem alvo,
  cobertura sobre dispensa e remoção da única evidência passaram novamente. Não foi
  fabricado RED para comportamento que já estava correto.
- Seis expectativas antigas foram alinhadas ao novo rótulo/fase; assertions de
  timeout, retry, captura liberada, confirmação por ID e aria-live foram preservadas.
- Suite frontend: 45 arquivos, 374/374; lint/typecheck exit 0. E2E captura+jornada:
  25 pass e 1 skip exclusivamente mobile no desktop. Caso novo prova detalhes com
  menos de quatro gerais e sem preferência local, inclusive após recarga.
- Build Docker/Next da stack mock passou. Gate integrado T17 ainda não reexecutado;
  não há validação de provider real, câmera física ou Oracle.
- Uma primeira chamada dirigida apontou erroneamente `src/services/vistoria-service.test.ts`
  (inexistente), executando somente dois arquivos/72 testes. O gate completo posterior
  inclui o arquivo correto `src/features/vistoria/vistoria-service.test.ts`; não contar
  aquela chamada como três arquivos aprovados.

## Encerramento / handoff solicitado

- Checkpoint de produto `032e185`, T01–T04 concluídas; T05–T17 abertas.
- `task-done` T04 executou novamente suite 374/374, lint/typecheck e E2E 25 pass/
  1 skip com exit 0, registrando conclusão no ledger.
- Containers próprios `vistoria-e2e-12b90d200cfc-{nginx,frontend,backend}-1`
  parados com `docker stop` (exit 0). Nenhum container/volume removido; stacks
  preexistentes não foram alteradas. Recriar/reiniciar com o comando do handoff.
- Handoff privado no ai-memory, escopo `default/ia-vistoria-vistoria-mvp`:
  `01a13b63-ebc7-7b32-a9b6-5322e510f301`. Resumo e próximos passos salvos para
  o mesmo operador. Também disponível em `handoff.md`, independente do plugin.
- Nenhuma migração, push/PR/deploy, mudança de branch ou ação externa realizada.
