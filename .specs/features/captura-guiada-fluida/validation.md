# Validation Report: captura-guiada-fluida

## Validation: captura-guiada-fluida — PASS

**Date**: 2026-10-13
**Diff Range**: `codex/captura-guiada-fluida` (commits `1989474`, `9e5b74b`, `329a449`, `02702ac`, `5d4cef9`, `a17a3ff`, `d540530`, `f39dc9a`)
**Verdict**: PASS ✅ (com limitações de ambiente registradas na seção 4)

Continuidade: T1–T5 executadas no Codex (commits locais citados); a sessão foi
interrompida por limite de uso no meio da T6. T6–T9 concluídas no Kimi Work a
partir do handoff em `.specs/` e do diff pendente, com reconciliação dos testes
de tela ao contrato novo do roteiro.

---

## 1. Spec-Anchored Acceptance Criteria Check

### Layout e acessibilidade

| AC | Critério | Evidência | Result |
| :--- | :--- | :--- | :--- |
| AC-01 | Conversa rola na própria área; rodapé acessível; sem overflow horizontal | T1 manteve a estrutura existente após verificação empírica e entregou proteção E2E (`1989474`) | ✅ PASS |
| AC-02 | Controles principais e chips com toque ≥ 44px | T5 (`5d4cef9`): chips com 44px; menu "Mais ações" T8 usa `min-height: 44px` em `_frontend/src/app/globals.css` (`.capture-photo-entry__menu [role="menuitem"]`) | ✅ PASS |
| AC-03 | Animações novas respeitam `prefers-reduced-motion` | T5 (`5d4cef9`) em `globals.css`/`RoomChecklistBar` | ✅ PASS |
| AC-04 | Somente a fala mais recente anunciada; análise em curso com estado separado | `_frontend/src/features/vistoria/CapturaScreen.test.tsx` "anuncia apenas a fala mais recente…": `.chat` sem `aria-live`, bolha da instrução com `aria-live="polite"`, progresso com `role="status"` | ✅ PASS |

### Elemento-alvo e API

| AC | Critério | Evidência | Result |
| :--- | :--- | :--- | :--- |
| AC-05 | `POST /imagens` aceita `elementoAlvo`, persiste, devolve; 422 fora do catálogo | T2 (`9e5b74b`): `V19__add_elemento_alvo_to_imagem.sql`, `RegistrarEvidenciaCommand`, testes de serviço/web | ✅ PASS |
| AC-06 | Contexto da análise inclui alvo e dispensados, sem prosa do provider | T2/T3: `EvidenciaAnaliseIa`, `GeminiIntegrationServiceTest`, `OciGenAiIntegrationServiceTest` | ✅ PASS |
| AC-07 | `PUT …/elementos-dispensados` substitui a lista no rascunho | T3 (`329a449`): `VistoriaController`, `DispensaElementoIntegrationTest` | ✅ PASS |
| AC-08 | 422 catálogo inválido, 404 dono/ambiente alheio, 409 fora de rascunho | T3: `DispensaElementoIntegrationTest` (6 cenários); decisão 404-sem-revelar registrada no ledger | ✅ PASS |
| AC-09 | Dispensados fora de `faltaFotografar` e serialização segura | T3: `ImagemAnaliseServiceTest`, `VistoriaResponseMapperTest`; Flyway V20 H2 aplicada no verify | ✅ PASS |

### Roteiro e checklist

