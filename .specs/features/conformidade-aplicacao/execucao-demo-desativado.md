# T52: desativar a autenticação da conta demo persistida

Data: 2026-10-08. QA-29 e T52 implementados e validados em scratch. Patch entregue
para integração pelo root; esta execução não o aplica ao checkout principal.

## Contrato e hipótese

Fonte: `spec.md`, QA-29, e `tasks.md`, T52. Com `APP_DEMO_MODE=false`, uma base
anteriormente usada em modo demo pode conservar a conta, a senha, as vistorias e
as fotos. Antes da correção, a flag desativava o endpoint demo e o seeder, mas
não o login local nem a autenticação de JWT já assinado dessa identidade.

Resultado esperado: senha/demo/JWT da conta `DemoDataSeeder.DEMO_EMAIL` recebem
401 com a flag desligada; cliente comum continua autenticando e consultando com
200. A desativação preserva os dados. Cadastro público do endereço reservado
recebe 409, sem conta nova nem JWT, independentemente da flag ou da existência
da conta. A comparação desse guard ignora caixa e espaços nas extremidades;
nenhuma normalização geral de emails foi introduzida. DTO HTTP continua aplicando
as validações estruturais existentes; a variante com espaços é exercitada
diretamente no serviço.

## Alteração mínima e arquivos

- `UsuarioService.java:44`: guard de cadastro antes de lookup/hash/save/JWT,
  usando o `UsuarioConflictException` existente.
- `UsuarioService.java:67`: guard do login local demo desligado, com a mensagem
  genérica de credenciais inválidas já usada pelo contrato 401.
- `JwtAuthFilter.java:49`: identidade demo não recebe autenticação quando a
  flag está desligada. Para as demais identidades, assinatura/expiração,
  associação do usuário e `authVersion` continuam sendo verificadas.
- `UsuarioServiceTest.java:203`: ausência de criação/hash/JWT para o endereço
  reservado, incluindo caixa, trim e flag ligada.
- `DemoDisabledPersistentIntegrationTest.java`: novo aceite com contexto,
  filtros, JWT, BCrypt, JPA, banco H2 e storage temporário reais.
- `DemoIntegrationTest.java:71`: controle positivo do login local/JWT com flag
  ligada; os cenários existentes de endpoint demo/idempotência permanecem.

A correção de conflito LOCAL/GOOGLE T51 e a versão de autenticação T47 foram
preservadas. Não há mutação de conta, schema ou storage no caminho corrigido.
A flag governa o acesso na instância atual; esta alteração não revoga os tokens
no banco nem elimina a conta quando o modo demo é desligado.

## RED → GREEN e gates

TDD foi a dona da reprodução e regressão. O pipeline backend orientou a revisão
local da candidata. Execução isolada em
`/tmp/vistoria-t52-project.xdbRDY/_backend`, cópia dos fontes atuais sem target,
uploads ou arquivos de ambiente. O único suporte copiado para fora do backend
foi o script público `_infra/scripts/update-deploy-env.py`, exigido pelo teste
CORS existente. Sem serviços externos reais ou credenciais reais.

Runtime para todos os comandos abaixo:
`JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home` e seu
`bin` no `PATH`; Maven Wrapper `./mvnw`.

| Etapa | Comando | Resultado |
| --- | --- | --- |
| RED | `./mvnw "-Dtest=UsuarioServiceTest,DemoDisabledPersistentIntegrationTest,DemoIntegrationTest" test` | exit 1; 26 testes, 9 falhas de assertions, 0 erros, 0 skip |
| GREEN | mesmo comando focado | exit 0; 26/26 aprovados |
| Regressão de autenticação | `./mvnw "-Dtest=UsuarioServiceTest,DemoDisabledPersistentIntegrationTest,DemoIntegrationTest,DemoDisabledIntegrationTest,AuthSecurityIntegrationTest,RegisterIntegrationTest,LoginIntegrationTest,GoogleLoginIntegrationTest,PasswordRecoveryAcceptanceTest" test` | exit 0; 73/73 aprovados |
| Backend completo | `./mvnw test` | exit 0 / BUILD SUCCESS; 621 total, 620 aprovados, 0 falhas/erros, 1 skip histórico PostgreSQL |
| Build | `./mvnw -DskipTests package` | exit 0 / BUILD SUCCESS; jar Spring Boot gerado; os testes já foram executados acima |
| Patch | `git apply --check --whitespace=error /tmp/vistoria-t52.patch` | exit 0 no checkout principal; não aplica alterações |

