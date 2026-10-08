# Frontend v1 Conformance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o frontend real seguir o protótipo oficial `prototipo/v1/`
sem alterar os contratos funcionais do backend.

**Architecture:** A implementação preserva o App Router, os componentes de
feature e `vistoria-service.ts` como fronteira HTTP. A primeira camada
consolida tokens e acessibilidade; as telas são ajustadas em fatias e cada
fatia mantém testes e gate próprios. A validação final compara o produto real
com as 17 referências do protótipo em três larguras.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS global,
`lucide-react`, Vitest, Testing Library, ESLint e Playwright.

**Spec:** `.specs/features/frontend-v1-conformance/spec.md` e
`.specs/features/frontend-v1-conformance/design.md`.

## Global Constraints

- O único perfil ativo é `ROLE_CLIENTE`.
- Não alterar rotas, payloads, status HTTP, banco ou migrations.
- Preservar análise incremental, revisão human-in-the-loop, reabertura e PDF.
- Usar tokens do v1 de forma centralizada; não copiar cores tela a tela.
- Ícones funcionais não usam emoji.
- Controles acionáveis têm alvo mínimo de 44px e foco visível.
- Toda animação não essencial respeita `prefers-reduced-motion`.
- Validar primeiro testes focados e depois `npm run lint`, `npm test` e
  `npm run build`.
- Não fazer commit, push, merge ou deploy sem autorização explícita.

## Review Focus

- Tokens alterados no CSS global podem afetar todas as telas; o teste de
  fundações deve fixar os valores do v1 e a ausência da paleta descartada.
- Estados assíncronos não podem virar sucesso visual antes do status real;
  testes de análise devem preservar `PENDENTE`, `PROCESSANDO`, `CONCLUIDA` e
  `FALHOU`.
- A revisão precisa continuar vinculada à foto e ao índice do achado; testar a
  renderização de área marcada e a ação de decisão.
- Layout em viewport estreita não pode criar overflow; validar especialmente
  chat, imagens e barras inferiores.
- Redução de movimento não pode esconder conteúdo ou impedir ações; testar a
  regra CSS e manter as transições funcionais.

---

### Task 1: Fundação visual e acessibilidade

**Files:**
- Modify: `_frontend/src/app/globals.test.ts`
- Modify: `_frontend/src/app/globals.css`
- Modify: `_frontend/src/components/nav/TabBar.tsx` only if the shared target
  requires it
- Modify: `.specs/features/frontend-v1-conformance/tasks.md`

**Interfaces:**
- Consumes: tokens e critérios do v1 em `spec.md`/`design.md`.
- Produces: aliases visuais do v1, foco visível, alvos acionáveis mínimos e
  suporte a `prefers-reduced-motion`, sem mudar a API.

- [x] **Step 1: Atualizar o teste de fundações para os tokens oficiais do v1**

  O teste deve exigir `--ink: #14211F`, `--canvas: #F5F5F2`,
  `--primary: #0F766E`, `--lav: #ECE9FB`, além de rejeitar os tokens da Lente
  Operacional e `backdrop-filter`.

- [x] **Step 2: Rodar o teste focado e confirmar RED**

  Run: `cd _frontend && npm test -- --run src/app/globals.test.ts`

  Expected: falha porque os tokens atuais ainda usam `#121316` e `#f6f7f9` e
  ainda não possuem o token de lavanda do v1.

- [x] **Step 3: Implementar os aliases e as fundações no CSS**

  Atualizar `:root` com os tokens do v1 e aliases semânticos existentes,
  garantir `min-width: 44px; min-height: 44px` nos controles compactos de
  navegação/retorno/chip, e adicionar uma regra `prefers-reduced-motion` que
  reduza animações e transições sem remover estados ou conteúdo.

- [x] **Step 4: Rodar o teste focado e confirmar GREEN**

  Run: `cd _frontend && npm test -- --run src/app/globals.test.ts`

  Expected: todos os testes de fundação passam.

- [x] **Step 5: Rodar o gate do frontend**

  Run: `cd _frontend && npm run lint && npm test -- --run && npm run build`

  Expected: lint, testes e build passam sem mudança de contrato.

### Task 2: Iconografia e navegação compartilhadas

**Files:**
- Modify: `_frontend/src/components/nav/TabBar.tsx`
- Modify: `_frontend/src/features/vistoria/AmbientesScreen.tsx`
- Modify: `_frontend/src/features/vistoria/GerandoScreen.tsx`
- Modify: `_frontend/src/features/vistoria/VerificacaoScreen.tsx`
- Modify: `_frontend/src/features/vistoria/RelatorioScreen.tsx`
- Test: testes dos componentes afetados ou novos testes focados ao lado deles

