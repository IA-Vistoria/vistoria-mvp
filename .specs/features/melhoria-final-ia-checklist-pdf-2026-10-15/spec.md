# Spec — Melhoria final: chat, IA, checklist e PDF (15/10/2026)

> Objetivo do dono: vistoria **bem guiada, intuitiva e com resultados reais**; chat
> **orgânico e claro**; checklist e PDF **assertivos**; melhor front-end possível
> **sem quebrar o que já existe**. Esta spec é o *quê* e o *porquê*; o *como* está em
> `design.md` e a execução em `tasks.md`. Complementa (não reabre) AD-013/AD-014 e
> `GUIA-MELHORIAS-UX-2026-10-15.md`.

## 1. Estado real (provado, não suposto)

Cada linha foi verificada no código ou executada nesta sessão. "Prova" diz como.

| # | Achado | Prova |
|---|---|---|
| E1 | **Não há medida real de acerto da IA.** Mock não estima precisão; complemento fotográfico segue `default false`; matriz de homologação nunca executada | `complemento-fotografico-guiado/validation.md:126–149`; `avaliacao-cliente…/validation.md:177` |
| E2 | **Dois prompts em versões diferentes**: OCI `oci-gemini-evidencia-v7` (lista fechada de `elementCode`/`defectCode`, regras anti-falso-positivo, memória do cômodo) × Gemini `gemini-visual-v2` (códigos "opcionais", sem lista fechada). Produção foi ativada com Gemini (AD-015) | `OciGenAiIntegrationService.java:73,425–560`; `GeminiVisualContract.java:4–40`; `STATE.md` AD-015 |
| E3 | **Gemini sem temperatura/semente** (OCI usa 0,1): a mesma foto pode gerar achados diferentes a cada reanálise | `GeminiIntegrationService.java` (`generationConfig` só tem `responseMimeType` e `maxOutputTokens`); `OciGenAiIntegrationService.java:268,578` |
| E4 | **Paradoxo do texto da IA**: o prompt OCI pede `reply`, `guidance`, `verificationQuestion` e `answerOptions`; o app os guarda e o front **os descarta** (AD-014); o prompt Gemini os **proíbe** | `OciGenAiIntegrationService.java:480–553`; `verification-question.ts:8`; `GeminiVisualContract.java:22` |
| E5 | **Conversa genérica para 80% dos defeitos**: só `UMIDADE` e `FISSURA` têm pergunta e opções próprias; os outros 8 `TipoDefeito` (e 18 das 20 `CategoriaAchado`) caem em "Confira no local o ponto… Você confirma?" com Confirmo/Contestar/Mais contexto | `verification-question.ts:32–45`; `verification-options.ts:38–62`; walk: itens 3–10 |
| E6 | **Heurística duplicada**: listas de termos de umidade/fissura existem em 2 arquivos do front e outra versão no backend; o front reclassifica o achado em vez de usar `apontamento.defeito/elemento` que a API já entrega | `verification-question.ts:11–14`, `verification-options.ts:35–36`, `ConsolidadorAchados.Apontamento` |
| E7 | **Inferência por substring dá resposta errada** (executado): `"importante verificar"` → `PORTA`; `"arquiteto"` → `TETO_FORRO`; `"cópia do rejunte"` → `BANCADA_CUBA`; `"sem risco aparente; nenhuma bolha"` → `RISCO_ARRANHAO`; `"não há trinca visível"` → `TRINCA_FISSURA` (negação ignorada). Entra em ação sempre que a IA omite o código (permitido no prompt Gemini) | execução de `ElementoInspecao.inferir`/`TipoDefeito.inferir` com `be/target/classes`; não há `TipoDefeitoTest` |
| E8 | **Artigo errado no chat** (executado): "Vamos fotografar **o varanda / o lavanderia / o despensa / o entrada / o piscina / o churrasqueira / o copa**" | `conversa-textos.ts` `aberturaCaptura` (regex `^(Sala\|Cozinha\|Su\|Área\|Sacada\|Garagem)`) |
| E9 | **Naturalidade por rodízio de índice**: saudação a cada 3 mensagens, 2 variantes de "sem achados", "Notei N pontos… Já deixei marcado… etapa de conferência!" sempre igual; bolhas duplicadas em foto insuficiente | `conversa-textos.ts` `saudacao`/`textoSemAchados`; `photo-reply.ts:51,69–70`; `roteiro-captura.ts:182` |
| E10 | **Checklist só visual e curto** (4–7 itens/ambiente), nunca validado com quem faz vistoria (comentário no código); nada de teste funcional (torneira, descarga, tomada, abrir/fechar janela); catálogo **duplicado** front×back | `room-checklist.ts:25–28`; `ElementoInspecao.java:CATALOGO` |
| E11 | **"Coberto" = a IA disse que o elemento aparece** (`elementosVisiveis`), sem diferença entre "visto de longe" e "inspecionado de perto" | `roteiro-captura.ts:70–82` |
| E12 | **PDF**: rastreável (A01…, F01…, atlas, comparação) mas o *pedido à construtora* é a frase genérica da IA; não há "Conferido sem apontamento", "Não conferido" nem resumo por gravidade/ambiente | `rel.txt` (PDF gerado), `RelatorioPdfService.java` |
| E13 | **As decisões do usuário não alimentam nenhuma métrica.** "Contestar" por tipo de defeito é o sinal de falso positivo mais barato que existe e hoje se perde | busca por contadores/métricas no backend (sem actuator/micrometer; só `ROLE_CLIENTE`) |

## 2. Fora do escopo (decisões vigentes preservadas)

- AD-005: homologação por engenheiro **não** é critério de aceite do MVP — a medição
  desta spec é interna (dono + 1 revisor), não bloqueia o MVP.
