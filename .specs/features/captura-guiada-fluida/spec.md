# Captura guiada e fluida

## Problema

A captura atual permite enviar fotos continuamente, mas mistura a rolagem da
tela inteira com a conversa, não mantém o botão de câmera sempre acessível e
não fecha o ciclo entre uma foto, a análise e o item do checklist que a pessoa
tentou registrar. O resultado é ambíguo: a pessoa não sabe se deve repetir a
foto, qual item foi marcado ou o que fotografar em seguida.

## Objetivo

Transformar a captura em uma sequência explícita e recuperável: visão geral do
ambiente, detalhe de um item, análise da foto e próxima ação. A aplicação — e
não texto livre do provedor de IA — decide a cobertura, a próxima orientação e
o estado de cada item.

## Decisões aprovadas

1. A meta é `META_VISAO_GERAL = 4`, representando ângulos amplos do ambiente.
   Depois da primeira visão geral com qualidade suficiente, a pessoa pode pular
   para os detalhes; a meta continua visível, mas não bloqueia o avanço.
2. Uma foto de detalhe leva o `elementoAlvo` selecionado. Se a análise tiver
   qualidade suficiente, esse item é coberto mesmo quando `elementosVisiveis`
   não o listar. O item só volta a pendente se a foto for insuficiente ou for
   removida.
3. Um item que não existe no ambiente pode ser dispensado pela pessoa. A
   dispensa é persistida, idempotente e substituível por uma lista vazia. Uma
   foto coberta tem precedência visual sobre uma dispensa.
4. A captura permanece responsiva enquanto a análise é consultada. Há indicador
   de digitação/análise e a fala anunciada ao leitor de tela é somente a mais
   recente; a orientação segue sendo controlada pela aplicação (AD-014).

## Fora de escopo

- Chamar OCI, Gemini ou qualquer provedor real durante testes.
- Alterar a análise consolidada, o relatório PDF ou o contrato de revisão de
  achados.
- Reescrever migrations existentes, introduzir biblioteca de componentes ou
  publicar alterações.

## Critérios de aceite

### Layout e acessibilidade

- AC-01: em viewport móvel, a conversa rola em sua própria área e o rodapé de
  captura permanece acessível, sem criar rolagem horizontal.
- AC-02: os controles principais e de chips têm área de toque mínima de 44 px.
- AC-03: animações novas respeitam `prefers-reduced-motion`.
- AC-04: somente a fala mais recente da assistente é anunciada; análise em curso
  tem estado acessível separado.

### Elemento-alvo e API

- AC-05: `POST /imagens` aceita `elementoAlvo` opcional, persistido e devolvido
  na imagem; códigos fora do catálogo do ambiente retornam Problem Details 422.
- AC-06: o contexto enviado à análise inclui o item-alvo e itens dispensados,
  sem transformar a resposta textual do provedor em instrução da conversa.
- AC-07: `PUT /vistorias/{vistoriaId}/ambientes/{ambienteId}/elementos-dispensados`
  substitui a lista de dispensas durante o rascunho e devolve a vistoria.
- AC-08: a API recusa item fora do catálogo com 422, outro dono/ambiente alheio
  com 404 e vistoria fora de rascunho com 409, sem gravar mudanças.
- AC-09: itens dispensados deixam de integrar `faltaFotografar` no contexto da
  análise e são serializados sem lazy loading.

### Roteiro e checklist

- AC-10: o módulo puro calcula estados `coberto`, `dispensado`, `em_analise` e
  `pendente` sem depender de React.
- AC-11: elemento detectado em uma análise suficiente ou alvo de foto suficiente
  é coberto; foto insuficiente não cobre seu alvo.
- AC-12: uma foto pendente para um alvo o deixa em análise; coberto tem
  precedência sobre dispensado.
- AC-13: remover a única foto que cobria um item o retorna a pendente.
- AC-14: após quatro visões gerais, a etapa passa aos detalhes; após a primeira
  visão geral suficiente, a opção de pular também passa aos detalhes.
- AC-15: cada item pendente tem dica curta de enquadramento e o próximo alvo é
  determinístico, salvo seleção explícita da pessoa.
- AC-16: o checklist mostra os quatro estados e permite dispensar um item
  pendente sem sugerir foto para ele depois.

### Conversa e captura

- AC-17: o upload de uma foto de detalhe envia `elementoAlvo` somente quando há
  um único arquivo selecionado; seleção múltipla não atribui o mesmo alvo a
  fotos diferentes.
- AC-18: a conversa explica o resultado controlado: item marcado e próximo
  item, ou pedido de recaptura quando a foto não for suficiente.
- AC-19: a primeira visão geral mostra progresso `n de 4` e oferece o salto aos
  detalhes somente depois de uma análise suficiente.
- AC-20: um card de foto expõe no máximo uma ação direta; as demais ficam em
  “Mais ações”, preservando confirmação para remoção/substituição.
- AC-21: a pessoa pode voltar a fotografar um item dispensado; após foto
  suficiente ele aparece coberto.
- AC-22: os testes unitários, de integração e E2E móvel demonstram o fluxo sem
  depender de serviço de IA real.

## Rastreabilidade resumida

| Grupo | Critérios | Evidência esperada |
| --- | --- | --- |
| CSS e E2E | AC-01–04 | Vitest CSS/Playwright móvel |
| Backend | AC-05–09 | JUnit, MockMvc e Flyway H2 |
| Roteiro | AC-10–16 | Vitest do módulo puro e componente |
| Conversa | AC-17–22 | Vitest de serviço/tela e Playwright |
