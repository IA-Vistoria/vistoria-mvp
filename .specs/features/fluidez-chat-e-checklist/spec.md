# Fluidez do Chatbot e Checklist Visual na Captura

## Problem Statement

Na tela de captura de fotos da vistoria (`CapturaScreen`), a experiência do usuário sofre com falta de fluidez visual e respostas mecânicas. Durante o upload, o componente cria bolhas temporárias que são destruídas e substituídas bruscamente por cards pesados e verdes escuros, provocando saltos visuais (*layout shifts*). As respostas da assistente são fragmentadas em múltiplos blocos desconexos (card da foto, botão solto de remover, rótulo cinza "Sobre a Foto X", bolha da IA e caixa azul isolada de "PRÓXIMO PASSO"). Além disso, as respostas ignoram os dados ricos entregues pelo Gemini (elementos visíveis e achados com localização) e usam termos frios ("Há 2 apontamentos", "Isso não avalia o ambiente inteiro"). Por fim, o checklist de itens sugeridos fica escondido como texto corrido e desaparece por completo quando a foto possui algum defeito.

## Goals

- [ ] Transformar o envio de fotos em uma experiência contínua e sem layout shifts, mantendo a foto na timeline desde a seleção.
- [ ] Eliminar a fragmentação visual (rótulo "Sobre a Foto X", botões soltos e bloco técnico "PRÓXIMO PASSO"), unificando a fala da assistente em uma conversa acolhedora e natural.
- [ ] Aproveitar os dados estruturados já fornecidos pela IA (`elementosVisiveis`, `achados.descricao`, `localizacao`) para gerar feedbacks contextualizados sem violar AD-014 (sem prosa livre de LLM).
- [ ] Implementar um componente visual de checklist com chips de cobertura (`RoomChecklistBar`) que permaneça visível mesmo quando houver defeitos.
- [ ] Disponibilizar transição clara e atalho de conclusão do ambiente assim que a cobertura do cômodo for atendida.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
| --- | --- |
| Narração por voz ou áudio (Text-to-Speech) | Esclarecido com o usuário que o foco é 100% na fluidez visual e na linguagem escrita do chatbot. |
| Streaming de chat livre tipo ChatGPT | Viola AD-014 (a autoridade do laudo pertence à aplicação; LLM solto alucina aprovações indevidas). |
| Alterações estruturais no banco de dados ou migrations | Todos os dados necessários já existem nos modelos e DTOs atuais da API. |
| Geração e armazenamento de miniaturas dedicadas no servidor | AC-14 registrou que o tráfego atual é suficiente e miniaturas exigiriam nova infraestrutura. |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here - nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Formato da miniatura na timeline | Bolha compacta à direita (~140px a 180px) com cantos arredondados | Padrão moderno de mensageiros (WhatsApp/iMessage) sem ocupar 90% da largura | y |
| Ações da foto (remover/ampliar) | Menu ou botão discreto embutido no card da foto com folha modal de confirmação existente | Elimina botões de texto ocupando linhas verticais inteiras no chat | y |
| Gestão de layout shift no upload | A foto entra na timeline imediatamente com ID de prévia local e atualiza em-place | Evita que balões temporários sumam e sejam recriados | y |
| Checklist na tela de captura | Barra com chips roláveis ou colapsáveis abaixo do cabeçalho | Mantém visibilidade contínua sem depender do chat nem ser canibalizado por achados | y |
| Critério de conclusão de ambiente | Ao menos uma visão geral suficiente e elementos essenciais cobertos | Permite que o rodapé ofereça o botão "Concluir Ambiente e Avançar" | y |

**Open questions:** none - all resolved or logged above (required before the spec is confirmed).

---

## User Stories

### P1: Envio Fluido de Fotos e Linha do Tempo Unificada ⭐ MVP

**User Story**: Como cliente realizando a vistoria de um imóvel, eu quero que as fotos que eu tirar apareçam instantaneamente na conversa de forma compacta e estável, para que o envio não cause travamentos nem pulos visuais na tela.

**Why P1**: Elimina a principal fricção de uso do app em dispositivos móveis durante a caminhada pelo imóvel.

**Acceptance Criteria**:

1. WHEN o usuário seleciona uma ou mais fotos para upload THEN o sistema SHALL exibir imediatamente cada foto na timeline como balão compacto alinhado à direita com indicador de envio, sem criar mensagens temporárias separadas que pisquem ou sumam.
2. WHEN o upload for confirmado pela API e a análise estiver em processamento THEN o sistema SHALL atualizar a mesma miniatura na timeline com o selo de análise em segundo plano, sem recriar o elemento no DOM.
3. The system SHALL disponibilizar a ação de remover a foto de forma integrada e acessível na própria miniatura, preservando a folha modal de confirmação (`ConfirmarAcaoSheet`).
4. The system SHALL manter a proporção compacta da foto no chat sem ocupar a largura total da tela, preservando a fluidez vertical da conversa.

**Independent Test**: Simular upload de imagens em viewport móvel e verificar ausência de layout shifts e persistência da mesma prévia do upload à análise concluída.