| AC | Critério | Evidência | Result |
| :--- | :--- | :--- | :--- |
| AC-10 | Módulo puro calcula os 4 estados sem React | `_frontend/src/features/vistoria/roteiro-captura.ts`; `roteiro-captura.test.ts` "calcula os quatro estados…" | ✅ PASS |
| AC-11 | Cobertura por análise suficiente ou alvo suficiente; insuficiente não cobre | `roteiro-captura.test.ts` "não cobre nem deixa em análise um alvo cuja foto foi insuficiente" + mutante M1 morto | ✅ PASS |
| AC-12 | Foto pendente para alvo o deixa em análise; coberto vence dispensado | `roteiro-captura.test.ts` "calcula os quatro estados sem deixar uma dispensa esconder uma cobertura" | ✅ PASS |
| AC-13 | Remover a única foto que cobria o item o retorna a pendente | `CapturaScreen.test.tsx` "volta a pedir o elemento quando a única foto que o cobria é removida" | ✅ PASS |
| AC-14 | Etapa passa a detalhes após 4 visões gerais ou salto após a 1ª suficiente | `roteiro-captura.test.ts` "fica na visão geral até a meta…"; `CapturaScreen.test.tsx` "só avança automaticamente…" e "permite pular aos detalhes…" (persistência em localStorage) | ✅ PASS |
| AC-15 | Dica por item pendente e próximo alvo determinístico | `DICAS_ENQUADRAMENTO` + `proximoAlvo`; "destaca o próximo elemento pendente no checklist…" | ✅ PASS |
| AC-16 | Checklist mostra 4 estados e permite dispensar pendente | T5: `RoomChecklistBar.test.tsx`; T6: "persiste a dispensa e atualiza o roteiro com a resposta da API" | ✅ PASS |

### Conversa e captura

| AC | Critério | Evidência | Result |
| :--- | :--- | :--- | :--- |
| AC-17 | `elementoAlvo` só em upload unitário; galeria múltipla omite | `CapturaScreen.test.tsx` "envia o elemento alvo somente…" e "omite o elemento alvo quando a galeria recebe várias fotos" | ✅ PASS |
| AC-18 | Conversa explica resultado controlado: item marcado e próximo, ou recaptura | T7 (`d540530`): `photo-reply.test.ts` "marca o item fotografado…", "pede recaptura do alvo…", "visão geral suficiente não marca item" + guarda de tela em "volta a pedir o elemento…" (`resposta-200`) | ✅ PASS |
| AC-19 | Visão geral mostra `n de 4` e salto só após análise suficiente | `roteiro-captura.test.ts` "fornece dicas e textos locais estáveis…" (`Registre a visão geral do ambiente (2 de 4)`); `podePularParaDetalhes` exige análise suficiente em `CapturaScreen.tsx` | ✅ PASS |
| AC-20 | No máximo uma ação direta por foto; demais em "Mais ações" com confirmação | T8 (`f39dc9a`): "foto insuficiente expõe Substituir… guarda Remover no menu", "foto com falha expõe Tentar analisar de novo…", diálogo de confirmação preservado | ✅ PASS |
| AC-21 | Item dispensado pode voltar a ser fotografado e fica coberto | `CapturaScreen.tsx` `selecionarElemento` remove a dispensa via PUT e seleciona o item; `calcularRoteiro` dá precedência a coberto sobre dispensado | ✅ PASS |
| AC-22 | Testes unitários/integração/E2E sem IA real | Suítes Vitest (359), JUnit com provider mock e H2 (894), E2E móvel de T1; nenhum provider real chamado | ✅ PASS |

---

## 2. Discrimination Sensor Results

Mutações injetadas em working tree, testes dirigidos executados, baseline restaurado (`git status` limpo para os arquivos mutados):

| # | Arquivo | Mutação | Result |
| :--- | :--- | :--- | :--- |
| M1 | `roteiro-captura.ts` (`analiseFoiSuficiente`) | Removida exigência de `qualidade === "SUFICIENTE"` | ✅ Killed — 2 testes falharam ("não cobre… insuficiente", "considera os elementos visíveis…") |
| M2 | `photo-reply.ts` (`marcacao`) | Resposta ignora o alvo do checklist | ✅ Killed — 3 testes falharam ("marca o item…", "avisa quando o checklist fica coberto…", "mantém o relato…") |

- **Mutants Killed**: 2/2 (100%)

---

## 3. Gate canônico (equivalente a `scripts/check-quality.sh`, por estágios)

