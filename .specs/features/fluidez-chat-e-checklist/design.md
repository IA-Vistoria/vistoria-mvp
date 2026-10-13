# Design de Arquitetura — Fluidez do Chatbot e Checklist Visual

## 1. Visão Geral

Este documento detalha o desenho técnico e a transição de estado da tela de captura para eliminar layout shifts, humanizar as respostas da assistente e prover visibilidade em tempo real da cobertura do ambiente.

---

## 2. Diagrama de Fluxo e Estados de Foto na Timeline

```mermaid
stateDiagram-v2
    [*] --> Selecionada: Usuário escolhe/tira foto
    Selecionada --> Uploading: Miniatura local na timeline com shimmer
    Uploading --> Processando: API confirma upload e inicia polling
    Processando --> Concluida: Polling retorna status CONCLUIDA
    Processando --> Insuficiente: Polling retorna qualidade INSUFICIENTE
    Processando --> Falha: Polling retorna FALHOU ou timeout
    
    Concluida --> RespostaEmitida: IA emite resposta acolhedora integrada
    Insuficiente --> OrientacaoEmitida: IA emite pedido colaborativo de recaptura
```

A grande mudança técnica em relação ao código anterior: **a miniatura na timeline nunca é destruída e recriada**. Ela transiciona de estado suavemente no mesmo elemento de DOM.

---

## 3. Componentes e Responsabilidades

### A. `RoomChecklistBar.tsx` (Novo Componente)
- **Localização:** `_frontend/src/features/vistoria/RoomChecklistBar.tsx`
- **Função:** Barra de cobertura do ambiente, fixada abaixo do cabeçalho da captura.
- **Props:**
  ```ts
  interface RoomChecklistBarProps {
    elementosSugeridos: string[];
    elementosVisiveis: string[];
    ambienteNome: string;
    onElementoClick?: (elementoCodigo: string) => void;
  }
  ```
- **Comportamento:**
  - Calcula a contagem de itens cobertos (`cobertos = sugeridos.filter(s => visiveisSet.has(s))`).
  - Renderiza chips com status visual:
    - Chip Coberto: verde suave (`--teal-bg`), borda sólida, ícone `Check` (Lucide), texto com nome amigável (ex.: `✓ Paredes`, `✓ Piso e rodapé`).
    - Chip Pendente: fundo branco/neutro, borda sutil, ícone `Circle`, texto amigável (ex.: `○ Portas`).
  - Barra fina de progresso no topo da barra indicando o percentual de cobertura do cômodo.
  - Independente de qualquer achado ou defeito: permanece **sempre visível**.

### B. `photo-reply.ts` e `conversa-textos.ts` (Refatoração de Linguagem)
- **Funções Puras:**
  - `formatarElementosParaFala(codigos: string[]): string`: Converte códigos técnicos (ex.: `["PAREDES", "PISO_RODAPE"]`) em texto falado fluído (ex.: `"as paredes e o piso"`).
  - `respostaDaFoto(status, analise, contexto)`:
    - Recebe `contexto`: `{ ambienteNome, indiceFoto, proximaInstrucao }`.
    - **Sem anomalias:** Enaltece o que foi detectado:
      `"Foto registrada! Consegui ver bem ${elementos}. Tudo em ordem nessa parte! ${proximaInstrucao}"`
    - **Com anomalias:** Descreve a área e o defeito de forma acolhedora:
      `"Notei um ponto de atenção no(a) ${localizacao || 'área da foto'} (${defeito}). Já marquei para conferirmos depois! ${proximaInstrucao}"`
    - **Insuficiente:** Empatia e clareza:
      `"Essa foto ficou um pouco escura ou com reflexo para avaliar com certeza. Consegue acender a luz ou aproximar e tentar de novo?"`

### C. `CapturaScreen.tsx` (Unificação da Timeline)
- **Layout Compacto da Foto:**
  - A foto não usa mais `width: min(86%, 520px)` com fundo verde escuro pesado.
  - A foto passa a ser um balão de mídia compacto alinhado à direita (`width: fit-content`, `max-width: 220px`), com bordas arredondadas e sombra sutil.
  - O selo (`✓`, `!`, spinner) fica sobreposto no canto inferior direito da imagem.
  - O botão de remoção é um ícone sutil de lixeira ou atalho "Remover" colado na própria miniatura, sem quebrar a timeline em múltiplas linhas.
- **Fim da Fragmentação do Chat:**
  - Removido `.chat-citacao` (`"Sobre a Foto X:"`).
  - Removido o bloco isolado `.chat-bubble--proximo-passo` com borda azul e tarja técnica: o próximo passo agora é parte da resposta da Lente ou fica evidente no botão principal de rodapé.
- **Rodapé Conectado:**
  - Botão de câmera primário com texto claro: `📷 Tirar fotos da visão geral` ou `📷 Tirar fotos de detalhe`.
  - Botão secundário de avanço quando o ambiente tiver cobertura mínima: `Concluir {Ambiente} e avançar →`.

---

## 4. Tratamento de Casos-Limite

1. **Upload de Múltiplas Fotos Simultâneas:**
   - Todas as fotos selecionadas entram instantaneamente na timeline como itens enfileirados.
   - O upload ocorre sequencialmente e a barra de progresso em lote atualiza cada item individualmente.
2. **Foto com Análise Lenta / Demora:**
   - O selo exibe spinner suave enquanto a análise processa; o usuário pode continuar fotografando normalmente.
3. **Ambiente sem Itens Sugeridos:**
   - O `RoomChecklistBar` exibe o contador de fotos enviadas e status geral, sem quebrar a tela.
4. **Retrocompatibilidade de Análises Antigas:**
   - Se `elementosVisiveis` vier vazio em análises históricas, a função de resposta usa fallback elegante sem citar elementos ("Foto registrada com sucesso! Tudo certo por aqui.").

---

## 5. Estratégia de Testes

1. **Testes Unitários:**
   - `RoomChecklistBar.test.tsx`: Testa renderização de chips, chips concluídos vs pendentes, progresso percentual.
   - `photo-reply.test.ts`: Testa respostas ricas com elementos visíveis, achados formatados e ausência de disclaimers jurídicos.
   - `conversa-textos.test.ts`: Testa formatação em português de múltiplos elementos.
2. **Testes de Integração de Componente:**
   - `CapturaScreen.test.tsx`: Testa timeline sem layout shifts, renderização de checklist visual permanente, ausência de `.chat-citacao` e ativação do botão de conclusão de ambiente.
