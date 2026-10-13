# Plano de implementação — captura guiada e fluida

**Spec:** `.specs/features/captura-guiada-fluida/spec.md`
**Design:** `.specs/features/captura-guiada-fluida/design.md`

## Restrições globais

- Nunca reescrever migration aplicada; criar V19 comum e V20 por fornecedor.
- Backend sempre com `env -u JWT_SECRET ./mvnw`; testes não usam providers reais.
- Sem nova biblioteca de componentes; textos de chat obedecem AD-014.
- `META_VISAO_GERAL = 4`; toque mínimo 44px e reduced motion.
- Commits locais atômicos, sem push, PR ou deploy.

## Task 1 — Área rolável de captura

RED: acrescentar teste E2E móvel que mede a área de chat, rodapé e ausência de
overflow horizontal. GREEN: ajustar CSS de `capture-screen`, `chat-region` e
rodapé para a tela manter a câmera acessível. Verificar Vitest/E2E direcionado.

## Task 2 — Persistir o alvo da foto

RED: testes de domínio/serviço/web para upload com alvo válido, alvo fora do
catálogo (422), resposta com o alvo e contexto da IA. GREEN: V19,
`ImagemVistoria`, comando, controller, serviço, DTO e contexto do provider.

## Task 3 — Persistir itens dispensados

RED: `DispensaElementoIntegrationTest` para lista válida, remoção com lista
vazia, catálogo inválido (422), dono/ambiente inexistentes (404) e vistoria
submetida (409); teste de `ImagemAnaliseService` para `faltaFotografar`.
GREEN: V20 H2/Oracle, `@ElementCollection`, PUT e serialização segura.

## Task 4 — Centralizar o roteiro puro e o contrato frontend

RED: `roteiro-captura.test.ts` cobre os quatro estados, precedência, remoção,
meta/skip, dicas e textos; `vistoria-service.test.ts` cobre URL/query/body.
GREEN: módulo puro, novos campos de tipos e clientes HTTP. Remover o cálculo
duplicado de pendências em `room-checklist.ts`.

## Task 5 — Mostrar estados e dicas no checklist

RED: `RoomChecklistBar.test.tsx` para coberto, dispensado, em análise, pendente,
dica e ação de dispensa. GREEN: props derivadas do roteiro, rótulos e estilo
acessível com alvo de toque adequado.

## Task 6 — Integrar roteiro à captura

RED: `CapturaScreen.test.tsx` para quatro visões, salto após visão suficiente,
alvo em upload unitário, omissão em lote e cobertura que volta após remover.
GREEN: consumir exclusivamente `roteiro-captura`, disparar dispensa, persistir
salto local e integrar o novo contrato de upload.

## Task 7 — Respostas controladas pela etapa

RED: `photo-reply.test.ts` para marcar item/próximo, recaptura do alvo e visão
geral. GREEN: contexto de roteiro na resposta, sem usar prosa do provider.

## Task 8 — Compactar ações e anúncios

RED: testes de tela para indicador de análise, região viva da última fala e
“Mais ações”. GREEN: um botão direto por foto, ações secundárias no menu e
anúncio acessível restrito ao último texto.

## Task 9 — Gate e evidências

Rodar o gate canônico; preencher `validation.md`, atualizar `STATE.md` e só
então revisar diff/commits. Falhas ou limitações permanecem registradas.
