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

## T05 — Resumo canônico de evidências (Claude Code)

Continuação do handoff `handoff.md` no Claude Code, 14/10/2026. A sessão roda num
worktree isolado; o hook do ambiente bloqueia escrita no checkout principal. Por isso
o trabalho está na branch local `claude/avaliacao-cliente-t05`, criada a partir de
`a47d0f7` (checkpoint do Codex). Integração com `codex/captura-guiada-fluida` é
fast-forward local, a decidir pelo usuário. Sem push/PR.

- RED: módulo `resumo-evidencias` inexistente (falha de import); depois 8 testes de
  consumidores falharam pelos textos esperados: foto única insuficiente aparecia como
  concluída, qualidade ausente recebia "Sem apontamentos", "Tudo certo" com cômodo sem
  foto, Home dizia "Apontamentos conferidos" com 0 de 0. Cobertura dirigida (2 testes)
  e legenda "N de M itens registrados" (1 teste) também tiveram RED antes do código.
- GREEN: `resumirEvidencias` puro conta enviadas/gerais/detalhes, em análise, falha,
  suficiente, insuficiente e desconhecida; qualidade vem da análise incremental e,
  na ausência, da consolidada; ausência vira desconhecida, nunca suficiente.
  Cobertura dirigida reutiliza `calcularRoteiro` (regra vigente; sem análise
  incremental o alvo não conta como coberto).
- Ambientes busca `buscarAnalisesAmbiente` por cômodo com foto concluída; só
  SUFICIENTE recebe a marca de concluído; insuficiente pede refazer; desconhecida
  mostra "foto enviada". Hero não afirma "Fotos prontas para análise".
- Checklist: cômodo fotografado sem apontamentos e sem evidência suficiente mostra a
  lacuna (insuficiente/falha/em análise/não informada); resumo troca "Tudo certo" por
  contagem de lacunas ou "Sem atenções". Hero "Tudo conferido" fica para T09.
- Home: "Nenhum apontamento para conferir" e "Respostas registradas", com
  "· N ambientes sem fotos" quando houver.
- Fixture antiga do Checklist (Quarto sem apontamentos) recebeu qualidade
  SUFICIENTE consolidada para manter a mesma assertion positiva; o caso sem
  qualidade virou teste próprio. Nenhuma assertion removida.
- Verificação: 4 arquivos dirigidos 45/45; suíte 46 arquivos 394/394; lint exit 0;
  `next typegen` + `tsc --noEmit` exit 0. E2E não executado nesta tarefa (a verificação
  de T05 no plano é Vitest; nenhum spec E2E usa os rótulos alterados, conferido por grep).

## T06 — Acessibilidade e orçamento visual (Claude Code)

Mesma branch local `claude/avaliacao-cliente-t05`. Sem push/PR.

- RED unitário (9 falhas, todas pelo motivo esperado): foto boa tinha "Remover" como
  ação direta; o painel usava `role="menu"` sem navegação por setas e
  `aria-haspopup`; o contêiner inteiro da Verificação era `aria-live`.
- RED E2E contra a stack antiga do Codex (`vistoria-e2e-12b90d200cfc`, porta 8180,
  religada com `docker start`): perfil com e-mail longo espremia o nome em 115 px;
  botão do tutorial terminava em 360 px com o cartão em 299 px; foto boa não tinha
  "Mais ações". O primeiro teste da Ajuda passava no código antigo porque só media
  `documentElement`; foi reforçado para medir cartão, coluna de texto e rolagem
  interna, e então falhou como na evidência `31-ajuda-rodape.jpg`.
- GREEN:
  - Captura: Remover sempre recolhido em "Mais ações", exceto quando é o próximo
    passo recomendado (limite de reanálises). Padrão disclosure: `aria-expanded` +
    `aria-controls`, painel `role="group"` rotulado, botões comuns, Escape no
    gatilho ou no painel fecha e devolve o foco. Ações da foto com 44 px.
  - Verificação: só a última fala da IA é `aria-live`, com chave fixa para manter o
    mesmo nó no DOM; o histórico deixou de ser região viva. Uma primeira versão com
    cópia escondida ("Assistente: …") duplicava texto e quebrou 8 E2E por localizador
    de substring; foi substituída antes do commit.
  - Perfil: cartão quebra linha e o e-mail quebra palavra. Ajuda: seção do tutorial
    quebra linha.
  - Largura de leitura no desktop e reduced-motion já atendidos (bolhas limitadas a
    520 px; regra global de `prefers-reduced-motion`; sem rolagem suave via JS).
    Ficaram como testes de regressão, sem mudança de código.
