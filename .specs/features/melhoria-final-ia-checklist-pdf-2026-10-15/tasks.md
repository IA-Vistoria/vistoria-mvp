# Tasks — Melhoria final: chat, IA, checklist e PDF

> **Para quem executar:** seguir `AGENTS.md` (spec → tasks → RED → GREEN → gate →
> `validation.md`). Marcar `[x]` só após rodar o comando que comprova. Spec:
> `spec.md`; decisões: `design.md`. Backend com `env -u JWT_SECRET ./mvnw …`; frontend
> lê `_frontend/node_modules/next/dist/docs/` antes de assumir APIs do Next.
> Execução recomendada: **nativa, onda a onda**, uma onda por PR.

**Goal:** chat orgânico e assertivo, checklist e PDF com resultados reais, front-end
sem regressões. **Stack:** Spring Boot 3/JPA/Flyway (H2+Oracle), Next 16/React 19, Vitest,
Playwright, PDFBox.

## Restrições globais

- Frases e chips em pt-BR; pergunta ≤ 140 caracteres e termina em `?`; chip ≤ 30.
- A aplicação continua dona da certeza e das decisões (AD-014): nenhum texto livre do
  provedor vira fala de chat nesta feature (D1 aberta).
- Contratos públicos só crescem (campos novos); migrations aplicadas não se reescrevem.
- SQL específico fica nas pastas por fornecedor (`db/migration-h2`, `db/migration-oracle`).
- Testes nunca chamam provedor real; usar mock/fixtures determinísticas.
- Sem push/PR/deploy/DDL em produção sem autorização explícita naquele momento.

## Foco de revisão (falhas que a spec implica e nenhum AC cobre sozinho)

1. Nome de ambiente **personalizado** ("Quarto do Pedro", "Cozinha gourmet", "Edícula") — artigo e catálogo devem degradar com elegância.
2. Descrição da IA com **negação** ("sem sinais de", "não há") — não pode virar defeito por palavra-chave.
3. Foto com **achado de confiança BAIXA** — não pode virar "pedido à construtora" sozinha.
4. **Vistoria antiga** (anterior ao playbook/catálogo) — abrir, verificar e gerar PDF sem quebrar nem mudar o que foi formalizado.
5. Usuário que **não faz nenhuma conferência** — checklist e finalização continuam possíveis; PDF marca "Não conferido", sem alarmismo.

---

## Onda 0 — Correções provadas, sem decisão pendente

### T0.1 · Artigo correto na abertura da captura (E8) — *front* — ✅ feito
**Files:** modify `_frontend/src/features/vistoria/conversa-textos.ts` (`aberturaCaptura`); test `conversa-textos.test.ts`.
**Interface:** `artigoDoAmbiente(nome: string): "o" | "a" | null` — `null` ⇒ fala neutra `Vamos fotografar: {nome}.`
- [x] RED: casos — Sala/Cozinha/Suíte/Varanda/Lavanderia/Despensa/Entrada/Piscina/Churrasqueira/Edícula/Copa/Área de serviço ⇒ `a`; Quarto/Banheiro/Hall de entrada/Escritório/Lavabo/Closet/Jardim ⇒ `o`; "Quarto do Pedro" ⇒ `o`; "Espaço gourmet" ⇒ `null`. Falha hoje ("o varanda").
- [x] GREEN: dicionário por **primeira palavra normalizada** (sem acento/caixa), feminino e masculino explícitos, `null` para o resto.
- [x] Gate: `npx vitest run src/features/vistoria/conversa-textos.test.ts` verde.

### T0.2 · Inferência com fronteira de palavra e negação (E7) — *back* — ✅ feito
**Files:** modify `ElementoInspecao.java` (`inferir`), `TipoDefeito.java` (`inferir`); test `ElementoInspecaoTest.java`, **novo** `TipoDefeitoTest.java`.
**Interface (nova, package-private `TextoNormalizado`):** `normalizar(String)`, `contemPalavra(String normalizado, String chave)` (chave no início de palavra, aceita flexões) e `contemSemNegacao(String normalizado, String chave)` (ignora ocorrência precedida de `nao|sem|nenhum(a)|nem|nunca|ausencia` **na mesma oração**; assim "tomada sem espelho" segue sendo peça faltando).
- [x] RED: `"importante verificar"` ⇒ `OUTRO`; `"arquiteto notou fissura"` ⇒ `OUTRO`; `"cópia do rejunte falhando"` ⇒ `REJUNTE_REVESTIMENTO`; `"sem risco aparente; nenhuma bolha"` ⇒ `OUTRO`; `"não há trinca visível"` ⇒ `OUTRO`; `"rachadura na parede"` ⇒ `TRINCA_FISSURA`; plural/flexão preservados ("rachaduras", "tomadas", "umidade").
- [x] GREEN: `ElementoInspecao` usa `contemPalavra`; `TipoDefeito` usa `contemSemNegacao` (só sobre a **descrição**, nunca sobre `defectCode`/categoria).
- [x] Gate: `./mvnw test` completo — 1038 testes, 0 falhas.

