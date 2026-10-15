# Validação — Onda 0 (15/10/2026)

Escopo validado: **somente a Onda 0** (T0.1–T0.4). As Ondas 1–6 estão planejadas em
`tasks.md` e **não foram executadas**; nenhum AC das demais ondas é alegado aqui.
Ambiente: container Linux sem Docker daemon, Node 22.22.0, Java 21, Chromium 1194 via
diretório de browsers com symlinks, stack local (jar com `src/e2e/java`, H2, IA **mock**).

## Ciclo RED → GREEN por tarefa

| Tarefa | RED (falha pelo motivo esperado) | GREEN |
|---|---|---|
| T0.1 artigo do ambiente | `conversa-textos.test.ts`: 28 falhas (`artigoDoAmbiente` ausente; "o varanda") | 35/35; feature `vistoria`: 37 arquivos, 481 testes |
| T0.2 inferência | `ElementoInspecaoTest`: 3 falhas; `TipoDefeitoTest`: 4 falhas (importante→PORTA, arquiteto→TETO, cópia→BANCADA, negações) | `ElementoInspecaoTest` 25, `TipoDefeitoTest` 14, `ConsolidadorAchadosTest` 7, `CategoriaAchadoTest` 48, `PreLaudoParserTest` 26, `AnaliseVistoria*Test`, `RelatorioPdfServiceTest` 36 — 0 falhas |
| T0.3 temperatura | não compilava (`GeminiProperties` sem `temperature`) | `GeminiIntegrationServiceTest` 19, `GeminiComparacaoTest` 4, `GeminiConfigurationTest` 4 |
| T0.4 a11y/identidade | `globals.test.ts` (3, +1 do estado vazio da Home ao achar o caso no axe), `OnboardingScreen.test.tsx` (1), `manifest.test.ts` (módulo ausente) | `src/app` + onboarding + profile: 43/43 |

## Achado durante a execução (corrigido)

`GeminiConfigurationTest.selecaoGeminiNaoRequerCredenciaisOci` **quebrou** ao adicionar um
segundo construtor ao record `GeminiProperties` (Spring não escolhe o canônico sozinho).
Correção: `@ConstructorBinding` no canônico + `@DefaultValue("0.1")` no componente.
Sem rodar o teste de contexto isso teria passado despercebido — confirma o valor de rodar
a suíte do pacote inteiro, não só o teste novo.

## Gates executados (saída lida por inteiro)

| Comando | Resultado |
|---|---|
| `env -u JWT_SECRET ./mvnw test` (suíte backend completa) | **1038 testes, 0 falhas, 0 erros, 1 pulado — BUILD SUCCESS** (antes: 1010/1 pulado em `STATE.md`; +28 novos) |
| `npm run lint` | exit 0 |
| `npx next typegen && npx tsc --noEmit` | exit 0 |
| `NEXT_PUBLIC_API_URL=http://localhost:8080/api npm test` e `=/api npm test` | **614/615 em cada base** — 1 falha **preexistente** (ver abaixo) |
| `NEXT_PUBLIC_API_URL=/api npm run build` | compilou; rotas `/icon.svg` e `/manifest.webmanifest` geradas |
| Playwright (`captura`, `paginas`, `v1-authenticated-layout`, `v1-responsive`, `auth`, `smoke`) em chromium + mobile-chromium contra a stack local | **141 passaram, 1 pulado (mobile-only)** |
| axe-core (WCAG 2 A/AA + boas práticas) em 10 rotas × desktop e mobile, app em execução | **0 violações**; 0 respostas 404 no console; 0 `pageerror` |
| `GET /icon.svg`, `/manifest.webmanifest` | 200; `<meta theme-color>`, `<link rel=manifest>` e `<link rel=icon>` presentes no HTML |

### Falha preexistente (não causada por esta entrega)
`src/lib/api.test.ts › devolve blob autenticado com Bearer` — `AssertionError: expected Blob
… to be an instance of Blob`. **Reproduzida na árvore limpa** (`git stash -u`), portanto
independe destas mudanças; sintoma de `Blob` do Node 22.22 × jsdom neste container.
Conferir no CI (Node da pipeline) antes de tratar como defeito.

## Critérios de aceite da spec cobertos por esta onda

