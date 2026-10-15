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

# Validação — v3 "Painel do imóvel" (15/10/2026)

Spec: `spec-v3-painel.md`. Decisão AD-020 (delegada pelo dono).

| Critério | Estado | Evidência |
|---|---|---|
| V3-1 contagem por gravidade | ✅ | `resumo-gravidade.test.ts` (RED: módulo inexistente → GREEN) |
| V3-2 frase-resumo sem dado inventado | ✅ | mesmo arquivo: 0, 1, uma gravidade, mistas; "sem problemas" nunca aparece |
| V3-3 tom do ambiente | ✅ | `ambiente-visual.test.ts` (21 casos) + `AmbientesScreen.test.tsx` (ícone por cartão) |
| V3-4 blocos-filtro acessíveis | ✅ | `HomeScreen.test.tsx`: nomes "Ativas N"/"Concluídas N", `aria-pressed` alterna |
| V3-5 etiquetas no cartão | ✅ | `HomeScreen.test.tsx`: "1 atenção", "2 checar", leve omitida |
| V3-6 herói + etiqueta por apontamento | ✅ | `RelatorioScreen.test.tsx`: total, frase, legenda; selo "Registrado" preservado |
| V3-7 blocos por ambiente | ✅ | `RelatorioScreen.test.tsx`: Sala/Cozinha com contagem; "Sem apontamentos" |
| V3-8 selo de gravidade colorido | ✅ | `VerificacaoScreen.test.tsx`: "Gravidade crítica" com `badge--bad` |
| V3-9 contraste e restrições | ✅ | `globals.test.ts` 21/21: gravidade texto/fundo ≥ 4,5:1, barras ≥ 3:1 no verde-tinta, ícone branco sobre cada tom ≥ 4,5:1, herói `--tinta-texto`; sem `backdrop-filter` |
| V3-10 gates | ✅ | abaixo |

## Gates (saída lida)

| Comando | Resultado |
|---|---|
| Vitest nas bases `/api` e `http://localhost:8080/api` | 720/721 em cada — só a falha preexistente `api.test.ts › Blob` |
| `npm run lint`, `npx tsc --noEmit`, `next build` | exit 0 |
| Playwright, todos os arquivos × chromium + mobile | **225 passaram, 1 pulado**; 12 falhas só em `auth-google` (sem servidor na 8182), `password-recovery` (sem servidor de e-mail) e `relatorio-falha` (exige backend com falha forçada) — suítes que `scripts/check-browser.sh` roda em pilhas próprias via Docker, indisponível aqui |
| Playwright de layout no build final (v1-authenticated-layout, v1-responsive, mobile, relatorio, paginas) | **132/132** |
| axe-core, 16 rotas × 2 viewports com dados reais | **0 violações**, sem rolagem horizontal |
| Roteiro visual (12 telas) | 0 erros de console/HTTP |

## Achados corrigidos durante a v3

- Ladrilhos bege no fundo das telas principais (vinham da v2): `--aurora` tem duas camadas e só uma
  recebia tamanho/repetição; a última herdava o ladrilho de 160 px do grão. Teste de regressão em
  `globals.test.ts`.
- Legenda do herói em bloco (regra `.report-hero > span` das datas) → seletor reforçado.
- Numerais grandes em Fraunces (o "4" aberto) → Inter com eixo óptico; Fraunces fica nos títulos e
  na frase-resumo.

Antes/depois: `../../evidencias/painel-v3-2026-10-15/`.
Não verificado: iPhone/Safari físico, leitor de tela real, zoom 200%.

# Validação — revisão final de ponta a ponta (15/10/2026)

Spec: `spec-revisao-final.md`. Decisão AD-021. Auditoria antes/depois:
`../../evidencias/revisao-final-2026-10-15/` (21 telas com dados reais + PDF).