### T0.3 · Temperatura e determinismo no Gemini (E3) — *back* — ✅ feito
**Files:** modify `GeminiIntegrationService.java` (`generationConfig` em `observar` e `comparar`), `application.properties` (`gemini.temperature=${GEMINI_TEMPERATURE:0.1}`), `GeminiProperties` (campo `temperature`); test `GeminiIntegrationServiceTest`.
- [x] RED: o corpo enviado ao servidor HTTP falso contém `generationConfig.temperature ≤ 0.2` nas duas chamadas.
- [x] GREEN: propriedade com validação `0.0–0.2`; record com construtor de 6 args preservado, `@ConstructorBinding` no canônico e `@DefaultValue("0.1")` (sem isso o Spring deixa de vincular — ver `validation.md`).
- [x] Gate: `./mvnw -Dtest='Gemini*Test' test` verde (27).

### T0.4 · Acessibilidade e identidade do app (P1-5, P2-5 do guia de UX) — *front* — ✅ feito
**Files:** `app/globals.css` (`--text-tertiary`, `.report-hero p`), `ProfileScreen.tsx:181`, `OnboardingScreen.tsx:40,50`, **novos** `app/icon.svg`, `app/manifest.ts`, `app/layout.tsx` (`viewport.themeColor`).
- [x] RED: Vitest `globals.test.ts` — razão de contraste calculada de cada par (tab inativa/branco ≥ 4,5; hero ≥ 4,5; "Excluir conta" ≥ 4,5); `OnboardingScreen.test.tsx` — `role="img"` no progresso e região sem `aria-live` rolável sem foco; teste de rota `GET /icon.svg` e `/manifest.webmanifest` ⇒ 200 (E2E smoke).
- [x] GREEN: tab bar usa o token existente `--muted` (4,92:1); novos `--muted-strong: #566560` (herói e estado vazio da Home) e `--danger: #B91C1C` (classe `.profile-option--danger`); `icon.svg` sem o bloco C2PA do original; manifest `standalone`; `viewport.themeColor`.
- [x] Gate: lint, tsc e build verdes; Vitest 614/615 (1 falha preexistente, ver `validation.md`); axe = 0 em 10 rotas × 2 viewports; E2E 141 passaram.

---

## Onda 1 — Medir e unificar a IA

### T1.1 · Golden set e harness com baseline (E1, AC-Q1/Q2) — ✅ harness feito e validado contra a stack local (19 testes `node --test`); **pendente (humano)**: reunir e rotular ≥ 120 fotos e rodar com o provedor real (exige autorização). Ver `scripts/golden/README.md`
**Files:** **novo** `scripts/golden/README.md` (protocolo de anotação e consentimento), `scripts/golden/run-golden.mjs`, `scripts/golden/baseline.json`; reaproveitar `scripts/evaluate-vision.mjs`; test `scripts/golden/run-golden.test.mjs`.
**Interface:** `node scripts/golden/run-golden.mjs --provider <gemini|oci|mock> --set <dir> --out <dir>` ⇒ `report.json` + `report.md` com precisão, recall, falsa confirmação em fotos limpas, abstenção, p50/p95 de latência, custo, por `defectCode`.
- [ ] RED: com fixtures sintéticas (JSON esperado × previsto), o harness calcula as métricas conhecidas e **falha com exit 1** se a falsa confirmação subir > 2 p.p. sobre `baseline.json`.
- [ ] GREEN: harness sobre o provider mock por padrão; real só com `--provider` e chave explícita (**autorização**).
- [ ] Gate: `node --test scripts/golden/run-golden.test.mjs` verde. *Tarefa humana (fora do agente):* reunir e anotar ≥ 120 fotos.