- Ruling: o teste antigo "foto concluída tem Remover como única ação" codificava o
  comportamento que o plano manda mudar e foi reescrito. Quatro testes de remoção de
  foto boa passaram a abrir "Mais ações" antes, com as mesmas assertions.
- Verificação: unitários 46 arquivos 395/395; lint exit 0; `next typegen` + `tsc`
  exit 0. E2E na stack do worktree (`vistoria-e2e-53253ff2448c`, porta 8181,
  subnet 172.31.2.0/24): responsive+captura+jornada+verificação+layout autenticado
  131 pass, 1 skip exclusivamente mobile. Suíte E2E completa: 193 pass, 1 skip,
  8 falhas de ambiente: `auth-google` exige stack com mock Google em 8182 e
  `relatorio-falha` exige stack com provider configurado para falhar
  (`E2E_FAILURE_BASE_URL`). Não executadas com as stacks dedicadas.
- Teclado verificado de forma automatizada (Enter, Tab, Escape no E2E). Leitor de
  tela real e aparelho físico não foram usados.

## T07 — Verificação segura e evidências visualizáveis (Claude Code)

- RED: `verification-question` e `EvidenceViewer` inexistentes (import); 4 testes da
  tela falharam: pergunta do provider exibida como instrução, decisão liberada só com a
  URL, retry sem nova busca e ausência de foto integral.
- GREEN:
  - `verification-question.ts`: pergunta por categoria (umidade, fissura, genérica com
    rótulo local) e elemento só quando é código do catálogo. `perguntaVerificacao`,
    `mensagemGuiada` e `descricao` do provider nunca viram pergunta (AD-014).
    A descrição aparece como citação atribuída a "Descrição da análise automática".
  - Foto: estado `ready` só após `onLoad`; `onError` invalida o cache, bloqueia a
    decisão e o retry busca a URL de novo, substituindo a foto falha na conversa.
  - `EvidenceViewer.tsx` (o plano citava `.test.ts`; é `.test.tsx` por usar JSX):
    diálogo com foto integral, zoom 100–300 % anunciado, legenda, alternância entre
    fotos do apontamento consolidado com a marcação do achado daquela foto, Escape e
    foco restaurado, erro com nova tentativa.
- Ruling: o teste "exibe perguntaVerificacao quando disponível" codificava o
  comportamento vedado pelo AD-014 e foi invertido. Fixtures que distinguiam achados
  só pela `mensagemGuiada` passaram a repetir a frase na `descricao`, que continua
  visível como observação; as assertions de ordem e de item permaneceram. 18 testes
  ganharam `fotoCarregada()` (jsdom não dispara `load`). O E2E de layout trocou a
  mensagem do provider pela pergunta local e passou a exigir que a mensagem não apareça.
- Correções antes do commit: chave duplicada numa fixture (pega pelo `tsc` do build
  Docker, não pelo Vitest) e `setState` síncrono em efeito (lint).
- Verificação: 4 arquivos dirigidos 64/64 (depois 40/40 após refatoração do
  visualizador); suíte 48 arquivos 410/410; lint exit 0; tsc exit 0. E2E na stack do
  worktree (8181): verificação + layout autenticado + jornada 110/110, incluindo
  bytes inválidos com retry, bloqueio durante carregamento e visualizador com zoom.

## T08 — Cancelar contexto e rever respostas persistidas (Claude Code)

- RED: 6 testes (cancelar ausente; rótulo "Desfazer"; revisão por ID, ID inexistente,
  modo somente leitura e links no checklist). O caso "formalizado não oferece rever"
  já passava e ficou como guarda.
