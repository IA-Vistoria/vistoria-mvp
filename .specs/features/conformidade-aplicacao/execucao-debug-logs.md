# T61: diagnóstico após a release

PR11 foi mergeada em9e27aed4ff18a0bc6c50c60c28cf83df61d2f4d2 às11:23:36UTC de2026-10-08. CI da PR37768230180 e da main37769744159 passaram:625backend/624aprovados+1skip histórico;17OracleIT;63frontend por base;33infra;62browser/0flaky. Deploy37771227570 confirmou readiness dos três serviços no mesmoSHA às11:39:28UTC. Esses resultados pertencem à release, não à correção diagnóstica posterior.

HTTPS público foi conferido com certificado validado e endereçosCloudflare confirmados por1.1.1.1/8.8.8.8: login200HTML,config200JSON,preflightGoogle200/origem exata,DTOvazio422ProblemDetail,consulta anônima401ProblemDetail. Resolver local ainda retornava endereços antigos e falhouTLS; a resolução usada foi registrada em `/tmp/vistoria-release-smoke.json`. Google real não foi atestado; humano recebeu pedido de nova tentativa. Demo segue ativo; sem chamada realSMTP/OCI.

## Falha e mudança mínima

Debug37771788856 falhou antes de ler logs: override requerDEPLOY_SHA, variável temporária do job de deploy ausente no job manual. Evidência `/tmp/vistoria-postdeploy-debug-failed.log`: `required variable DEPLOY_SHA is missing a value`. Não houve falha de aplicação observada nesse diagnóstico.

O leitor passa a usar explicitamente `docker-compose.yml`, mesma base/projeto/serviços da VM, sem carregar o override de labels e mounts necessário ao deploy. Comandos continuam apenas `logs`; não alteram containers, dados, labels ou ambiente da VM. Limite e leitura de backend/nginx preservados. Gate/checkout/deploy permanecem intactos.

## TDD e gate local do autor

- Fixture Docker real isolada: dois serviços com logs conhecidos, sem rede/ports, override igual ao de produção,DEPLOY_SHA ausente. Cleanup limita-se ao projeto aleatório da fixture.
- Compose local consegue ignorar labels ao ler logs; validar também o modelo efetivo do comando reproduz a interpolação exigida pela versão da VM. Primeiro ensaio só de logs não reproduziu o defeito; não é registrado comoRED.
- RED válido `/tmp/vistoria-debug-logs-red.log`:2falhas de assertion por composição inválida/mensagemDEPLOY_SHA. GREEN `/tmp/vistoria-debug-logs-green.log`:2aprovados,ambosserviços/tail=1.
- `python3 -m unittest discover -s _infra/tests -v`:35aprovados,0falhas/0erros,25.869s; `/tmp/vistoria-debug-logs-infra.log`. Antes33;nenhum teste removido/enfraquecido.
- Backend/frontend idênticos ao commit implantado; gates completos daquela release não são apresentados como reexecução deste ajuste. Sensor/revisão independenteT62 e nova execução real do diagnóstico ainda pendentes neste commit.

## T62: verificação independente posterior a T61

**PASS local.** Verificador fresh `/root/verificacao_debug_logs_nova`, diferente do autor, executou o gate e os dois sensores em um `git archive` próprio de `78f3a8e1ea6cc115ae02dcfe1796045b0dce79d3`. A revisão cobre o diff `9e27aed4ff18a0bc6c50c60c28cf83df61d2f4d2..78f3a8e1ea6cc115ae02dcfe1796045b0dce79d3`, limitado ao diagnóstico Compose e seu teste. Resultados incompletos de outro verificador não foram usados.

### Critérios conferidos contra o resultado esperado

