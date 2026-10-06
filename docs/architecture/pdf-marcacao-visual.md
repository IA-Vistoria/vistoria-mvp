# Marcação visual do achado na foto do PDF

Status: **implementado e validado** (visual, com imagem sintética) na
branch `fix/pdf-marcacao-visual`, a partir do trabalho feito em
`feature/analise-incremental-por-ambiente` (já mergeada em `main`).

## Problema 1: a foto recortava o achado fora da imagem (RESOLVIDO)

O relatório em PDF recortava a foto de cada achado no centro, pra caber
numa caixa larga fixa (`.achado-foto`, proporção 10:3). Fotos de celular
são quase sempre retrato — um corte cego numa proporção bem mais larga que
a foto original descarta boa parte da altura, sem nenhuma noção de onde o
achado realmente está. Resultado real relatado pelo usuário: um achado no
topo do teto (fio elétrico exposto) saía cortado fora da foto mostrada no
relatório, mesmo a foto original mostrando o fio claramente.

### Correção aplicada

`RelatorioPdfService`:
- Parou de recortar. A foto é **redimensionada em Java** (nunca recorta,
  nunca amplia) pra caber numa caixa de até 680x520px preservando a
  proporção inteira (`ajustarParaCaixa`), e embutida **inteira** no PDF.
- A largura/altura finais (já calculadas em Java) viram **atributos HTML
  `width`/`height` explícitos no `<img>`** — não CSS. Essa parte importa:
  a primeira tentativa usava `width: auto; height: auto; max-height: 420px`
  no CSS e o openhtmltopdf **truncava a foto bem antes do fim real dela**
  (confirmado gerando um PDF de teste com uma imagem sintética com uma
  marca na borda inferior, rasterizando a página e vendo que a marca nunca
  aparecia). Trocando pra `width`/`height` HTML explícitos (valores exatos,
  sem nenhum auto-cálculo do motor), o problema sumiu — confirmado de novo
  com o mesmo teste.
- Validado com uma foto **real** enviada pelo usuário (vistoria de
  verdade, não sintética) — o relatório em PDF mostrou a foto do banheiro
  inteira, sem cortar a mancha de umidade nem a área próxima às bordas.

## Problema 2: a marcação "área apontada" não aparecia como caixa (RESOLVIDO)

Pedido do usuário: já que a IA devolve `areaMarcada` (retângulo
normalizado 0–1 de onde o achado está, mesmo campo já usado na tela de
verificação guiada), desenhar esse retângulo por cima da foto no PDF
também — pra apontar exatamente onde está o problema, em vez de só
mostrar a foto inteira e torcer pro leitor achar sozinho.

### Tentativa inicial (quebrada) e sintoma confirmado

Primeira implementação: um `<div class="achado-marcacao">` posicionado com
`position: absolute` e `left`/`top`/`width`/`height` em **porcentagem**
(mesma técnica da tela de verificação guiada em React,
`VerificacaoScreen.tsx`), dentro de um `<div class="achado-foto-wrap">`
com `position: relative`.

Com um relatório real do usuário (`vistoria-1 (5).pdf`), em **todos** os
achados com `areaMarcada` não-nula (páginas 2 a 5) a marcação aparecia
como **uma linha tracejada fina no topo da área esperada, ou um ponto
minúsculo** — nunca como um retângulo com as 4 bordas visíveis. Hipótese:
`.achado-foto-wrap` não tem altura explícita no CSS, e o openhtmltopdf
(motor de layout estático, não um navegador completo) não resolve bem uma
`height` em porcentagem de um elemento `position: absolute` cujo bloco
continente tem altura automática — provavelmente trata como zero.

### Correção aplicada: queimar a marcação nos pixels, não em CSS