- GREEN: botão Cancelar no passo de contexto descarta só o rascunho e devolve o foco
  à opção que o abriu; "Desfazer última resposta" virou "Rever última resposta" com
  fala que deixa claro que a resposta salva continua valendo; `?apontamento=<id>`
  (página lê `searchParams` como Promise, conforme docs do Next instalado) abre só
  aquele apontamento, mostra "Resposta registrada" derivada das manifestações
  persistidas (`respostaRegistrada`) e reaproveita o upsert de `revisarLote`;
  ID inexistente mostra saída para o checklist; relatório formalizado fica somente
  leitura com "Ver relatório". Checklist ganhou "Rever resposta"/"Responder" por ID
  enquanto a vistoria está em revisão. Nenhum endpoint DELETE criado.
- Ruling: o teste antigo de desfazer só teve o rótulo do botão atualizado; mesmas
  assertions de upsert (`[[0, "CONCORDO"], [0, "CONTESTO"]]`).
- Verificação: Verificação+Checklist 51/51; suíte completa abaixo; tsc/lint exit 0.
  E2E (stack 8181): jornada+verificação+layout 114/114, incluindo rever pelo checklist,
  recarga com resposta persistida, cancelar sem requisição de revisão e ID inexistente.

## T09 — Fechamento consciente e leitura das decisões (Claude Code)

- RED frontend: classificador inexistente (3 testes); Checklist (5): não avaliação
  exibida como "Contexto adicional", "Tudo conferido" com cômodo sem foto, finalizar
  formalizava direto, sem resumo nem confirmação parcial; Relatório (2): "Contexto
  acrescentado por você" para não avaliação e pedido de correção contando não avaliados.
