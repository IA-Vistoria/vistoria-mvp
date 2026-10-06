# Spec: marcação visual do achado na foto do PDF (bug aberto)

Status: **em andamento, com um bug confirmado em produção**. Branch
`feature/analise-incremental-por-ambiente` (commit `2ace840`), ainda não
mergeada em `main`. Dois problemas foram atacados juntos nessa frente; um
foi resolvido e validado, o outro continua quebrado — ver "O que falta"
antes de mexer de novo nisso.

## Problema original (RESOLVIDO e validado)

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
  verdade, não sintética) — o relatório em PDF (`vistoria-1 (5).pdf`)
  mostra a foto do banheiro inteira, sem cortar a mancha de umidade nem a
  área próxima às bordas.

### Teste de regressão

`RelatorioPdfServiceTest.deveMostrarFotoRetratoInteiraSemCortarAtePontaFinal`
— gera uma foto sintética retrato (600x1000) com uma marca azul na borda
inferior, roda `RelatorioPdfService.gerar()` de verdade, rasteriza a
página 1 com PDFBox (`PDFRenderer`) e confirma que a cor da marca aparece
em algum pixel da página renderizada. **Esse teste só cobre o
"não corta a foto"** — não cobre a marcação visual (próxima seção), que é
exatamente onde o bug que falta corrigir está.

## O que falta: a marcação "área apontada" não aparece como caixa

Pedido do usuário: já que a IA devolve `areaMarcada` (retângulo
normalizado 0–1 de onde o achado está, mesmo campo já usado na tela de
verificação guiada), desenhar esse retângulo por cima da foto no PDF
também — pra apontar exatamente onde está o problema, em vez de só
mostrar a foto inteira e torcer pro leitor achar sozinho.

Implementado em `RelatorioPdfService.blocoFoto()`: um `<div
class="achado-marcacao">` posicionado com `position: absolute` e
`left`/`top`/`width`/`height` em **porcentagem** (mesma técnica da tela de
verificação guiada em React, `VerificacaoScreen.tsx`), dentro de um
`<div class="achado-foto-wrap">` com `position: relative`.

### Sintoma confirmado (relatório real do usuário, `vistoria-1 (5).pdf`)

Em **todos** os achados com `areaMarcada` não-nula no PDF real gerado
(páginas 2 a 5), a marcação aparece como **uma linha tracejada fina no
topo da área esperada, ou um ponto minúsculo** — nunca como um retângulo
com as 4 bordas visíveis e o preenchimento amarelo translúcido
(`background: rgba(250, 204, 21, 0.18)`) que o CSS pede. O rótulo "área
apontada" aparece corretamente posicionado (`top`/`left` funcionam), só a
**altura** (e possivelmente largura, nos casos que viraram só um ponto)
do retângulo não está se manifestando visualmente.

### Hipótese de causa raiz (não confirmada ainda — próximo passo)

`.achado-foto-wrap` não tem altura explícita no CSS — ela é só o
tamanho natural da `<img>` dentro dela (que por sua vez agora tem
`width`/`height` como atributos HTML, não CSS). Pra um elemento
`position: absolute` cujo valor de `height` é uma **porcentagem**, a
regra do CSS é essa porcentagem resolver contra a altura do **bloco
continente** (aqui, o `.achado-foto-wrap`, por ser o ancestral
posicionado mais próximo) — e isso só funciona de verdade quando esse
bloco continente tem uma altura **definida**, não "automática"/implícita.
Navegadores modernos conseguem resolver isso corretamente mesmo com
altura automática (porque o filho absoluto não participa do cálculo da
altura automática do pai, evitando a dependência circular) — mas o
openhtmltopdf é um motor de layout estático, não um navegador completo, e
já demonstrou nesta mesma branch não implementar bem casos de
dimensionamento automático de imagem (ver seção anterior). É plausível
que ele trate a altura "automática" do continente como **zero** pra fins
de resolver a porcentagem do filho absoluto, em vez de esperar o layout
do `<img>` terminar primeiro — o que explicaria uma altura de marcação
sempre colapsando pra (quase) zero, independente do valor real de
`areaMarcada`.

**Isso ainda não foi isolado com um teste controlado** (ex: gerar um PDF
só com esse overlay, numa imagem com área marcada grande e óbvia, e
rasterizar pra confirmar se *qualquer* altura percentual funciona ou se é
sempre zero). Fazer esse teste isolado é o primeiro passo antes de tentar
uma correção, pra não ficar testando às cegas contra o pitch.

### Direções de correção a tentar (em ordem de robustez, não de esforço)

1. **Calcular a caixa da marcação em pixels absolutos, não porcentagem.**
   `RelatorioPdfService` já sabe a largura/altura finais exatas da foto
   (`FotoPdf.largura()`/`altura()`, depois do `ajustarParaCaixa`) — dá pra
   calcular `left`/`top`/`width`/`height` da marcação diretamente em `px`
   (`areaMarcada.x() * largura`, etc.) em vez de `%`. Isso elimina
   qualquer dependência da resolução de porcentagem do motor de PDF,
   igual já foi feito pro tamanho da própria foto. **Essa é provavelmente
   a correção certa** — mesma lição do bug anterior (não confiar em
   cálculo automático do openhtmltopdf quando dá pra calcular o valor
   exato em Java).
2. Alternativa mais simples de testar primeiro (não precisa mudar a
   lógica de cálculo, só CSS): dar uma altura explícita em `px` ao
   `.achado-foto-wrap` via `style` inline (`height: {altura}px`, já que
   esse valor também já é conhecido em Java) — se isso sozinho resolver,
   confirma a hipótese da causa raiz sem precisar reescrever o cálculo da
   marcação pra pixels.
3. Qualquer que seja a correção, **validar de novo com o mesmo método**:
   gerar um PDF de teste com uma área marcada de tamanho conhecido e
   óbvio (ex: metade da foto), rasterizar com PDFBox e inspecionar
   visualmente (ou, melhor, automatizar: amostrar pixels nos 4 cantos
   esperados do retângulo e confirmar a cor de preenchimento/borda em
   cada um — um teste bem mais forte que o atual, que só confirma "a cor
   aparece em algum lugar da página").

## Fora de escopo por enquanto

- Testar com fotos em paisagem (só retrato foi testado de ponta a ponta,
  real e sintético) — provavelmente funciona igual, mas não foi
  confirmado.
- Ajustar o tamanho/posição do rótulo "área apontada" quando a marcação
  fica muito perto de uma borda da foto (hoje pode vazar pra fora do
  card em casos extremos, igual é um risco conhecido e aceito na versão
  React da mesma marcação).
