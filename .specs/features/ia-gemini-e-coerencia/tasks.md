# Tasks — IA Gemini e coerência

## Execution Plan

Execução local linear com RED/GREEN por alteração de comportamento.

```text
T1 -> T2 -> T3 -> T4 -> T5 -> T6 -> T7
```

## Task Breakdown

### T1: Adaptador Gemini direto

- **What**: configurar provider opt-in, schema/prompt visual, HTTP seguro e falhas limitadas.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/integration/gemini/GeminiIntegrationService.java`
**Depends on**: none
- **Reuses**: IaIntegrationService, StorageService, DocumentFactory, RestClient
- **Requirement**: AC-1, AC-2, AC-3, AC-4
- **Tools**: apply_patch, Maven, MockRestServiceServer
- **Done when**: seleção, sucesso estruturado e falhas HTTP comprovados; env exemplo sem segredo.
**Tests**: GeminiIntegrationServiceTest, GeminiConfigurationTest
**Gate**: env -u JWT_SECRET ./mvnw -o -Dtest=GeminiIntegrationServiceTest,GeminiConfigurationTest test
- **Commit**: feat(ia): integrate Google AI Studio behind provider port
- [x] RED → GREEN → gate: GeminiConfigurationTest falhou pela configuração ausente; 15 testes passaram.

### T2: Conversa e opções sem falsa certeza

- **What**: impedir texto contraditório e opções livres; rejeitar descarte silencioso OCI.
**Where**: `_frontend/src/features/vistoria/photo-reply.ts`
**Depends on**: T1
- **Reuses**: catálogo de opções e níveis de confiança existentes
- **Requirement**: AC-5, AC-6, AC-7, AC-8
- **Tools**: apply_patch, Vitest, Maven
- **Done when**: testes adversariais passam e contratos legados seguros permanecem.
**Tests**: photo-reply.test.ts, verification-options.test.ts, OciGenAiIntegrationServiceTest
**Gate**: npm test -- src/features/vistoria/photo-reply.test.ts src/features/vistoria/verification-options.test.ts
- **Commit**: fix(ia): keep guided replies consistent with evidence
- [x] RED → GREEN → gate: 3 regressões frontend reproduzidas; 28 testes frontend e 46 OCI passaram.

### T3: Consolidação e resultados conservadores

- **What**: manter par confiança/gravidade, separar localizações e tratar insuficiência.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/analysis/ConsolidadorAchados.java`
**Depends on**: T2
- **Reuses**: representante do grupo e ResultadoAnaliseCalculator
- **Requirement**: AC-9, AC-10
- **Tools**: apply_patch, Maven
- **Done when**: casos de duas portas e níveis opostos não geram certeza sintética.
**Tests**: ConsolidadorAchadosTest, ResultadoAnaliseCalculatorTest
**Gate**: env -u JWT_SECRET ./mvnw -o -Dtest=ConsolidadorAchadosTest,ResultadoAnaliseCalculatorTest test
- **Commit**: fix(analysis): preserve uncertainty in consolidated evidence
- [x] RED → GREEN → gate: 3 falhas reproduzidas; 22 testes de resultado/consolidação passaram.

### T4: Contexto de cobertura confiável

- **What**: excluir insuficiência e baixa confiança da memória/cobertura enviada ao modelo.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/analysis/ImagemAnaliseService.java`
**Depends on**: T3
- **Reuses**: EvidenciaAnaliseIa e observações persistidas
- **Requirement**: AC-11
- **Tools**: apply_patch, Maven
- **Done when**: fotos ruins não contam e contexto anterior não amplifica hipóteses.
**Tests**: ImagemAnaliseServiceTest
**Gate**: env -u JWT_SECRET ./mvnw -o -Dtest=ImagemAnaliseServiceTest test
- **Commit**: fix(ia): use only usable evidence in room context
- [x] RED → GREEN → gate: 2 falhas reproduzidas; 10 testes do serviço passaram.

### T5: Orientação visual compartilhada

- **What**: usar normalização EXIF comum antes da análise e da renderização PDF.
**Where**: `_backend/src/main/java/br/com/vistoriapredial/storage/ImagemOrientada.java`
**Depends on**: T4
- **Reuses**: metadata-extractor e ImageIO já instalados
- **Requirement**: AC-12
- **Tools**: apply_patch, Maven
- **Done when**: orientações espelhadas/rotacionadas verificadas sem diferença IA/PDF.
**Tests**: ImagemOrientadaTest, OciGenAiIntegrationServiceTest, RelatorioPdfServiceTest
**Gate**: env -u JWT_SECRET ./mvnw -o -Dtest=ImagemOrientadaTest,OciGenAiIntegrationServiceTest,RelatorioPdfServiceTest test
- **Commit**: fix(images): normalize EXIF consistently for vision and reports
- [x] RED → GREEN → gate: EXIF 5/7 e PDF misto falharam antes da correção; 95 testes passaram (inclui 8 orientações).

### T6: Avaliação e configuração local

- **What**: adicionar avaliador offline determinístico e instruções de chave/benchmark.
**Where**: `scripts/evaluate-vision.mjs`
**Depends on**: T5
- **Reuses**: Node instalado; fixtures sem fotos reais
- **Requirement**: AC-13
- **Tools**: apply_patch, node --test
- **Done when**: métricas offline verificadas e limites/ativação documentados.
**Tests**: evaluate-vision.test.mjs
**Gate**: node --test scripts/evaluate-vision.test.mjs
- **Commit**: test(ia): add offline vision evaluation and setup guide
- [x] RED → GREEN → gate: 4 casos offline falharam antes da implementação; 4 passaram depois.

### T7: Validação integrada

- **What**: validar conjunto e registrar evidências e limitações.
**Where**: `.specs/features/ia-gemini-e-coerencia/validation.md`
**Depends on**: T6
- **Reuses**: scripts/check-quality.sh
- **Requirement**: AC-14
- **Tools**: shell, revisão local
- **Done when**: gates passaram ou impedimento registrado sem alegar conclusão.
**Tests**: suite backend/frontend/infra
**Gate**: env -u JWT_SECRET bash scripts/check-quality.sh
- **Commit**: docs(ia): record validated scope and activation limits
- [x] gate integrado: exit 0; 866 backend aprovados/1 skip histórico, 306 frontend por base, 65 infra e build/lint/tipos aprovados. Evidência em validation.md; revisão local, não independente.

## Test Coverage Matrix

| AC | Testes |
|---|---|
| 1–4 | Gemini*Test |
| 5–8 | photo-reply, verification-options, OciGenAiIntegrationServiceTest |
| 9–10 | ConsolidadorAchadosTest, ResultadoAnaliseCalculatorTest |
| 11 | ImagemAnaliseServiceTest |
| 12 | ImagemOrientadaTest e consumidores |
| 13 | evaluate-vision.test.mjs |
| 14 | gate integrado |

## Gate Check Commands

Comandos por tarefa acima, executados no respectivo `_backend/` ou `_frontend/`.
Gate integrado executado na raiz. Testes nunca fazem chamadas reais Google/OCI.

## Diagram Definition Cross-Check

Fluxo linear: T1 → T2 → T3 → T4 → T5 → T6 → T7. Não há executores paralelos.

## Test Co-Location

Testes Java em `src/test/java` no pacote correspondente; testes TypeScript ao lado
da funcionalidade; avaliador ao lado do teste em `scripts/`.