- GREEN:
  - `classificarDecisao` (verification-options): "Não avaliado" só para o contexto
    exato da opção controlada; outra prosa continua contexto. Sem enum novo, sem
    migração de manifestações (decisão do design preservada).
  - Checklist: hero "Respostas registradas"; marca de concluído só sem lacunas; selo
    "Não avaliado"; `RevisaoFinalDialog` com evidência por cômodo, lacunas, contagem de
    respostas e aviso de imutabilidade; parcial exige marcar ciência ("Finalizar mesmo
    assim"); cancelar não chama `concluirRelatorio`; falha fecha o diálogo e mostra o erro.
  - Relatório: frases e selos pelo classificador; `contarPedidosDeCorrecao` exclui
    contestados e não avaliados da mensagem à construtora.
  - `respostaRegistrada` (T08) passou a usar o mesmo classificador.
- Backend: 3 testes de integração novos em `RelatorioPdfFormalizadoIntegrationTest`
  (outro cliente 403 sem PDF; rascunho 409; revisão pendente 409 sem alterar status,
  PDF ou `dataConclusao`). Passaram de primeira: os guardas já existiam
  (`concluirRelatorio`); não foi fabricado RED. Idempotência de bytes e imutabilidade
  já eram provadas pelos testes existentes do mesmo arquivo. Uma premissa errada
  minha (`dataConclusao` nula antes de formalizar) foi corrigida: o campo marca o fim
  da análise e só a formalização o sobrescreve.
- Ruling: dois testes antigos do Checklist esperavam "Tudo conferido" e formalização
  direta; passaram a esperar "Respostas registradas" e a confirmar no diálogo, com as
  mesmas assertions de contrato (`concluirRelatorio(10)`, retry após falha). E2E de
  layout trocou o texto do hero; E2E do relatório passa pelo diálogo.
- Verificação: `VistoriaServiceTest` 46/46 e `RelatorioPdfFormalizadoIntegrationTest`
  9/9 (Java 21 SDKMAN, `env -u JWT_SECRET`); vistoria frontend 308/308; tsc/lint 0.
  E2E (8181): jornada+relatório+layout+verificação 138/138, incluindo fechamento parcial
  com cancelamento sem formalizar e ciência obrigatória.

## T10 — PDF com paginação previsível e identidade (Claude Code)

- Fixtures: `RelatorioPdfFixtures` (teste) monta vistoria formalizada com cômodos,
  fotos PNG reais via storage simulado, achados, textos longos e decisões; renderiza
  todas as páginas em `target/pdf-inspecao/` (fora do versionamento). Testes novos em
  `RelatorioPdfPaginacaoTest` (classe própria no mesmo pacote, para não crescer o
  `RelatorioPdfServiceTest` de 900 linhas).
- RED: fixture da auditoria (2 cômodos, 8 fotos, 4 achados) reproduziu A07: página 3
  só com o aviso; sem identificação nem numeração; card sem cômodo. O teste de texto
  longo revelou o limite de 2.000 caracteres do parser (fixture ajustada para ~1.900).
  O teste de título órfão passou já no código anterior e ficou como guarda.
- GREEN: `@page` A4 com margens; topo "Relatório de vistoria · Vistoria nº {id}" (ID,
  independente do SHA) e rodapé "Página X de N" em todas as páginas; aviso movido para
  a seção inicial; título do cômodo agrupado com o primeiro bloco
  (`page-break-inside: avoid`); nome do cômodo em cada card de apontamento. Corpo do
  documento extraído em `blocosDoAmbiente` (mesma lógica, sem refatoração ampla).
- Achado na inspeção visual: a primeira versão gerava página 3 em branco (a margem do
  último card transbordava). O teste não pegou por um filtro de cabeçalho errado no
  próprio teste; corrigido o filtro (RED confirmado) e zeradas as margens finais.
- Inspeção visual: todas as páginas das fixtures "auditoria" (2 páginas) e
  "texto-longo" (3 páginas) renderizadas a 72 dpi e conferidas.
- Verificação: `RelatorioPdfPaginacaoTest` 5/5, `RelatorioPdfServiceTest` 36/36,
  `RelatorioPdfFormalizadoIntegrationTest` 9/9.

## T11 — PDF rastreável, fotos completas e limitações (Claude Code)

- RED (`RelatorioPdfRastreabilidadeTest`, 8 testes): sem atlas, sem IDs F/A, sem
  cobertura, "Pedido:" com recomendação livre do provider (inclusive texto
  adversarial), não avaliação como "Contexto adicional", foto indisponível sem
  registro, nenhuma imagem com proporção panorâmica (só recortes quadrados).
- GREEN:
  - `RastreabilidadeRelatorio` (novo, puro): F01… por cômodo/data/ID; A01… pela ordem
    dos cômodos; fotos de todos os membros do apontamento consolidado; cobertura por
    cômodo (sem fotos, sem análise, insuficiente, qualidade não informada, dispensados);
    leitura das decisões com a mesma regra do frontend (texto exato da opção controlada).
  - PDF: "O que pedir" só com ID, cômodo, título do catálogo e fotos, sem prosa do
    provider e sem contestados/não avaliados; seção "Cobertura do imóvel"; card com
    "Axx · cômodo", "Fotos: Fxx", "Recorte da Fxx · foto inteira no atlas", rótulos
    "Observação/Recomendação da análise automática" e "Não avaliado pelo cliente";
    resumo do topo com a mesma contagem da cobertura; atlas em duas colunas com cada
    foto inteira (proporção preservada), legenda com cômodo, categoria, data,
    qualidade e apontamentos; foto ausente no storage registrada como indisponível.
  - Nenhum hash autoembutido, QR, assinatura ou alegação PDF/A/PDF-UA; nenhuma fonte
    nova embutida.
- Ruling: o teste antigo do PDF consolidado exigia "Pedido: Substituir folha da
  porta." (recomendação do provider como pedido, vedado por AD-014); passou a exigir a
  ausência de "Pedido:" e que o contestado fique fora da seção de pedidos.
- Achados durante a execução: (1) PDF de 50 fotos com 23 KB porque fotos idênticas
  eram deduplicadas, então a fixture passou a gerar uma foto única por caminho; (2) na
  inspeção visual, a análise da fixture de 50 fotos era descartada pelo parser
  (categoria da análise diferente da foto de detalhe), então a fixture foi corrigida e o
  teste passou a exigir A10 e ausência de "sem análise"; (3) `Optional.map` devolvendo
  null marcava fotos suficientes como "sem análise", corrigido com teste.
- Medição (fixture, máquina local, não SLA): 50 fotos únicas 1200×900 e 10 apontamentos
  geraram 1.880.649 bytes em ~1,5 s, 14 páginas. Limites folgados no teste
  (< 20 MB, < 60 s) só para pegar regressão grosseira.
- Inspeção visual (72 dpi, todas as páginas): auditoria (4), parcial (4), zero achados,
  texto longo (3), rastreabilidade (4) e 50 fotos (14).
- Verificação: Paginação 5/5, Rastreabilidade 9/9, `RelatorioPdfServiceTest` 36/36,
  `RelatorioPdfFormalizadoIntegrationTest` 9/9.

## T12 — Datas informativas sem prazo jurídico inventado (Claude Code)

- RED (6): módulo ainda exportava `calcularPrazoReclamacao`; Relatório mostrava
  "até 13/01/2027" derivado de `dataVistoria`; Home mostrava "Prazo para defeitos
  aparentes: até …"; Ajuda e Relatório sem fonte primária nem menção de que o app não
  registra a entrega efetiva.
- GREEN: `prazos.ts` virou conteúdo geral (`PRAZOS_GERAIS`, `FONTES_LEGAIS` com links
  do Planalto para CDC e Código Civil, `AVISO_PRAZOS`); componente `PrazosGerais`
  usado no Relatório e na Ajuda; Home sem linha de prazo. Nenhuma data calculada,
  nenhum "encerrado", nenhum conselho de assinar/não assinar. Datas de agendamento e
  formalização continuam exibidas só com o próprio significado. Campo de entrega
  efetiva fica para incremento separado (sem migration).
- Ruling: os testes de cálculo (5 em `prazos.test.ts`, 1 na Home, 1 no Relatório)
  codificavam o comportamento que a spec manda suspender (decisão 9) e foram
  substituídos por testes de ausência de data e presença de fontes. A suíte caiu de
  427 para 425 por isso.
- PDF e E2E não citam prazo (conferido por busca).
- Verificação: prazos+Relatório+Home+Ajuda 44/44; suíte 48 arquivos 425/425; tsc/lint 0.

## T13 — Exportação com resultado honesto e preview (Claude Code)

- RED: `report-export` e `PrepararEnvioSheet` inexistentes; na tela, "Enviar à
  construtora" disparava share/download direto, o fallback dizia "mensagem copiada"
  mesmo sem API de cópia, e havia três flags de ocupado independentes. O caso de
  clique duplo em "Baixar PDF" já era protegido e ficou como guarda.
- GREEN:
  - `report-export.ts`: `montarMensagemEnvio` (sem destinatário, sem conselho sobre o
    termo de recebimento, explica contestados e não avaliados fora do pedido),
    `copiarTexto` com resultado copiado/indisponível/negado, `baixarArquivo` com
    revogação adiada da object URL; `contarPedidosDeCorrecao` e a leitura das
    decisões movidas para cá.
  - `PrepararEnvioSheet` (`.test.tsx`, por usar JSX): mensagem editável, ações
    Compartilhar PDF e mensagem / Baixar PDF / Copiar mensagem / Fechar, resultado de
    cada ação em `role="status"`, aviso "O app não envia mensagens nem confirma o
    recebimento.", Escape fecha.
  - Tela: estado único `idle/download/share` com ref para bloquear cliques no mesmo
    tique; botão principal "Preparar envio"; botão "Compartilhar" avulso removido
    (o compartilhamento passou para o preparo, com o texto editado); share concluído
    vira "Compartilhamento concluído no app escolhido. Confira nele se a mensagem foi
    enviada."; AbortError vira "Compartilhamento cancelado.".
- Ruling: os testes antigos do botão "Compartilhar" avulso e do "Enviar à
  construtora" (incluindo o texto com "antes da assinatura do termo de recebimento" e
  o "PDF baixado e mensagem copiada") codificavam o fluxo que o plano manda trocar e
  foram substituídos pelos testes do preparo.
