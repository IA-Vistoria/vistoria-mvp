# Precisão da IA e Fluxo do Chatbot Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/precisao-ia-e-fluxo-chatbot/design.md`  
**Status**: Draft

---

## Test Coverage Matrix

> Gerada a partir da base de código, diretrizes de qualidade do projeto e da especificação funcional.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Backend IA Integration | unit | Validação de parse de box_2d [ymin, xmin, ymax, xmax], conversão para AreaMarcada e novo prompt v6 | `_backend/src/test/java/**/integration/oci/genai/*Test.java` | `cd _backend && ./mvnw -Dtest=OciGenAiIntegrationServiceTest test` |
| Backend Image & PDF Report | unit / integration | Auto-rotação EXIF, posicionamento de coordenadas sobre foto orientada e ausência de caixa para coordenadas nulas | `_backend/src/test/java/**/application/report/*Test.java` | `cd _backend && ./mvnw -Dtest=RelatorioPdfServiceTest test` |
| Frontend Chatbot Flow | unit | Renderização de timeline sequencial, balões de resposta citando fotos e orientação de próximo passo | `_frontend/src/features/**/*.test.tsx` | `cd _frontend && npx vitest run src/features/vistoria/CapturaScreen.test.tsx` |

---

## Gate Check Commands

> Comandos determinísticos de validação derivados da árvore de compilação e teste do projeto.

| Gate Level | When to Use | Command |
| --- | --- | --- |
| Quick | Após tarefas unitárias isoladas | Backend: `cd _backend && ./mvnw -Dtest=<TestClass> test` · Frontend: `cd _frontend && npx vitest run <test-file>` |
| Full | Após tarefas de integração / fluxo | Backend: `cd _backend && env -u JWT_SECRET ./mvnw -B test` · Frontend: `cd _frontend && npm test` |
| Build | Fim de fase ou conclusão de componentes | Backend: `cd _backend && env -u JWT_SECRET ./mvnw -B verify` · Frontend: `cd _frontend && npm run lint && npx tsc --noEmit && npm test && npm run build` |

---

## Execution Plan

Fases sequenciais ordenadas por dependência de arquitetura e impacto funcional.

### Phase 1: Pipeline e Prompt da IA

Adoção do formato nativo `box_2d` do Gemini, calibração contra alucinações e otimização de imagens enviadas.

```
T1 → T2 → T3
```

### Phase 2: Processamento Gráfico e Relatório PDF

Auto-rotação EXIF no Java e desenho preciso de caixas no laudo PDF sem marcações falsas.

```
T4 → T5
```

### Phase 3: Experiência Conversacional do Chatbot

Linha do tempo linear e encadeada na tela de captura, associando análises às fotos com citação e próximo passo claro.

```
T6 → T7
```

---

## Task Breakdown

### Phase 1: Pipeline e Prompt da IA

#### T1: Adoção do formato nativo box_2d e conversão para AreaMarcada

**What**: Atualizar o schema de saída esperado pelo modelo em `OciGenAiIntegrationService` para receber `box_2d: [ymin, xmin, ymax, xmax]` com inteiros de 0 a 1000 e implementar conversão matemática para `AreaMarcada`.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/OciGenAiIntegrationService.java`  
**Depends on**: None  
**Reuses**: `AnaliseVistoria.AreaMarcada`  
**Requirement**: IAC-01, IAC-02  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Parse de resposta com `box_2d` válido `[100, 200, 500, 800]` converte com sucesso para `AreaMarcada(0.2, 0.1, 0.6, 0.4)`.
- [ ] Resposta com `box_2d` nulo ou com dimensões inválidas gera `AreaMarcada` nula com segurança.
- [ ] Gate check passa: `cd _backend && ./mvnw -Dtest=OciGenAiIntegrationServiceTest test`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `feat(ia): adote formato nativo box_2d para deteccao espacial no gemini`

---

#### T2: Calibração avançada do prompt v6 com exemplos e Chain-of-Thought

**What**: Incrementar a versão do prompt para `oci-gemini-evidencia-v6` com exemplos contrastantes, Chain-of-Thought `visualAssessment`, distinção de escopo `VISAO_GERAL` vs `DETALHE` e Princípio da Dúvida Favorável.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/OciGenAiIntegrationService.java`  
**Depends on**: T1  
**Reuses**: `EvidenciaAnaliseIa`, `CategoriaEvidencia`  
**Requirement**: IAP-01, IAP-02  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Prompt enviado à OCI inclui os exemplos contrastantes de defeito real versus iluminação/sombras/textura.
- [ ] Prompt orienta foco macro para `VISAO_GERAL` e detalhado para `DETALHE`.
- [ ] Gate check passa: `cd _backend && ./mvnw -Dtest=OciGenAiIntegrationServiceTest test`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `feat(ia): calibre prompt v6 com raciocinio preliminar e escopo por tipo de foto`

