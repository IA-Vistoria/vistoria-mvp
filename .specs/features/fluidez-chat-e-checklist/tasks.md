# Fluidez do Chatbot e Checklist Visual Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/fluidez-chat-e-checklist/design.md`  
**Status**: Draft

---

## Test Coverage Matrix

> Gerada a partir da base de código, diretrizes de qualidade do projeto e da especificação funcional.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Frontend Textos e Conversa | unit | 1:1 com AC-05 a AC-07: formatação de elementos, respostas fáticas e frases colaborativas | `_frontend/src/features/vistoria/*test.ts` | `cd _frontend && npx vitest run src/features/vistoria/conversa-textos.test.ts src/features/vistoria/photo-reply.test.ts` |
| Frontend RoomChecklistBar | unit | 1:1 com AC-09 a AC-11: chips sugeridos vs visíveis, persistência e progresso | `_frontend/src/features/vistoria/RoomChecklistBar.test.tsx` | `cd _frontend && npx vitest run src/features/vistoria/RoomChecklistBar.test.tsx` |
| Frontend CapturaScreen | component / flow | 1:1 com AC-01 a AC-04, AC-08 e AC-12: timeline contínua sem flash, sem .chat-citacao e conclusão | `_frontend/src/features/vistoria/CapturaScreen.test.tsx` | `cd _frontend && npx vitest run src/features/vistoria/CapturaScreen.test.tsx` |

---

## Gate Check Commands

> Comandos determinísticos de validação derivados da árvore de testes e lint do projeto.

| Gate Level | When to Use | Command |
| --- | --- | --- |
| Quick | Após tarefas unitárias isoladas | `cd _frontend && npx vitest run <test-file>` |
| Full | Após tarefas de integração / fluxo | `cd _frontend && npm test` |
| Build | Fim de fase ou conclusão de componentes | `cd _frontend && npm run lint && npx tsc --noEmit && npm test` |

---

## Execution Plan

Fases sequenciais ordenadas por dependência de arquitetura:

### Phase 1: Linguagem e Respostas Acolhedoras da Assistente

Humanização dos templates, formatação falada de elementos visíveis e eliminação de disclaimers frios.

```
T1
```

### Phase 2: Checklist Visual de Cobertura do Ambiente

Criação do componente visual de chips de cobertura e cálculo em tempo real de itens cobertos.

```
T2
```

### Phase 3: Unificação da Linha do Tempo e Fluidez de Upload

Redesenho da timeline de fotos compactas, eliminação de layout shifts e atalho de conclusão de cômodo.

```
T3
```

---

## Task Breakdown

### Phase 1: Linguagem e Respostas Acolhedoras da Assistente

#### T1: Humanizar respostas da foto e formatação de elementos visíveis

**What**: Refatorar `conversa-textos.ts` e `photo-reply.ts` para converter códigos técnicos em linguagem natural falada e gerar respostas acolhedoras sem frases de isenção de responsabilidade.  
**Where**: `_frontend/src/features/vistoria/conversa-textos.ts`, `_frontend/src/features/vistoria/photo-reply.ts`, `_frontend/src/features/vistoria/conversa-textos.test.ts`, `_frontend/src/features/vistoria/photo-reply.test.ts`  
**Depends on**: None  
**Reuses**: `rotuloElemento` em `room-checklist.ts`  
**Requirement**: AC-05, AC-06, AC-07  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [x] Fotos sem achados geram mensagem amigável citando os elementos visíveis identificados (ex.: paredes, piso).
- [x] Fotos com achados citam a localização e o defeito de forma natural, sem jargões de sistema.
- [x] Fotos insuficientes solicitam reforço de iluminação ou proximidade de forma colaborativa.
- [x] Testes unitários em `conversa-textos.test.ts` e `photo-reply.test.ts` passam com 100% de cobertura das novas funções.
- [x] Gate check passa: `cd _frontend && npx vitest run src/features/vistoria/conversa-textos.test.ts src/features/vistoria/photo-reply.test.ts`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `feat(chat): humanize photo replies with visible elements and factual feedback`

---

### Phase 2: Checklist Visual de Cobertura do Ambiente

#### T2: Criar o componente RoomChecklistBar com chips interativos

**What**: Criar o componente `RoomChecklistBar.tsx` e seus testes unitários em `RoomChecklistBar.test.tsx` para exibir visualmente os chips de elementos sugeridos e o status de cobertura.  
**Where**: `_frontend/src/features/vistoria/RoomChecklistBar.tsx`, `_frontend/src/features/vistoria/RoomChecklistBar.test.tsx`, `_frontend/src/app/globals.css`  
**Depends on**: T1  
**Reuses**: `elementosPendentes` e `rotuloElemento` em `room-checklist.ts`  
**Requirement**: AC-09, AC-10, AC-11  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [x] Renderiza chips com nomes legíveis para cada item de `elementosSugeridos`.
- [x] Chips de elementos presentes em `elementosVisiveis` recebem estilo visual concluído e ícone de check.
- [x] Chips pendentes exibem indicador sutil de espera.
- [x] Exibe indicador de progresso de cobertura do ambiente (ex.: "4 de 6 cobertos").
- [x] Testes unitários em `RoomChecklistBar.test.tsx` cobrem todos os estados de renderização.
- [x] Gate check passa: `cd _frontend && npx vitest run src/features/vistoria/RoomChecklistBar.test.tsx`.

**Tests**: unit  
**Gate**: quick  
**Commit**: `feat(checklist): add RoomChecklistBar visual chips for environment coverage`

---

### Phase 3: Unificação da Linha do Tempo e Fluidez de Upload

#### T3: Integrar RoomChecklistBar, unificar timeline e eliminar layout shifts na Captura

**What**: Refatorar `CapturaScreen.tsx` e `globals.css` para unificar o ciclo de vida do upload na timeline, usar fotos compactas, integrar o `RoomChecklistBar`, remover `.chat-citacao` e adicionar atalho de conclusão de ambiente no rodapé.  
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`, `_frontend/src/app/globals.css`, `_frontend/src/features/vistoria/CapturaScreen.test.tsx`  
**Depends on**: T2  
**Reuses**: `RoomChecklistBar`, `ConfirmarAcaoSheet`  
**Requirement**: AC-01, AC-02, AC-03, AC-04, AC-08, AC-11, AC-12  

**Tools**:
- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:
- [ ] A miniatura da foto entra na timeline imediatamente no momento da seleção com estado de upload sem piscar.
- [ ] Fotos possuem formato compacto e alinhado à direita no padrão de chat moderno.
- [ ] Removido o rótulo cinza `.chat-citacao` e o bloco duplicado `.chat-bubble--proximo-passo`.
- [ ] Ação de remover é embutida discretamente no card da foto.
- [ ] `RoomChecklistBar` permanece visível no topo da área de captura.
- [ ] Rodapé exibe botão de concluir ambiente quando a cobertura for atendida.
- [ ] Testes em `CapturaScreen.test.tsx` passam integralmente.
- [ ] Gate check passa: `cd _frontend && npm run lint && npx tsc --noEmit && npm test`.

**Tests**: component  
**Gate**: build  
**Commit**: `feat(captura): streamline photo upload timeline and integrate room checklist`
