# Precisão da IA e Fluxo do Chatbot Specification

## Problem Statement

O usuário relatou duas deficiências críticas na experiência do aplicativo:
1. **Alucinações e Bounding Boxes Deslocados na IA**: A IA aponta defeitos inexistentes (confundindo variações de luz, sombras e texturas normais de obra com fissuras ou manchas) e gera coordenadas de marcação (`boundingBox`) erradas no relatório PDF (ex: desenhando caixas na parede lisa acima de tomadas elétricas ou em azulejos vazios). Isso decorre do uso de coordenadas flutuantes customizadas em vez do formato nativo `box_2d` do Gemini 2.5 Flash, e da falta de rotação EXIF no carregamento de imagens no Java (`ImageIO.read()`).
2. **Quebra de Fluxo e Desorganização no Chatbot Mobile**: Na tela de captura (`CapturaScreen.tsx`), as mensagens não seguem uma linha do tempo conversacional cronológica. O layout é um mapeamento estático de fotos que insere respostas assíncronas da IA no meio da tela, enquanto um balão de instrução genérica no rodapé compete com o próximo passo sugerido pela IA.

## Goals

- [ ] Eliminar marcações espaciais desalinhadas no relatório PDF adotando o formato nativo `box_2d: [ymin, xmin, ymax, xmax]` e compensação de rotação EXIF no backend.
- [ ] Calibrar o prompt do Gemini 2.5 Flash com exemplos contrastantes, análise preliminar de integridade visual (Chain-of-Thought) e escopo diferenciado entre fotos de VISÃO GERAL e DETALHE.
- [ ] Aplicar o Princípio da Dúvida Favorável (zero false-positive bias), garantindo que superfícies sem defeito evidente retornem lista de achados vazia.
- [ ] Estruturar uma Timeline cronológica linear no chatbot mobile (`CapturaScreen.tsx`), com respostas citando a foto correspondente e orientando com clareza o próximo passo da vistoria.
- [ ] Otimizar o payload e latência das chamadas à OCI GenAI com redimensionamento inteligente de imagem no servidor.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
| --- | --- |
| Chamadas reais à API OCI GenAI em testes unitários/CI | Testes continuam usando mocks determinísticos para preservar custos e repetibilidade. |
| Chatbot com mensagens de texto livres digitadas pelo usuário | O modelo do produto é orientado a fotos e botões de ação guiada, sem teclado aberto. |
| Alteração de schema no banco de dados para histórico de chat | A linha do tempo é derivada determinística e localmente no cliente a partir das fotos e análises da vistoria. |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here - nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Formato nativo de Bounding Box | `box_2d: [ymin, xmin, ymax, xmax]` com inteiros de 0 a 1000 | Padrão nativo pré-treinado do Google Gemini para detecção espacial 2D | y |
| Tratamento de EXIF no Java | Rotação automática via `AffineTransformOp` baseada na orientação EXIF antes de desenhar o PDF | Corrige a defasagem de 90°/180° entre o sensor do smartphone e a matriz de pixels | y |
| Escopo de Fotos VISÃO GERAL | Avaliar apenas itens faltantes, manchas amplas e esquadrias; não caçar micro-fissuras | Evita alucinações em fotos distantes de resolução insuficiente para micro-detalhes | y |
| Ordenação do Chatbot | Timeline cronológica com respostas inseridas no fim e citação visual da foto | Mantém a ordem temporal intuitiva de mensageiros modernos sem saltos de tela | y |
| Tamanho máximo da imagem para IA | Redimensionamento para no máximo 1920px no maior lado preservando aspect ratio | Reduz tráfego Base64 em ~70% e acelera inferência multimodal mantendo alta acurácia | y |

**Open questions:** none - all resolved or logged above (required before the spec is confirmed).

---

## User Stories

### P1: Assertividade e Grounding Visual da Inteligência Artificial ⭐ MVP

**User Story**: Como comprador realizando a vistoria, eu quero que a IA aponte apenas defeitos reais sustentados visualmente e posicione as caixas de destaque exatamente sobre o elemento defeituoso, para que o relatório tenha credibilidade técnica perante a construtora.

**Why P1**: Falsos positivos e marcações no vazio geram atrito, contestações e invalidam o valor do aplicativo.

**Acceptance Criteria**:

1. The system SHALL solicitar e interpretar coordenadas de localização visual no formato nativo box_2d com 4 inteiros normalizados entre 0 e 1000 [ymin, xmin, ymax, xmax].
2. WHEN o modelo não tiver certeza inequívoca da localização do defeito THEN the system SHALL retornar box_2d como null, convertendo para área marcada ausente.
3. The system SHALL incluir no prompt de vistoria um bloco visualAssessment preliminar de análise de iluminação e integridade de superfície antes da geração de achados.
4. WHERE a imagem pertencer à categoria VISAO_GERAL the system SHALL instruir a IA a avaliar elementos estruturais gerais e proibir apontamentos de micro-fissuras ou micro-lascas distantes.
5. WHERE a imagem pertencer à categoria DETALHE the system SHALL instruir a IA a inspecionar minúcias de acabamento, tomadas, vedações e trincas.
6. WHEN uma superfície apresentar variações suaves de luz, sombra, textura normal de massa ou poeira de obra THEN the system SHALL classificar a superfície como íntegra e retornar lista de achados vazia.

**Independent Test**: Testes unitários em `OciGenAiIntegrationServiceTest` validando parse de `box_2d` [ymin, xmin, ymax, xmax], conversão para `AreaMarcada` e prompt atualizado.

---

### P1: Orientação EXIF e Renderização Fidedigna no Relatório PDF ⭐ MVP