### T1.2 · Contrato visual único `visual-v8` (E2, E4, AC-I1/I4)
**Files:** **novo** `vistoria/application/ia/ContratoVisual.java`; modify `GeminiVisualContract.java`, `OciGenAiIntegrationService.java` (montagem do prompt), `AnaliseVistoriaDocumentFactory` (campos opcionais continuam aceitos); tests `ContratoVisualTest`, `GeminiVisualContractTest`, `OciGenAiIntegrationServiceTest`.
**Interface:** `ContratoVisual.sistema(): String` (regras + lista fechada de `ElementoInspecao`/`TipoDefeito`/`CategoriaAchado` gerada dos enums), `ContratoVisual.VERSAO = "visual-v8"`.
- [ ] RED: (1) ambos os prompts contêm todos os códigos dos enums e a mesma versão lógica; (2) nenhum prompt contém `reply`, `guidance`, `verificationQuestion`, `answerOptions`; (3) resposta com `elementCode` fora da lista ⇒ normalizada para `OUTRO` sem quebrar; (4) `elementCode`/`defectCode` ausentes em resposta real ⇒ aceitos (compat) mas contados em log `ia.codigo.ausente`.
- [ ] GREEN: montar o prompt só em `ContratoVisual`; provedores só decidem o envelope. Gemini com `responseSchema` plano **atrás de flag** `gemini.response-schema-enabled` (padrão `false` até validar com a chave real).
- [ ] Gate: `./mvnw -q -Dtest='*ContratoVisual*,Gemini*,OciGenAi*' test`; comparar no golden set `visual-v8` × anterior (**decisão por número**).

### T1.3 · Segunda opinião para achados de peso (AC-Q2)
**Files:** modify `ImagemAnaliseService` ou **novo** `SegundaOpiniaoService`; test equivalente.
**Interface:** `Optional<ConfiancaAchado> reavaliar(ImagemVistoria foto, AchadoIa achado)` — só se `gravidade ∈ {ALTA, CRITICA}` ou (`UMIDADE_MOFO|TRINCA_FISSURA` com `box_2d`); máx. 3 por vistoria.
- [ ] RED: provider mock discordante ⇒ confiança rebaixada um nível e `limitacoes` ganha "confirmação por segunda leitura: não sustentada"; concordante ⇒ inalterado; 4º achado ⇒ não chama o provedor.
- [ ] GREEN: recorte com margem 15% via `ImagemOrientada`; flag `app.ia.segunda-opiniao.enabled=false` até medir.
- [ ] Gate: testes do serviço + `VistoriaAnalysisProcessorTest` verdes.

### T1.4 · Qualidade por decisão do usuário (E13, AC-Q3) — ❌ **cancelada pelo dono (D5 = não)**
**Files:** modify `VistoriaService` (registro de manifestação); **novo** `ia/QualidadeIaLog.java`; **novo** `scripts/sql/qualidade-ia-h2.sql` e `…-oracle.sql` (somente leitura); test.
**Interface:** log `ia.decisao defeito=… elemento=… provider=… prompt=… decisao=…` (sem dado pessoal).
- [ ] RED: ao registrar manifestação, uma linha de log estruturada é emitida com os 5 campos e **sem** `usuarioId`/e-mail.
- [ ] GREEN: SQL agrega confirmado × contestado × não avaliado por defeito/prompt/provider (rodar manualmente; nunca em produção sem autorização).
- [ ] Gate: teste de log (appender de teste) verde.

---

## Onda 2 — Motor de conversa (playbook)

### T2.1 · Playbook versionado e completo (AC-C1/C2) — ✅ feito (29 entradas: 10 defeitos + 18 específicas + global)
**Files:** **novo** `resources/playbook/verificacao-v1.json`; **novo** `vistoria/application/playbook/PlaybookVerificacao.java` (record + `resolver`); test `PlaybookVerificacaoTest`.
**Interface:** `PlaybookVerificacao.resolver(TipoDefeito d, ElementoInspecao e): EntradaPlaybook` — cadeia `(d,e)→(d,*)→(*,*)`, nunca `null`.
- [ ] RED (completude): para **cada** `TipoDefeito` e **cada** `ElementoInspecao` o resultado existe; pergunta ≤ 140 e termina em `?`; `comoConferir` ≤ 160; 3–5 opções; rótulo ≤ 30; `pedido` com `{ambiente}`.
- [ ] GREEN: carregar JSON no start; falha de validação ⇒ aplicação não sobe (fail-fast).
- [ ] Gate: `./mvnw -q -Dtest=PlaybookVerificacaoTest test` verde. *Revisão humana do conteúdo por 1 pessoa do ramo.*