No RED válido, login local e recurso protegido do demo recebiam 200 em vez de
401; cadastros com variações de caixa ou sem conta demo existente recebiam 201
em vez de 409; os quatro casos unitários de reserva não lançavam conflito.
Uma rodada preparatória revelou erro na própria restauração da fixture quando
um cadastro indevido criava o endereço demo: o teste passou a encerrar o rollback
controlado antes de `AfterEach`. Só depois dessa correção de isolamento foi
executado o RED acima, ainda sem editar produção. Nenhum teste válido foi
removido ou enfraquecido.

Logs locais: `/tmp/vistoria-t52-red.log`, `/tmp/vistoria-t52-green.log`,
`/tmp/vistoria-t52-regression.log`, `/tmp/vistoria-t52-full.log` e
`/tmp/vistoria-t52-package.log`.

## Adequação por assertion

| Critério | Teste:linha | Assertion / resultado esperado |
| --- | --- | --- |
| Senha retida não autentica demo desligado | `DemoDisabledPersistentIntegrationTest.java:105` | POST login 401, ProblemDetail status=401, campo token ausente |
| Endpoint demo desligado continua bloqueado mesmo com conta | mesmo arquivo:111 | POST demo-login 401 sem token |
| JWT anteriormente válido não revela dados | mesmo arquivo:115 | GET minhas e GET da vistoria com JWT real recebem 401; sem content/endereco |
| Cliente comum permanece funcional | mesmo arquivo:122 | login local 200 + JWT real + GET minhas 200/content vazio |
| Reserva case insensitive no HTTP | mesmo arquivo:132 | três emails recebem 409/status=409/sem token; users.count não cresce |
| Reserva independe de conta existente | mesmo arquivo:141 | rename temporário transacional; POST register 409/sem token/users.count constante; rollback encerra antes da prova de preservação |
| Reserva case/trim antes de efeitos | `UsuarioServiceTest.java:203` | conflito nos três valores; nenhuma interação passwordEncoder/JWT e nunca save |
| Reserva também com demo ligado | mesmo arquivo:213 | conflito antes de hash/save/JWT |
| Dados permanecem após cada cenário | `DemoDisabledPersistentIntegrationTest.java:95` | ID existente, email/hash originais, authVersion=0, vistoria EM_RASCUNHO, um registro de imagem e bytes idênticos no arquivo temporário |
| Fluxo intencional com flag ligada | `DemoIntegrationTest.java:53`, `:71`, `:81` | demo-login e login local 200, JWT acessa exemplo 200; seeder repetido não duplica conta/vistoria/fotos |
| Regressões de credenciais e providers | nove classes do gate | T47 authVersion/reset, T51 LOCAL/GOOGLE 409, clientes Google/local e erros HTTP continuam verdes |

A fixture contém conta LOCAL/hash BCrypt, uma vistoria, uma imagem JPEG pequena
válida persistida com análise concluída e bytes em storage temporário real.
Não publica evento de IA nem deixa análise pendente. A conta e a chave real do
contexto assinam o JWT anterior; o RED prova que ele acessava os recursos antes
do guard. Não há mocks do serviço de vistoria, filtro, JWT ou repositories no
aceite. Somente os unitários de orquestração usam mocks para comprovar a ausência
de efeitos.

## Revisão e limites

A revisão scoped confirmou apenas os dois guards do serviço e o guard do filtro;
nenhuma alteração de Google, recuperação, migrações, dependências ou frontend.
O patch preserva as alterações concorrentes da principal e inclui este relatório.
Oracle e gates conjuntos da release ficam para a integração coordenada pelo root.

A suíte completa ainda registrou `Surefire is going to kill self fork JVM` após
30 segundos de `System.exit(0)`, como já observado em T49/T51. Retornou exit 0 e
BUILD SUCCESS com todos os testes habilitados aprovados, mas o encerramento do
fork não foi limpo. O evento foi comunicado ao root e não foi ocultado nem
corrigido fora do escopo de T52. O build sem testes encerrou normalmente.

Integração pelo root concluída: `check-quality.sh`, `/tmp/vistoria-final-quality-2.log`,621/620aprovados/1skip backend,63frontend em cada base,33infra, lint/tipos/build, exit0; `check-browser.sh`, `/tmp/vistoria-final-browser-3.log`,62/62 aprovados, exit0.