| Critério de T61/T62 | Resultado esperado | Evidência e assertion | Resultado |
| --- | --- | --- | --- |
| Diagnóstico sem ambiente temporário do deploy | O comando usa somente a base; modelo válido mesmo com override exigindo DEPLOY_SHA ausente | `.github/workflows/debug-logs.yml:22` e `:24` selecionam `-f docker-compose.yml`; `_infra/tests/test_debug_logs.py:22` remove DEPLOY_SHA, `:29` exige-o no override e `:61` executa `assertEqual(config.returncode, 0, config.stderr)` | PASS |
| Ambos os serviços no diagnóstico | Saída inclui duas linhas conhecidas de backend e nginx, com exit 0 | `_infra/tests/test_debug_logs.py:67` executa `assertEqual(result.returncode, 0, result.stderr)`; `:69` e `:70` executam `assertIn(f'{name}-line1', result.stdout)` e `assertIn(f'{name}-line2', result.stdout)` para os dois serviços | PASS |
| Limite solicitado preservado | Com tail=1, somente a linha mais recente de cada serviço | `_infra/tests/test_debug_logs.py:73` chama `execute(1)`; `:74` exige exit 0; `:76` exige `assertNotIn(f'{name}-line1', result.stdout)` e `:77` exige `assertIn(f'{name}-line2', result.stdout)` | PASS |
| Leitura sem mudança do deploy/aplicação | Workflow manual mantém apenas comandos logs; core idêntico ao implantado | `.github/workflows/debug-logs.yml:7` mantém workflow_dispatch; comandos `:22`/`:24` apenas leem logs. `git diff --quiet 9e27aed 78f3a8e -- _backend _frontend` terminou exit 0; arquivo deploy.yml não aparece no diff | PASS |
| Evidência atual e segregada | Gate infra próprio e falhas detectadas em scratch; resultados externos não presumidos | Gate abaixo e sensor abaixo; baseline de bytes/porcelain intacto no encerramento do scratch | PASS |

### Gate próprio e sensor

`python3 -m unittest discover -s _infra/tests -v`, executado no scratch fresh, aprovou **35 testes, 0 falhas, 0 erros, 0 skips**, em 27.555s, exit 0. Log `/tmp/vistoria-t62-fresh-gate.log`. O baseline de T60 tinha 33 testes; os dois novos são os cenários diagnósticos acima. Nenhum teste foi removido, enfraquecido ou ignorado. Não foi repetido o gate backend/frontend de T60: o diff é de infraestrutura e ambos os diretórios versionados são idênticos ao commit implantado.

| Mutação no scratch | Falha observada | Resultado |
| --- | --- | --- |
| Remover `-f docker-compose.yml` dos dois comandos do workflow | Dois testes falham em `_infra/tests/test_debug_logs.py:61`, `1 != 0`, por `required variable DEPLOY_SHA is missing a value` | Morta, exit 1; `/tmp/vistoria-t62-fresh-mutant-base.log` |
| Remover o comando que lê nginx | Dois testes falham em `_infra/tests/test_debug_logs.py:69`/`:77`: `nginx-line1` e `nginx-line2` ausentes; o cabeçalho NGINX sozinho não satisfaz o contrato | Morta, exit 1; `/tmp/vistoria-t62-fresh-mutant-nginx.log` |

**Sensor: 2 injetadas, 2 mortas, 0 sobreviventes.** Ambas falharam nas assertions do comportamento, sem erro de setup. Cada mutação foi restaurada antes da seguinte. Hashes de todos os arquivos versionados do scratch voltaram ao baseline. Scratch e tar foram descartados. Os **557 arquivos versionados presentes** no principal conservaram os bytes anteriores, incluindo as alterações preexistentes de `_backend/AGENTS.md`. `git status --porcelain=v1 --untracked-files=all` do principal foi idêntico antes/depois do sensor. Evidência `/tmp/vistoria-t62-fresh-result.json`; executor `/tmp/vistoria-t62-fresh.py`. A única edição principal posterior foi este acréscimo documental autorizado.

### Limites do resultado

Este PASS comprova a correção local do leitor de logs. A publicação do ajuste e sua execução real na VM ainda precisam de evidência própria. Os resultados de CI/deploy e os smokes da release `9e27aed` acima continuam separados deste gate. Não se presume sucesso de login Google real, SMTP real, Oracle via wallet na VM ou OCI a partir desta fixture. A validação T60 em `validation.md` foi preservada; não é reatribuída a este diagnóstico. Não houve serviços externos reais, stash, alteração de fonte principal ou commit pelo verificador. Não foram encontrados sobreviventes ou novas lacunas que exigissem registrar lições.

## Aceite real posterior do leitor

Workflow corrigido78f3a8e publicado na branchcodex/debug-logs-producao, execução37799624451 em2026-10-08:PASS; leu seçõesbackend/nginx naVM semDEPLOY_SHAdojob. Oracle identificado no log; migration não foi reatestada por esse tail. Resumo sanitizado `/tmp/vistoria-google-production-log-summary.json` mantém sómetadados. NginxregistrouPOST/api/auth/google403,15:15:29UTC,refererWWW. Isso não comprova resultado doverifier; indica bloqueio antesdocontroller. Logsbrutos não são versionados/expostos. CI/maincore0ef14bd/deploy37798976839 posteriores pertencem aoutrasalteraçõespreservadas.
