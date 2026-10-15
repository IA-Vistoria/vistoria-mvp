# Referências ampliadas (37 apps) e direções v2 (15/10/2026)

> Pedido do dono: "Você precisa percorrer mais apps". A rodada anterior (7 apps) foi ampliada para
> **37 apps** em 5 categorias, observados nas páginas oficiais da App Store em 15/10/2026.
> **Status: proposta para escolha.** Nada foi implementado. Capturas de terceiros não são versionadas;
> só os protótipos próprios estão em `../../evidencias/direcoes-v2-2026-10-15/`.

## Apps analisados

| Categoria | Apps |
|---|---|
| Imóveis e casa | Airbnb, QuintoAndar, Zillow, ZAP Imóveis, Viva Real, Loft, Houzz, Apple Casa, Google Home |
| Inspeção e campo | Mitti (SafetyCulture), Spectora, SnapInspect 3, zInspector 3, CompanyCam |
| Apple Design Award e produtividade | Things 3, Copilot Money, Flighty, Structured, Fantastical, Bear, Tiimo (App do Ano 2025), Gentler Streak, Halide |
| Fintech | Nubank, Inter, C6 Bank, PicPay, Monzo, Wise, Revolut |
| Serviços e bem-estar | iFood, Uber, Booking.com, Headspace, Calm, Oura, Strava |

Tentados, sem captura útil: Craft (imagens não carregaram) e Inspections by HappyCo (página fora do ar).

## Padrões e frequência

Contagem visual aproximada sobre as telas de divulgação. Essas telas são material de marketing, não o
app instalado.

| Padrão | Apps (de 37) | Exemplos | O que significa para nós |
|---|---|---|---|
| Fundo claro e neutro nas telas internas | ~31 | Booking, Nubank, Monzo, Spectora | o "branco" não é o problema |
| Ícones ou blocos coloridos por categoria | ~18 | Headspace, Structured, Apple Casa, Monzo, iFood | **cor vem de categorias**: nossos ambientes |
| Foto como protagonista | ~18 | Airbnb, Booking, Houzz, CompanyCam | funciona com fotos ricas; as nossas são paredes claras e vazias |
| Número grande como herói do bloco | ~15 | Oura (88), Wise (588,37), Apple Casa, Copilot | o resumo do relatório merece um número dominante |
| Etiquetas de estado com cor semântica | ~12 | Spectora (Information/Limitation/Deficiency), Flighty, Booking | **gravidade** em vermelho, âmbar e verde, como a categoria já faz |
| Modo escuro dominante | ~6 | Halide, Oura, C6, Revolut | escuro só em blocos de destaque; o uso em obra pede tela clara |
| Serifa em títulos | 3 | Tiimo, Oura, Houzz | serifa como **voz editorial** (uma frase), não para a interface inteira |

Correção da rodada anterior: "nenhum app usa serifa" estava errado. Os apps mais recentes e premiados
(Tiimo, Oura) usam serifa numa frase de destaque, e a interface continua em sans.

Achado sobre a categoria: a Spectora, líder em inspeção (4,8★, 2,1 mil avaliações), também é **verde
escuro e branco**. O que a diferencia é a camada de cores com significado (etiquetas de defeito, anel de
progresso) e as fotos junto de cada item. Ou seja, o verde pode ficar. O que falta é que ele deixe de
fazer todo o trabalho sozinho.

## Três direções (Início + Relatório)

1. **Inspeção profissional** (Spectora, Mitti, SnapInspect, Structured, Headspace): trilha de ambientes
   com ícone colorido por cômodo, etiquetas de gravidade, barra segmentada no relatório e lista com foto.
   É a mais funcional e a mais próxima da categoria.
2. **Imóvel em fotos** (Airbnb, Booking, Houzz, ZAP, QuintoAndar, CompanyCam): capa com foto, galeria e
   cartões de apontamento com foto grande. É bonita com fotos ricas, mas as fotos de vistoria (paredes
   claras) trazem pouca cor, então resolve pouco o "verde e branco".
3. **Painel do imóvel** (Oura, Gentler Streak, Apple Casa, Tiimo, Wise, Copilot): frase de abertura em
   serifa ("Você tem 4 pontos para conferir hoje"), grade de números com ícones coloridos, herói escuro
   no relatório com número grande, frase-resumo e barra por gravidade, e blocos por ambiente. É a mais
   "App Store premium".

Regras comuns: nenhum dado inventado. Toda frase-resumo é montada a partir das contagens e dos
ambientes que já existem. Verde segue como marca e ação principal. Contraste ≥ 4,5:1 e sem
`backdrop-filter`.

## Recomendação

**Direção 3 como personalidade de Início e Relatório**, levando dois componentes da 1 para as telas
internas: a trilha de ambientes com ícones coloridos (captura) e as etiquetas de gravidade (verificação
e lista). A direção 2 fica de fora como base, pelo motivo das fotos claras; as miniaturas de foto
continuam nas listas.

Próximo passo após a escolha: protótipo de Verificação e Captura na direção escolhida, aprovação e só
então a implementação. A implementação mexe em CSS e marcação, sem tocar o backend, e é validada com
Vitest, E2E, axe e capturas de antes e depois.
