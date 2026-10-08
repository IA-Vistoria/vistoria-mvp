# T51: impedir associação automática entre LOCAL e GOOGLE

Data: 2026-10-08. Resultado: correção do backend implementada e comprovada por
HTTP/banco/JWT reais; fechamento do aceite browser pendente da stack T53 e da
reexecução pelo root. Sem commit/push, Google real ou email real.

## Contrato antes do patch

Fonte atual: QA-28 em `conformidade-aplicacao/spec.md` e T51 em `tasks.md`,
formalizados pelo root. A colisão de uma identidade Google verificada com uma
conta LOCAL deve produzir 409 RFC 9457, sem JWT nem alteração silenciosa de
provider, senha, nome, ID ou ownership, orientando senha/recuperação.
Google novo e repetido continuam 200, preservando o ID nas repetições.

O caminho vulnerável era: cadastro local antecipado com email de outro titular
→ JWT local → identidade Google verificada com o mesmo email → lookup de conta
LOCAL → `generateAuthToken` do mesmo usuário sem prova da senha local. Isso
atribuía o mesmo owner a atores autenticados por credenciais independentes.
O teste antigo `emailLocalExistenteMantemSenhaEProvider` esperava esse 200 e
foi convertido em regressão de conflito, conforme mudança explícita do contrato.

Skill aplicada: `codex-security:fix-finding`, com TDD e revisão de fronteira.
Investigação e revisão da candidata foram passes locais separados, sem nova
delegação neste worker. Não houve scan canônico novo. O relatório usa o destino
`.specs/` explicitamente solicitado, sem alterar spec/tasks/STATE nesta tarefa.

## Fronteira e alteração mínima

`UsuarioService.loginComGoogle` continua validando a identidade pela porta externa
antes de acessar o banco. Depois do lookup, contas existentes cujo provider não
é GOOGLE lançam o `UsuarioConflictException` já usado pelo repositório, **antes**
da geração de JWT. O handler existente produz `409 application/problem+json`.

Mensagem pública: “E-mail já cadastrado com senha. Entre com sua senha ou recupere
o acesso.” Não foi acrescentada associação de providers nem mecanismo de
conversão. A condição também rejeita provider inesperado em vez de permitir
emissão de JWT por uma conta de outro tipo.

Arquivos sob ownership T51:

- `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`;
- `_backend/src/test/java/br/com/vistoriapredial/usuario/application/UsuarioServiceTest.java`;
- `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java`;
- `_frontend/e2e/auth-google.spec.ts`;
- este relatório.

Remoção do legado T47 preexistente preservada. Não foram alterados modelo,
AuthProviderEnum, senha, token/reset, migration, dependência ou handler HTTP.
T52/demo e T53/configuração de beans ficam com o root e não integram este patch.

## RED → GREEN e execução isolada

Como o root executava Maven/Oracle no principal, o RED/GREEN foi feito em
`/tmp/vistoria-google-conflict.K1DtCo/_backend`, cópia dos fontes/pom/wrapper
atuais sem target/uploads. O único suporte externo à cópia foi o script local
`_infra/scripts/update-deploy-env.py`, necessário ao teste CORS já existente.
Após liberar o principal, o patch dos três arquivos backend foi aplicado e o
teste focado repetido nesse checkout.

Com JAVA_HOME do OpenJDK 21 e seu bin no PATH:

| Gate | Comando | Resultado |
| --- | --- | --- |
| RED em scratch | `./mvnw "-Dtest=GoogleLoginIntegrationTest,UsuarioServiceTest" test` | exit 1; 18 testes, 3 falhas, 0 erros: dois HTTP receberam 200 em vez de 409 e o unitário não lançou conflito |
| GREEN em scratch | `./mvnw "-Dtest=GoogleLoginIntegrationTest,UsuarioServiceTest,PasswordRecoveryAcceptanceTest" test` | exit 0; 29 aprovados, 0 falhas/erros/skip |
| Suite backend em scratch | `./mvnw test` | exit 0; 602 total, 601 aprovados, 0 falhas/erros, 1 skip histórico PostgreSQL; BUILD SUCCESS |
| GREEN no principal | mesmo comando focado de 29 testes | exit 0; 29 aprovados, 0 falhas/erros/skip |
| Frontend | `npm run lint` | exit 0 |
| Frontend | `npx tsc --noEmit` | exit 0 |
| Descoberta browser | `npx playwright test e2e/auth-google.spec.ts --list` | exit 0; 6 cenários no arquivo, desktop + mobile |
| Diff scoped | `git diff --check` nos arquivos T51 | exit 0 |

