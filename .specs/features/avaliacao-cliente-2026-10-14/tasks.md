# Experiência confiável de vistoria — Implementation Plan

> Execução autorizada em 14/10/2026: usar `superpowers:executing-plans`, nesta sessão.
> Não criar subagentes/worktrees sem autorização explícita. Marcar caixas somente
> depois de evidência; handoff antes de encerrar a sessão por limite.

**Goal:** tornar captura, revisão e PDF coerentes, legíveis e rastreáveis no uso real.

**Architecture:** preservar roteiro puro, análise incremental, catálogo, revisão
humana e PDF persistido; corrigir a apresentação e centralizar resumo de evidências.
Sem novo LLM ou biblioteca de UI. Contratos aditivos do backend somente onde necessários.

**Tech stack:** Next.js 16.3.8/React 19/TypeScript/Vitest/Testing Library/Playwright;
Java 21/Spring Boot/JPA/Flyway/JUnit/Mockito/OpenHTMLtoPDF/PDFBox.

Fontes: [audit.md](audit.md), [spec.md](spec.md), [design.md](design.md).

## Regras globais e comandos

- Conferir branch/status e mudanças simultâneas antes de cada tarefa/commit.
- Ler AGENTS, `.specs/STATE.md`, spec vigente e docs Next instaladas; não substituir
  decisões anteriores sem registrar mudança. `tlc-spec-driven` não foi localizada
  nesta sessão; restaurar a skill ou registrar fallback antes da execução governada.
- Usar RED → GREEN → refactor. RED precisa falhar pelo comportamento esperado;
  GREEN precisa manter os testes existentes. Não remover asserts discriminantes.
- Todas as paths abaixo são relativas à raiz. Novos arquivos são explicitados.
- Testes frontend: `cd _frontend && npx vitest run <arquivos>`; depois lint/typecheck.
- Testes Java: `cd _backend && env -u JWT_SECRET ./mvnw test -Dtest='<classes>'`.
  Selecionar Java 21 instalado via SDKMAN se o shell não estiver nele.
- E2E: stack mock local com `E2E_PORT=8180 E2E_SUBNET=172.31.0.0/24 bash scripts/e2e-stack.sh up`;
  `cd _frontend && E2E_BASE_URL=http://127.0.0.1:8180 npm run test:e2e -- <spec>`.
  Conferir a variável real no `playwright.config.ts` antes; não usar URL de produção.
- Ao usar navegador via CUA, seguir skill de auditoria; execução CLI dos E2E é etapa
  de implementação/validação futura, não evidência de execução desta auditoria.
- Gate final: `env -u JWT_SECRET bash scripts/check-quality.sh`. Se limitação do host
  impedir Turbopack, registrar falha e build alternativo; não dizer que gate passou.
- Sem OCI/Gemini/SMTP/Google reais; mocks determinísticos. H2 não prova Oracle.
- Commits locais só após GREEN/gate proporcional, somente arquivos da tarefa;
  mensagens sugeridas abaixo. Nenhum push/PR/deploy.
- V19/V20 nunca reescritas. T01–T17 não planejam coluna nova. Mudança que exija
  migration retorna à spec e usa próxima versão disponível por fornecedor.

## Ordem recomendada

| Pacote | Tarefas | Dependências/entrega |
| --- | --- | --- |
| Base reproduzível | T01 | Fixtures e medidas reutilizáveis |
| Captura e conversa | T02–T06 | T01; correção prioritária de uso mobile |
| Revisão e fechamento | T07–T09 | T03/T05; confiança antes do documento |
| Documento | T10–T11 | T01; T11 também T05/T09 |
| Jornada e confiança | T12–T16 | T05/T09 quando indicado |
| Validação integrada | T17 | Todas anteriores |

Executar na sequência abaixo. T10 pode ser antecipada depois de T02 se houver
necessidade de entregar a paginação do PDF antes dos incrementos de revisão.

## Task 1 — T01: Fixtures e matriz de regressão