- Verificação: report-export 5/5, sheet 8/8, Relatório 21/21; suíte completa abaixo;
  tsc/lint 0. E2E (stack 8181 reconstruída, já com o PDF de T10/T11): relatório +
  jornada + layout 132/132, incluindo prévia editável e download real do PDF.
  Share nativo em aparelho físico não validado; nenhuma mensagem enviada a pessoa real.

## T14 — Retomada, erros e rotas por estado (Claude Code)

- RED (12): rascunho em `/gerando` ficava em "Checklist quase pronto" sem saída;
  formalizada em captura abria a captura; revisão em Ambientes abria Ambientes;
  rascunho em Checklist/Relatório abria as telas; erros de leitura sem "Tentar
  novamente"/"Voltar" (e, no Gerando, falha de leitura oferecia retry que SUBMETIA a
  vistoria); 403/404 sem saída clara; reset sem token pedia senha; Plano saía sem
  avisar; timeout de upload só dizia "tente novamente". "Voltar sem alterações não
  pergunta" já passava e ficou como guarda.
- GREEN:
  - `jornada-vistoria.ts`: `destinoPorEstado` (status × etapa → rota; nunca submete) e
    `classificarErroLeitura` (401 sessão, 403 sem acesso, 404 não encontrada, demais
    temporários com retry).
  - `ErroLeitura`: "Tentar novamente" só para temporário, "Entrar novamente" para
    sessão, "Voltar ao início" sempre. Usado em Ambientes, Checklist, Relatório e
    Gerando (no Gerando, retry relê, não submete; header ganhou "Voltar").
  - Guardas por estado em Ambientes, Captura, Gerando, Checklist e Relatório.
  - Captura: timeout/queda de rede no upload não reenvia; mostra "Não deu para
    confirmar se a foto chegou…" e relê a vistoria para mostrar o que o servidor recebeu.
  - Plano: "Voltar" com alteração não salva pede confirmação.
  - Reset sem token: "Link inválido ou incompleto" com "Solicitar novo link"; token
    continua lido do fragmento, sem log.