| AC | Estado | Evidência |
|---|---|---|
| AC-I2 (temperatura ≤ 0,2) | ✅ | testes de payload (observação e comparação) + validação da propriedade |
| AC-I3 (fronteira de palavra e negação) | ✅ | `ElementoInspecaoTest`, `TipoDefeitoTest` (5 casos de E7 + borda "tomada sem espelho") |
| AC-C4 (artigo correto / fallback neutro) | ✅ | `conversa-textos.test.ts` (17 femininos, 9 masculinos, 2 desconhecidos) |
| AC-F1 (axe = 0) | ✅ **nas 10 rotas varridas**; ⚠️ página de relatório não varrida | herói do relatório coberto por teste de contraste calculado (5,14:1), não por axe na página |
| AC-F2 (sem regressão) | ✅ com a ressalva da falha preexistente | tabela de gates |
| Demais ACs (Q1–Q3, I1, I4, C1–C3, C5–C6, K*, P*, F3) | ⏳ ondas 1–6 | — |

## Não verificado nesta etapa

Gate canônico `scripts/check-quality.sh` e `scripts/check-browser.sh` (exigem Docker);
CI remota; Oracle real; provedores de IA reais (nenhuma precisão foi medida); leitor de
tela; zoom 200%; câmera física; HEIC; rede ruim; axe na rota de relatório; E2E de
`auth-google`, `password-recovery` e `relatorio-falha` (exigem stacks dedicadas).

## Preservação

Sem push/PR/deploy/DDL. `graphify-out/` fora do commit. Nenhuma migration criada.
Contratos públicos inalterados (campo novo só em configuração: `gemini.temperature`).

---

# Validação — Ondas 1.1 (golden), 2 e partes de 4/5 (15/10/2026)

Escopo: o que foi **efetivamente entregue e executado** depois da Onda 0. Ainda **não**
executados: T1.2, T1.3, T1.4, Onda 3, T4.1/T4.3/T4.4, T5.3 (restante), T5.4–T5.7 e a Onda 6.

| Entrega | Evidência executada |
|---|---|
| Playbook (29 entradas) + `GET /api/catalogo/verificacao` | `PlaybookVerificacaoTest` (19) e `PlaybookControllerIntegrationTest` (3) verdes; fail-fast no start |
| Verificação com pergunta/“Como conferir”/opções/dúvidas do playbook | Vitest da feature `vistoria`; E2E `jornada-cliente`, `complemento-fotografico`, `captura`, `v1-*` (189 passaram, 1 pulado, 0 falhas na stack local com IA mock) |
| Captura sem repetição, artigos, variantes de “sem achados” | `conversa-textos.test.ts` (propriedade: 200 índices × 3 formas), `photo-reply.test.ts`, `CapturaScreen.test.tsx` |
| Âncora de rolagem da verificação | testes unitários da âncora + E2E acima |
| Relatório (ambiente no cartão, título, rodapé) | Vitest + E2E |
| PDF: “Pedido:” do playbook sob cada A-item | `RelatorioPdfServiceTest`, `RelatorioPdfRastreabilidadeTest` (pedido do playbook presente; texto injetado do provedor ausente) |
| Kit golden (`scripts/golden/*`) | `node --test scripts/golden/*.test.mjs`: **19 passaram**; execução ponta a ponta com o mock (4 fotos, baseline gravado e recomparado, exit 0; baseline vazio/falho é recusado) |

## Gates reexecutados no estado final desta rodada

| Comando | Resultado |
|---|---|
| `env -u JWT_SECRET ./mvnw -q test` (backend completo) | exit 0 — **1060 testes, 0 falhas, 0 erros, 1 pulado** (soma dos relatórios surefire) |
| `npm run lint`; `npx tsc --noEmit` | exit 0 |
| `NEXT_PUBLIC_API_URL=/api` e `=http://localhost:8080/api` `npm test` | 654/655 em cada base — a única falha é a **preexistente** `api.test.ts › devolve blob autenticado com Bearer` |
| `npx vitest run src/features/vistoria` nas duas bases (após as variantes de fala) | 522/522 |

## Defeitos achados rodando as coisas (e corrigidos)

- Harness golden gravava baseline vazio e assumia `image/jpeg` (PNG com extensão `.jpg` ⇒ 422): `podeFixarBaseline` e `detectarMime`.
- Pedido do PDF dizia “da Quarto” (gênero): texto neutro “no/do ambiente {nome}”, com teste que proíbe artigos.
- Mudar o número de variantes quebrou 3 testes que fixavam a frase: agora esperam `textoSemAchados(<id da foto>)` — mesma regra de escolha do código, sem relaxar a asserção.

## Continua **não verificado**