| Critério | Estado | Evidência |
|---|---|---|
| RF-1 checklist por gravidade | ✅ | `ChecklistScreen.test.tsx` ("1 atenção", "2 checar", sem "atenções"); tela: "2 atenção · 3 checar" (antes "5 atenções") |
| RF-2 estado × gravidade no item | ✅ | mesmo arquivo: etiquetas Atenção/Checar/Checar e "Pendente" em `badge--neutral` |
| RF-3 vocabulário da verificação | ✅ | `VerificacaoScreen.test.tsx`: "Atenção · gravidade crítica" com `badge--bad` |
| RF-4 detalhe do cartão do Início | ✅ | `HomeScreen.test.tsx`: "Conferir 1 apontamento", "Faltam 2 apontamentos", "Próximo: Sala" |
| RF-5 Ajuda em 4 etapas | ✅ | `AjudaScreen.test.tsx`: lista ordenada com as 4 etapas, sem "1." no título |
| RF-6 listas e concordância | ✅ | `conversa-textos.test.ts`: "o piso, os rodapés, as tomadas e os interruptores"; "O tanque está visível" |
| RF-7 preposição contraída | ✅ | `playbook.test.ts` e `PlaybookVerificacaoTest` (paridade: todo elemento vira no/na/nos/nas; nenhum "em <elemento>" escrito à mão no playbook); PDF real: 0 ocorrências de "em paredes" |
| RF-8 troca de ambiente e retorno | ✅ | `conversa-textos.test.ts` + `VerificacaoScreen.test.tsx`: "Agora vamos para o quarto."; "Estas são as fotos que você já enviou da sala." |
| RF-9 resposta no PDF | ✅ | `RelatorioPdfComplementoTest`: "Resposta do cliente: confirmou o apontamento — Vi de perto, é fissura."; PDF real com "Formalizada em" |
| RF-10 data das fotos | ✅ | `RelatorioScreen.test.tsx`: "Fotos registradas em 08/10/2026" mantendo "Data da vistoria não informada" (U03) |
| RF-11 prompt do Gemini | ✅ | `GeminiVisualContractTest`: todos os códigos de `ElementoInspecao`/`TipoDefeito`, sem `%s`, versão `gemini-visual-v3` |
| RF-12 interface | ✅ | antes/depois; `globals.test.ts` 20/20 (inclui especificidade das etiquetas, achado do axe) |
| RF-13 features | ✅ | `campo-senha.test.tsx` (mostrar/ocultar sem enviar o formulário), `ReportsScreen.test.tsx` e `HomeScreen.test.tsx` (etiquetas nos relatórios), `resumo-home.test.ts` (saudação) |
| RF-14 gates | ✅ | abaixo |

## Gates (saída lida)

| Comando | Resultado |
|---|---|
| Vitest (`/api`) | 736/737 — só a falha preexistente `api.test.ts › Blob` |
| `npm run lint`, `npx tsc --noEmit`, `next build` | exit 0 |
| Backend `./mvnw -o test` (suíte inteira) | **1066 testes, 0 falhas, 1 pulado** — BUILD SUCCESS |
| Playwright, todos os arquivos × chromium + mobile (build final) | **225 passaram, 1 pulado**; as 12 restantes dependem de infraestrutura e foram rodadas à parte, reproduzindo o `scripts/check-browser.sh`: |
| ↳ `password-recovery` (backend com caixa de e-mail local) | **8/8** |
| ↳ `auth-google` (jar com `src/e2e`, como o `Dockerfile.e2e`) | **6/6** |
| ↳ `relatorio-falha` (`APP_IA_MOCK_FAIL_ALL=true`) | **2/2** |
| axe-core, 16 rotas × 2 viewports | **0 violações** (a primeira rodada achou contraste nas etiquetas da lista de Relatórios; corrigido e coberto por teste) |
| PDF real (`pdftotext`) | "Resposta do cliente: confirmou o apontamento", "Formalizada em", "nas paredes"; 0 "em paredes" |

Não verificado: iPhone/Safari físico, leitor de tela real, zoom 200%; acerto do prompt v3 com o Gemini real
(o ambiente usa o provedor simulado; a mudança é só de instrução, com parser e inferência inalterados).
