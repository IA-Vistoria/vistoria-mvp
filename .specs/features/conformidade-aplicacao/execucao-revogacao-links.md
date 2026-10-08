# T55: revogação dos links anteriores de recuperação

PASS nos gates focados e na integração do principal: 624 backend (623 pass/1 skip histórico) e 16 ITs, sem falhas.
O primeiro reset agora impede links anteriores da mesma conta de alterar a senha.
A prova inicial foi feita em scratch. Depois o root aplicou a candidata e validou o conjunto no principal.
Data: 2026-10-08. Sem commit/push, email real ou credenciais externas.

## Contrato e hipótese antes do código

QA-30/T55, formalizados pelo root, exigem revogar links anteriores no primeiro
reset bem-sucedido, preservar outro cliente, aceitar link emitido depois do reset
e invalidar os tokens legados sem apagar registros. O fluxo anterior consultava
a versão ATUAL do usuário ao usar um link antigo; depois do reset por outro link,
esse token podia utilizar a nova versão e recuperar acesso.

Hipótese: capturar `auth_version` no token durante a emissão e comparar essa
versão na atualização atômica da senha fecha o reuso sequencial e a corrida.
O consumo do token e o compare-and-set da conta continuam na mesma transação.
Uma comparação sem sucesso provoca rollback do consumo e não altera a senha.

Foi aplicado o TLC (`implement.md` e `coding-principles.md` completos), TDD e
revisão de segurança local. `validate_tasks.py` passou com zero erros/avisos.
O root continua responsável pelo status/commit/verificador e pela integração.

## Arquivos da candidata

- `PasswordResetToken.java`: campo persistido `issuedAuthVersion`, preenchido
  pelo construtor existente com a versão da conta; sem setter, coluna não atualizável.
- `PasswordRecoveryService.java`: compare-and-set usa a versão do token, mantendo
  o restante do reset e sua fronteira transacional.
- `V15__bind_password_reset_to_auth_version.sql`: migration comum H2/Oracle,
  coluna `NUMBER(19) DEFAULT 0 NOT NULL`; tokens legados não usados recebem
  `used_at = CURRENT_TIMESTAMP`; já usados preservam o timestamp original.
- `PasswordRecoveryAcceptanceTest.java`: dois cenários adicionais, mantendo os
  onze anteriores, seus mocks externos, Awaitility e drain de fila.
- `PasswordTokenMigrationContract.java`, `PasswordTokenMigrationTest.java` e
  `PasswordTokenMigrationIT.java`: um contrato JDBC real compartilhado para
  upgrade V14 → V15 em ambos os bancos.
- `LegacyEngineerMigrationContract.java`: target final explicitamente 14;
  preserva todas as assertions V14 e impede a nova V15 de alterar sua prova isolada.
- Este relatório.

Nada alterou V13/V14 aplicadas, cadastro/providers, SMTP, UI, dependências ou
outras mudanças T47/T50/T51/T52/T53/T54. Baseline é a cópia dos fontes atuais do
principal no início da tarefa, com somente o script CORS local necessário aos
testes preexistentes copiado como suporte.

## RED → GREEN

Scratch: `/tmp/vistoria-sibling-tokens.vB1Zsi/_backend`.

- RED HTTP: `/tmp/vistoria-sibling-links-red.log`, 2 testes, 2 falhas, 0 erros.
  Link A após reset B recebeu 204 em vez de 400. Na corrida de dois tokens, um
  link não consumido continuou aceito no retry (204 em vez de 400), demonstrando
  que o compare-and-set da versão atual não revogava o irmão.
- RED estrutural da migration: `/tmp/vistoria-sibling-migration-red.log`, erro
  esperado de ausência da V15 target; não é apresentado como prova funcional.
