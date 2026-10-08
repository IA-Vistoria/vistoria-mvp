# T50: recuperação de senha assíncrona

Data: 2026-10-08. Execução local no checkout principal, sem commit/push.
A implementação assíncrona inicial e o RED HTTP foram preparados pelo root;
este worker concluiu a compilação, adaptou os testes à entrega assíncrona,
validou as fronteiras e registrou a evidência. Alterações concorrentes de remoção
do legado foram preservadas, incluindo o construtor cliente de quatro argumentos
no aceite e a remoção da propriedade ENGINEER em `application.properties`.

## Comportamento e prova definidos antes da edição

A solicitação deve enfileirar emails elegíveis, Google e ausentes pelo mesmo
caminho, sem consultar o banco ou aguardar SMTP na thread HTTP. O executor deve
ter recursos limitados e rejeitar excesso sem executar a entrega no chamador.
O worker persiste somente SHA-256 do token em transação curta, envia depois do
commit e invalida o hash se a entrega falhar. TTL de 30 minutos, uso único,
concorrência, BCrypt e revogação dos JWT anteriores permanecem obrigatórios.

As hipóteses foram comprovadas por integração real de Spring/HTTP/H2/JWT,
substituindo somente SMTP e Clock no aceite. Testes unitários adicionais isolam
apenas a fronteira da fila; não substituem a prova principal de domínio/banco.
O teste SMTP de configuração carrega explicitamente o arquivo de **main** e
executa a autoconfiguração que cria o JavaMailSender, evitando uma busca textual.

## RED → GREEN

- RED original: `/tmp/vistoria-recovery-async-red.log`, teste
  `respostaHttpNaoEsperaEntregaSmtpNemRevelaTipoDeConta`: 1 erro
  `TimeoutException` em `response.get(1, TimeUnit.SECONDS)` enquanto SMTP
  continuava bloqueado. Esse limite foi preservado.
- A aplicação inicial precisava restaurar o import `PasswordResetToken` no
  serviço; a compilação voltou a passar sem alterar o reset transacional.
- GREEN inicial: `/tmp/vistoria-recovery-async-green-first.log`, 11 testes de
  aceite aprovados, incluindo SMTP bloqueado e envio fora de transação.
- Prova adicional da regressão SMTP: remoção temporária somente das sete novas
  propriedades fez o teste de configuração falhar por ausência de
  `mail.smtp.auth` no sender real (1 falha, 0 erros). Registro
  `/tmp/vistoria-recovery-smtp-red.log`; o arquivo foi restaurado byte a byte
  antes do gate final.
- GREEN focado: `/tmp/vistoria-recovery-async-focused.log`, 17 testes,
  0 falhas/erros/skip; inclui 11 de aceite, 2 de fila, 1 de binding SMTP e
  3 existentes de resolução segura de IP.

Os testes de fila e transação ampliam a regressão sobre o código inicial do
root; não são apresentados como novos ciclos RED independentes.

## Gate final

Com `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`
e o respectivo `bin` no PATH, em `_backend`:

- `./mvnw "-Dtest=PasswordRecoveryAcceptanceTest,PasswordRecoveryQueueTest,PasswordRecoveryMailConfigurationTest,PasswordResetToken*,ClientIp*" test`:
  exit 0; 17 aprovados. O padrão PasswordResetToken não selecionou classe extra.
- `./mvnw test`: exit 0; **577 total, 576 aprovados, 0 falhas, 0 erros, 1 skip**
  histórico (`PostgreSqlMigrationIntegrationTest`). Inclui a verificação SMTP
  existente com GreenMail local e os testes de autenticação/relatório do conjunto.
  Log `/tmp/vistoria-recovery-async-backend.log`, tempo 1 min 8 s.
- `git diff --check` nos arquivos desta tarefa: exit 0.

## Adequação dos testes

