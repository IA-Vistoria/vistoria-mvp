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