Antes de corrigir, pesquisamos como o mercado resolve o mesmo problema em
relatório de vistoria/inspeção (softwares como myInspections,
SwiftReporter, ReportHost, Inspectly360): nenhum usa overlay CSS por cima
da foto no documento final. Todos **"queimam" (burn-in) a marcação direto
nos pixels da imagem** antes de colocá-la no relatório — a marcação vira
parte da própria foto, não uma camada posicionada separadamente. Faz
sentido: overlay é uma técnica pra visualização *interativa* (o usuário
pode querer editar/mover a marcação depois); o nosso caso é um documento
*estático* final, sem interatividade nenhuma depois de gerado.

Reescrita de `RelatorioPdfService`:
- `FotoPdf` deixou de guardar um `dataUri` pronto e passou a guardar o
  `BufferedImage` já decodificado e redimensionado (ou, quando o formato
  não é decodificável pelo `ImageIO`, ex. WebP, os bytes originais como
  fallback sem marcação).
- `blocoFoto()` agora, quando o achado tem `areaMarcada`, chama
  `marcarArea()`: cria uma **cópia** do `BufferedImage` (nunca mexe no
  original cacheado — outro achado na mesma foto pode apontar uma área
  diferente) e desenha com `Graphics2D` o retângulo tracejado amarelo
  (preenchimento translúcido + borda tracejada) e o rótulo "área apontada"
  (com fundo arredondado), convertendo as frações normalizadas (0–1) de
  `areaMarcada` em pixels absolutos usando a largura/altura já conhecidas
  da foto redimensionada. O rótulo cai pra dentro da caixa (em vez de
  acima) quando a marcação encosta no topo da foto, pra não vazar pra fora
  da imagem.
- A imagem resultante é reencodada como JPEG e embutida como
  `data:image/jpeg;base64,...`, com `width`/`height` HTML explícitos (mesma
  técnica do problema 1).
- CSS `.achado-marcacao`/`.achado-marcacao-rotulo` removido — não existe
  mais nenhum elemento HTML/CSS pra marcação, só a foto com o retângulo já
  desenhado nela.

Essa abordagem elimina de vez a classe de bug: não existe mais nenhuma
resolução de CSS (porcentagem, `position: absolute`, etc.) no caminho da
marcação — é só uma imagem raster normal, igual qualquer outra foto do
relatório.

### Teste de regressão

- `RelatorioPdfServiceTest.deveMostrarFotoRetratoInteiraSemCortarAtePontaFinal`
  — cobre o problema 1 (não corta a foto).
- `RelatorioPdfServiceTest.deveDesenharMarcacaoComoRetanguloVisivelNaoSoUmaLinha`
  — cobre o problema 2: gera uma foto sintética 680x520 com fundo sólido,
  roda `RelatorioPdfService.gerar()` de verdade com um achado tendo
  `areaMarcada`, rasteriza a página com PDFBox (`PDFRenderer`) e calcula o
  **bounding box de todos os pixels** com a cor da borda da marcação —
  não só "a cor aparece em algum pixel" (o que o bug da linha fina também
  passaria), mas que esse bounding box tem largura **e** altura acima de
  30px, provando que é um retângulo de verdade, não uma linha ou um ponto.
- Validação visual adicional (fora da suite, manual): gerado um PDF com
  uma foto sintética 900x1400 (retrato, estilo celular) e uma área marcada
  no canto superior — replicando o caso real reportado (fio no topo do
  teto) — rasterizado em PNG e inspecionado visualmente. A caixa tracejada
  aparece completa, com as 4 bordas visíveis, preenchimento translúcido e
  o rótulo "área apontada" legível e bem posicionado.

## Problema 3: borda cortada quando a área encosta na borda da foto (RESOLVIDO)

Depois do fix do problema 2, o usuário testou de verdade na VM (Gemini
real) e compartilhou um PDF real (`vistoria-1 (6).pdf`) — a marcação
aparecia, mas em **todos** os 5 achados com área marcada (parede, piso,
peitoril, esquadria, janela), faltava algum lado do retângulo: ou as
bordas esquerda/direita, ou a de cima, ou a de baixo.