Precisão real da IA (nenhuma foto rotulada, nenhum provedor real chamado); gate canônico
com Docker (`check-quality.sh`, `check-browser.sh`); Oracle real; CI remota; leitor de tela,
zoom 200%, câmera física, HEIC, rede ruim; axe na rota de relatório.

---

# Validação — T2.5 e T4.1 (15/10/2026, autorizadas pelo dono)

Decisões registradas no `design.md` §6: **D2** = Gemini `gemini-3.8-flash` em produção;
**D7** = o PDF não mostra provedor/modelo/prompt (T4.4 descartada).

| Tarefa | RED | GREEN |
|---|---|---|
| T2.5 rolagem pela resposta nova | `use-auto-scroll.test.tsx`: 4 falhas (`mostrarNovoConteudo` ausente); `CapturaScreen.test.tsx`: `expected 900 to be 292` (chat ia ao fim e cortava a resposta) | 10/10 no hook; tela 87/87. Teste "abrir a tela com respostas antigas" provado discriminante: com o código sabotado falha (`expected 292 to be 900`) |
| T4.1 resumo na 1ª página | `RelatorioPdfResumoTest`: 2 falhas (resumo inexistente) | 2/2; `RelatorioPdf*` 69/69 (inclui paginação e PDF formalizado byte a byte); página 1 renderizada e inspecionada (`target/pdf-inspecao/resumo/pagina-1.png`) |

| Gate | Resultado |
|---|---|
| `npx vitest run src/features/vistoria` (bases `/api` e `http://localhost:8080/api`) | 528/528 em cada |
| `npm run lint`; `npx tsc --noEmit` | exit 0 |
| `env -u JWT_SECRET ./mvnw -q test` (backend completo) | exit 0 — **1062 testes, 0 falhas, 0 erros, 1 pulado** |
| Playwright (`captura`, `jornada-cliente`, `complemento-fotografico`, `relatorio`, `v1-authenticated-layout`, `v1-responsive`, `verificacao-visibilidade`, `paginas`) contra stack local com IA mock | **189 passaram, 1 pulado (mobile-only), 0 falhas** |

Achado durante a revisão (não alterado, decisão do dono/jurídico): a Política de Privacidade
(`PoliticaPrivacidadeScreen.tsx`) nomeia "OCI Generative AI" e "Google Gemini". PDF, telas e
`/api/config` não citam provedor; `/api/health/ia` só existe com OCI e exige login.

---

# Validação — complemento fotográfico (D3) ponta a ponta (15/10/2026)

Stack local (jar + `next start`, IA **mock** com comparação `REFORCA_INDICIO`), celular (Pixel 5):

| Passo | Evidência |
|---|---|
| Captura: convite "Quer reforçar algum ponto com uma foto de perto?" após a análise | 2 cartões na Sala; screenshot `01-captura-convite` |
| Sheet "Detalhe do ponto" com a foto original marcada e instrução de enquadramento | `02-sheet-detalhe` |
| Envio do detalhe → "O detalhe reforça o indício nas fotos. A conferência continua sendo sua." | `03-captura-resultado` |
| Conferência mostra "Resultado do detalhe" no ponto | `04`/`11` |
| Conferência → "Fotografar o detalhe deste ponto" → comparação → "Voltar à conferência" → mesmo ponto | `09-retorno-pronto`, `10-de-volta-verificacao`; status EM_RASCUNHO durante, REVISAO_PENDENTE depois |
| PDF: bloco "Evidências deste ponto" (F04 original × F05 detalhe), "Comparação das fotos", limitações e foto no atlas | `relatorio.pdf` página 2 renderizada |
| Console/HTTP/pageerror no navegador | 0 / 0 / 0 |

Defeito encontrado e corrigido: ao esclarecer pela conferência, a captura mostrava "Fotografar
janela" como ação principal e convites para outros pontos. Agora: aviso de estado da
comparação, convites ocultos e "Voltar à conferência" como único botão principal
(`CapturaScreen.test.tsx`: 2 testes novos, um provado discriminante por sabotagem).

Gates: `CapturaScreen` 88/88; Playwright `complemento-fotografico` + `captura` + `jornada-cliente`
**49 passaram, 1 pulado**; `_infra/tests/test_complemento_deploy.py` 6/6 (RED 5 falhas antes);
suíte `_infra/tests` com 19 falhas **idênticas antes e depois**, todas por falta de Docker.

Limite honesto: o mock sempre "reforça"; a qualidade real da comparação depende do Gemini e
não foi medida (D5 = sem medição, premissa do dono). Cada detalhe custa 1 chamada extra ao provedor.