**User Story**: Como comprador, eu quero que as fotos no relatório PDF estejam orientadas na posição correta (vertical/horizontal) e que as marcações coincidam exatamente com os defeitos da imagem.

**Why P1**: O PDF é o documento formal entregue à construtora e não pode conter fotos giradas ou caixas apontando para paredes vazias.

**Acceptance Criteria**:

1. WHEN uma foto possuir orientação EXIF diferente de normal (ex: retrato com rotação 90 graus) THEN the system SHALL rotacionar a imagem automaticamente antes de recortar ou desenhar marcações.
2. WHEN um achado possuir área marcada válida em foto decodificável THEN the system SHALL queimar a borda de destaque na posição correspondente da imagem orientada.
3. IF um achado não possuir área marcada ou possuir coordenadas nulas THEN the system SHALL renderizar a foto limpa sem desenhar retângulo pontilhado de área apontada.
4. The system SHALL redimensionar a imagem mantendo a proporção de aspecto (aspect ratio) e densidade adequada para a exibição no relatório PDF.

**Independent Test**: Testes unitários em `RelatorioPdfServiceTest` cobrindo fotos com orientação EXIF e ausência de caixa quando `areaMarcada` for nula.

---

### P1: Linha do Tempo e Fluidez Conversacional no Chatbot Mobile ⭐ MVP

**User Story**: Como comprador fotografando os cômodos, eu quero que o chatbot mantenha uma conversa linear e organizada, respondendo a cada foto enviada e me pedindo a foto seguinte, para que a vistoria seja um fluxo guiado e agradável.

**Why P1**: A experiência móvel precisa ser simples, sem telas pulando ou respostas aparecendo fora de ordem.

**Acceptance Criteria**:

1. The system SHALL manter uma linha do tempo cronológica linear de eventos na tela de captura, adicionando novas mensagens sempre no final da lista.
2. WHEN uma foto é enviada THEN the system SHALL exibir o balão da foto com indicador de análise em andamento no final da timeline.
3. WHEN a análise da foto é concluída THEN the system SHALL adicionar a mensagem de resposta da IA no final da timeline com referência visual à foto analisada.
4. The system SHALL exibir no balão da IA a mensagem de resposta (reply) com a identificação do que foi analisado e a instrução clara da próxima foto a tirar.
5. The system SHALL suprimir a caixa de instrução estática concorrente na base da tela quando houver fluxo conversacional ativo conduzido pela IA.

**Independent Test**: Testes de componente em `CapturaScreen.test.tsx` validando ordem cronológica dos balões e citação visual da foto analisada.

---

### P2: Otimização de Imagens e Performance Multimodal ⭐ MVP

**User Story**: Como comprador em rede móvel, eu quero que o envio e processamento da foto sejam rápidos para não precisar esperar longos segundos a cada cômodo.

**Why P2**: Reduz latência de inferência e previne timeouts na rede móvel.

**Acceptance Criteria**:

1. WHEN uma imagem for carregada para análise multimodal na OCI THEN the system SHALL redimensionar a imagem para no máximo 1920 pixels no lado maior com compressão de alta fidelidade antes da codificação Base64.
2. The system SHALL preservar a fidelidade visual e nitidez de texturas durante o redimensionamento.

**Independent Test**: Teste unitário verificando redução do payload Base64 e conservação da integridade da imagem.

---

## Edge Cases

- IF uma imagem contiver metadados EXIF corrompidos ou ausentes THEN the system SHALL processar a imagem em sua orientação bruta sem lançar exceção.
- IF o modelo Gemini retornar coordenadas box_2d fora dos limites (ex: valores negativos ou maiores que 1000) THEN the system SHALL aplicar clamp para o intervalo [0, 1000].
- IF o usuário enviar três fotos em sequência rápida THEN the system SHALL enfileirar as análises e apresentar as respostas no final do chat mantendo a referência correta de cada foto analisada.

---

## Requirement Traceability

Each requirement gets a unique ID for tracking across design, tasks, and validation.

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| IAP-01 | P1: Assertividade e Grounding Visual da Inteligência Artificial | Validation | Verified |
| IAP-02 | P1: Assertividade e Grounding Visual da Inteligência Artificial | Validation | Verified |
| IAC-01 | P1: Assertividade e Grounding Visual da Inteligência Artificial | Validation | Verified |
| IAC-02 | P1: Assertividade e Grounding Visual da Inteligência Artificial | Validation | Verified |
| EXIF-01 | P1: Orientação EXIF e Renderização Fidedigna no Relatório PDF | Validation | Verified |
| PDF-01 | P1: Orientação EXIF e Renderização Fidedigna no Relatório PDF | Validation | Verified |
| CHAT-01 | P1: Linha do Tempo e Fluidez Conversacional no Chatbot Mobile | Validation | Verified |
| CHAT-02 | P1: Linha do Tempo e Fluidez Conversacional no Chatbot Mobile | Validation | Verified |
| CHAT-03 | P1: Linha do Tempo e Fluidez Conversacional no Chatbot Mobile | Validation | Verified |
| OPT-01 | P2: Otimização de Imagens e Performance Multimodal | Validation | Verified |

**Status values:** Pending → In Design → In Tasks → Implementing → Verified

---

## Success Criteria

How we know the feature is successful:

- [ ] 100% dos testes backend (`./mvnw test`) passando com zero regressões.
- [ ] 100% dos testes frontend (`pnpm test`) passando com zero erros.
- [ ] Conformidade validada determinísticamente por `validate_spec.py` e `validate_tasks.py`.
- [ ] Relatório PDF gerando fotos na orientação correta com caixas pontilhadas precisas e sem marcações no vazio.
- [ ] Chatbot mobile com timeline fluida, cronológica e sem saltos de layout.
