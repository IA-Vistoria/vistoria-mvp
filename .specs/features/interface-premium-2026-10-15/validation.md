# Validação — Interface premium (direção A) — 15/10/2026

Stack local (jar + `next start`, IA mock), celular Pixel 5 e desktop 1280×800.

| AC | Estado | Evidência |
|---|---|---|
| AC-U1 sem lilás | ✅ | `globals.test.ts` falhava (RED) e passa: nenhum `var(--lav`; tokens `--tint*` |
| AC-U2 títulos em Fraunces | ✅ | teste de CSS + `layout.tsx` com `FrauncesVariable.woff2` (OFL em `fonts/Fraunces-OFL.txt`) |
| AC-U3 segmentado e respostas | ✅ | capturas `inicio-antes-depois`, `verificacao-antes-depois` (2 faixas: diretas × secundárias) |
| AC-U4 avatar com a marca | ✅ | `public/v1/assistente-vistoria.svg` (sem metadados embutidos) |
| AC-U5 contraste/alvos | ✅ | `globals.test.ts` 25/25 (novo: texto sobre `--track` ≥ 4,5:1; herói sobre `--tint`) |
| AC-U6 sem regressão | ✅ | ver gates |
| AC-U7 antes/depois | ✅ | `.specs/evidencias/premium-2026-10-15/*-antes-depois.png` |

## Gates (saída lida)

| Comando | Resultado |
|---|---|
| `npm test` nas bases `/api` e `http://localhost:8080/api` | 667/668 em cada — só a falha **preexistente** `api.test.ts › Blob` |
| `npm run lint`, `npx tsc --noEmit`, `npm run build` | exit 0 / compilou |
| Playwright (captura, jornada-cliente, complemento-fotografico, relatorio, v1-authenticated-layout, v1-responsive, verificacao-visibilidade, paginas, auth, smoke) × chromium + mobile | **211 passaram, 1 pulado, 0 falhas** |
| axe-core (WCAG 2 A/AA + boas práticas) em **16 rotas × 2 viewports**, com dados reais (captura, checklist, verificação e relatório) | **0 violações**; 0 erros de console/HTTP/pageerror |

## Achados durante a validação (corrigidos)

- A animação de entrada aplicada a todo filho do chat deixava "Remover foto" com 43,99 px
  (E2E `v1-responsive` falhou). Movimento restrito às bolhas; teste repetido 2× verde.
- axe nas rotas com dados: captura sem `h1` (título era `<strong>`) e rótulo "Descrição da
  análise automática" com 4,46:1 — ambos **anteriores** a esta etapa, corrigidos (`h1` e `--muted-strong`).
- Erro meu num script de edição duplicou um trecho do CSS; detectado pela captura de tela e
  removido, com diff final conferido contra o HEAD (só tokens, troca do lilás e um bloco novo).

## Não verificado

Leitor de tela real, zoom 200%, iPhone/Safari físico (renderização da serifa variável) e
modo escuro do sistema (o app não tem tema escuro).
