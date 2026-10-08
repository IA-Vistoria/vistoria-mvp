# T43: barreira de release e runbook

**PASS local da barreira de infraestrutura: 33/33 testes, zero falhas e zero
skips.** Isso não encerra o gate integrado do produto nem atesta CI ou
produção. Os gates completos do orchestrador estão em andamento; GitHub
Actions, publicação e smoke real permanecem pendentes.

Registro de 2026-10-08, macOS, branch `codex/corrige-cors-producao`, HEAD
base `ccd5203d7e892dae1a4905d3f80f41f718fb11b3` com mudanças locais ainda
sem commit. Os testes de T43 usam repositórios temporários, servidor HTTP
local, dublês de comandos e renderização real do Docker Compose. A suíte
de infraestrutura também inclui stacks Docker descartáveis de durabilidade.
Não houve chamada real a Google, wallet de produção, OCI, SMTP ou VM.

## Mudança e comportamento esperado

`quality.yml` exige os gates de `check-quality.sh`, Oracle Free via
`./mvnw -Poracle-it verify` e a jornada Playwright via `check-browser.sh`.
O harness de navegador usa três configurações sequenciais na mesma stack
descartável, com projeto por run, cleanup e blobs/traces separados.

`deploy.yml` só aceita a conclusão bem-sucedida da qualidade de `push` na
`main` do próprio repositório. O checkout usa `workflow_run.head_sha`,
com credenciais não persistidas. `checkout-release.sh` confere o SHA e
transfere o objeto Git local para a VM, sem buscar a ponta mutável da
`main`. O override preserva wallet `ro` e uploads e declara a revisão nos
três containers. O readiness confere estados, revisões, `/api/config` e
`/login` pelo proxy, registrando receipt JSON e resumo do Actions.

## Comandos e resultados locais executados

Executados na raiz do repositório, exceto a coleta Playwright:

```bash
python3 -m unittest discover -s _infra/tests -p 'test_release_pipeline.py'
python3 -m unittest discover -s _infra/tests -p 'test_deployment_readiness.py'
python3 -m unittest discover -s _infra/tests -p 'test_browser_pipeline.py'
python3 -m unittest discover -s _infra/tests -p 'test_*.py'
bash -n scripts/check-browser.sh _infra/scripts/checkout-release.sh
git diff --check
git check-ignore quality-results/gate.log quality-results/browser-common/report.zip
python3 /tmp/vistoria-tlc-spec-driven/scripts/validate_tasks.py conformidade-aplicacao
```

Os testes focados terminaram com 8, 5 e 4 testes aprovados, respectivamente.
A última execução completa observada terminou com exit 0, **33 testes em
12,826 segundos**, zero falhas/skips. As contagens por classe, conferidas
novamente na fonte atual, são:

| Classe | Aprovados | Falhas | Skips |
| --- | ---: | ---: | ---: |
| `ReleaseWorkflowTest` | 5 | 0 | 0 |
| `CheckoutApprovedShaTest` | 3 | 0 | 0 |
| `DeploymentReadinessTest` | 5 | 0 | 0 |
| `BrowserPipelineTest` | 4 | 0 | 0 |
| `QualityPipelineTest` | 5 | 0 | 0 |
| `DeployEnvTest` | 7 | 0 | 0 |
| `UploadDurabilityTest` | 4 | 0 | 0 |
| **Total** | **33** | **0** | **0** |

Há 17 testes novos de T43 e 16 preexistentes preservados. Os cenários
parametrizados de conclusão, SHA e HTTP não foram contados como métodos
adicionais. Sintaxe Bash, diff e ignore passaram; `validate_tasks.py`
retornou zero erros e zero avisos. A renderização Compose faz parte do
teste de release e confirmou SHA obrigatório e wallet somente para leitura.