### T2.2 · Endpoint `GET /api/catalogo/verificacao` (DL-04) — ✅ feito
**Files:** **novo** `PlaybookController`; modify `SecurityConfig` (autenticado); test MockMvc.
- [ ] RED: 401 sem token; 200 com `{versao, entradas[]}`; `Cache-Control: max-age=3600` + `ETag`.
- [ ] GREEN/Gate: `./mvnw -q -Dtest=PlaybookControllerTest test`.

### T2.3 · Front usa playbook e a classificação do backend (E5, E6, DL-05) — ✅ feito (mantém as listas locais **só como fallback** sem rede/sem código de defeito; remover de vez fica para quando o playbook for obrigatório)
**Files:** modify `verification-question.ts`, `verification-options.ts`, `VerificacaoScreen.tsx:154`, `lib/api.ts`; **novo** `use-playbook.ts`; tests existentes + novos.
**Interface:** `perguntaDoPonto(ap: Apontamento, playbook): { pergunta; comoConferir; opcoes: GuidedOption[]; pedido }`.
- [ ] RED: para os 10 defeitos a pergunta **não** é a genérica; opções incluem "Outra observação" e "Não consigo avaliar agora"; sem playbook carregado ⇒ cai nos textos atuais (offline-safe).
- [ ] GREEN: remover `TERMOS_*` duplicados; usar `apontamento.defeito/elemento`.
- [ ] Gate: `npx vitest run` (582 testes × 2 bases de API) + `npx tsc --noEmit` + lint.

### T2.4 · Gerador de falas sem repetição (E9, AC-C3/C4) — 🟡 parcial: bolha duplicada resolvida (papéis separados), relato de pontos em 3 variantes por foto e vocabulário oficial; **pendente**: variantes das demais falas (saudação, sem achados) e a propriedade global 'nenhuma bolha repetida'
> Atualização 15/10: variantes de "sem achados" passaram a 3 (por índice da foto) com teste de propriedade (200 índices × 3 formas: duas fotos seguidas nunca repetem a fala; mesma foto, mesma fala). A saudação com nome só é usada na abertura (índice 0), então não repete. **Pendente**: rolar ao início da resposta (T2.5).
**Files:** **novo** `features/vistoria/falas.ts`; modify `photo-reply.ts`, `conversa-textos.ts`, `roteiro-captura.ts:182`; tests.
**Interface:** `falar(kind: KindFala, ctx: ContextoFala, semente: number): string` com ≥ 3 variantes por `kind`; `deduplicar(bolhas: string[]): string[]`.
- [ ] RED (propriedade): para 200 sementes e todos os `kind`, duas bolhas consecutivas nunca são iguais nem têm o mesmo prefixo de 40 caracteres; foto insuficiente gera **1** bolha; a mesma semente dá o mesmo texto.
- [ ] GREEN: trocar rodízio por índice por semente (`vistoriaId*31+fotoId`); unificar `insuficienteGeral` + `novaVisaoGeral`.
- [ ] Gate: Vitest verde; E2E `captura.spec.ts` atualizado **no mesmo commit** (sem relaxar seletor).

### T2.5 · Um próximo passo por vez e rótulos inequívocos (P1-4, AC-C5) — ✅ feito (15/10): resposta nova que não cabe na tela aparece **pelo começo** (`mostrarNovoConteudo`); abrir a tela com respostas antigas e enviar foto seguem acompanhando o fim. Ações: já há no máximo 1 primário no chat + rodapé (o 'Substituir foto' direto da foto insuficiente é contrato AC-04/AC-20 de feature anterior e foi mantido)
**Files:** `CapturaScreen.tsx` (~L777–1050), `conversa-textos.ts`; E2E `captura.spec.ts`, `jornada-cliente.spec.ts`.
- [ ] RED: após a 1ª foto há ≤ 1 CTA primário + 1 secundário; "Pular para os detalhes" → "Já fotografei o ambiente todo"; "Continuar sem detalhe" → "Agora não"; convites repetidos do mesmo `(tipo, alvo)` colapsam em um; `aria-label` de "Mais ações" inclui o número da foto.
- [ ] GREEN: deduplicar convites por `(defeito, elemento)`; rolar para o **início** da resposta nova (não para o fim).
- [ ] Gate: Vitest + `npx playwright test e2e/captura.spec.ts e2e/jornada-cliente.spec.ts` (ver `scripts/check-browser.sh`).