| Estágio | Comando | Resultado |
| :--- | :--- | :--- |
| Backend | `cd _backend && env -u JWT_SECRET ./mvnw verify` (JDK 21 SDKMAN) | ✅ BUILD SUCCESS — 894 testes, 0 falhas, 0 erros, 1 ignorado (preexistente) |
| Frontend lint | `npm run lint` | ✅ 0 erros/avisos |
| Frontend tipos | `npx next typegen && npx tsc --noEmit` | ✅ |
| Frontend testes | `NEXT_PUBLIC_API_URL=http://localhost:8080/api npm test` | ✅ 359/359 |
| Frontend testes | `NEXT_PUBLIC_API_URL=/api npm test` | ✅ 359/359 |
| Frontend build | `NEXT_PUBLIC_API_URL=/api npx next build --webpack` | ✅ |
| Infra | `/usr/bin/python3 -m unittest discover -s _infra/tests -p 'test_*.py'` | ✅ 78/78 |

---

## 4. Limitações de ambiente (não são falhas da feature)

- **Turbopack no host**: `npm run build` falha com `Operation not permitted` ao
  abrir porta interna — mesma limitação já registrada em handoffs anteriores.
  Evidência de build obtida com `--webpack` no host; Turbopack segue coberto
  pelo CI/Docker.
- **Python gerenciado com espaços no path**: o runtime interno
  (`…/Application Support/…`) quebra o shebang do `docker` falso nos testes de
  readiness (6 falhas espúrias). Com `/usr/bin/python3` os 78 testes passam.
- Backend executado com JDK 21 do SDKMAN (o shell não exporta `JAVA_HOME`).

## 5. Preservação

- `Wallet_VISTORIADB/`, `graphify-out/` (raiz, `_backend`, `_frontend`) e
  `.specs/handoffs/` permanecem não versionados, como nas decisões anteriores.
- Sem chamadas a OCI/Gemini reais.
- Push da branch e abertura do PR #29 autorizados pelo usuário (AD-007/AD-008);
  merge somente com CI verde, sem bypass nem force-push.

---

## 6. Correções pós-CI (PR #29, run 38482235249)

O primeiro run do CI falhou com 11 E2E que ainda esperavam o contrato antigo da
captura. Causas e correções (validadas localmente com o stack E2E real via
`scripts/e2e-stack.sh`):

| Falha no CI | Causa | Correção |
| :--- | :--- | :--- |
| `captura.spec.ts` — textos antigos de `detalheAchado`/`novaVisaoGeral` e salto para detalhes | Spec alinhada ao roteiro antigo | Textos novos de `TEXTOS_FOTO`, clique em "Pular para os detalhes" e escolha de ambiente cuja última visão geral foi aproveitada (uma análise `INSUFICIENTE` mais recente força `refazerVisaoGeral` e bloqueia o salto, por contrato) |
| `v1-authenticated-layout.spec.ts` — mesmo texto antigo (6 execuções) | Idem | Idem; a fixture sem `elementosSugeridos` cai no ramo `detalheAchado` exato |
| `captura.spec.ts` — `semRolagemDaPagina: false` no mobile | **Causa raiz real**: os `span.sr-only` (`position: absolute`) dos status de foto tinham como containing block a `.chat-region` (`position: relative`, overflow visível), escapavam do `overflow-y: auto` do `.chat` e esticavam o documento (medido: `scrollHeight` 3648 vs `innerHeight` 727) | `.chat { position: relative }` passa a conter os absolutos; documento volta a 727px |

Evidência local (stack real na porta 8180, imagens reconstruídas com o código da
branch): `captura.spec.ts` 9 passed + 1 skip intencional, `relatorio`/`paginas`/
`mobile` 26 passed, `v1-authenticated-layout`/`v1-public-layout`/`fontes`/`smoke`
98 passed — 133 E2E, 0 falhas. ESLint limpo nos specs tocados. Novo run do CI
pendente no push da correção.
