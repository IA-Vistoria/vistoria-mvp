# Frontend support surfaces implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Harmonizar as rotas secundárias reais do frontend com o design V1,
preservando os contratos existentes e as promessas honestas do produto.

**Architecture:** O App Router e os serviços atuais permanecem. A mudança se
concentra nas telas, classes CSS e testes de componente; não há mudança de API.

**Validation:** Testes focados primeiro; depois `npm run lint`, `npm test
-- --run`, `npm run build` e o teste Playwright de viewports exatos.

## Tasks

### Task 1 — Perfil e relatórios

- Criar testes de comportamento para logout, estado vazio, erro e abertura de
  relatório.
- Substituir estilos inline por classes V1, com ícones semânticos e controles
  acessíveis.
- Preservar os itens informativos como indisponíveis.

### Task 2 — Recuperação, reset e câmera

- Criar testes de estrutura visual e alvos de toque sem alterar os testes de
  contrato já existentes.
- Aplicar `BrandMark`, shell claro, campos arredondados, alertas e ações V1.
- Garantir `aria-labelledby`, fechamento seguro e ações de 44px no diálogo.

### Task 3 — Gates e evidências

- Rodar focados em RED/GREEN quando houver comportamento novo.
- Atualizar os artefatos de spec e QA com resultado real.
- Rodar lint, suíte Vitest, build e Playwright responsivo.