**Interfaces:**
- Consumes: tokens e fundações da Task 1.
- Produces: estados com ícones Lucide nomeados/rotulados, mantendo os mesmos
  textos, ações e respostas da API.

- [x] **Step 1: Escrever testes que rejeitam emoji como ícone funcional e
  preservam nome acessível**
- [x] **Step 2: Rodar os testes focados e confirmar RED**
- [x] **Step 3: Substituir emojis e glifos de estado por `lucide-react` com
  `aria-hidden` quando acompanhados de texto e `aria-label` quando forem a
  única representação**
- [x] **Step 4: Rodar testes focados e o conjunto do frontend**

### Task 3: Acesso, onboarding, início e cadastro

**Files:**
- Modify: `_frontend/src/features/auth/AuthForm.tsx`
- Modify: `_frontend/src/features/onboarding/OnboardingScreen.tsx`
- Modify: `_frontend/src/features/home/HomeScreen.tsx`
- Modify: `_frontend/src/features/vistoria/ImovelNovoScreen.tsx`
- Test: testes existentes e novos testes de estados vazio/com vistoria/erro

**Interfaces:**
- Consumes: `auth-service.ts`, `listarMinhasVistorias` e `criarVistoria` sem
  alteração de assinatura.
- Produces: hierarquia, copy, foco e estados correspondentes às telas 01–07.

- [x] **Step 1: Escrever testes dos estados e CTAs que o v1 exige**
- [x] **Step 2: Rodar testes focados e confirmar RED**
- [x] **Step 3: Ajustar telas sem introduzir campos que o backend não suporta**
- [x] **Step 4: Rodar testes focados, lint e build**

### Task 4: Roteiro, ambientes, captura e análise

**Files:**
- Modify: `_frontend/src/features/vistoria/PlanoScreen.tsx`
- Modify: `_frontend/src/features/vistoria/AmbientesScreen.tsx`
- Modify: `_frontend/src/features/vistoria/CapturaScreen.tsx`
- Modify: `_frontend/src/features/vistoria/GerandoScreen.tsx`
- Test: testes de captura, geração e serviços já existentes; novos testes de
  estados de upload/análise quando necessário

**Interfaces:**
- Consumes: `VistoriaResponse`, status por imagem e serviços atuais.
- Produces: telas 08–13 com progresso real, recuperação de falha, galeria e
  câmera equivalentes, sem fabricar percentual.

- [x] **Step 1: Escrever testes dos estados de captura e análise**
- [x] **Step 2: Rodar testes focados e confirmar RED**
- [x] **Step 3: Implementar ajustes de layout, copy, feedback e recuperação**
- [x] **Step 4: Rodar testes focados e gates do frontend**

### Task 5: Checklist, verificação e relatório

**Files:**
- Modify: `_frontend/src/features/vistoria/ChecklistScreen.tsx`
- Modify: `_frontend/src/features/vistoria/VerificacaoScreen.tsx`
- Modify: `_frontend/src/features/vistoria/RelatorioScreen.tsx`
- Test: testes focados de revisão, área marcada, formalização e PDF

**Interfaces:**
- Consumes: `analiseIa`, `manifestacoes`, `revisarAchado`, `concluirRelatorio`
  e `baixarRelatorioPdf` existentes.
- Produces: telas 14–17 com o rastro evidência → achado → contexto → relatório.

- [x] **Step 1: Escrever testes do vínculo foto/achado/contexto e dos estados
  de conclusão**
- [x] **Step 2: Rodar testes focados e confirmar RED**
- [x] **Step 3: Ajustar a experiência mantendo decisões e payloads atuais**
- [x] **Step 4: Rodar testes focados e gates do frontend**

### Task 6: QA visual independente e fechamento

**Files:**
- Create: `_frontend/design-qa-v1.md`
- Modify: `.specs/features/frontend-v1-conformance/tasks.md`
- Modify: `.specs/STATE.md` only with evidence final e decisão de handoff

- [ ] Subir o frontend e validar as telas equivalentes em 390, 768 e 1440px.
- [ ] Registrar overflow, colisões, cores computadas e diferenças por
      severidade P1/P2/P3.
- [ ] Corrigir P1/P2 em ciclo RED → GREEN e repetir os gates.
- [ ] Fazer revisão independente, confirmar a matriz das 17 telas e registrar
      limitações reais.
