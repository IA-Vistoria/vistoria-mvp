# Acabamento de UX pós-deploy (15/10/2026)

> Origem: auditoria do deploy `9ce5ea7` feita pelo dono com outro agente (plano `tasks.md` dele, que não
> está no repositório) e reproduzida aqui no código. Escopo: só os achados reproduzidos. Sem API, migration,
> prompt ou modelo novos. Base: `main` `9ce5ea7`.

## Achados reproduzidos no código

| ID | Achado | Prova |
|---|---|---|
| UX-06 (P1) | Escolher "Hoje" grava `09:00` mesmo depois das 09:00 (o botão aparece desabilitado e selecionado). Sem horário restante, nada avisa. | `AgendaVistoria.tsx` `escolherDia`: o padrão não passa pelo filtro de horário passado |
| UX-08a | Cabeçalho do PDF: `Apartamento · 1 ambientes · 1 fotos · 1 apontamentos`. O resumo, mais abaixo, já diz `1 apontamento`. | PDF real extraído no teste `RelatorioPdfCabecalhoTest` |
| UX-07 | O PDF diz onde está incompleto só no corpo (cobertura e respostas). O topo não diz que o relatório é parcial, embora a tela de confirmação diga "Gerar relatório parcial". | `construirHtml` não usa `blocoCobertura` no cabeçalho |

## Decisões

- **D1 — O que torna um relatório parcial** (mesma regra de `RevisaoFinalDialog`, para o documento dizer o que a pessoa
  foi avisada): (a) ambiente com lacuna de cobertura (sem fotos, ou sem apontamento, sem pendência de limpeza e sem evidência
  suficiente; um ambiente com apontamento e fotos insuficientes não conta, como na tela hoje); (b) apontamento "não avaliado"; (c) esclarecimento por foto sem
  conclusão (último de cada ponto: `INCONCLUSIVO` ou região diferente) ou dispensado após falha técnica.
- **D2 — Itens marcados como "não existe no imóvel" NÃO tornam o relatório parcial.** Correção: uma leitura anterior
  deste trabalho tratou `dispensados` da tela de confirmação como esses itens; na verdade são pontos que seguiram sem
  esclarecimento após falha técnica (item c). Itens inexistentes seguem listados na cobertura, sem selo.
- **D3 — Selo "parcial" só no PDF nesta rodada.** A tela do relatório já exige confirmação explícita antes de gerar
  o relatório parcial; levar o selo à tela fica como item opcional.
- **D4 — Fora do escopo agora:** PDF acessível (PDF/UA), que provavelmente exige embutir fonte e muda o layout, precisa
  de um teste de viabilidade antes de entrar numa tarefa; campo nativo "Outra data e hora" aceita data passada.

## Critérios de aceite

| ID | Critério observável |
|---|---|
| AC-1 | Hoje, escolher o dia sem horário (ou com um horário que já passou) grava o primeiro horário ainda disponível; um horário futuro já escolhido é mantido. |
| AC-2 | Sem horário restante hoje, "Hoje" fica desabilitado, a tela diz "Hoje não há mais horários. Escolha outro dia." e nenhum valor é gravado. |
| AC-3 | Dias futuros continuam com `09:00` como padrão. |
| AC-4 | O cabeçalho do PDF concorda em número para ambientes, fotos e apontamentos (1 e 2+; 0 no plural). |
| AC-5 | PDF com ambiente sem evidência suficiente, apontamento não avaliado ou esclarecimento sem conclusão mostra, no topo, "Relatório parcial" e os motivos. |
| AC-6 | PDF completo (todos os ambientes suficientes, todas as respostas dadas, esclarecimentos concluídos) não mostra o selo. Itens inexistentes não o ativam. |
| AC-7 | Backend, frontend, E2E e axe sem regressão; PDF real conferido em A4. |

## Tarefas

| T | Descrição | AC | RED → GREEN |
|---|---|---|---|
| T1 | Agenda: horário de hoje | AC-1..3 | 3 testes falharam (09:00 em vez de 17:00/16:00; botão ativo) → ajuste em `AgendaVistoria.tsx` |
| T2 | Flexão do cabeçalho do PDF | AC-4 | `RelatorioPdfCabecalhoTest` falhou (`1 ambientes · 1 fotos · 1 apontamentos`) → `plural()` |
| T3 | Selo "parcial" no PDF | AC-5, AC-6 | testes novos em `RelatorioPdfCabecalhoTest` → `RastreabilidadeRelatorio.motivosDeParcialidade()` + cabeçalho |
| T4 | Reproduzir no navegador: cabeçalho de Ambientes em 320 px, fontes < 12 px, alcance da agenda | — | Playwright; só vira código se reproduzir falha |
| T5 | Gates | AC-7 | `check-quality.sh`, E2E, axe, PDF real |

Evidência em `validation.md` desta pasta.