- Ruling: o efeito de leitura da Captura não inclui `router` nas dependências (o mock
  de teste devolve um router novo por render e causava releitura em loop; o router do
  Next é estável e só é usado para redirecionar). Comentário no código.
- Verificação: módulo 8/8; telas da tarefa verdes; suíte 51 arquivos 456/456; tsc e
  lint 0. E2E (8181): jornada + recuperação de senha + responsivo + relatório + captura
  75 pass, 1 skip exclusivamente mobile; mais 2 novos (rascunho em gerando volta aos
  ambientes sem mudar status; reset sem token) 4/4 nos dois projetos.

## T15 — Paginação e próximas vistorias corretas (Claude Code)

- RED backend (`ListagemJornadaIntegrationTest`, 3): `grupo` era ignorado; agendadas
  criadas antes de 52 outras ficavam fora da página 0 do legado; combinações e valor
  inválido não davam 400. RED frontend (2): Home classificava só a página carregada
  e recalculava totais no cliente.
- GREEN backend: `GrupoListagem` (ANDAMENTO/AGENDADA), duas consultas JPQL com
  `countQuery` (agendada = rascunho sem fotos com data futura; andamento = complemento),
  um `agora` por consulta via `Clock`, ordem agendadas `dataVistoria`/`id` asc e
  andamento `dataCriacao`/`id` desc; controller aceita `grupo` e recusa combinação com
  `status`/`ativas` (400 ProblemDetail); legado intacto. Contrato documentado em
  `design.md`. Sem índice novo (plano em Oracle não medido; ver design).
- GREEN frontend: `listarMinhasVistorias({ grupo })`; Home carrega ANDAMENTO,
  AGENDADA e concluídas separadamente, usa `totalElementos` de cada grupo e a primeira
  agendada do servidor como "Próxima"; "Carregar mais" mantém o total do servidor.
- Ruling: os mocks antigos da Home simulavam a resposta legada `ativas=true` com lista
  mista; passaram a responder por grupo (helper `mockListagem`), sem mudar assertions.
  `classificarVistorias` ficou sem uso na Home (mantido com seus testes; remoção pode
  ser feita depois).