Logs locais: `/tmp/vistoria-google-conflict-red.log`,
`/tmp/vistoria-google-conflict-green.log`,
`/tmp/vistoria-google-conflict-backend.log`,
`/tmp/vistoria-google-conflict-main-green.log`,
`/tmp/vistoria-google-conflict-lint.log`,
`/tmp/vistoria-google-conflict-types.log` e
`/tmp/vistoria-google-conflict-e2e-list.log`.

Limite do gate completo: após os testes verdes, Surefire registrou
`kill self fork JVM` por exceder 30 segundos após `System.exit(0)`.
O Maven ainda retornou 0/BUILD SUCCESS e nenhum teste falhou; o encerramento
tardio do fork não foi ocultado nem apresentado como saída limpa. O root foi
avisado para observar a revalidação final do conjunto. Nenhum pom/executor
fora do ownership T51 foi alterado para encobrir esse comportamento.

## Adequação e regressões

| Critério | Teste:linha | Prova |
| --- | --- | --- |
| Colisão LOCAL não emite JWT nem muda credenciais | `UsuarioServiceTest.java:89` | Conflito; nenhuma chamada JWT/passwordEncoder/save; nome/hash/provider/auth_version preservados |
| HTTP RFC 9457 e orientação | `GoogleLoginIntegrationTest.java:108` | 409 + application/problem+json + status/detail; campo token ausente; conta LOCAL preservada |
| Cadastro antecipado bloqueado | `GoogleLoginIntegrationTest.java:124` | Registro HTTP real emite JWT local; Google coincidente recebe 409 sem token/usuarioId; não cria outra conta nem altera owner/dados |
| Caller Google rejeitado não acessa owner | mesmo teste | GET do recurso sem sessão ou com o id_token externo recebe 401 |
| Recuperação pelo titular revoga atacante | mesmo teste | SMTP double captura token real; reset 204; senha anterior e JWT anterior recebem 401; senha nova gera JWT com o mesmo usuarioId e GET dos mesmos dados recebe 200 |
| Provider preservado após recuperar | mesmo teste | Conta continua LOCAL e nova tentativa Google permanece 409 |
| Controles legítimos | `GoogleLoginIntegrationTest.java:67`, `:98` | Google novo persiste conta GOOGLE e acessa própria vistoria com JWT; repetido conserva ID sem nova conta |
| Negativos existentes | testes restantes Google | Não verificado/token inválido continuam 401 sem conta/JWT; DTO 422 e JSON inválido 400 preservados |
| UI sem sessão no conflito | `auth-google.spec.ts:37` | Cenário adicionado usa API real e fake somente do SDK Google externo; exige 409/ProblemDetail, alerta, URL login, localStorage sem sessão e rota protegida 401; execução pendente |

O principal integra aplicação, banco H2, reset e JWT reais. Mocks são limitados
à validação externa Google e SMTP; no unitário de orquestração, as dependências
são isoladas para provar ausência de emissão/mutação. O aceite drena o executor
de recuperação em AfterEach antes de resetar mocks. Domínio e testes existentes
não foram enfraquecidos nem substituídos.

## Revisão da candidata e limites

A investigação de callers encontrou um único endpoint Google, que delega ao
mesmo método. O guard fica antes de `orElseGet`/save e da emissão; Google novo
ou de provider GOOGLE conserva ambos os caminhos existentes. Register já rejeita
email existente; uma corrida de criação continua sujeita à constraint única e
ao handler de conflito conhecido, sem associação automática. Login por senha
e recuperação mantêm seus próprios contratos; não surgiu um segundo caminho
Google que ignore o guard.

A mudança não introduz verificação de posse de email no cadastro local nem um
fluxo de vinculação autenticada de providers. Uma conta LOCAL coincidente deve
usar senha/recuperação; o bloqueio não converte contas ou revoga credenciais
silenciosamente. A recuperação comprovada usa o mecanismo existente de incremento
de auth_version e consumo atômico.

Os testes browser foram descobertos, ainda não executados com a stack corrigida.
O root confirmou bloqueio de inicialização do perfil E2E por ausência de
PasswordMailSender e o tratará em T53. Esse gate e a revalidação release/Oracle
não são substituídos pelo resultado verde do scratch. O root atualiza o status
T51/QA-28 somente depois de completar a integração e os gates finais.

Gate conjunto: `check-quality.sh`, `/tmp/vistoria-final-quality-2.log`,621/620aprovados/1skip backend,63frontend por base,33infra, lint/tipos/build, exit0. Primeiro E2E devolveu409 correto mas seletoralert era ambíguo com o anunciadorNext; seletor passou a exigir texto do formulário. `check-browser.sh`, `/tmp/vistoria-final-browser-3.log`:62/62 aprovados, inclusive conflitoGoogle nos dois projetos, exit0.
