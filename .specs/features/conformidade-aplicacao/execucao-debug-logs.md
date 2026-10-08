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