- Primeiro gate após implementação: migração JDBC passou, mas contexto JPA
  H2 falhou por NUMERIC versus BIGINT. Root cause: `NUMBER(19)` vira NUMERIC no
  H2, enquanto Long implícito espera BIGINT. Mapeamento explícito
  `@JdbcTypeCode(SqlTypes.NUMERIC)` e precisão 19/escala 0 preservam o SQL comum
  e o tipo Java; contexto real verde nos dois bancos comprova a compatibilidade.
- Primeiro Oracle: a coluna corretamente rejeitou NULL com ORA-01407, mas o
  teste novo esperava DataIntegrityViolationException, e o translator retornou
  UncategorizedSQLException. Essa expectativa fora do contrato foi corrigida:
  exige DataAccessException com causa SQLException e código exato de NOT NULL
  (Oracle 1407/H2 23502), mantendo valor/version/idempotência/preservação.

## Gates executados

JAVA_HOME OpenJDK 21 em `/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`
e seu bin no PATH; Maven Wrapper da cópia isolada.

| Gate | Comando | Resultado |
| --- | --- | --- |
| Focado H2/HTTP | `./mvnw "-Dtest=PasswordRecoveryAcceptanceTest,PasswordTokenMigrationTest,LegacyEngineerMigrationTest" test` | exit 0, 15 testes, 0 falhas/erros/skip |
| Oracle e contexto JPA | `./mvnw -Poracle-it "-Dtest=PasswordRecoveryAcceptanceTest,PasswordTokenMigrationTest,LegacyEngineerMigrationTest" "-Dit.test=PasswordTokenMigrationIT,PasswordRecoveryOracleIT,LegacyEngineerMigrationIT" verify` | exit 0, 15 Surefire + 3 Failsafe, sem falhas/erros/skip; package/repackage incluídos |
| Package final | `./mvnw "-Dtest=PasswordRecoveryAcceptanceTest,PasswordTokenMigrationTest,LegacyEngineerMigrationTest" package` | exit 0, 15 testes; jar Spring Boot gerado |
| Patch | `git apply --check /tmp/vistoria-t55.patch` no principal | exit 0; não aplicado |

Logs GREEN: `/tmp/vistoria-sibling-links-green-final.log`,
`/tmp/vistoria-sibling-links-oracle-final.log` e
`/tmp/vistoria-sibling-links-package.log`. O Oracle usa exclusivamente
`gvenzl/oracle-free:23.5-slim-faststart` descartável no Docker local.
Não foi usada a Autonomous Database nem enviado email real.

A suíte completa/backend e o perfil Oracle completo não foram repetidos nesta
candidata por instrução de entrega focada; o root os revalida após aplicar o patch.
Não há afirmação de encerramento/aceite da feature ou release.

## Adequação: critérios → assertions

Referências relativas a `_backend/src/test/java/br/com/vistoriapredial/`.

