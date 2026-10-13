# Melhoria da conversa guiada na captura e verificação

## Estado da especificação

- Data: 2026-10-13.
- Estado: AC-01–13 implementados e validados localmente; AC-14 mantém medição física pendente. Evidências em `validation.md`.
- Origem: plano externo `PLANO-MELHORIA-CHAT-2026-10-13.md`, confrontado com o código local e com AD-013/AD-014 em `.specs/STATE.md`.
- Artefatos associados: `design.md`, `tasks.md` e, durante a execução, `validation.md`.

## Problema e resultado esperado

Na captura, atualizações da análise puxam a conversa para o fim mesmo quando a pessoa está lendo mensagens antigas; estados e ações de cada foto ocupam espaço e podem duplicar a mensagem de progresso. Na verificação, existe atraso artificial após a resposta da API, as escolhas podem sair da vista e a contagem é baseada somente nos itens pendentes. As respostas fixas são dispersas e pouco específicas. O polling por foto amplia o número de requisições conforme o histórico cresce.

O resultado desejado é uma conversa **estruturada**, legível e responsiva no celular, que descreva apenas fatos sustentados pelo estado persistido e pela evidência visual aceita, mantenha o controle de certeza e de decisões na aplicação e permita retomar a jornada sem perder o contexto. A referência visual é `prototipo/v1/`, respeitando acessibilidade e estados reais do produto.

## Limites e decisões preservadas

- AD-014 permanece: o modelo fornece observações visuais; a aplicação decide status, grau de certeza, próximo passo e opções de revisão. Texto livre do modelo não é instrução.
- Não há chat livre, troca de provider, mudança de prompt, novo tipo de revisão, envio de nome à IA ou diagnóstico estrutural conclusivo.
- Esta entrega **não** exibirá `respostaConversa`/`reply` como voz final da conversa nem adicionará `reply` ao contrato Gemini. Essa hipótese exige decisão de produto e spec próprias. Templates determinísticos também não eliminam o risco de erro nas observações visuais que os alimentam.
- Não há autorização nesta spec para push, PR, merge, deploy, alterações de infraestrutura, banco de produção, uso de credenciais ou chamadas pagas.
- O plano externo é insumo, não uma lista de comandos ou fonte de verdade deste repositório. Caminhos, linhas, contagens de testes e estados de produção ali descritos precisam ser revalidados na implementação.

## Histórias e critérios de aceite observáveis

### US-1 — Acompanhar fotos sem perder a leitura

- **AC-01 — Scroll contextual.** Dado que a pessoa rolou a conversa para longe do fim, quando chega mensagem, status ou miniatura nova, a posição de leitura não muda e aparece um controle acessível de “Novas mensagens”. Se ela estava próxima do fim, a conversa acompanha a atualização. Acionar o controle vai ao fim e o oculta. A regra vale para captura e verificação, inclusive após carregamento tardio de imagem.
- **AC-02 — Progresso único.** Enquanto uma ou mais fotos do ambiente estão `PENDENTE` ou `PROCESSANDO`, a captura apresenta um único progresso agregado, com quantidade correta e possibilidade explícita de continuar fotografando. Não apresenta simultaneamente uma segunda resposta “analisando” para cada foto. Ao atingir `CONCLUIDA` ou `FALHOU`, cada foto recebe sua resposta terminal associada ao seu número.
- **AC-03 — Estados discerníveis.** A foto mostra miniatura, legenda e selo para analisando, concluída, insuficiente ou falha. O estado não depende apenas de cor ou ícone: nome acessível e anúncio de mudanças importantes permanecem disponíveis a tecnologia assistiva. Falha de upload ou reconsulta aparece junto da foto ou tentativa correspondente, com ação de recuperação quando aplicável.
- **AC-04 — Ações seguras.** Remover, substituir e reanalisar aparecem somente quando o estado permite e têm rótulos acessíveis. Remover ou substituir exige confirmação; fechar por “Voltar”, `Esc` ou gesto/fundo permitido não executa a ação. O foco inicial fica na opção não destrutiva, é contido na folha enquanto aberta e retorna ao acionador ao fechar. A folha não oculta a confirmação sob o teclado ou safe area.

### US-2 — Verificar apontamentos em ritmo real e retomar com contexto

- **AC-05 — Sem espera fictícia.** O indicador de processamento da verificação acompanha apenas a requisição real de `revisarLote`; resposta bem-sucedida avança sem atraso artificial. Falha encerra o indicador, informa o erro e não avança nem duplica a decisão.
- **AC-06 — Resposta disponível.** O apontamento ativo mantém foto, gravidade, origem das evidências e explicação no mesmo contexto visual. As escolhas estruturadas e o contexto textual ficam acessíveis no rodapé em telas móveis, sem encobrir conversa ou campos, inclusive com teclado aberto e safe area. Ordem de foco, rótulos e `aria-live` permanecem coerentes; desfazer conserva a semântica persistida.
- **AC-07 — Transição contínua.** Após o último item de um ambiente, a conversa identifica o ambiente concluído e passa ao próximo sem exigir toque extra. A transição não anuncia conclusão antes de a API confirmar a revisão. Desfazer a última resposta, inclusive atravessando ambientes, volta ao item correto.
- **AC-08 — Contagem honesta.** Separadores e progresso mostram “Item N de M” no conjunto completo de apontamentos, em ordem estável, não apenas no subconjunto não respondido. Ao reentrar, a abertura mostra X respondidos de M e posiciona a pessoa no primeiro pendente. Totais e posição permanecem corretos após recarga, falha e desfazer; M=0 tem mensagem própria sem falsa conclusão de revisão.

### US-3 — Responder de forma clara sem ampliar a certeza da IA

