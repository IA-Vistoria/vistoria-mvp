# Tasks — deploy Gemini web

## Execution Plan

```text
T1 -> T2 -> T5 -> T6 -> T7 -> T3 -> T4
```

## Task Breakdown

### T1: Ponte privada de configuração Gemini

**What**: encaminhar secret/vars ao atualizador e validar antes de gravar.
**Where**: `_infra/scripts/update-deploy-env.py`
**Depends on**: none
**Reuses**: escrita atômica e quoting existentes, deploy.yml, testes SMTP.
**Requirement**: AC-1, AC-2, AC-3, AC-4, AC-5
**Tests**: test_gemini_deploy.py e regressões env/SMTP
**Gate**: python3 -m unittest _infra.tests.test_gemini_deploy _infra.tests.test_deploy_env _infra.tests.test_smtp_deploy
**Commit**: ci(gemini): deliver private configuration to production
- [x] RED → GREEN, adequação e gate. RED: 8 testes, 11 falhas esperadas;
  GREEN: 32 testes de configuração Gemini/banco/SMTP aprovados (2026-10-12).

### T2: Readiness do provider selecionado

**What**: impedir recibo pronto com IA errada ou chave ausente.
**Where**: `_infra/scripts/check-deployment.py`
**Depends on**: T1
**Reuses**: check existente e fixture Docker/HTTP de readiness.
**Requirement**: AC-6, AC-7
**Tests**: test_deployment_readiness.py
**Gate**: python3 -m unittest _infra.tests.test_deployment_readiness
**Commit**: fix(deploy): require the expected AI provider at readiness
- [x] RED → GREEN, adequação e gate. RED: 11 testes, 4 falhas/1 erro por
  contrato novo ausente; GREEN: 11 aprovados. Fixture executa o shell real do probe.

### T3: Gate integrado e validação local

**What**: validar código, specs e sensor sem fotos reais.
**Where**: `.specs/features/deploy-gemini-web/validation.md`
**Depends on**: T7
**Reuses**: scripts/check-quality.sh, avaliador offline e validadores TLC.
**Requirement**: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-9
**Tests**: suites backend/frontend/infra e sensor em cópias temporárias
**Gate**: env -u JWT_SECRET bash scripts/check-quality.sh
**Commit**: docs(deploy): record Gemini release checks
- [x] Gate após T7 exit 0: 866 backend aprovados/1 skip, 307 frontend por base, 78 infra;
  avaliador adicional 4/4, sensor 2/2 eliminado e controles 2/2. Revisão do autor.
  Lint/tipos/build e 90 E2E do arquivo afetado passaram. CI integrado do HEAD também
  aprovado; Oracle/jornada remotos e publicação continuam obrigatórios em T4.

### T5: Corrigir corrida da reanálise encontrada no gate

**What**: invalidar consulta anterior antes do retry sem mudar assertions/texto/layout.
**Where**: `_frontend/src/features/vistoria/CapturaScreen.tsx`
**Depends on**: T2
**Reuses**: refs/estado funcional e testes de captura existentes.
**Requirement**: AC-9
**Tests**: CapturaScreen.test.tsx, caso determinístico com respostas fora de ordem
**Gate**: cd _frontend && npx vitest run src/features/vistoria/CapturaScreen.test.tsx
**Commit**: fix(capture): ignore stale analysis replies after retry
- [x] RED → GREEN e gate. Falha inicial: gate 305/306, mesmo teste isolado falha.
  Reprodução determinística também falhou; ambos passaram após invalidação por
  revisão. Gate completo do componente: 37/37 aprovados em 2026-10-12.

### T6: Corrigir precondição da fixture sequencial encontrada no CI

**What**: esperar GET inicial da fixture antes do POST, mantendo resultado exato,
  botão ausente, contador de GETs e teste adversarial separado de respostas antigas.