---

#### T3: Redimensionamento inteligente e otimização de imagens para a IA

**What**: Implementar rotina de pré-processamento de imagem antes da serialização em Base64 para limitar o maior lado em 1920px preservando proporção e qualidade.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/OciGenAiIntegrationService.java`  
**Depends on**: T2  
**Reuses**: `ImageIO`, `ImagemCarregada`  
**Requirement**: OPT-01  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Imagens maiores que 1920px no maior lado são redimensionadas proporcionalmente antes da conversão para Base64.
- [ ] Imagens menores que 1920px mantêm seu tamanho original sem distorção.
- [ ] Gate check passa: `cd _backend && ./mvnw -Dtest=OciGenAiIntegrationServiceTest test`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `perf(ia): redimensione imagens para 1920px antes da chamada multimodal na oci`

---

### Phase 2: Processamento Gráfico e Relatório PDF

#### T4: Integração de metadata-extractor e auto-rotação EXIF de imagens

**What**: Adicionar dependência `metadata-extractor` e implementar rotação automática de imagens baseada na orientação EXIF antes do processamento no PDF.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfService.java`  
**Depends on**: None  
**Reuses**: `AffineTransformOp`, `ImageIO`  
**Requirement**: EXIF-01  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Imagem com metadado EXIF Orientation 6 (90° CW) é automaticamente rotacionada para orientação vertical correta.
- [ ] Imagem sem metadados EXIF ou normais é carregada sem falhas.
- [ ] Gate check passa: `cd _backend && ./mvnw -Dtest=RelatorioPdfServiceTest test`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `fix(relatorio): aplique auto rotacao exif em imagens antes de gerar o pdf`

---

#### T5: Renderização precisa e supressão de caixas sem alta certeza no PDF

**What**: Ajustar desenho de marcações para aplicar `areaMarcada` sobre foto orientada e suprimir retângulos tracejados quando as coordenadas forem nulas.  
**Where**: `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfService.java`  
**Depends on**: T4  
**Reuses**: `recortarQuadradoCentralizado`, `marcarArea`  
**Requirement**: PDF-01  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] Achado com `areaMarcada` válida queima a borda tracejada na posição exata sobre a foto orientada.
- [ ] Achado com `areaMarcada = null` exibe a foto limpa sem desenhar retângulo de "área apontada".
- [ ] Gate check passa: `cd _backend && ./mvnw -Dtest=RelatorioPdfServiceTest test`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `fix(relatorio): desenhe area apontada com precisao e suprima caixas nulas`

---

### Phase 3: Experiência Conversacional do Chatbot

#### T6: Linha do tempo sequencial e remoção de instrução conflitante

**What**: Refatorar o layout de mensagens em `CapturaScreen.tsx` para apresentar um fluxo conversacional fluido, agrupando o status de análise no card da foto e eliminando a instrução estática repetitiva.  
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`  
**Depends on**: None  
**Reuses**: `useVistoria`, `photo-reply`  
**Requirement**: CHAT-01, CHAT-03  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] O card da foto do usuário exibe seu status de análise internamente.
- [ ] O balão de instrução estática repetitiva é removido após o envio da primeira foto, deixando a condução para o assistente.
- [ ] Gate check passa: `cd _frontend && npx vitest run src/features/vistoria/CapturaScreen.test.tsx`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `refactor(captura): organize timeline do chat e remova instrucao estatica concorrente`

---

#### T7: Citação visual da foto e próximo passo guiado no balão da IA

**What**: Adicionar no balão de resposta da IA em `CapturaScreen.tsx` uma citação visual identificando a foto analisada e destacando a instrução do próximo passo.  
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`  
**Depends on**: T6  
**Reuses**: `respostaDaFoto`, `doAmbiente`  
**Requirement**: CHAT-02  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] O balão de resposta da IA exibe cabeçalho/citação com o número e categoria da foto correspondente.
- [ ] O próximo passo orientado pela IA é renderizado com destaque e clareza para o comprador.
- [ ] Gate check passa: `cd _frontend && npx vitest run src/features/vistoria/CapturaScreen.test.tsx`.

**Tests**: unit  
**Gate**: full  
**Commit**: `feat(captura): adicione citacao da foto e proximo passo guiado no balao da ia`