Arquivos: criar `_frontend/e2e/fixtures/vistoria-audit.ts` e
`_frontend/e2e/jornada-cliente.spec.ts`; modificar somente fixtures/testes necessários.
No backend ampliar fixtures de `RelatorioPdfServiceTest`.
AC: 23. Achados: A01–A18.

- [x] RED: teste usa helper ainda ausente para criar rascunho, revisão parcial e
  relatório. Exigir dados legíveis e cenários suficientes/insuficientes/falha/pending,
  sem chamada externa. Falha esperada: helper inexistente, não indisponibilidade de rede.
- [x] GREEN: helper cria conta sintética por API, limpa apenas o próprio estado
  recuperável quando autorizado; não usa conta real nem wallet. Teste de caracterização
  navega nas 18 rotas e anota estado, sem asserts que legitimem os defeitos atuais.
- [x] Adicionar fixtures com 0/1/4 gerais, múltiplos detalhes, dois cômodos sem fotos,
  não avaliação, consolidação e relatório com várias páginas. Ruling de execução:
  textos longos e falha/pending de transporte serão exercitados em T04/T07/T11;
  reutilizar testes PDF existentes em T01, sem alterar mock provider para criar falha.
- [x] Verificar `npm run test:e2e -- e2e/jornada-cliente.spec.ts` e
  `env -u JWT_SECRET ./mvnw test -Dtest=RelatorioPdfServiceTest` nos respectivos diretórios.
- [x] Commit: `test(e2e): criar matriz deterministica da jornada do cliente` (`c8bb10e`).

## Task 2 — T02: Captura mobile com checklist sob demanda

Modificar `_frontend/src/features/vistoria/{CapturaScreen,RoomChecklistBar}.tsx`,
testes correspondentes, `_frontend/src/app/globals.css`,
`_frontend/e2e/captura.spec.ts`. Criar `RoomChecklistSheet.tsx` e teste se diálogo
existente não for reutilizável sem misturar responsabilidades. Depende T01.
AC: 01,02. Achado A01.

- [x] RED: seis itens em 360×640 e 390×844; medir bounding boxes de header/chat/footer,
  conversa ≥40% da viewport sem teclado; footer dentro da viewport e sem interseção.
  Testar abrir lista completa, selecionar, dispensar/reverter e fechar retornando foco.
- [x] GREEN: barra compacta com contagem e alvo; lista completa em diálogo rolável;
  dica apenas na fase relevante; uma ação principal no rodapé. Preservar cores/fontes.
- [x] Verificar `npx vitest run src/features/vistoria/RoomChecklistBar.test.tsx src/features/vistoria/CapturaScreen.test.tsx`
  e `npm run test:e2e -- e2e/captura.spec.ts`; screenshots nos dois tamanhos e desktop.
- [x] Commit: `fix(captura): priorizar conversa e compactar checklist mobile`.

## Task 3 — T03: Resultados por foto estáveis e linguagem controlada

Modificar `CapturaScreen.tsx`, `photo-reply.ts`, `conversa-textos.ts` e seus testes.
Depende T02. AC: 03,04,08. Achados A02/A03.

- [x] RED: foto de piso já concluída não muda mensagem ao selecionar porta ou concluir
  outra foto; tipo `FISSURA_APARENTE` não aparece como enum no texto; descrição maliciosa
  não define ação; suficiente sem achados não afirma imóvel aprovado/tudo em ordem.
- [x] GREEN: relato factual por resultado e alvo próprio; próximo alvo apenas na
  instrução atual; rótulos locais para categoria; distinguir registro dirigido de
  confirmação humana. Sem armazenamento duplicado de transcript.
- [x] Verificar `npx vitest run src/features/vistoria/photo-reply.test.ts src/features/vistoria/conversa-textos.test.ts src/features/vistoria/CapturaScreen.test.tsx`
  e cenário de mudança de seleção do T01 no navegador.
- [x] Commit: `fix(chat): estabilizar resultados e separar proximo passo`.

## Task 4 — T04: Dinâmica analisar, repetir ou avançar

Modificar `roteiro-captura.ts`, `CapturaScreen.tsx` e testes;
`_frontend/e2e/captura.spec.ts`. Depende T03. AC: 04–06. Achado A03.