- Regressão da T14 encontrada aqui: a fixture de `v1-authenticated-layout` abria a
  captura com status REVISAO_PENDENTE (estado incompatível); o guarda redirecionava ao
  checklist. Fixture corrigida para EM_RASCUNHO na captura, com comentário.
- Verificação: backend Listagem 3/3, `VistoriaRepositoryTest` 7/7,
  `VistoriaServiceTest` 46/46, `VistoriaControllerTest` 43/43; frontend 459/459,
  tsc/lint 0. E2E (8181, stack reconstruída): jornada + layout autenticado + páginas +
  smoke + mobile 120/120.

## T16 — Conteúdo, privacidade e utilidades (Claude Code)

- Inventário verificado no código antes da copy: provider de IA configurável
  (`app.ia.provider`: `oci` padrão, `gemini`, `vlm`); arquivos em `LocalStorageService`
  (sistema de arquivos do servidor); exclusão de conta exige "EXCLUIR" (+ senha em conta
  local), é recusada com análise em andamento e remove banco e arquivos. Nada no código
  comprova criptografia em repouso, política de treino dos providers nem retenção de
  backups.
- RED (6+2): política dizia "laudo", "relatório técnico", "criptografia", exclusão
  "imediata e definitiva" e "não utilizado para treinamento"; sem config o contato sumia
  sem alternativa; cartão da Home e formulários chamavam `dataVistoria` de "entrega das
  chaves"; rever a introdução pela Ajuda terminava na Home.
- GREEN: política reescrita com fatos verificáveis e lacunas declaradas (retenção de
  backups e contrato com provedores "ainda não definidos/detalhados"); aviso
  "Rascunho preliminar, não aprovado … pendente de revisão operacional e jurídica";
  contato cai para link da Ajuda quando a config falha; rótulos "Data e hora agendadas
  para a vistoria" e "vistoria agendada às"; onboarding aceita `?voltar=ajuda`
  (lista fechada de destinos, sem redirecionamento arbitrário).
- Gate humano: **bloqueado**. Não houve revisão operacional nem jurídica; o documento
  continua rascunho não aprovado e não deve ser publicado como política definitiva.
  Nenhum contato ou prazo de retenção foi inventado.
- Ruling: rótulo antigo do campo de data atualizado em dois testes (mesmas assertions
  de envio/edição); teste da Ajuda passou a esperar `/onboarding?voltar=ajuda`.
- Verificação: arquivos da tarefa verdes; suíte 51 arquivos 462/462; tsc/lint 0.
  E2E (8181): páginas + smoke + responsivo + jornada + auth + mobile 60/60.

## T17 — Gates e inspeção (Claude Code, parcial)

- Regressão encontrada pelo gate: `DownloadRelatorioIntegrationTest` (4) esperava 1
  imagem no PDF; com o atlas da T11 são 2 (recorte quadrado + foto inteira). As
  asserções passaram a exigir o recorte quadrado E a foto com proporção original 0,6.
- `env -u JWT_SECRET bash scripts/check-quality.sh` (Java 21, fora do sandbox):
  **GATE EXIT 0**. Backend verify 901 testes, 0 falhas, 1 skip, BUILD SUCCESS; lint e
  tsc 0; frontend 462/462 nas duas configurações de API; `npm run build` compilou;
  infra 78 OK.
- E2E completo (stack 8181): 205 pass, 1 skip exclusivamente mobile. Excluídos por
  exigirem stacks dedicadas: `auth-google` (8182) e `relatorio-falha`.
- A18 diagnosticado com jstack (`evidencias-implementacao/a18-thread-dump.txt`): `main`
  em `System.exit` → `ApplicationShutdownHooks.runHooks` → join no
  `SpringApplicationShutdownHook`, preso em `org.apache.tomcat.util.net.Acceptor.stop`
  (CountDownLatch) ao parar o Tomcat de contextos `RANDOM_PORT` em cache (8 classes).
  Não corrigido: exige RED/GREEN próprio; não se aumentou timeout.
- Pendente em T17: atualizar graphify, `validation.md` final, handoff aditivo em
  `.specs/STATE.md`, validação manual de teclado/leitor de tela/aparelho físico.

## T17 — Fechamento local no Codex e preparação do PR (14/10/2026)