Na rechecagem documental atual, em `_frontend/`,
`./node_modules/.bin/playwright test --list` retornou **62 testes em nove
arquivos**: 54 comuns, dois de falha IA e seis de Google. Essa é coleta de
testes, não execução. O resultado das 62 execuções completas pertence ao
gate integrado em andamento e não é declarado aprovado neste registro.

## Evidência por cenário e critério

Os RED abaixo são falhas deliberadas dos comandos ou sondas no ambiente
temporário. A suíte fica GREEN porque exige que essas falhas bloqueiem o
fluxo ou registrem `ready: false`; não foram mascaradas para produzir sucesso.

| Cenário / critério | Evidência `arquivo:linha` e assertion | Resultado esperado e observado |
| --- | --- | --- |
| QA-17: qualidade falha/cancelada, PR, branch ou fork rejeitados | `_infra/tests/test_release_pipeline.py:42`: `self.assertFalse(self.allowed(**changes))` | Condição de deploy falsa para os seis casos; push aprovado aceito em `:34` |
| QA-17: a `main` avançou durante o gate | `_infra/tests/test_release_pipeline.py:120`: `self.assertEqual(self.git('-C', str(self.target), 'rev-parse', 'HEAD'), self.sha)`; `:121`: `self.assertEqual((self.target / 'version.txt').read_text(), 'aprovado\n')`; `:122`: `self.assertEqual(self.git('-C', str(self.source), 'rev-parse', 'main'), self.new_sha)` | Destino passa do commit mais novo para o SHA aprovado; bytes aprovados, ponta da main ainda mais nova |
| QA-17: checkout diverge ou SHA é vazio/ref mutável | `_infra/tests/test_release_pipeline.py:126`: `self.assertNotEqual(result.returncode, 0)`; `:127`: `self.assertEqual(self.git('-C', str(self.target), 'rev-parse', 'HEAD'), self.new_sha)`; `:133`: `self.assertNotEqual(self.execute(sha).returncode, 0)` | Transferência bloqueada e destino preservado |
| QA-17: Oracle RED não é ocultado pelo `tee` | `_infra/tests/test_browser_pipeline.py:80`: `self.assertEqual(result.returncode, 25)` | Wrapper Maven temporário retorna 25; o shell real do step conserva exit 25 com `pipefail` |
| QA-17/18: browser RED limpa e bloqueia suítes posteriores | `_infra/tests/test_browser_pipeline.py:63`: `self.assertEqual(result.returncode, 27)`; `:65`: `self.assertEqual(sum(line.startswith('browser\|') for line in lines), 1)`; `:67`: `self.assertTrue(lines[-1].startswith('stack\|down\|vistoria-ci-test\|'))` | Exit 27 preservado; somente a primeira suíte inicia; cleanup do projeto próprio executado |
| T43: SHA obrigatório e mounts preservados no Compose efetivo | `_infra/tests/test_release_pipeline.py:81`: `self.assertEqual(rendered['services'][service]['labels']['org.opencontainers.image.revision'], 'a' * 40)`; `:86`: `self.assertTrue(wallet['read_only'])`; `:88`: `self.assertNotEqual(subprocess.run(command, env=env, capture_output=True).returncode, 0)` | Três revisões renderizadas; wallet `ro`; SHA vazio rejeitado |
| T43: readiness e receipt observáveis | `_infra/tests/test_deployment_readiness.py:75`: `self.assertEqual(receipt['sha'], SHA)`; `:76`: `self.assertTrue(receipt['ready'])`; `:79`: `self.assertEqual(receipt['services'][service], {'state': 'running', 'sha': SHA})`; `:80`: `self.assertEqual(receipt['http'], {'api': {'status': 200, 'valid': True}, 'frontend': {'status': 200, 'valid': True}})` | SHA, estados, HTTP e ready corretos; URL da qualidade e horário UTC verificados em `:77` e `:82` |
| T43: revisão errada, container caído ou HTTP 503 | `_infra/tests/test_deployment_readiness.py:88`, `:94`, `:102`: `self.assertFalse(self.receipt()['ready'])`; `:89`: `self.assertEqual(self.receipt()['services']['frontend']['sha'], 'b' * 40)`; `:95`: `self.assertEqual(self.receipt()['services']['backend']['state'], 'exited')` | Sonda falha com receipt falso e causa observável, inclusive API ou frontend indisponível |
| T43: HTTP 200 não substitui contrato e não publica resposta sensível | `_infra/tests/test_deployment_readiness.py:111`: `self.assertEqual(self.receipt()['http']['api'], {'status': 200, 'valid': False})`; `:113`: `self.assertNotIn('sentinela-nao-publicar', (self.root / 'deployment-status.json').read_text())` | Configuração inválida rejeitada; sentinela de teste ausente do receipt e da saída |