### T2.6 · Chips de dúvida do playbook (AC-C6) — ✅ feito (2 chips: 'Isso é grave?' e 'O que peço à construtora?'; 'Como confiro?' já aparece na bolha da pergunta)
**Files:** `VerificacaoScreen.tsx`; **novo** `PontoDuvidas.tsx`; test.
- [ ] RED: três chips ("Isso é grave?", "Como confiro?", "O que pedir à construtora?"); cada um insere uma bolha vinda do playbook, sem chamar a API de IA (`fetch` espiado não é chamado).
- [ ] GREEN: componente fechado por padrão (um toque), foco gerenciado.
- [ ] Gate: Vitest + axe.

---

## Onda 3 — Checklist de verdade

### T3.1 · Catálogo único no backend com itens `VISUAL`/`CONFERENCIA` (E10, AC-K1/K3)
**Files:** **novo** `domain/ItemInspecao.java`, `CatalogoInspecao.java`; modify `ElementoInspecao` (mantém), `AmbienteResponse` (+`itensInspecao`); remover `CHECKLIST_POR_TIPO` do front ou convertê-lo em teste de paridade.
- [ ] RED: todo `TipoAmbiente` tem ≥ 5 itens `VISUAL` e ≥ 2 `CONFERENCIA`; `elementosSugeridos` antigo continua idêntico (compat); teste de paridade front×back.
- [ ] Gate: `./mvnw -q -Dtest='CatalogoInspecao*,Vistoria*ControllerTest' test` + Vitest.

### T3.2 · Conferências no local (AC-K4, DL-09)
**Files:** migration **V22** em `db/migration-h2` **e** `db/migration-oracle` (`conferencia_ambiente`: `vistoria_id`, `ambiente_id`, `item_codigo`, `resultado` ∈ OK/PROBLEMA/NAO_TESTADO, `observacao`, `criado_em`); entidade, repositório, `POST /api/vistorias/{id}/ambientes/{aid}/conferencias`; testes de serviço/controlador/ownership.
- [ ] RED: só o dono grava; idempotente por `(ambiente,item)`; `PROBLEMA` cria apontamento `origem=MANUAL`; `NAO_TESTADO` não cria nada; vistoria formalizada ⇒ 409.
- [ ] GREEN: skill `migration-safety`/`revisor-spring-sql` antes do commit; **não** aplicar em produção sem autorização.
- [ ] Gate: `./mvnw -q verify` (incl. `OracleCompatibilityIT` local, que **não** prova Oracle real).

### T3.3 · UI de conferências e cobertura em 3 níveis (DL-08, AC-K2)
**Files:** **novo** `ConferenciasAmbiente.tsx`; modify `RoomChecklistBar.tsx`, `roteiro-captura.ts`, `resumo-evidencias.ts`; tests + E2E.
- [ ] RED: item `CONFERENCIA` mostra 3 botões (OK/Problema/Não testei) de 1 toque; barra com 3 segmentos e legenda; "completo" só sem `PENDENTE`; nunca bloqueia "Gerar checklist".
- [ ] Gate: Vitest + E2E mobile 360 px; axe 0.

### T3.4 · Itens de entrega (opcional)
Leitura inicial de energia/água/gás (com foto), chaves/controles, manuais. Reusa T3.1–T3.3 (`tipo=ENTREGA`). Entra no PDF como "Declarado pelo cliente".

---

## Onda 4 — PDF

### T4.1 · Resumo na primeira página (AC-P1) — ✅ feito (15/10): quadro por gravidade (Atenção/Checar/Leve, mesmos rótulos dos selos) e por ambiente + total; sem apontamentos diz "Nenhum apontamento da IA" sem sugerir aprovação. `RelatorioPdfResumoTest` (2)
**Files:** `RelatorioPdfService.java`; test `RelatorioPdfServiceTest` (PDFBox).
- [ ] RED: página 1 contém contagens por gravidade e por ambiente que **somam** o total do corpo; relatório sem apontamentos mostra "Nenhum apontamento da IA" + cobertura.
### T4.2 · Pedido do playbook (AC-P2, DL-12) — ✅ feito (pedidos com 'no/do ambiente {nome}', sem artigo)
- [ ] RED: cada linha de "O que pedir à construtora" = `pedido` do playbook com `{ambiente}` resolvido; achado de confiança BAIXA **não** gera pedido (foco 3); texto copiável (sem quebra no meio de palavra).
### T4.3 · "Conferido sem apontamento" e "Não conferido" (AC-P3)
- [ ] RED: por ambiente, itens sem achado e com cobertura aparecem em "Conferido…", os `PENDENTE` em "Não conferido"; vistoria sem conferências não quebra (foco 5).
### T4.4 · Rodapé de rastreabilidade e imutabilidade (AC-P4) — ❌ **descartada pelo dono (D7)**: não expor provedor/modelo no PDF. A imutabilidade de PDF formalizado já é coberta por `RelatorioPdfFormalizadoIntegrationTest`
- [ ] RED: rodapé `pb-1 · visual-v8 · provider/modelo`; PDF **formalizado antes** desta versão é servido byte a byte igual (hash) — foco 4.
- Gate da onda: `./mvnw -q -Dtest='RelatorioPdf*' test`; inspeção visual de **todas** as páginas de 6 fixtures (padrão já usado em T16).