---

### P2: Respostas Humanizadas e Integradas da Assistente ⭐ MVP

**User Story**: Como cliente no imóvel, eu quero que o chatbot converse de forma natural, cite o que enxergou na minha foto e me oriente sobre o que fazer a seguir, para que eu sinta segurança e clareza no processo de vistoria.

**Why P2**: Substitui a linguagem cartorial e fria por uma experiência assistiva agradável e inteligente.

**Acceptance Criteria**:

1. WHEN a análise de uma foto for concluída sem anomalias THEN o sistema SHALL responder em um único balão acolhedor citando os elementos visíveis identificados (ex.: paredes, piso, forro) e orientando a sequência, sem emitir frases de isenção de responsabilidade.
2. WHEN a análise de uma foto for concluída com apontamentos visuais válidos THEN o sistema SHALL responder em um único balão acolhedor citando o ponto de atenção e sua localização aproximada, informando que o item foi guardado para a etapa de conferência.
3. WHEN a foto for considerada insuficiente THEN o sistema SHALL fornecer orientação colaborativa e empática para repetição (ex.: mais luz ou melhor enquadramento).
4. The system SHALL integrar a orientação do próximo passo diretamente na fala da assistente e no botão principal do rodapé, sem exibir o rótulo cinza "Sobre a Foto X:" nem o card isolado com borda azul "PRÓXIMO PASSO".

**Independent Test**: Testar funções de geração de mensagens com fixtures de fotos sem achados, com achados de fissura/umidade e insuficientes, validando tom de voz e integração com o próximo passo.

---

### P3: Checklist Visual Dinâmico e Conclusão do Ambiente ⭐ MVP

**User Story**: Como cliente, eu quero ver visualmente quais elementos do cômodo já foram capturados e quais ainda faltam, para que eu saiba exatamente quando o ambiente está pronto para ser concluído.

**Why P3**: Dá senso de progresso tangível e resolve o bug de desaparecimento do checklist quando há defeitos.

**Acceptance Criteria**:

1. The system SHALL exibir uma barra visual de checklist com chips representando os elementos sugeridos para o tipo de ambiente ativo.
2. WHEN análises com elementos visíveis forem confirmadas pela IA THEN o sistema SHALL atualizar os chips correspondentes para o estado concluído com ícone de check.
3. The system SHALL manter a barra de checklist e os chips visíveis no ambiente independentemente de haver apontamentos detectados na foto.
4. WHEN todos os elementos sugeridos forem cobertos ou o usuário tiver registrado visão geral e detalhes suficientes THEN o sistema SHALL exibir o indicador de ambiente pronto e habilitar no rodapé a ação de concluir o ambiente e avançar.

**Independent Test**: Simular captura com elementos progressivos e comprovar a atualização em tempo real dos chips e a ativação do botão de conclusão de cômodo.

---

## Requirement Traceability

| Requirement ID | User Story | Componentes Previstos | Testes Automatizados |
| :--- | :--- | :--- | :--- |
| AC-01 | P1 (Upload Fluido) | `CapturaScreen.tsx`, `globals.css` | `CapturaScreen.test.tsx` (ausência de flash de upload) |
| AC-02 | P1 (Transição In-Place) | `CapturaScreen.tsx` | `CapturaScreen.test.tsx` (preservação de miniatura) |
| AC-03 | P1 (Ação Integrada) | `CapturaScreen.tsx`, `ConfirmarAcaoSheet.tsx` | `CapturaScreen.test.tsx` (remover acessível) |
| AC-04 | P1 (Tamanho Compacto) | `globals.css` | Teste visual / E2E mobile |
| AC-05 | P2 (Resposta sem Defeito) | `photo-reply.ts`, `conversa-textos.ts` | `photo-reply.test.ts` (elementos visíveis citados) |
| AC-06 | P2 (Resposta com Achado) | `photo-reply.ts`, `conversa-textos.ts` | `photo-reply.test.ts` (localização e tipo citados) |
| AC-07 | P2 (Foto Insuficiente) | `photo-reply.ts`, `conversa-textos.ts` | `conversa-textos.test.ts` (frase colaborativa) |
| AC-08 | P2 (Fim da Fragmentação) | `CapturaScreen.tsx` | `CapturaScreen.test.tsx` (ausência de .chat-citacao) |
| AC-09 | P3 (Barra de Checklist) | `RoomChecklistBar.tsx` | `RoomChecklistBar.test.tsx` (renderização de chips) |
| AC-10 | P3 (Atualização Dinâmica) | `RoomChecklistBar.tsx`, `room-checklist.ts` | `RoomChecklistBar.test.tsx` (chips ticados) |
| AC-11 | P3 (Preservação Contínua)| `CapturaScreen.tsx` | `CapturaScreen.test.tsx` (visível mesmo com achados) |
| AC-12 | P3 (Conclusão do Cômodo) | `CapturaScreen.tsx` | `CapturaScreen.test.tsx` (botão de conclusão ativo) |