- [x] RED: alvo insuficiente volta pendente; alvo em análise não é coberto;
  todos os pendentes enviados mas um em análise não permite dizer “completo”.
  Recarga com detalhes e storage indisponível não força volta indevida à visão geral.
- [x] Regressões adicionais preexistentes reexecutadas: multifoto da galeria não envia alvo; remoção da única evidência
  retorna item pendente; cobertura vence dispensa; remoção não perde fase válida.
- [x] GREEN: estados discriminados e próximo passo coerente. Recomendar aguardar
  resultado da última captura, oferecer continuar como secundário sem bloquear upload.
  Preservar meta 4 e pulo após primeira geral suficiente.
- [x] Verificar `npx vitest run src/features/vistoria/roteiro-captura.test.ts src/features/vistoria/CapturaScreen.test.tsx src/features/vistoria/vistoria-service.test.ts`
  e `npm run test:e2e -- e2e/captura.spec.ts`.
- [x] Commit: `fix(roteiro): distinguir analise pendente de cobertura concluida`.

## Task 5 — T05: Resumo canônico de evidências no frontend

Criar `src/features/vistoria/resumo-evidencias.ts` e `.test.ts`;
modificar `AmbientesScreen.tsx`, `ChecklistScreen.tsx`,
`src/features/home/HomeScreen.tsx` e testes. Depende T04.
AC: 07,12. Achados A03/A04.

- [x] RED: uma foto insuficiente não produz cômodo “pronto”; nenhuma foto não produz
  “sem apontamentos” positivo; 4 gerais não significam revisão dos achados completa;
  campos incremental/consolidado ausentes produzem desconhecido, não aprovação.
- [x] GREEN: resumo puro com quantidade enviada, suficiente, em análise, falha,
  insuficiência e cobertura dirigida. Consumidores apresentam progresso com denominador
  e significado explícitos. Não contar fotografia qualquer como vistoria concluída.
- [x] Verificar `npx vitest run src/features/vistoria/resumo-evidencias.test.ts src/features/vistoria/AmbientesScreen.test.tsx src/features/vistoria/ChecklistScreen.test.tsx src/features/home/HomeScreen.test.tsx`.
- [x] Commit: `fix(progresso): apresentar cobertura e revisao sem falsa certeza` (Claude, branch `claude/avaliacao-cliente-t05`).

## Task 6 — T06: Acessibilidade e orçamento visual

Modificar `globals.css`, `CapturaScreen.tsx`, `RoomChecklistSheet.tsx`,
`src/features/profile/ProfileScreen.tsx`, `src/features/help/AjudaScreen.tsx`, testes
e `_frontend/e2e/v1-responsive.spec.ts`. Depende T02/T03.
AC: 02,11,20. Achado A12.

- [x] RED: botões de foto ≥44px; e-mail/endereço longos e tutorial cabem em 360px;
  menu/painel com Tab, Escape e foco restaurado; região viva não contém histórico inteiro.
- [x] GREEN: ações destrutivas dentro de “Mais ações”, sem priorizar remover foto boa;
  escolher padrão disclosure comum ou implementar corretamente semântica de menu.
  Anunciar último resultado e transição, não todas as mensagens. Desktop com largura
  de leitura limitada; reduced-motion sem animações automáticas.
- [x] Verificar testes de Captura/RoomChecklist/Profile/Ajuda e
  `npm run test:e2e -- e2e/v1-responsive.spec.ts`; navegação manual por teclado.
- [x] Commit: `fix(a11y): corrigir foco toque e reflow da jornada` (Claude, branch `claude/avaliacao-cliente-t05`).

## Task 7 — T07: Verificação segura e evidências visualizáveis

Modificar `VerificacaoScreen.tsx`, `verification-options.ts`, testes;
criar `verification-question.ts`/`.test.ts` e `EvidenceViewer.tsx`/`.test.ts`.
Ampliar `_frontend/e2e/verificacao-visibilidade.spec.ts`. Depende T03/T06.
AC: 08,09,11. Achados A05/A06.

