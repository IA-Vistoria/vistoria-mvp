# Execução da fase 6 — navegador

## T32 — stack e harness isolados

**Resultado:** passou no checkout `/Users/teste/.codex/worktrees/fase6-e2e/vistoria-mvp`.

Critérios comprovados:

- `docker-compose.e2e.yml:1-26` cria backend, frontend e nginx em projeto próprio, com volume de uploads descartável e `APP_IA_PROVIDER=mock`; as rotas próprias continuam reais, sem interceptação.
- `_frontend/playwright.config.ts:3-23` fixa Playwright 1.55.0 via `package-lock.json`, Chromium, worker único, traces/screenshots/vídeo em falha e projetos desktop/mobile.
- `scripts/e2e-stack.sh:10-31` limita `up/down/logs` ao `COMPOSE_PROJECT_NAME` da execução.
- `_frontend/e2e/smoke.spec.ts:4-23` cobre API por nginx, frontend compilado e erro de login real; `_frontend/e2e/mobile.spec.ts:3-11` cobre viewport móvel. Resultado: 6/6 aprovados, 0 falhas, 0 skips.

Comandos:

```text
npm test                              # 9 arquivos, 56 aprovados
npm run build                         # aprovado
COMPOSE_PROJECT_NAME=vistoria-e2e-fase6 ./scripts/e2e-stack.sh up
E2E_BASE_URL=http://127.0.0.1:8180 npx playwright test  # 6 aprovados
COMPOSE_PROJECT_NAME=vistoria-e2e-fase6 ./scripts/e2e-stack.sh down
```

O primeiro teste móvel falhou por uma asserção inadequada (`body{overflow-x:hidden}`); a reprodução foi corrigida para verificar `scrollWidth <= innerWidth`, e a execução posterior ficou verde. O artefato de falha foi local e não contém credenciais.

## T33 — acesso e sessão

`_frontend/e2e/auth.spec.ts` executou cadastro, login, erro de credencial, Google controlado, rota protegida sem sessão, reload e isolamento de duas contas. Resultado: 14/14 aprovados (7 cenários em Chromium e mobile-Chromium), 0 skips. O logout não possui ação visível na tela de login; ficou classificado no inventário para decisão/ajuste posterior.

## T34 — imóvel e captura

`_frontend/e2e/captura.spec.ts` usou API própria real para criar vistoria com três ambientes, upload de fixture, recuperação dos bytes, MIME inválido e navegação/reload da tela de ambientes. Resultado final: 1/1 aprovado no Chromium após stack limpa; o projeto também está configurado para mobile. Câmera física não é simulada e permanece UAT.

## T35 — análise, revisão e relatório

**Pendente:** não foi marcado como concluído. A base atual ainda precisa de uma jornada E2E completa que aguarde análise mock, percorra concordar/contestar/contexto, reabertura, formalização e valide bytes do PDF; não há evidência suficiente para afirmar QA-11–QA-13.

## T36 — inventário

`inventario.md` classifica as 14 rotas atuais, ações visíveis, estados, acessibilidade estrutural e as promessas de perfil, recuperação e envio à construtora. A entrega externa não foi inventada: a ação atual persiste formalização e exibe mensagem local.