| Fronteira | Arquivo:linha | Asserção observável |
| --- | --- | --- |
| HTTP independente de SMTP | `PasswordRecoveryAcceptanceTest.java:262` | SMTP bloqueado por latch; HTTP encerra em até 1 s com 202/corpo vazio; ausente e Google têm o mesmo contrato |
| Persistência antes do SMTP e sem transação de rede | `PasswordRecoveryAcceptanceTest.java:295` | Na chamada SMTP, transação inativa e hash já encontrado no banco |
| Falha de entrega | `PasswordRecoveryAcceptanceTest.java:158` | 202 neutro para os três tipos de conta; token consumido no banco; reset com token real entregue ao double recebe 400 |
| Link/hash/TTL/uso único | `PasswordRecoveryAcceptanceTest.java:87`, `:107` | Fragmento absoluto, hash de 64 caracteres sem token claro; expiração exata em 30 min; reuso 400 |
| Revogação de JWT | `PasswordRecoveryAcceptanceTest.java:124` | Senha antiga rejeitada; novo login aceito; JWT anterior 401 e novo JWT 200 |
| Corrida de consumo | `PasswordRecoveryAcceptanceTest.java:244` | Dois resets concorrentes recebem exatamente 204 e 400 |
| Solicitação sem lookup | `PasswordRecoveryQueueTest.java:32` | Três emails produzem três jobs; zero acesso a repositories/worker no HTTP |
| Saturação do executor real | `PasswordRecoveryQueueTest.java:43` | Dois workers bloqueados + 100 pendências; solicitações rejeitadas retornam normalmente, sem lookup ou entrega no chamador |
| Configuração efetiva SMTP | `PasswordRecoveryMailConfigurationTest.java:15` | JavaMailSender real recebe host/porta/credenciais de teste, auth, STARTTLS enable+required, identidade do servidor e três timeouts de 5 s |

O aceite aguarda o executor drenar antes e depois de cada teste para impedir jobs
pendentes sobre mocks resetados. O helper de solicitação limpa o link anterior,
aguarda a nova entrega e drena a fila; o cenário de falha aguarda a invalidação.

## Revisão local da implementação

Revisão proporcional com a skill Revisor Spring SQL, sem delegação adicional.

- Fronteiras coerentes: `PasswordRecoveryService.request` não possui transação,
  lookup de conta ou envio; coordena disponibilidade, cotas e enfileiramento.
- `AsyncConfig.passwordRecoveryExecutor` usa core 1/max 2/fila 100 e
  `AbortPolicy` explícita. Não utiliza `CallerRunsPolicy`; rejeição é neutra e
  registrada sem email/token/credencial no log.
- `PasswordRecoveryDelivery.deliver` usa TransactionTemplate para lookup e
  gravação; `mail.send` ocorre após o retorno/commit, seguido de nova transação
  curta de compensação pelo hash quando a rede falha.
- Reset mantém consumo atômico e atualização de senha/auth_version; não houve
  alteração de schema, migration ou dependência nesta tarefa.
- Defaults SMTP passam a exigir autenticação, STARTTLS e validação do nome do
  servidor; configuração local explícita pode optar por auth/TLS desligados
  para uma caixa descartável. As propriedades não provam handshake real.

## Limites

A fila é **volátil**, dentro do processo: 202 significa resposta neutra à
solicitação, sem promessa de entrega durável. Reinício/queda pode perder jobs;
saturação descarta a solicitação e registra o evento. Não há outbox, retry
persistente nem garantia exatamente uma vez. Essa limitação fica explícita
para que o root atualize o contrato aprovado, sem falsa promessa operacional.

Não houve email real, provedor de produção, alteração Oracle ou chamada externa
com credenciais. SMTP do aceite é double; o adapter existente usa GreenMail
local. O teste de binding não estabelece conexão de rede nem certifica TLS de
um provedor real. Specs/tasks/STATE e o commit T50 ficam sob responsabilidade
do root após a integração.

Gate conjunto posterior: `check-quality.sh`, `/tmp/vistoria-final-quality-2.log`,621/620aprovados/1skip backend,63frontend por base,33infra, lint/tipos/build, exit0; `check-browser.sh`, `/tmp/vistoria-final-browser-3.log`,62/62 aprovados, exit0.