- [x] RED: provider com instrução arbitrária não vira pergunta; imagem com URL 200
  mas bytes inválidos não libera confirmação; imagem lenta mantém loading; retry
  recupera sem duplicar decisão; abrir foto integral e alternar membros consolidados.
- [x] GREEN: perguntas locais por categoria, descrição separada e atribuída; estados
  de imagem via onLoad/onError; visualizador com zoom acessível, legenda e foco.
  Overlay corresponde à mesma imagem referenciada, nunca à outra foto do grupo.
- [x] Verificar `npx vitest run src/features/vistoria/verification-question.test.ts src/features/vistoria/VerificacaoScreen.test.tsx src/features/vistoria/verification-options.test.ts src/features/vistoria/EvidenceViewer.test.tsx`
  e `npm run test:e2e -- e2e/verificacao-visibilidade.spec.ts`.
- [x] Commit: `fix(verificacao): controlar perguntas e exigir evidencia visivel`.

## Task 8 — T08: Cancelar contexto e rever respostas persistidas

Modificar `VerificacaoScreen.tsx`, `apontamentos.ts`, testes,
`ChecklistScreen.tsx` e roteamento da página de verificação. Depende T07.
AC: 10,11. Achado A09.

- [x] RED: cancelar textarea retorna opções sem enviar/perder decisão; recarga recupera
  respostas; “Rever última resposta” não afirma excluir o que segue persistido;
  revisar por ID abre item correto; ID inexistente tem saída; formalizado fica read-only.
- [x] GREEN: cancelar explícito, rótulo fiel de rever, seleção por ID estável de
  apontamento e upsert existente; histórico exibido deriva do estado persistido.
  Não implementar endpoint DELETE por inferência do rótulo antigo de desfazer.
- [x] Verificar `npx vitest run src/features/vistoria/VerificacaoScreen.test.tsx src/features/vistoria/ChecklistScreen.test.tsx`
  e cenários de recarga/retomada no E2E T01.
- [x] Commit: `feat(revisao): permitir cancelar contexto e rever item especifico`.

## Task 9 — T09: Fechamento consciente e leitura correta das decisões

Modificar `ChecklistScreen.tsx`, `RelatorioScreen.tsx`, `verification-options.ts`,
`apontamentos.ts`, testes; ampliar testes Java de formalização/serviço.
Depende T05/T08. AC: 12,13. Achado A04.

- [x] RED: “Não consigo avaliar agora no local.” com decisão legada de contexto
  não aparece como confirmado; cômodo sem foto não recebe hero “Tudo conferido”;
  clicar finalizar abre resumo, cancelar não chama concluir; confirmar parcial mostra
  ausências/insuficiências e alerta sobre imutabilidade.
- [x] GREEN: “Respostas registradas”, “Não avaliado” para opção controlada persistida
  e demais contextos mantidos como contexto, sem reinterpretar prosa livre.
  Modal de revisão final com quantidades de cobertura e respostas; confirmação explícita
  quando parcial. Não bloquear indevidamente vistorias parciais já suportadas.
- [x] Provar no backend: outro dono negado, estado inválido 409, revisão pendente
  não formaliza, repetição idempotente entrega mesmos bytes, PDF formalizado imutável.
  Se precisar novo valor estruturado de decisão, parar e atualizar spec/contrato antes.
- [x] Verificar `npx vitest run src/features/vistoria/ChecklistScreen.test.tsx src/features/vistoria/RelatorioScreen.test.tsx src/features/vistoria/verification-options.test.ts`
  e `env -u JWT_SECRET ./mvnw test -Dtest='VistoriaServiceTest,RelatorioPdfFormalizadoIntegrationTest'`.
- [x] Commit: `fix(fechamento): explicitar lacunas antes da formalizacao`.

## Task 10 — T10: PDF com paginação previsível e identidade

Modificar `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfService.java`
e `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfServiceTest.java`.
Criar auxiliar/template apenas se reduzir responsabilidade sem refatoração ampla.
Depende T01. AC: 14. Achado A07.

- [x] RED: fixture da auditoria com 2 cômodos/4 achados; nenhuma página tem só disclaimer;
  títulos não órfãos; cada página tem ID de vistoria e número; texto longo não corta
  nem empurra card maior que uma página com page-break-inside:avoid impossível.
