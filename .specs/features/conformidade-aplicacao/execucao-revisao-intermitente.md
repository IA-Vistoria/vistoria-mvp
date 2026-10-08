# T56: diagnóstico inconclusivo e retenção de logs

Browser4 falhou: segundo envio de CONTEXTO_ADICIONAL recebeu409; primeira
CONTESTO persistiu. Trace registra uma PUT por decisão; o DTO não envia
version. GETs mantiveram REVISAO_PENDENTE/version3/uma manifestação.
Não há evidência para atribuir a falha a versão stale enviada pela interface.
O backend da stack foi removido antes de capturar logs, impedindo distinguir
status inválido e falha otimista traduzidos para o mesmo409.

Três reproduções por agente, sem alterar fonte funcional do principal:
20repetições dirigidas do caso mobile,50casos do arquivo de relatório e100
casos na cópia instrumentada com recovery500ms. Todos passaram. Logs:
`/tmp/vistoria-t56-repeat.log`, `/tmp/vistoria-t56-relatorio.log`,
`/tmp/vistoria-t56-instrumented.log` e backenddiagnostic.log no mesmo /tmp.
Não houve novo conflito; isto **não demonstra correção nem causa raiz**.
Stack própria vistoria-t56-diagnose foi encerrada; árvore original preservada.

Após o limite de três diagnósticos, a ocorrência fica sinalizada para
investigação humana pelo mantenedor. AD009 registra a decisão. Nenhuma
assertion/timeouts/retries foi alterada para esconder a falha. O último
browser e CI continuam gates reais: nova falha impede o merge.

Mudança concreta: check-browser retém stack-<suite>.log em quality-results
antes do cleanup somente quando há falha. O exit original prevalece mesmo
se a coleta/cleanup falhar. Só usa a stack descartável do run; não consulta
produção. Logs são ignorados no Git e publicados nos artefatos CI de teste.

`python3 -m unittest discover -s _infra/tests -p test_browser_pipeline.py`:
4/4pass, exit0; sintaxe Bash verde. O teste de falha exige exit27,
uma única suíte iniciada, coleta de log e cleanup final. Não é teste de
conteúdo documental nem prova do resultado do produto.

Novo gate completo está em andamento em browser5. Não há afirmação de
release concluída neste registro; o root registrará o resultado efetivo.

## Novo gate efetivo

Browser5 (`/tmp/vistoria-final-browser-5.log`) terminou exit0:54comum+2falhaIA+6Google=62aprovados, zero falhas. Quality4exit0:625backend/624pass/1skiphistórico, frontend63 emcada base, infra33, lint/tipos/build. A diferença+1backend é o teste ClocknanoT57; sóT57 altera função de produto. T56 não declara corrigida a ocorrência anterior. CI e verificador permanecem pendentes.