Causa: esses achados são features que legitimamente cobrem a
largura/altura inteira da foto (ex: "piso" ocupa a foto toda,
`x=0, width=1`). `drawRect()` desenhava o traço **centralizado exatamente
em cima da borda real da imagem** nesses casos — metade da espessura do
traço (3px) caía fora do `BufferedImage` e era cortada, sobrando só uma
linha fina/translúcida demais pra ser percebida.

### Correção aplicada

`marcarArea()` nunca desenha mais perto da borda real da foto do que uma
margem de segurança (`MARGEM_BORDA_PX = 4`), mesmo que a área original
chegue até lá — perde alguns pixels de precisão bem na borda, mas garante
o traço inteiro sempre visível nos 4 lados.

### Teste de regressão

`RelatorioPdfServiceTest.deveManterBordaVisivelQuandoAreaMarcadaEncostaNasBordasDaFoto`
— chama `marcarArea()` direto (sem precisar gerar o PDF inteiro) com uma
área cobrindo a largura total da foto, e confirma que a cor da borda
aparece numa faixa de colunas perto de cada lado (não só "a cor aparece
em algum lugar").

## Melhoria: recorte ampliado ("zoom") do achado pequeno

Depois dos 3 problemas acima resolvidos, pesquisamos como o mercado
resolve a visualização de um detalhe pequeno dentro de uma foto grande —
a técnica mais usada em laudos técnicos/vistoria é o **callout zoom**
(dupla exibição: foto inteira pra contexto + um recorte ampliado só da
área de interesse). Implementado como melhoria (não era bug): quando a
área marcada é pequena (fio fino, rachadura, mancha pontual — difícil de
enxergar mesmo com o retângulo apontando), o card do achado ganha um
segundo bloco abaixo da foto principal com um recorte ampliado.

### Como funciona

`RelatorioPdfService`:
- `valeAPenaAmpliar(area)`: só ativa o zoom quando a área marcada cobre
  menos de 50% da largura **e** 50% da altura da foto. Achados que já
  cobrem boa parte da foto (piso, parede inteira, janela — os mesmos
  casos do problema 3) não ganham zoom: a própria foto inteira já é o
  detalhe, ampliar não ajuda em nada.
- `recortarZoom()`: recorta uma região centrada na área marcada, com uma
  margem de contexto ao redor (`ZOOM_PADDING_FATOR = 0.6`, ou seja, 60%
  de contexto extra), desenha o mesmo retângulo de `marcarArea()`
  reposicionado pra esse recorte (reaproveitando a correção do problema
  3), e amplia pra um tamanho de exibição fixo (até 320x240px). É um
  "zoom digital" — recorta da própria foto já carregada pro relatório
  (até 680x520px, ver problema 1), não busca o arquivo original de novo
  em resolução máxima; suficiente pra destacar visualmente o achado, não
  pensado pra análise forense pixel a pixel.
- **Bug encontrado e corrigido durante a implementação**: achados muito
  finos numa dimensão (ex: um fio horizontal fino) geram uma área marcada
  bem alongada — sem um tamanho mínimo de recorte, o zoom saía curto
  demais na dimensão fina pro rótulo "área apontada" caber dentro dele,
  vazando pra fora da miniatura (confirmado visualmente, rasterizando um
  PDF de teste). Corrigido com `ZOOM_CROP_MINIMO_PX = 160`: o recorte
  nunca fica menor que isso em nenhuma dimensão, mesmo que a área marcada
  original seja uma linha fina.
- Layout: o bloco de zoom fica **empilhado abaixo** da foto principal
  (não ao lado) — mais simples e sem risco de estourar a largura da
  página, já que a foto principal já usa quase toda a largura disponível
  do card.

### Teste de regressão

- `deveConsiderarAreaPequenaDignaDeAmpliacaoEAreaGrandeNao` — unitário
  direto em `valeAPenaAmpliar()`.
- `deveRecortarZoomCentradoNaAreaMarcadaComMargemDeContexto` — unitário
  direto em `recortarZoom()`, com um marcador colorido maior que a área
  marcada (pra sobrar uma borda de cor pura fora do tingimento da
  marcação) confirmando que o recorte pega a região certa da foto.
- `deveMostrarRotuloDeDetalheAmpliadoSoQuandoAreaMarcadaEPequena` /
  `naoDeveMostrarRotuloDeDetalheAmpliadoQuandoAreaMarcadaCobreAFotoToda`
  — ponta a ponta via `gerar()` + extração de texto do PDF (PDFBox
  `PDFTextStripper`), confirmando que o rótulo "Detalhe ampliado" aparece
  só quando esperado.
- Validação visual manual: PDF de teste com dois achados na mesma foto
  (um fio fino perto do topo, um "piso" cobrindo a base inteira) —
  confirmado que o primeiro ganha zoom com o rótulo cabendo certinho, o
  segundo não ganha zoom, e a borda da marcação aparece completa nos 4
  lados em ambos (problema 3 continua resolvido com a nova feature).

## Redesign depois de testar na VM com foto real (2026-10-06)

Testado de verdade na VM contra uma foto real (mofo numa parede), o usuário
pediu dois ajustes depois de ver o resultado (uma primeira leitura errada
de "2 fotos por página" como "grade de 2 colunas" foi corrigida pelo
próprio usuário em seguida — fica registrado aqui pra não repetir o
engano: a pedida foi sempre **coluna única**, só com o card mais
compacto):

1. **Tirar o preenchimento da marcação.** O amarelo translúcido cobria
   justamente a mancha que se queria destacar. Removido — `marcarArea()`
   agora só desenha a borda tracejada, sem `fillRect`.
2. **Foto principal vira um recorte quadrado centralizado na área
   apontada**, não mais a foto inteira sem recortar, e **compacto** o
   suficiente pra caber em torno de 2 achados por página (em coluna
   única, um embaixo do outro — não lado a lado). Isso é uma reversão
   deliberada da decisão original ("nunca recorta") — agora que a marcação
   funciona de verdade, cortar em torno do achado é seguro (o recorte é
   sempre centralizado nele, nunca corta o próprio achado fora, só escolhe
   conscientemente que contexto ao redor mostrar).

### Como funciona

`RelatorioPdfService`:
- `recortarQuadradoCentralizado(imagem, area)`: recorta um quadrado (lado =
  a menor dimensão da foto, pra manter o máximo de contexto possível)
  centralizado na área marcada (ou no centro geométrico, sem área),
  desenha a marcação reposicionada pra esse recorte (mesma lógica de
  `marcarArea`/`recortarZoom`), e reduz/amplia pro tamanho final de
  exibição (`FOTO_QUADRADA_EXIBICAO_PX = 320`, bem menor que a largura de
  conteúdo da página — ~680px nesse template — de propósito, pra deixar o
  card compacto). Quando centralizar exatamente deixaria o quadrado fora
  dos limites da foto (achado perto de um canto), desloca o mínimo
  necessário pra caber inteiro — mesma filosofia de clamping já usada em
  `recortarZoom`.
- A foto (e o zoom, quando existe) ficam centralizados horizontalmente
  dentro do card via `text-align: center` no wrapper — o card continua
  ocupando a largura inteira da página (coluna única), só a foto em si é
  menor que ele.
- `ZOOM_LARGURA_MAXIMA_PX`/`ZOOM_ALTURA_MAXIMA_PX` ajustados pro mesmo
  tamanho do recorte quadrado principal, pra manter os dois blocos
  visualmente consistentes.

Na prática: um achado **sem** zoom (área grande, tipo piso/parede
inteira/janela) fica compacto o bastante pra realmente caber ~2 por
página. Um achado **com** zoom (área pequena, mostra o bloco extra de
detalhe ampliado) ocupa mais espaço — fica mais perto de 1 por página,
porque o zoom é conteúdo real adicional, não um desperdício de espaço.
"Em torno de 2 por página" é uma média, não uma garantia por achado.

### Teste de regressão

- `deveCentralizarRecorteQuadradoNaAreaMarcadaSemCortarApontamento` /
  `deveDeslocarRecorteQuadradoQuandoAreaEstaPertoDaBordaMasManterAIntacta`
  — unitários diretos em `recortarQuadradoCentralizado()`, confirmando que
  o achado nunca fica de fora do recorte, mesmo perto de uma borda/canto.
- `naoDeveDeixarPreenchimentoDentroDaAreaMarcada` — confirma que o pixel
  central da área marcada mantém a cor original da foto (sem tingimento).
- Validação visual manual: PDF de teste com 3 achados na mesma sala —
  confirmado visualmente que a marcação não tem preenchimento, o recorte
  quadrado mantém o achado sempre visível e centralizado, e achados sem
  zoom ficam compactos o bastante pra caber ~2 por página (o com zoom,
  mais perto de 1).

## Redesign: foto à esquerda, texto à direita (2026-10-06)

Testando na VM com uma foto e descrição reais, o usuário percebeu dois
problemas no relatório:

1. O título do ambiente ("QUARTO") aparecia sozinho no fim de uma página,
   com todo o conteúdo do ambiente começando só na página seguinte —
   título órfão, sobrando bastante espaço em branco.
2. Num PDF visto em modo "páginas lado a lado" (spread) de um leitor de
   PDF, pareceu que a foto principal e o zoom do mesmo achado apareciam
   lado a lado — o usuário esclareceu depois que isso era só um artefato
   de visualização (duas páginas adjacentes mostradas lado a lado pelo
   leitor), não um bug de verdade. Investigado e não reproduzido
   localmente com o mesmo HTML/CSS, confirmando que era só isso.

A partir daí o usuário sugeriu uma mudança de layout: em vez de foto e
texto (badge, descrição, localização, manifestação) **empilhados** dentro
do card (o que fazia o card ficar bem mais alto que uma página quando a
descrição era longa, arriscando `page-break-inside: avoid` falhar por não
ter nenhuma página onde o bloco inteiro coubesse), colocar a foto numa
coluna à esquerda e o texto numa coluna à direita — a altura do card vira
o maior dos dois lados, não a soma.

### Como funciona

`RelatorioPdfService`:
- `cardAchado()`: reestruturado em `.achado-corpo` (CSS table) com duas
  `table-cell`: `.achado-foto-coluna` (foto + zoom, largura fixa 280px) e
  `.achado-texto-coluna` (badge, título, descrição, localização,
  manifestação, largura automática — ocupa o resto do card).
- `FOTO_QUADRADA_EXIBICAO_PX` reduzido de 320 pra 260, pra caber
  confortavelmente dentro da coluna de 280px.
- `.ambiente-titulo` ganhou `page-break-after: avoid`, pra nunca mais
  ficar sozinho no fim de uma página — se o conteúdo do ambiente não
  couber no resto da página atual, o título inteiro (não só o conteúdo)
  passa pra próxima.

### Validado

Reproduzido localmente com a descrição longa real do usuário (a mesma do
achado "parede" mostrado na VM) — o card inteiro (foto + zoom + texto)
coube numa página só, sem quebrar no meio, e o título do ambiente seguinte
("BANHEIRO") ficou corretamente junto do seu conteúdo.

## Fora de escopo por enquanto

- Testar com fotos em paisagem (só retrato foi testado de ponta a ponta,
  real e sintético) — a lógica de pixels não depende de orientação, mas
  não foi confirmado com uma foto real em paisagem.
- Validar com uma vistoria real de ponta a ponta na VM (IA de verdade)
  **depois** da feature de zoom — os problemas 1-3 já foram validados
  assim antes do zoom existir; o zoom em si só foi validado com imagens
  sintéticas e inspeção visual manual até agora.
- Zoom buscar a foto original em resolução máxima em vez de recortar da
  já reduzida pro relatório (680x520) — daria mais nitidez, mas não foi
  necessário até aqui.
