# T59: alerta do produto distinto do anunciador do Next

PASS local:62E2E (54comum+2falhaIA+6Google),0falhas/0flaky/0skips;frontend63 em cada base, lint/typegen/tsc/build aprovados. Novo verificador e CI do HEAD permanecem obrigatórios antes do merge.

## Hipótese e escopo

CI4 falhou porque getByRole(alert) inclui .form-alert e o anunciador acessível padrão do Next. A resposta de credencial é401, não erro de negócio ou transporte. Corrigir somente os seletores em auth/smoke/relatorio E2E e esta rastreabilidade; manter visibilidade, URL/estado e acrescentar igualdade do texto do login. Não mudar a aplicação, announcer, dependências, retries ou disponibilidade dos testes.

## RED reproduzido em CI e fonte conferida

HEAD92d533b; https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/37764694670. Backend625/624+1skip, frontend63 em cada base,infra33 e17ITOracle aprovados. Browsercommon:52aprovados/1falha/1flaky; falha mobile credencial inválida e smoke com strictmode:div.form-alert Credenciais inválidas e div#__next-route-announcer__[role=alert]. Falha permaneceu nos retries; as duas suítes externas seguintes não rodaram.

Log `/tmp/vistoria-ci4-failed.log`. Artifactquality-f281d87e690473c8d5231fae2160205718dc81f5 baixado em `/tmp/vistoria-ci4-artifacts`; error-context do caso mobile/retry2 mostra alerta de credenciais e segundo alerta vazio. stack-common registrou8 respostas200/8respostas401 para login e nenhuma403/500. API própria não foi interceptada. Fontes locais Next docs accessibility/playwright e client/components/app-router-announcer.js confirmam recurso padrão com rolealert. AuthForm.tsx:152 usa .form-alert. Caso existente de sessão expirada e recuperação já seleciona essa classe.

## GREEN

Seletores .form-alert[role=alert] identificam o alerta do produto. Visibilidade permanece e login exige exatamente Credenciais inválidas. O cenário de falha da formalização mantém URL na verificação e estado EM_RASCUNHO.

- `bash scripts/check-browser.sh`:exit0,54+2+6aprovados/0flaky; `/tmp/vistoria-t59-browser.log`. Inclui três casos afetados em desktop/mobile, seis execuções, sem aumentar retries.
- `_frontend`:npm run lint;next typegen;tsc --noEmit;Vitest63 em base absoluta e63/api;npm run build:todos exit0. Build em `/tmp/vistoria-t59-frontend-build.log`; saídas de lint/typegen/tsc/Vitest conferidas pelo runner.
- Mudança test-only:5linhas acrescentadas/3substituídas nos três arquivos; aplicação e dependências intactas. Sem skip/remover assertion.

## Adequação

| Critério/AC | arquivo:linha e assertion | Resultado | Coberto |
| --- | --- | --- | --- |
| Login inválido mantém URL e erro visível | `_frontend/e2e/auth.spec.ts:50` toHaveURL(login);:51 toBeVisible;:52 toHaveText(Credenciais inválidas) | Rota de login e mensagem exata | Sim |
| Erro real do smoke | `_frontend/e2e/smoke.spec.ts:20` toBeVisible;:21 toHaveText(Credenciais inválidas) | Alerta próprio visível e texto exato | Sim |
| Formalização falha sem sucesso falso | `_frontend/e2e/relatorio.spec.ts:240` toBeVisible;:241 URLverificação;:242 estadoEM_RASCUNHO | Aviso visível, sem concluir/avançar | Sim |
| Gate e integridade | `/tmp/vistoria-t59-browser.log`54+2+6PASS; diffsemretry/skip |62execuçõessemflaky | Sim |

| Assertions | Requisito | Manter |
| --- | --- | --- |
| auth:50–52/smoke:20–21 | QA-05/QA-15/T59 | Sim |
| relatorio:240–242 | QA-13/QA-15/T59 | Sim |
| CIRED→GREEN e gates | QA-03/QA-17/T59 | Sim |

Adequação: resultado visível do produto, não mocks/chamada de framework. Igualdade do texto fortalece o contrato. Convenção E2E existente/AGENTSfrontend seguida. O próximo CI pode ainda revelar outros erros; aprovação local não é release automática.