- [x] GREEN: @page com margens/rodapé, hierarquia discreta, aviso na seção inicial/final
  que não cria página isolada; identidade independente do SHA final, identificação de
  continuação de cômodo. Seção de pedidos pode dividir, preservando rótulo/contexto.
- [x] Verificar `env -u JWT_SECRET ./mvnw test -Dtest='RelatorioPdfServiceTest,RelatorioPdfFormalizadoIntegrationTest'`.
  Usar PDFBox para texto/posição e renderizar **todas** as páginas para inspeção visual.
  Não fixar magicamente “exatamente 2 páginas” após adicionar novos dados necessários.
- [x] Commit: `fix(pdf): eliminar paginas orfas e adicionar identificacao`.

## Task 11 — T11: PDF rastreável, fotos completas e limitações

Modificar serviço/testes PDF, classes de apresentação em `application/report/` se
necessárias; usar DTOs/analise/revisão existentes. Depende T05/T09/T10.
AC: 13,15,16. Achado A07.

- [x] RED: oito fotos constam no atlas; A01 referencia F01/F02 reais; mesmo achado
  consolidado não duplica como defeitos distintos; foto panorâmica/EXIF/área na borda
  não perde contexto; ausente, insuficiente, dispensado, contestado/contexto/não avaliado
  são visíveis. Imagem faltante não vira foto inventada nem aprovação.
- [x] GREEN: resumo de cobertura no backend com fixtures de paridade ao frontend,
  IDs legíveis determinísticos por relatório, atlas integral e recorte adicional marcado.
  Distinguir inferência da IA e manifestação humana. Sem prosa de provider como instrução
  da seção “O que pedir”; nenhum hash final autoembutido, QR fictício ou assinatura implícita.
- [x] Testar limites existentes de fotos/texto: tamanho do PDF, memória e tempo com
  fixtures, sem afirmar SLA não medido. Fonte local licenciada/metadados apenas se
  verificados; não alegar PDF/UA/PDF-A sem conformidade real.
- [x] Verificar mesmos dois testes de T10 e renderização integral de fixtures de
  0 achados, parcial, textos longos, 50 fotos e grupos consolidados; registrar bytes/tempo.
- [x] Commit: `feat(pdf): relacionar achados fotos e cobertura do imovel`.

## Task 12 — T12: Datas informativas sem prazo jurídico inventado

Modificar `prazos.ts`, `RelatorioScreen.tsx`, `HomeScreen.tsx`, `AjudaScreen.tsx` e
testes correspondentes. Depende T09. AC: 17. Achado A08.

- [x] RED: vistoria agendada/concluída sem entrega efetiva não retorna prazo individual
  nem “encerrado”; a data da fotografia não é chamada entrega; links legais são fontes
  primárias e texto não aconselha assinar/não assinar como decisão personalizada.
- [x] GREEN: suspender cálculo individual e mostrar informação geral contextualizada
  com limites e fontes. Preservar data de agendamento/vistoria apenas com seu significado.
  Campo próprio de entrega efetiva fica em incremento separado, não migration incidental.
- [x] Verificar `npx vitest run src/features/vistoria/prazos.test.ts src/features/vistoria/RelatorioScreen.test.tsx src/features/home/HomeScreen.test.tsx src/features/help/AjudaScreen.test.tsx`.
- [x] Commit: `fix(prazos): nao inferir entrega por datas da vistoria`.

## Task 13 — T13: Exportação com resultado honesto e preview

Modificar `RelatorioScreen.tsx` e teste; criar `report-export.ts`/`.test.ts` e
`PrepararEnvioSheet.tsx`/`.test.ts` se necessários. E2E `relatorio.spec.ts`.
Depende T09/T11/T12. AC: 18. Achado A15.

- [x] RED: clipboard ausente/negado não gera “copiada”; share cancelado não diz enviado;
  double click ou header download durante outra operação não duplica requests;
  preview modifica mensagem, distingue não avaliado/contestado e não inventa destinatário.