- Continuação Claude integrada por fast-forward `d168c7d` → `b236e0f` no checkout
  principal; branches/worktrees existentes preservados. Nenhum executor paralelo.
- A18 reproduzido, diagnosticado e corrigido sob spec própria
  `encerramento-surefire-a18/`; teste de lifecycle real RED/GREEN, bind loopback só
  no perfil de testes; commit `d2c903d`. Nenhum aumento de timeout ou mascaramento.
- Review final encontrou três regressões dentro do escopo: retry de foto integral
  reaproveitava blob corrompido (AC09), diálogos deixavam Tab escapar (AC11) e rota
  direta de relatório pulava confirmação final parcial (AC12). RED/GREEN antes do
  código e E2E discriminantes; commit `8881be0`.
- Decisão AC12: centralizar formalização no checklist, não duplicar confirmação no
  relatório. Um passo de navegação adicional garante o mesmo resumo e aceite explícito.
  Decisão AC11: hook pequeno compartilhado, sem biblioteca ou alteração visual.
  Decisão AC09: erro nativo descarta cache/URL antes do retry, sem decidir o achado.
- Suítes finais: backend verify 902/0 falhas/0 erros/1 skip, sem kill do Surefire;
  frontend 467/467 em cada configuração de API; lint/typegen/tsc aprovados;
  E2E completo 221 pass/1 skip intencional, incluindo Google e falha mocks;
  infra 78 OK. Webpack host e Turbopack Docker compilados.
- Gate canônico **exit 1** no Turbopack do host (`Operation not permitted` ao abrir
  porta/processo no PostCSS). Resultado Claude anterior exit 0 permanece histórico,
  não aprovação deste HEAD neste ambiente. Script/proteções inalterados; infra foi
  executada separadamente, não dentro do gate interrompido.
- Primeiras rodadas E2E: rótulo de formalização atualizado preservando exigência de
  PDF indisponível; recuperação repetida atingiu limite real de 5/h da stack mock.
  Backend mock próprio reiniciado para isolamento; rodada final completa passou.
  Nenhum limite, timeout ou asserção funcional foi relaxado.
- Seis PDFs regenerados, todas as 31 páginas inspecionadas. Fixture 50 fotos:
  1880651 bytes/14 páginas/1495ms. Resultados e limites em `validation.md`.
- RED históricos T01–T16 preservados no ledger; não se reverteu trabalho integrado
  para reproduzi-los. Todos os GREEN reexecutados; novos bugs tiveram RED/GREEN.
  Review manual, não review de subagente; ajustes próprios sem revisor independente.
- Grafo AST atualizado para 6638/17659/337, sem duplicação de worktrees ou API paga;
  análise semântica de documentos não foi reexecutada. Memória/handoff final no escopo
  `default/ia-vistoria-vistoria-mvp`, sem distribuir a outros operadores.
- Stacks temporárias Google/falha paradas, volumes preservados; principal 8180
  disponível, preexistente Claude 8181 intacta. Nenhum dado real/credencial incluído.
- Usuário autorizou push/novo PR. `origin/main` tem exatamente a árvore da base
  `2b38d52` (hash `c4984026029ff746aa70b015624a59904f292df7`) após squash do PR29.
  Merge de reconciliação `ad5c12c` preservou a árvore validada de `8881be0`, comprovado
  por diff vazio. Não houve descarte de mudanças da main, rebase ou force-push.
- T16 segue rascunho sem revisão operacional/jurídica. T17/AC23 não aprovado
  integralmente: gate host e testes físicos pendentes. PR deve declarar isso e ser
  rascunho. Não realizar merge do PR/deploy por inferência desta autorização.
- Push normal até `c960d19` confirmado, PR30 aberto como rascunho e anexado ao chat;
  CI iniciada, sem aprovação remota presumida. Grafo final após docs: 6651 nós,
  17672 arestas/353 comunidades; acréscimos são cabeçalhos Markdown determinísticos,
  sem extração semântica/LLM. GitHub alertou dependência de severidade alta na main,
  não tratada nesta entrega. Registro documental da publicação será enviado também.