**Where**: `_frontend/src/features/vistoria/CapturaScreen.test.tsx`
**Depends on**: T5
**Reuses**: waitFor por condição e mocks existentes; sem timeout aumentado.
**Requirement**: AC-9
**Tests**: cenário sequencial existente e caso concorrente T5
**Gate**: cd _frontend && npx vitest run src/features/vistoria/CapturaScreen.test.tsx
**Commit**: test(capture): make retry fixture precondition explicit
- [x] RED reproduzido com diagnóstico: 0 GETs antes do retry, 1 total.
  GREEN: 37/37 casos de captura aprovados; asserções de resultado/botão mantidas,
  contador exato de GETs acrescentado e caso concorrente T5 preservado.

### T7: Completar qualidade da fixture de orientação contextual E2E

**What**: informar SUFICIENTE na análise por foto e agregada do cenário guiado,
  mantendo texto esperado, layout e assertions originais.
**Where**: `_frontend/e2e/v1-authenticated-layout.spec.ts`
**Depends on**: T6
**Reuses**: cenário Playwright existente, frontend compilado e mocks HTTP locais.
**Requirement**: AC-8; ia-gemini-e-coerencia AC-5/AC-11
**Tests**: seis variações desktop/mobile de captura e arquivo E2E completo
**Gate**: cd _frontend && E2E_BASE_URL=http://127.0.0.1:3181 npx playwright test e2e/v1-authenticated-layout.spec.ts --reporter=list --retries=0
**Commit**: test(capture): align guided browser fixture with evidence quality
- [x] RED → GREEN e gate. RED local: mensagem ausente, análise concluída,
  resposta neutra e próximo passo genérico, reproduzindo as seis falhas do CI.
  GREEN: 6/6 variações e 90/90 casos do arquivo E2E, sem retries; lint/tipos aprovados.

### T4: Publicação e confirmação externa

**What**: configurar secret/vars, PR/CI/merge/mainCI/deploy e smoke HTTPS.
**Where**: `.specs/features/deploy-gemini-web/publication.md`
**Depends on**: T3
**Reuses**: GitHub CLI/connector, runner e workflow existentes.
**Requirement**: AC-8
**Tests**: checks GitHub e smoke público sem conta/fotos reais
**Gate**: CI PR e main aprovados, deploy mesmo SHA/provider, HTTPS login/config
**Commit**: docs(deploy): record production activation evidence
- [x] Publicação comprovada: PR CI38334756441 e main CI38336297493 aprovados;
  merge/deploy `aed2868`, deploy38337615779 success/provider gemini e 4/4 smokes
  HTTPS pós-deploy aprovados. Evidência posterior não altera código implantado.

## Test Coverage Matrix

Diretrizes: AGENTS.md, scripts/check-quality.sh; fixtures e unittest existentes em
test_deploy_env.py, test_smtp_deploy.py e test_deployment_readiness.py.

| Camada | Tipo | Cobertura | Local | Comando |
|---|---|---|---|---|
| Env/workflow | integração offline | AC-1–5, erros e rollback | _infra/tests/test_gemini_deploy.py | unittest direcionado |
| Readiness | unidade HTTP/CLI | AC-6–7 e legado | _infra/tests/test_deployment_readiness.py | unittest direcionado |
| Release | evidência real | AC-8, sem inferência visual | publication.md | GitHub + HTTPS |
| Captura | componente | AC-9, resposta fora de ordem | CapturaScreen.test.tsx | Vitest direcionado |

## Gate Check Commands

Direcionados nas tarefas. Integrado canônico na raiz; Node offline adicional:
`node --test scripts/evaluate-vision.test.mjs`. CI ainda acrescenta Oracle isolado
e Playwright. Nenhum teste de unidade chama Google ou OCI.

## Diagram Definition Cross-Check

T1 sem dependências; T2 depende T1; T5 depende T2; T6 depende T5; T7 depende T6; T3 depende T7; T4 depende T3. Fluxo linear,
sem subagentes ou worktrees. Aprovações rotineiras locais dispensadas pelo AGENTS.

## Test Co-Location

T1/T2 incluem testes na mesma entrega lógica do respectivo script; T3/T4 registram
evidência, não introduzem comportamento de produto.