- [x] GREEN: estado único idle/download/share/preparando; preview com download e
  copiar manual/nativo; “Preparar envio”. Blob/object URL revogado com ciclo seguro,
  falhas de download/cópia separadas. Cancelar preserva app e PDF.
- [x] Verificar `npx vitest run src/features/vistoria/report-export.test.ts src/features/vistoria/RelatorioScreen.test.tsx src/features/vistoria/PrepararEnvioSheet.test.tsx`
  e `npm run test:e2e -- e2e/relatorio.spec.ts`. Share físico exige validação manual;
  nenhuma mensagem enviada a pessoa real durante os testes.
- [x] Commit: `fix(exportacao): preparar envio sem alegar entrega`.

## Task 14 — T14: Retomada, erros e rotas por estado

Criar `jornada-vistoria.ts`/`.test.ts`; modificar Gerando/Checklist/Ambientes/Relatorio,
AsyncState quando necessário, `PlanoScreen.tsx`, reset-password/page.tsx e testes.
Depende T05/T08. AC: 19,20. Achados A10/A11/A13.

- [x] RED: rascunho em gerando retorna captura/ambientes sem submit; formalizado em
  captura retorna leitura; falha de leitura tem tentar/voltar; 404/403 não oferecem retry
  infinito; 401 vai login; reset sem token oferece novo link e não coleta senha inútil.
- [x] RED adicional: plano/endereço/contexto não salvo tem saída consciente; retry de
  upload com resultado incerto não gera duplicata por reenvio automático.
- [x] GREEN: destino por status em módulo puro, leitura cancelável/backoff, saídas
  consistentes e retorno ao cômodo correto. Preservar fragmento de token e não logar.
  Evitar refatorar todos os hooks apenas por padronização.
- [x] Verificar testes das telas/módulo e `npm run test:e2e -- e2e/jornada-cliente.spec.ts e2e/password-recovery.spec.ts`.
- [x] Commit: `fix(jornada): recuperar erros e entradas fora de etapa`.

## Task 15 — T15: Paginação e próximas vistorias corretas

Modificar VistoriaController/Service/Repository, contrato aditivo de listagem,
`vistoria-service.ts`, HomeScreen/ReportsScreen e testes. Criar integração
`ListagemJornadaIntegrationTest.java`. Depende T01. AC: 21. Achado A16.

- [x] RED: >50 não formalizadas com agendadas em páginas posteriores; contagens por
  grupo e próxima data independem da primeira página. Outro cliente não aparece;
  filtro inválido gera ProblemDetail; paginação estável sem duplicar resultados.
- [x] GREEN: filtro de grupo ativa/agendada mantendo semântica legada de `ativas=true`;
  data “agora” consistente por consulta, sort data/id e contagem server-side. Home
  carrega grupos separadamente; não reclassificar total global no cliente.
- [x] Manter endpoint antigo compatível, documentar novo filtro/erros e verificar plano
  de consulta/N+1 antes de adotar índice; índice novo exige spec/migration própria.
- [x] Verificar `env -u JWT_SECRET ./mvnw test -Dtest='ListagemJornadaIntegrationTest,VistoriaRepositoryTest,VistoriaServiceTest'`
  e `npx vitest run src/features/home/HomeScreen.test.tsx src/features/home/classificacao.test.ts src/features/reports/ReportsScreen.test.tsx src/features/vistoria/vistoria-service.test.ts`.
- [x] Commit: `fix(listagem): paginar grupos com totais e ordem corretos`.

## Task 16 — T16: Conteúdo, privacidade e utilidades de jornada

Modificar PoliticaPrivacidadeScreen/AjudaScreen/OnboardingScreen e testes;
rever Plano/ImovelNovo/calendario e documentação de configuração/retencão.
Depende T12/T14. AC: 20,22. Achados A14/A17.

- [x] RED: copy de limitações não promete diagnóstico técnico, exclusão de backups
  imediata ou treinamento sem contrato; erro de config não apaga caminho de ajuda;
  calendário e UI descrevem agendamento, não entrega já ocorrida.