As assertions acima mapeiam a QA-17, QA-20 e aos critérios de readiness,
SHA e preservação de configuração de T43. Configuração Oracle/browser e
isolamento do harness apoiam QA-14/15/18, mas não substituem executar suas
suítes do produto. Os testes de T43 foram revisados quanto à suficiência,
estado/valor observado e ausência de escopo especulativo. Nenhum teste
preexistente foi removido, ignorado ou enfraquecido.

## Limitações e autorização real

O README atual declara domínio HTTPS via Cloudflare (`README.md:24`).
Essa declaração não foi verificada por rede nesta etapa. O TLS no trecho
Cloudflare → origem, certificado, modo de operação e redirecionamentos
continuam desconhecidos. O runbook distingue o histórico sem HTTPS do
smoke atual e exige verificar a cadeia de proxy antes do aceite real.

SMTP permanece desativado por default em
`_backend/src/main/resources/application.properties:62`, com
`app.password-recovery.smtp.enabled=${PASSWORD_RECOVERY_SMTP_ENABLED:false}`.
O runbook registra o smoke SMTP e configuração explícita em
`docs/architecture/deploy-na-vm.md:432`. Caixa local não prova entrega de
email real; os CIDRs dos proxies e duas origens reais precisam ser conferidos
antes de ativar o provider, conforme `docs/architecture/deploy-na-vm.md:436`.

| Camada | Estado no fechamento deste relatório |
| --- | --- |
| Barreira local de infraestrutura | 33/33 aprovados na execução registrada |
| Gate integrado backend/Oracle/frontend/E2E | Em andamento pelo orchestrador; sem aprovação final neste recorte |
| GitHub Actions do SHA final | Pendente; nenhuma execução remota foi observada |
| Commit/publicação/release | Pendente de fechamento do gate e da ação autorizada do orchestrador |
| Readiness/SHA na VM | Pendente; somente sondas e fixtures locais foram exercitadas |
| Oracle wallet, Google e inferência OCI externos | Não atestados para esta release; exigem smoke autorizado |
| SMTP externo e celular físico/câmera | Não atestados; exigem configuração e smoke autorizado |

Não houve deploy, acesso à VM, push, commit ou leitura de segredo nesta
etapa de documentação. Não existe rollback automático no fluxo atual.
Readiness prova startup e HTTP, não login real, inferência, entrega SMTP,
TLS de origem ou persistência de fotos de clientes. Os próximos passos são
concluir o gate integrado, revisar o SHA final, observar o CI e executar
somente os smokes reais autorizados, registrando as pendências restantes.

## Integração do root antes do merge

Quality3 e Oracle2 concluídos no principal: backend624/623pass/1skip,
frontend63 em cada base, lint/tipos/build, infra33; Oracle16IT, exit0.
Browser4 foi bloqueado corretamente em53/54 por409 de revisão; suites
seguintes não executadas, cleanup próprio preservado. Há correção específica
em andamento; o gate remoto e readiness reais ainda não foram observados.
O usuário autorizou mergemain e deployautomático emAD008. V15 invalida
links de recuperação pendentes legados: solicitar novo link após upgrade.
