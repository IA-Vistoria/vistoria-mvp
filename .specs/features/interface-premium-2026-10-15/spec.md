# Spec — Interface premium (direção A: polimento) — 15/10/2026

> Pedido do dono: "interface premium, de fato atraente e profissional, sem quebrar o que já existe
> no backend". Direção **A** aprovada (polimento do acabamento, estrutura e fluxos intactos).
> Executada com autonomia local (AGENTS.md); mudança só de front-end.

## Diagnóstico (capturas de 15/10, celular 393×851)

| # | Sinal de "app de consumo" | Onde |
|---|---|---|
| V1 | Arredondado pílula em quase tudo | botões, filtros, respostas |
| V2 | Duas cores de destaque (verde + lilás) brigando | filtro "Ativas", herói do relatório, eyebrow "ETAPA", cartões |
| V3 | Quebras de linha irregulares | filtros do Início; 6 respostas da verificação em 3 linhas tortas |
| V4 | Hierarquia tipográfica irregular (peso fino × pesado) | "Relatório pronto" × "Oi, Paula" |
| V5 | Profundidade genérica, sem micro-interação | cartões, botões, chat |
| V6 | Avatar da IA genérico (círculo com ponto) | bolhas do chat |

## Direção: "caderno técnico refinado"

Documento de engenharia bem diagramado: papel quente (`--canvas`), tinta (`--ink`), **um** verde
profundo de destaque (`--primary`/`--deep`), família "sálvia" para superfícies tingidas no lugar
do lilás, âmbar só para alertas; títulos em serifa óptica (Fraunces, OFL, embutida) sobre o corpo
Inter; bordas finas, sombras em camadas, raios 12–20 px (pílula só em selos e chips de filtro);
movimento discreto desligado em `prefers-reduced-motion`.

## Restrições

- Sem mudança de backend, rotas, contratos ou textos de API.
- Nomes acessíveis, rótulos e `data-testid` preservados (E2E e Vitest são a rede de segurança).
- Tokens oficiais do v1 mantidos (`--ink`, `--canvas`, `--border`, `--primary`); sem `backdrop-filter`.
- WCAG AA: contraste ≥ 4,5:1 nos textos tocados; alvos ≥ 44 px; foco visível.
- Nenhuma dependência nova (a fonte é arquivo local com licença OFL junto).

## Critérios de aceite

- **AC-U1** O lilás (`--lav*`) não é usado por nenhuma regra de componente; superfícies tingidas usam `--tint*` (teste de CSS).
- **AC-U2** Títulos de tela usam `--font-display` (Fraunces) e o corpo continua Inter.
- **AC-U3** Filtros do Início em controle segmentado de uma linha em 360 px; respostas da verificação em grade alinhada, respostas diretas em destaque e as que pedem texto/adiamento em grupo secundário.
- **AC-U4** Avatar da IA com a marca (sem o círculo genérico).
- **AC-U5** Contraste e alvos dos testes de `globals.test.ts` continuam passando (ajustados só onde o fundo mudou, sem relaxar o limite).
- **AC-U6** Vitest, lint, `tsc`, build, E2E (fluxos tocados) e axe = 0 nas rotas varridas.
- **AC-U7** Antes/depois das telas principais anexados à validação.