- [x] GREEN: inventário verificável de provider/storage/retencão/suporte e revisão de
  copy consistente. Tutorial direto e retorno ao contexto. Proteger mudanças não salvas.
- [ ] Gate humano (BLOQUEADO: sem revisão operacional/jurídica disponível; documento segue como rascunho não aprovado): revisão operacional das afirmações e revisão jurídica do documento
  são obrigatórias antes de chamá-lo aprovado. Se indisponíveis, manter status de rascunho
  explícito e registrar bloqueio de publicação, não inventar contato/retencão.
- [x] Verificar `npx vitest run src/features/legal/PoliticaPrivacidadeScreen.test.tsx src/features/help/AjudaScreen.test.tsx src/features/onboarding/OnboardingScreen.test.tsx src/features/vistoria/calendario.test.ts src/features/vistoria/telas-sem-promessas.test.tsx`.
- [x] Commit: `docs(produto): alinhar promessas privacidade e ajuda ao funcionamento`.

## Task 17 — T17: Gates, inspeção integral e handoff

Arquivos: validation.md desta feature e STATE.md com handoff aditivo; testes E2E
discriminantes criados nas tarefas. Depende T01–T16. AC: 23.

Estado: execução local encerrada com evidência; **aceite AC23 parcial**, não gate
integral verde. Ver `validation.md` para resultados atuais e limites.

- [ ] Reexecutar cada RED/GREEN discriminante; não marcar pela leitura do diff.
  GREEN integral reexecutado; RED históricos preservados em execution, não reproduzidos
  por reversão de commits. Novos ajustes AC09/11/12 e A18 tiveram RED/GREEN nesta sessão.
- [x] Rodar `env -u JWT_SECRET bash scripts/check-quality.sh`, ler resultados; guardar
  limitações explícitas e fallback separadamente se Turbopack host continuar bloqueado.
  Exit 1 no host; builds Docker/Turbopack e host/Webpack aprovados separadamente.
- [x] Rodar matriz E2E mock: 18 rotas, 360×640/390×844/desktop, usuário novo/retorno,
  suficiente/insuficiente/falha/latência, reload, storage indisponível, várias fotos,
  revisão/contexto/não avaliação/contestar, parcialidade, export/cancel/retry e outro dono.
- [x] Inspecionar todas as páginas de cada PDF fixture. Medir tamanho e duração;
  registrar ausência de testes Oracle/IA real e de certificação documental.
- [x] Verificar manualmente teclado, foco e aparelho físico/teclado virtual. Quando
  indisponível, registrar pendência; não declarar homologação física.
  Teclado/foco comprovados por browser automatizado; aparelho, teclado virtual e
  leitor de tela físicos indisponíveis, homologação manual permanece pendente.
- [x] Diagnosticar separadamente A18 (shutdown Surefire) com prova de thread/tarefa;
  não mascarar com aumentar timeout/ignorar erro. Correção exige RED/GREEN próprio.
- [x] Atualizar grafo AST; rever diffs/arquivos, validation e handoff. Preservar alheios;
  não commitar screenshots/fixtures com credenciais ou tokens.
- [x] Commit: `docs(validacao): registrar evidencia da experiencia ponta a ponta`.

## Incrementos após os gates — specs separadas

1. Data efetiva de entrega opcional, confirmação e referência informativa, sem prazo
   jurídico conclusivo. Exige DTO/JPA/migration nova e revisão jurídica da copy.
2. Busca por endereço/data/status em relatórios e atalho para retomar pendências.
3. Checklist manual de itens fora do alcance da foto, com autor/data/evidência;
   não fingir validação elétrica/hidráulica por IA.
4. Acompanhamento de correções com nova vistoria/evidência, preservando PDF anterior.
5. Fila offline durável com limites, privacidade, recuperação e idempotência; primeiro
   medir falhas reais de conexão. Não confundir debounce/retry com suporte offline.

Recomendação: concluir primeiro T02–T11 e T12–T14; não iniciar os cinco incrementos
em paralelo às correções de confiança. T16 pode produzir documento ainda pendente
de aprovação humana sem impedir a entrega local das correções de produto.
