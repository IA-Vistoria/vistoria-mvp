# T54: integração final do health com identidade persistida

Em 2026-10-08, o perfil Oracle completo passou: 624 testes Surefire,
623 aprovados e um skip histórico PostgreSQL; 16 Failsafe aprovados,
zero falhas/erros, `BUILD SUCCESS`, exit 0.

## RED → GREEN e contrato

A execução anterior (`/tmp/vistoria-final-oracle.log`) teve 15 ITs e uma
falha: health configurado esperava 200 e recebeu 401. A fixture assinava JWT
para id 41 sem conta persistida; o filtro real, corretamente, recusava essa
identidade. Nenhum controle de revogação foi alterado.

`OciGenAiHealthHttpIT.java:54` agora persiste cliente com email único e
assina seu id/email reais. As assertions originais em `:41`–`:44` exigem 200,
provider OCI, configured=true e externalCallPerformed=false; `:50` exige
401 anônimo. Não houve inferência externa, wallet ou banco de produção.

Gate focado Failsafe `OciGenAiHealthHttpIT`, registrado
em `/tmp/vistoria-health-final-green.log`: dois ITs verdes, exit 0.
Gate integrado: `./mvnw -Poracle-it verify`, log
`/tmp/vistoria-final-oracle-2.log`, concluído às 03:08 BRT, exit 0.
Oracle 23.5 descartável em Docker, Flyway até V15, package/repackage reais.

## Encerramento e limites da evidência

O Surefire registra que encerrou forçadamente o fork após 30 segundos do
System.exit(0). Os testes e Maven passaram, mas isso **não comprova
encerramento limpo**. O dump anterior aponta Acceptor Tomcat e shutdown hook;
nenhuma causa ou correção de shutdown é declarada por esta tarefa.
O skip de compatibilidade PostgreSQL não substitui Oracle: o perfil Oracle
executou seus 16 ITs, incluindo migrations V14/V15, recuperação e health.

`bash scripts/check-quality.sh`, `/tmp/vistoria-final-quality-3.log`, exit 0:
mesmos 624 backend, 63 testes frontend em cada base absoluta e /api,
lint/tipos/build e 33 testes infra. O navegador é gate separado: a execução
browser4 encontrou conflito de revisão e continua pendente de correção.

Adequação: health configurado/401, identidade persistida, ausência de chamada
externa, schema Oracle e idempotência foram conferidos sem excluir testes ou
enfraquecer assertions. O aviso de shutdown e o conflito browser permanecem
explicitamente distintos do resultado deste gate.
