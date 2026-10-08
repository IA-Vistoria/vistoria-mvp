# T57: resposta idempotente após persistir a data

O primeiro CI da PR11 bloqueou o release: 624 testes backend, uma falha e
um skip. FormalizacaoRelatorioIntegrationTest:33 exigia igualdade integral
das respostas. A primeira data era `.402197901`; a leitura seguinte devolvia
`.402198`. Clock de Linux pode fornecer nanos; TIMESTAMP dos schemas H2 e
Oracle armazena microssegundos. A diferença era da aplicação, não do teste.

Antes da produção, FormalizacaoTimestampIntegrationTest adicionou Clock
fixo com `.402197901`, HTTP/JPA reais e igualdade da data retornada/salva,
resposta repetida e versão. RED local: um teste, uma falha, exit1,
`/tmp/vistoria-t57-red.log`. A expectativa original não foi enfraquecida.

VistoriaService.concluirRelatorio normaliza a data a microssegundos antes
de alterar o domínio e persistir. Nenhuma migration aplicada foi alterada.
Um novo IT herda o mesmo contrato HTTP/Clock/JPA e configura Oracle Free
descartável; não substitui Oracle por H2 nem chama integração externa.

## Gates e adequação

| Gate executado | Resultado |
| --- | --- |
| Teste Clocknano + formalização + revisão | 25/25 aprovados, exit0; `/tmp/vistoria-t57-green.log` |
| check-quality, execução4 | 625backend/624aprovados/1skip histórico PostgreSQL; frontend63 em cada base; infra33; lint/tipos/build; exit0 |
| Oracle completo, execução3 | 625Surefire/624aprovados/1skip +17Failsafe; zero falhas/erros, exit0; `/tmp/vistoria-final-oracle-3.log` |
| Browser completo, execução5 | 54comum+2falhaIA+6Google=62aprovados, zero falhas; exit0 |

FormalizacaoTimestampIntegrationTest:29 exige que a primeira data seja
exatamente a persistida; :31 exige igualdade integral da resposta repetida;
:32 exige versão intacta. FormalizacaoTimestampOracleIT herda essas mesmas
assertions, que passaram em Oracle real. Os testes originais continuam
exigindo conteúdo/data/versão/fotos e concorrência200+409.

O aviso de encerramento do fork Surefire continua registrado e não significa
shutdown limpo. Browser5 verde não demonstra causa/correção da ocorrência
browser4, preservada em execucao-revisao-intermitente.md. SMTP, Google e OCI
produtivos não foram exercitados. CI do HEAD corrigido e verificador
independente continuam obrigatórios antes do merge, sem bypass.