| Critério QA-30 | Arquivo:linha e assertion | Resultado exigido |
| --- | --- | --- |
| Primeiro reset revoga irmão | `usuario/web/PasswordRecoveryAcceptanceTest.java:328–329`, `reset(linkB,...).andExpect(status().isNoContent())` e `reset(linkA,...).andExpect(status().isBadRequest())` | 204 e 400, dentro do TTL |
| Versão emitida persistida | mesmo arquivo `:317–318`, `.map(t -> t.getIssuedAuthVersion()).containsOnly(0L)`; `:346–347`, `.containsExactlyInAnyOrder(0L, 0L, 1L)` | Tokens antigos continuam 0; novo token carrega 1 |
| Credenciais/JWT anteriores revogados | mesmo arquivo `:330–334`, login da senha antiga e GET com JWT antigo `.andExpect(status().isUnauthorized())` | 401 em ambos |
| Rollback de consumo recusado | mesmo arquivo `:336–337`, `.filter(t -> t.getUsedAt() != null).count()).isEqualTo(1)` | Só token vencedor consumido |
| Outro cliente independente | mesmo arquivo `:341–342`, reset do outro link `.isNoContent()` e `passwords.matches(...).isTrue()` | Reset permitido e BCrypt corresponde |
| Novo link posterior funciona | mesmo arquivo `:348–350`, reset `.isNoContent()`, `getAuthVersion()).isEqualTo(2L)` e login real | Novo link atualiza senha, versão 2 e login 200 |
| Corrida de links distintos | mesmo arquivo `:367–375`, `.containsExactlyInAnyOrder(204, 400)`, `getAuthVersion()).isEqualTo(1L)`, só um usado e ambos retries `.isBadRequest()` | Um vencedor, sem retry que retome acesso |
| Upgrade preserva registros/dados | `support/PasswordTokenMigrationContract.java:43–57`, count 2, IDs/hashes/owner/created/expiry exatos, senha/nome/auth_version intactos | Sem remoção/mutação de conta ou dados originais |
| Legados invalidados/já usado preservado | mesmo arquivo `:52–54`, `invalidated.isNotNull()`, used_at original `.isEqualTo(used)`, versões `.containsOnly(0L)` | Novo pedido exigido para todos os legados |
| Coluna não aceita NULL | mesmo arquivo `:64–66`, causa SQLException e código 1407/23502 | Constraint real, sem dependência de tradução Spring |
| Idempotência de upgrade | mesmo arquivo `:67–72`, `migrationsExecuted.isZero()`, count 3, timestamps iguais e novo used_at `.isNull()`/versão 7 | Reexecutar Flyway não revalida links antigos nem invalida novos |

Reverse mapping: os dois novos métodos HTTP cobrem os casos sequencial,
independência, emissão posterior e concorrência de QA-30; cada assertion acima
pertence a esses casos. O contrato compartilhado H2/Oracle cobre somente o
upgrade/preservação/constraint/idempotência da V15. O ajuste de target conserva
uma prova de migration aplicada, sem remover ou afrouxar assertions V14.

Adequação: cobertura necessária e suficiente para a candidata; expectativas
204/400/401, versões 0/1/2, registros e timestamps derivadas do contrato.
Aplicação/DB/JWT são reais; somente SMTP/Clock externos são doubles no aceite.

## Revisão e efeito operacional da V15

O compare-and-set ainda vive na mesma transação do consumo, usando o valor
imutável do token. Mesmo que uma consulta carregue o usuário depois do primeiro
reset, o token antigo continua com a versão anterior e não vence a atualização.
A corrida de tokens distintos tem um único incremento; o perdedor faz rollback.

V15 invalida links pendentes legados preservando hashes, datas, owner e registros.
É necessário solicitar um novo link após o upgrade. Tokens já consumidos não
mudam. Não existe remoção em massa de tokens irmãos: a revogação é lógica pelo
compare-and-set, mantendo os registros auditáveis. Banco/migration e código
novo devem compor o mesmo release, e o root reexecutará os gates do conjunto.

Entrega: `/tmp/vistoria-t55.patch`, com nove arquivos e teste de aplicação dry-run
contra o principal. A etapa delegada não escreveu fontes no principal. O root aplicou o patch e executou os gates abaixo.

## Integração pelo root

Em 2026-10-08, patch aplicado no principal. `bash scripts/check-quality.sh`
(log `/tmp/vistoria-final-quality-3.log`): exit 0, backend624/623pass/1skip
histórico PostgreSQL, frontend63 em cada base, lint/tipos/build, infra33.
`./mvnw -Poracle-it verify` (log `/tmp/vistoria-final-oracle-2.log`): exit 0,
mesmos624 Surefire e16 Failsafe verdes, FlywayV15 e contexto JPA reais.
O aviso Surefire sobre encerramento do fork consta em execucao-integracao-final.md.
Browser4 detectou conflito de revisão, que não é coberto nem atribuído como
sucesso por T55; correção e novo E2E são gate separado antes do release.
