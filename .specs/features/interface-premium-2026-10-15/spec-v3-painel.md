# Spec v3 — "Painel do imóvel" (15/10/2026)

> Decisão delegada pelo dono ("cabe a você decidir o caminho mais profissional e coeso"). Base:
> `referencias-ampliadas.md` (37 apps). Direção 3 em Início e Relatório, componentes da direção 1
> (cor por ambiente e etiquetas de gravidade) nas telas internas. Sem backend, rotas ou textos de API.

## Problema

A interface depende só de verde e branco: o verde faz marca, ação, estado e destaque ao mesmo tempo.
Gravidade aparece em selos genéricos, os ambientes não têm identidade visual e o relatório não tem
um elemento dominante que diga "quanto há para resolver".

## Escopo

1. **Camada de significado (tokens):** gravidade (Atenção, Checar, Leve) com par texto/fundo e cor de
   barra; tom por ambiente (sala ocre, cozinha terracota, banheiro ardósia, quarto ameixa, área
   sálvia, outros neutro) com ícone próprio.
2. **Início:** cabeçalho claro com atmosfera (sálvia + champanhe) no lugar da faixa escura; filtros
   viram três blocos de número (Ativas, Agendadas, Concluídas) que continuam sendo os filtros;
   selo do cartão vira anel de progresso; cartões em conferência mostram etiquetas de gravidade.
3. **Relatório:** herói verde-tinta com número grande de apontamentos, frase-resumo derivada das
   contagens, barra segmentada por gravidade e legenda; blocos por ambiente; cada apontamento com
   ícone do ambiente e etiqueta de gravidade.
4. **Ambientes:** ícone com o tom do ambiente em cada cartão.
5. **Verificação:** selo de gravidade com a cor semântica (hoje é azul informativo para tudo).

Fora do escopo: dados novos, nota ou "score" do imóvel, mudanças no PDF, modo escuro global.

## Critérios de aceite

| ID | Critério observável |
|---|---|
| V3-1 | `contarPorGravidade` agrupa CRITICA/ALTA→Atenção, MEDIA→Checar, BAIXA→Leve e soma o total. |
| V3-2 | `fraseResumoRelatorio` gera frase sem dado inventado: 0 → texto que não afirma "sem problemas"; 1 → "O único apontamento …"; uma só gravidade → "Os N apontamentos …"; várias → "Dos N apontamentos, …" com concordância correta. |
| V3-3 | `tomDoAmbiente` reconhece sala, cozinha, banheiro/lavabo, quarto/suíte/dormitório, área de serviço/lavanderia/varanda/sacada, sem diferenciar acento ou caixa; demais → neutro. |
| V3-4 | Início: os três blocos mantêm nomes acessíveis "Ativas N", "Agendadas N", "Concluídas N" e `aria-pressed`; filtrar continua funcionando. |
| V3-5 | Início: cartão em REVISAO_PENDENTE com apontamentos mostra etiquetas "N atenção/checar/leve" (zeros omitidos). |
| V3-6 | Relatório: herói mostra total, frase-resumo e legenda por gravidade; cada apontamento mostra a etiqueta de gravidade; o selo de leitura ("Registrado", etc.) continua. |
| V3-7 | Relatório: bloco por ambiente com contagem de apontamentos ("Sem apontamentos" quando 0). |
| V3-8 | Verificação: selo "Gravidade …" usa a variante de cor da gravidade. |
| V3-9 | Contraste ≥ 4,5:1 em todo texto novo; sem `backdrop-filter`; tokens oficiais do v1 intactos. |
| V3-10 | Gates: Vitest nas duas bases, lint, tsc, E2E completo e axe sem violações; antes/depois registrados. |

## Tarefas

| T | Descrição | Critérios | RED → GREEN |
|---|---|---|---|
| T1 | `resumo-gravidade.ts` (contagem + frase) | V3-1, V3-2 | teste unitário falhando → implementação |
| T2 | `ambiente-visual.ts` (tom + ícone) | V3-3 | teste unitário falhando → implementação |
| T3 | Início: blocos-filtro, anel, etiquetas | V3-4, V3-5 | testes do HomeScreen novos falhando → marcação/CSS |
| T4 | Relatório: herói, ambientes, etiquetas | V3-6, V3-7 | testes do RelatorioScreen novos falhando → marcação/CSS |
| T5 | Ambientes e Verificação | V3-3, V3-8 | teste da Verificação falhando → marcação/CSS |
| T6 | Contraste e gates | V3-9, V3-10 | `globals.test.ts` + axe + E2E |

Evidência em `validation.md` (seção v3) e `../../evidencias/painel-v3-2026-10-15/`.
