# Spec: frontend real do Vistoria (mobile-first, seguindo o protótipo)

> Quando esta spec estiver finalizada (todos os itens marcados), ela deve
> virar um documento em `../../architecture/`, descrevendo como o frontend
> real funciona — igual já aconteceu com `terraform.md`,
> `ambiente-dev.md` e `protecao-de-custo.md`.

## Objetivo

Construir o frontend que o produto realmente vai usar, seguindo **à risca**
o protótipo navegável em `../../../prototipo/VistorIA-prototipo-navegavel.html`
— não o layout atual herdado de `app-poc/frontend` (dashboard de desktop,
lista de itens, papel de engenheiro). O protótipo é usuário único,
mobile-first, fluxo guiado uma etapa por vez, terminando num relatório em
PDF.

**Pré-requisito concluído**: extração do monorepo feita — ver
[estrutura-do-monorepo.md](../../architecture/estrutura-do-monorepo.md). Este
trabalho é feito em `_frontend/` (já contém o código extraído de
`app-poc/frontend/`, com `npm ci`/`lint`/`test`/`build` validados).

**Decisão de visual (confirmada com o usuário)**: segue o visual do
`prototipo/` original (claro). A direção "Lente Operacional" (escura,
proposta depois pelo Vini em `../vini/interface-lente-operacional/`) **não
é usada** — ignorar essa referência de visual, mesmo que o fluxo/estrutura
descrito lá ainda sirva de leitura complementar.

## O que já existe e pode ser reaproveitado (de `_frontend/`, ex-`app-poc/frontend`)

- Setup de projeto Next.js/TypeScript, lint, Dockerfile.
- Cliente HTTP / tratamento de erro de API (`lib/api.ts`).
- Componentes de UI genéricos (`components/ui/`) — avaliar caso a caso se
  servem pro novo visual ou se é melhor recriar com shadcn/ui.

## O que não deve ser reaproveitado

- `(dashboard)/engineer/**` e `features/inspections/engineer/**` — fluxo
  legado, não faz parte da jornada principal do MVP.
- O layout de dashboard com sidebar e lista de itens em
  `inspection-workflow.tsx` — o protótipo é um wizard de uma etapa por vez,
  não uma lista.
- `new-inspection-form.tsx` (formulário de duas colunas estilo desktop) —
  não é mobile-first.

## Skills instaladas relevantes pra esse trabalho

`frontend-design`, `vercel-react-best-practices`, `shadcn`,
`design-mobile-apps` (ver `npx skills list` na raiz do monorepo).

## TODO

- [ ] Remover as rotas e componentes de engenheiro listados acima
- [ ] Tela de onboarding (explica o que vai acontecer antes de pedir a
      primeira foto, como no protótipo)
- [ ] Tela de identificação do imóvel (endereço, tipo de imóvel)
- [ ] Fluxo de captura guiada: uma foto por vez, com o "assistente"
      comentando o achado logo depois do envio (chamada à API por foto, não
      em lote como hoje)
- [ ] Tela de checklist/relatório final: itens com severidade e resumo
      geral, igual ao protótipo
- [ ] Configurar PWA: `manifest.json`, ícone, service worker (cache de
      assets estáticos, "Adicionar à tela inicial")
- [ ] Captura de foto via câmera do navegador (`<input capture="environment">`
      e/ou `getUserMedia`, com alternativa de galeria)
- [ ] Fila local (IndexedDB) pra reenviar fotos tiradas sem sinal
- [ ] Botão de gerar/baixar o relatório em PDF (confirmar com
      [backend-mvp.md](backend-mvp.md) se o PDF é gerado no servidor ou
      só "imprimir pelo navegador" é suficiente pro MVP)
- [ ] Validar contraste, alvos de toque (mínimo 44px) e leitura em
      390/768/1440px (WCAG 2.2 AA) — seguindo o visual do `prototipo/`, não
      a direção "Lente Operacional"
- [ ] Rodar localmente contra `_backend/` e validar o fluxo ponta a ponta
- [ ] Mover este documento para `../../architecture/` depois de tudo
      validado