---

## Onda 5 — Front-end e experiência (guia `GUIA-MELHORIAS-UX-2026-10-15.md`)

| Task | Itens do guia | Conteúdo | Gate |
|---|---|---|---|
| T5.1 ✅ | P1-1 | Rodapé do relatório enxuto (PDF + Enviar fixos; resto no fim do conteúdo); desktop em linha | E2E `relatorio.spec.ts`, medição: área rolável ≥ 55% |
| T5.2 ✅ | P1-2 | Ambiente (e código A01) em cada apontamento do relatório; título curto do playbook | Vitest + comparação com PDF |
| T5.3 🟡 | P1-3 (âncora no início do item feita; **pendente**: agrupar respostas em 'Outras opções') | Verificação: rolar ao início do item, pílula só com mensagem nova, 3 respostas + "Outras opções" | E2E `v1-authenticated-layout.spec.ts` |
| T5.4 | P2-1,2,3,4,6,7,10 | Glossário (ponto/verificação/detalhe/relatório), etapa N de 4, CTA único, contadores, Ajuda, Perfil, Revisão final | `grep` de termos proibidos = 0; testes atualizados no mesmo commit |
| T5.5 | **novo** | **Fila de upload offline**: foto escolhida é guardada (IndexedDB) e reenviada ao voltar a rede, com aviso "salvo no aparelho" | Vitest com `fake-indexeddb` + E2E com `context.setOffline` |
| T5.6 | **novo** | **Ditado por voz** em "Outra observação" (Web Speech API, só onde existir; fallback teclado) | Vitest com mock da API |
| T5.7 | polish | Esqueleto de carregamento em vez de tela em branco; transição suave ao rolar; título curto em `<h1>` consistente; `prefers-reduced-motion` respeitado | Lighthouse a11y ≥ 95; axe 0 |

---

## Onda 6 — Encerramento

- [ ] T6.1 Rodar o **gate canônico** `bash scripts/check-quality.sh` e `scripts/check-browser.sh` em ambiente com Docker; registrar saída completa em `validation.md`.
- [ ] T6.2 Rodar o golden set com o provedor de produção (**autorização + orçamento**); comparar `visual-v8` × anterior; decidir D2/D3; só então habilitar flags.
- [ ] T6.3 Homologação manual: leitor de tela, zoom 200%, câmera física, HEIC, rede ruim. Registrar o que ficou **não** verificado.
- [ ] T6.4 Atualizar `STATE.md` (AD-017: playbook, contrato visual, conferências), `README` do backend (skill `readme-java`), política de privacidade (D5).
- [ ] T6.5 `validation.md` com **evidência real** por AC; handoff aditivo; grafo `graphify update .` (fora do commit).

## Auto-revisão

- **Cobertura da spec:** AC-Q1/Q2→T1.1; Q3→T1.4; I1/I4→T1.2; I2→T0.3; I3→T0.2; C1/C2→T2.1; C3/C4→T0.1,T2.4; C5→T2.5; C6→T2.6; K1/K3→T3.1; K2→T3.3; K4→T3.2; P1–P4→T4.1–T4.4; F1→T0.4,T5.7; F2→gates de cada tarefa; F3→T5.1–T5.4.
- **Consistência de nomes:** `PlaybookVerificacao.resolver` (T2.1) é a mesma usada em T2.2, T2.3 e T4.2; `visual-v8` em T1.2 e T4.4; `pb-1` em T2.1 e T4.4.
- **Ordem:** Onda 1 antes da 2 (medir antes de mexer); T3.2 depende de T3.1; T4.2 depende de T2.1; T5.2 depende de T2.1.
