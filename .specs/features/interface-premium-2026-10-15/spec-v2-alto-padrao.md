# Spec v2 — Interface "alto padrão" e agendamento — 15/10/2026

> Pedido do dono: "tanto branco e verde, sempre o mesmo aspecto, deixa o produto muito cru";
> quer cara de app premium de App Store (cores, fontes, fundo estruturado), agendamento mais
> bonito, tudo validado de ponta a ponta. Continua a direção A (acabamento, sem reestruturar fluxo).

## 1. Auditoria de ponta a ponta (antes de mudar)

| Item | Resultado |
|---|---|
| E2E locais (13 arquivos × chromium + mobile) | 219 passaram, 1 pulado, **2 falhas** (`fontes.spec.ts`: esperava 1 fonte, agora há 2) → teste atualizado para conferir as 2 fontes por hash |
| Roteiro funcional (cadastro, onboarding, agendar, filtro Agendadas, editar nome, trocar senha, ajuda, privacidade, sair, excluir conta, recuperar senha) | 12/12 OK, 0 erros de console/HTTP |
| Achado A1 | Agendamento: o campo interpreta a hora no fuso do aparelho e o app exibe no fuso de São Paulo (decisão vigente) → fora de UTC-3 o horário "anda" (10:30 vira 11:30 em Manaus) |
| Achado A2 | Início: saudação "1 vistoria em andamento" com filtro "Ativas 0" quando a única vistoria é agendada |
| Achado A3 | Campo de data nativo sem estilo (formato do navegador, pouco convidativo) |

## 2. Pesquisa e o que ela implica

| Fonte | Princípio | Aplicação |
|---|---|---|
| Apple HIG (cor, materiais, deferência; fundos agrupados) | conteúdo é o herói; cromo contido; listas agrupadas tipo Ajustes | Perfil em lista agrupada inset; heróis só onde há informação-chave |
| Refactoring UI (Wathan/Schoger) | cinzas tingidos (quente), escuro ≠ preto, sombras em 2 camadas, escala de elevação | neutros "pedra" quentes; verde-tinta (não preto) nas superfícies escuras; sombras já em 2 camadas |
| Efeito estética-usabilidade (Kurosu & Kashimura; NN/g) | estética eleva a percepção de facilidade e confiança, mas não salva fluxo ruim | polimento visual + correção dos achados funcionais juntos |
| Console Go+Inspect (Good Design Award 2022, app de vistoria) | polimento de app de consumo; calendário em faixa semanal que expande | agendamento em faixa de dias + horários, com "outra data" para o resto |

## 3. Direção v2: "verde-tinta e champanhe"

- **Superfícies escuras de prestígio** em verde-tinta (`--tinta-900 #0F2A26` → `--tinta-800 #153A34`)
  com granulação finíssima e brilho champanhe sutil: faixa do Início, heróis de ambientes/checklist.
- **Segunda cor, quente e rara:** champanhe (`--champanhe #C9A46A` sobre escuro;
  `--champanhe-texto #85602C` sobre claro) para realces (anel de progresso, rótulos "eyebrow", data).
- **Fundo estruturado:** papel (`--canvas`) com aurora suave no topo (sálvia + champanhe) e grão
  quase imperceptível; cartões brancos por cima (camadas claras de elevação).
- **Tipografia:** Fraunces nos títulos e números de destaque; Inter no corpo; rótulos em versalete espaçado.
- **Agendamento:** "Quando será a vistoria?" — faixa de 14 dias + horários (manhã/tarde), resumo em
  português ("Qui, 16 de out · 10:30"), "Sem data por enquanto" e "Outra data e hora" (campo nativo).
  Hora sempre interpretada e exibida no fuso da vistoria (São Paulo) → corrige A1.

## 4. Critérios de aceite

- **AC-V1** Agendar por faixa + horário envia o ISO correto do horário de São Paulo, independente do fuso do aparelho (teste unitário com `TZ` diferente).
- **AC-V2** Campo nativo continua acessível pelo mesmo rótulo; "Sem data" envia `null`.
- **AC-V3** Saudação do Início coerente com os filtros (ativas × agendadas).
- **AC-V4** Contraste ≥ 4,5:1 para texto sobre verde-tinta e para champanhe-texto sobre claro (teste de CSS).
- **AC-V5** Sem `backdrop-filter`; tokens oficiais do v1 preservados; nada de dependência nova.
- **AC-V6** Vitest, lint, tsc, build, E2E e axe = 0 em 16 rotas × 2 viewports; antes/depois anexados.