- AD-014: a aplicação continua dona da certeza e das decisões. Qualquer uso de texto
  do provedor exige a decisão D1 do `design.md`.
- Sem alterar contratos já publicados (campos existentes ficam; só se **acrescenta**).
- Sem migration que reescreva as aplicadas; sem DDL em produção sem autorização.

## 3. Critérios de aceite (observáveis)

**Qualidade mensurável**
- **AC-Q1** `scripts/evaluate-vision.mjs` (ou sucessor) roda sobre o *golden set* e
  emite por `defectCode` × provider × versão de prompt: precisão, recall, taxa de falsa
  confirmação em fotos limpas, abstenção, latência e custo. Saída em JSON + Markdown.
- **AC-Q2** Existe baseline versionado; o gate de qualidade falha se a taxa de falsa
  confirmação em fotos limpas subir mais de 2 p.p. ou o recall de `UMIDADE_MOFO`/
  `TRINCA_FISSURA` cair mais de 5 p.p. (limites a confirmar na Onda 1).
- **AC-Q3** Um relatório read-only agrega, por `defectCode`/prompt/provider, quantos
  apontamentos foram confirmados × contestados × não avaliados, sem dado pessoal.

**IA e contrato**
- **AC-I1** Gemini e OCI usam **o mesmo contrato visual** (mesma lista fechada de
  códigos, mesmas regras anti-falso-positivo, mesma versão lógica), gerado de uma fonte única.
- **AC-I2** Toda chamada ao provedor define temperatura ≤ 0,2; teste de contrato falha
  se o payload do Gemini não a trouxer.
- **AC-I3** `ElementoInspecao.inferir`/`TipoDefeito.inferir` usam fronteira de palavra
  e tratam negação: os 5 casos de E7 passam a dar `OUTRO`/tipo correto (testes).
- **AC-I4** Campos de conversa do provedor deixam de ser pedidos **ou** passam a ser
  consumidos conforme D1 — nunca pedidos e descartados.

**Chat**
- **AC-C1** Cada um dos 10 `TipoDefeito` e cada um dos 17 `ElementoInspecao` tem
  pergunta, "como conferir" (ação física), 3–5 opções e pedido no *playbook*; teste de
  completude falha se faltar entrada.
- **AC-C2** Pergunta ≤ 140 caracteres e termina em "?"; "como conferir" ≤ 160; nenhuma
  opção ≥ 31 caracteres (cabe no chip em 360 px).
- **AC-C3** Nenhuma resposta do chat repete a mesma frase em duas bolhas seguidas
  (teste por propriedade sobre o gerador de falas).
- **AC-C4** Artigo correto para 100% dos tipos de ambiente padrão e fallback neutro
  ("Vamos fotografar: {nome}.") para nomes desconhecidos.
- **AC-C5** Um único *próximo passo* por vez: após cada foto aparece no máximo 1 ação
  primária e 1 secundária; "Pular…" e "Continuar sem…" têm rótulos inequívocos.
- **AC-C6** Dúvidas prontas por ponto ("Isso é grave?" e "O que peço à construtora?"; "Como confiro?" já
  vem na bolha da pergunta), respondidas do playbook, sem LLM e sem rede.

**Checklist**
- **AC-K1** Cada `TipoAmbiente` tem itens visuais e **conferências no local**
  (ex.: Banheiro: abrir torneira/chuveiro, dar descarga, ver escoamento no ralo).
- **AC-K2** Cobertura em 3 níveis visíveis: *visto* · *de perto* · *testado*; "Cobertura
  completa" só quando todo item tem ao menos *de perto* ou *testado*.
- **AC-K3** Catálogo vem **do backend** (fonte única); `CHECKLIST_POR_TIPO` do front é
  removido ou vira teste de paridade.
- **AC-K4** Conferência marcada como *problema* gera apontamento com origem `MANUAL`,
  entra em verificação, relatório e PDF, rotulado "declarado pelo cliente".

**PDF**
- **AC-P1** Primeira página traz resumo por gravidade e por ambiente (contagens que
  batem com o corpo; teste PDFBox).
- **AC-P2** "O que pedir à construtora": cada pedido nomeia **ação + elemento + local**,
  vindo do playbook (não da frase livre da IA) e é copiável como texto.
- **AC-P3** Seções "Conferido sem apontamento" e "Não conferido" por ambiente, para
  que o silêncio não seja lido como "tudo certo".
- **AC-P4** Rodapé com versão do catálogo, do prompt e do provedor; relatórios já
  formalizados **não** são regerados (B2 preservado).

**Front-end**
- **AC-F1** axe-core: 0 violações em 16 rotas × 2 viewports (hoje 5 em 3 regras).
- **AC-F2** Nenhuma regressão: Vitest, lint, `tsc`, build e E2E atuais continuam verdes.
- **AC-F3** Itens P1/P2 do `GUIA-MELHORIAS-UX-2026-10-15.md` concluídos ou
  explicitamente adiados com motivo.

## 4. Riscos principais

| Risco | Mitigação |
|---|---|
| Mudar prompt piora o acerto sem ninguém notar | Onda 1 (medir) **antes** da Onda 2; baseline + gate (AC-Q2) |
| Playbook errado vira "autoridade falsa" no chat | Texto cauteloso, revisão por 1 pessoa do ramo, versão no rodapé do PDF, fácil de corrigir (JSON) |
| Conferências no local aumentam o esforço do usuário | Opcionais, 1 toque, agrupadas por ambiente; nunca bloqueiam a finalização |
| Texto do provedor no chat reabre incoerências (AD-014) | D1 só após A/B com o golden set; validador estrito e fallback determinístico |
| Fotos do golden set têm privacidade | Só fotos do dono/voluntários com consentimento; sem metadados; fora do repositório |
