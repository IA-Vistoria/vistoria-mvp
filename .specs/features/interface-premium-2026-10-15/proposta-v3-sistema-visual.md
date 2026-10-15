# Proposta v3 — sistema visual: tipografia, cor e hierarquia (15/10/2026)

> Pedido do dono: "a interface tá basicamente verde e branca; fontes e formatações devem destacar
> as informações importantes e deixar os textos mais bonitos". Pesquisa + medição + proposta.
> **Status: proposta para aprovação** (nada implementado). Sem refazer telas: tokens + ajustes pontuais.

## 1. Medição da interface atual (7 telas, celular 393 px, app rodando)

| Medida | Atual | Referência |
|---|---|---|
| Área por cor | 68,5% branco/papel · 23,7% verde · 3,1% cinza escuro · **4,7% outras** (quase só fotos) | 60-30-10: falta o destaque de ~10% |
| Tamanhos de fonte distintos | **23** (10 px a 35 px) | Material 3: escala fechada de papéis; Apple: estilos de texto fixos |
| Combinações tamanho/peso | 43 | — |
| Pesos | 7 (400, 500, 600, 650, 700, 750, 800) | 3–4 bastam para hierarquia legível |
| Cores de texto | 17 | 3–4 papéis (principal, secundária, terciária, sobre escuro) |
| Texto visível < 14 px | **62%** | Apple: corpo 17 pt; web: 15–25 px (Butterick) |

## 2. O que a pesquisa diz (e como aplicamos)

| Princípio | Fonte | Aplicação |
|---|---|---|
| Escala tipográfica por papéis (exibição, título, corpo, rótulo) e hierarquia por peso, tamanho, entrelinha e espaçamento | Material 3 (Compose `Typography`) | 7 papéis fixos (abaixo) |
| Corpo 17 pt no iOS; títulos 28–34 pt | Apple HIG (Dynamic Type) | corpo 16 px, títulos 22/28/34 |
| Linha de 45–90 caracteres; entrelinha 120–145% | Butterick, *Practical Typography* | corpo com 1,5; parágrafos ≤ 65ch |
| `text-wrap: balance` em títulos (≤ 6 linhas) e `pretty` em parágrafos (evita palavra órfã) | MDN | títulos e falas do chat |
| Fraunces é delicada abaixo de 14 px; combine com sans neutra | Pimp My Type; diretórios de pares | Fraunces só em títulos/números; Inter no texto |
| 60-30-10: neutro dominante, cor secundária, destaque para o que importa; cores de estado como camada à parte | UX Planet, LogRocket, Prototypr | papel 60 · verde-tinta 30 · **terracota 10**; gravidade e info separadas |
| Tamanho, contraste e espaço guiam o olho ao que importa | IxDF / NN/g (via IxDF) | números grandes, chips coloridos de estado, cartões com uma informação principal |
| Verdes profundos + acentos cobre/terracota + neutros quentes leem como premium | tendências 2025 (Duda, interiores) | terracota como destaque; ocre/ardósia/ameixa nos ambientes |

## 3. Proposta

**Tipografia — 7 papéis:** Exibição Fraunces 34 · Título 1 Fraunces 28 · Título 2 Fraunces 22 ·
Destaque Inter 17/650 · Corpo Inter 16/1,5 · Apoio Inter 14/500 · Rótulo Inter 12/700 versalete;
números de destaque em Fraunces tabular. 4 pesos, 4 cores de texto.

**Cor — 60/30/10 + significado:**
- destaque **terracota** `#B4532A` (texto `#A8471F` 5,9:1; claro sobre tinta `#E8946B` 6,4:1): pontos a conferir, próximo passo, contadores, progresso;
- gravidade: Atenção `#9E3622`/`#FBE7E1` · Checar `#7A5000`/`#FBEFD5` · Leve `#2B6553`/`#E3F0EA`; Informação `#2F5470`/`#E6EEF4` ("Como conferir");
- ambientes: Sala ocre · Cozinha terracota · Banheiro ardósia · Quarto ameixa · Área sálvia (todos ≥ 5,5:1).

**Hierarquia por tela (protótipos em `../../evidencias/proposta-v3-2026-10-15/`):**
- Início: data em rótulo champanhe, 3 números na faixa (em andamento · agendadas · relatórios), cartões com pílula de estado ("Próximo: Cozinha", "4 pontos a conferir"), barra de progresso terracota, chips de gravidade.
- Verificação: progresso em segmentos, chips (gravidade · ambiente · fotos), **pergunta em Título 2** (o elemento mais importante da tela), "Como conferir" em caixa informativa azul-ardósia.
- Relatório: herói verde-tinta com 3 números, barra "Por gravidade", cartões com chip de ambiente e de gravidade, "Confirmado por você" em verde.

## 4. Implementação sem refazer (estimativa: 1 rodada)

1. Tokens de tipo e cor + utilitários (CSS), corpo 16 px e entrelinhas; `text-wrap`.
2. Camada de significado: selos de gravidade e chips de ambiente (atributo `data-tipo` nos chips existentes).
3. Ajustes de marcação pontuais: números na faixa do Início, barra de progresso, segmentos da verificação, barra de gravidade no relatório.
4. Validação: Vitest, E2E (layout/responsivo), axe, antes/depois. Sem backend, rotas ou textos de API.
