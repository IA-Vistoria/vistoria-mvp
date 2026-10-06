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

## Fora de escopo por enquanto

- Testar com fotos em paisagem (só retrato foi testado de ponta a ponta,
  real e sintético) — a lógica de pixels não depende de orientação, mas
  não foi confirmado com uma foto real em paisagem.
- Validar com uma vistoria real de ponta a ponta na VM (IA de verdade) —
  feito até aqui só com imagens sintéticas e inspeção visual manual. Fazer
  isso antes de considerar essa frente 100% encerrada.
