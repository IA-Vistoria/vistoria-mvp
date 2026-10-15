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

---

# Validação — v2 "alto padrão" + agendamento (15/10/2026)

| AC | Estado | Evidência |
|---|---|---|
| AC-V1 horário no fuso da vistoria | ✅ | `date-time.test.ts` (8) verde com `TZ` = UTC, America/Manaus e Asia/Tokyo; roteiro no navegador em UTC: agendado 10:00 → cartão "às 10:00" (antes: 10:30 virava 07:30) |
| AC-V2 campo nativo e "sem data" | ✅ | `AgendaVistoria.test.tsx` (7): mesmo rótulo, "Sem data por enquanto" envia `""` → `null` |
| AC-V3 saudação coerente | ✅ | `resumo-home.test.ts` (2): "2 em andamento · 1 agendada." |
| AC-V4 contraste | ✅ | `globals.test.ts` 27/27: branco, `--tinta-texto` e `--champanhe` sobre verde-tinta; `--champanhe-texto` sobre branco/papel/champanhe suave ≥ 4,5:1 |
| AC-V5 restrições | ✅ | sem `backdrop-filter`, tokens do v1 intactos, nenhuma dependência nova (grão é SVG inline) |
| AC-V6 sem regressão | ✅ | ver gates |

## Gates (saída lida)

| Comando | Resultado |
|---|---|
| `npm test` nas bases `/api` e `http://localhost:8080/api` | 684/685 em cada — só a falha preexistente de `Blob` |
| `npm run lint`, `npx tsc --noEmit`, build | exit 0 / compilou |
| Playwright — 13 arquivos (auth, captura-downloads, captura, complemento-fotografico, fontes, jornada-cliente, mobile, paginas, relatorio, smoke, v1-authenticated-layout, v1-responsive, verificacao-visibilidade) × chromium + mobile | **221 passaram, 1 pulado, 0 falhas** |
| Roteiro funcional (cadastro → onboarding → agendar pela faixa → Agendadas → editar nome → trocar senha → ajuda → privacidade → sair → excluir conta) | **14/14 OK**, 0 erros de console/HTTP |
| axe-core, 16 rotas × 2 viewports com dados reais | **0 violações** (corrigido no caminho: título da captura com `h1` exigiu o cartão em `h2`) |

## Achados corrigidos durante a v2

- Corpo opaco do Início escondia a curva da faixa e a sobreposição do botão.
- Lista agrupada do Perfil encolhia na área rolável e cortava "Excluir conta".
- Campo "Imóvel" com borda dupla e sem indicação de foco (`outline: 0` antigo) → anel no cartão.

Antes/depois: `.specs/evidencias/alto-padrao-2026-10-15/`.
Não verificado: iPhone/Safari físico, leitor de tela real, zoom 200%.