- **AC-09 — Vocabulário consistente.** Textos fixos de início, progresso, falha, foto insuficiente, ausência de sinais, apontamento, retomada e conclusão têm fonte central e guia de tom em português brasileiro. Frases são curtas, sem alarmismo, promessa de segurança ou diagnóstico. A abertura usa nome, se disponível, de forma moderada: a regra recebe posição/contagem de mensagens explicitamente e produz resultado estável após recarga, sem consultar estado oculto nem enviar nome ao modelo.
- **AC-10 — Variação sustentada.** Respostas terminais podem variar determinística e estavelmente por foto e por classificação **estruturada e validada** de elemento/defeito. A API atual não expõe os dois códigos propostos no plano; antes de usar essa personalização, o desenho deve definir contrato aditivo e fallback para códigos ausentes, desconhecidos ou incompatíveis com análises antigas e com ambos os providers. Nunca derivar um defeito de `tipo`, `descricao` ou outra prosa livre apenas para preencher um template.
- **AC-11 — Prioridade da evidência.** `FALHOU` e `INSUFICIENTE` nunca viram aprovação. Achado de baixa confiança não vira afirmação específica. Ausência de achado é descrita somente para a área visível da foto; achados de confiança média/alta levam a uma revisão pelo usuário, não a uma conclusão técnica. Orientação textual do provider, quando ainda exibida, é tratada como dado não confiável e não pode sobrepor estado, certeza ou próximo passo definidos pela aplicação.

### US-4 — Reduzir custo de atualização sem esconder análises

- **AC-12 — Consulta em lote autorizada.** Uma consulta autenticada por vistoria e ambiente retorna `imagemId` e status/resultado das fotos daquele ambiente, inclusive fotos antigas sem análise concluída, sem iniciar ou reexecutar inferência. Outro usuário não obtém os dados. O contrato preserva a consulta individual existente e não obriga novos campos nas análises históricas.
- **AC-13 — Lote eficiente.** A implementação não substitui N requisições HTTP por N leituras individuais desnecessárias no backend: buscar fotos e resultados do ambiente em lote, medir/inspecionar o número de consultas e testar o comportamento com várias fotos. O frontend mantém no máximo um ciclo de polling por ambiente, sem sobreposição, com backoff limitado, parada quando todos os estados são terminais, cancelamento ao sair/trocar ambiente e retomada quando surge ou é reanalisada uma foto. Erros temporários não se tornam estado `CONCLUIDA`.
- **AC-14 — Miniaturas somente se justificadas.** Antes de criar armazenamento e endpoint de miniatura, registrar tamanho transferido, tempo e uso de memória com histórico representativo em dispositivo móvel modesto. Se a medição não demonstrar problema relevante, não implementar miniaturas nesta feature. Se demonstrar, uma decisão de desenho específica deve cobrir geração, autorização, limpeza, imagens antigas e fallback, sem degradar a foto da verificação ou do PDF.

## Casos-limite e compatibilidade

Fotos simultâneas, análise tardia, polling com erro ou timeout, nova captura enquanto há análises em curso, reanálise, foto removida durante consulta, upload que falha, resposta antiga após retry, análises antigas sem códigos, provider OCI/Gemini, ausência de apontamentos, revisão parcialmente respondida, desfazer no limite de ambiente, recarga, teclado móvel, leitor de tela e rede lenta devem ter comportamento explícito em testes ou no desenho.

O contrato de análise atual expõe `tipo`, `descricao` e `categoriaCodigo` no achado, mas não códigos separados de elemento e defeito. A contagem atual da verificação é calculada de `pendentes`. `ImagemAnaliseService.consultar` busca uma imagem por ID. Estes são pontos de partida observados no código, não decisões para manter o desenho atual.

## Ordem e dependências para o plano de implementação

1. Definir a matriz de estados, o guia de linguagem e o contrato de classificação segura para respostas; implementar textos e fallbacks com testes discriminantes.
2. Ajustar scroll, anúncio de status, apresentação e confirmação de ações na captura.
3. Ajustar o ritmo, o rodapé e a contagem/retomada da verificação com testes de teclado e acessibilidade.
4. Desenhar e implementar consulta em lote com evidência de autorização e consultas ao banco; migrar o polling sem regressão da reanálise individual.
5. Medir miniaturas e decidir por evidência se há tarefa de implementação separada.

Cada mudança de comportamento começa com teste RED que falha pelo motivo esperado; depois GREEN, regressão dirigida, matriz visual V1 nos estados afetados e gate proporcional. O gate integrado canônico é `bash scripts/check-quality.sh`. `validation.md` receberá somente comandos, resultados e limitações realmente observados. Nenhum item desta spec é marcado como implementado por sua criação.

## Rastreabilidade pretendida

| Critérios | Evidência necessária durante a execução |
| --- | --- |
| AC-01–04 | Testes de componente de captura/verificação, foco/teclado/leitor de tela e comparação visual V1 |
| AC-05–08 | Testes de verificação com API controlada, falha, retomada, recarga e desfazer entre ambientes |
| AC-09–11 | Testes puros de textos e decisão por estado/código; fixtures antigas, inválidas e de baixa confiança |
| AC-12–13 | Integração HTTP/autorização, teste de múltiplas fotos, contagem de consultas e testes de polling |
| AC-14 | Relatório de medição e decisão registrada; testes de miniatura somente se aprovada no desenho |

## Condição de aceite da feature

Todos os critérios aplicáveis devem ter evidência reproduzível em `validation.md`; gates e QA visual pertinentes devem passar; nenhuma observação da IA pode ser apresentada como certeza além da evidência; e limitações não testadas em aparelho/produção devem ser declaradas. A publicação exige autorização separada.
