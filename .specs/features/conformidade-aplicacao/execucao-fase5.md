# Execução da fase 5 — Oracle e integrações

Data da execução: 2026-10-08. Checkout isolado: `/Users/teste/.codex/worktrees/oracle-integracoes-conformidade/vistoria-mvp`.

## T27 — Oracle

Implementado no commit `27db2dcdc7f66502edda81f5dc8ed21ad56e65f5`.

- Dependências: Testcontainers `1.21.4`, módulos `oracle-free` e `junit-jupiter`.
- Perfil: `oracle-it`, com Surefire excluindo `*IT` e Failsafe executando `*IT` em `verify`.
- Imagem: `gvenzl/oracle-free:23.5-slim-faststart`.
- Ambiente observado: Java 21.0.12.1, Docker/OrbStack 29.4.0, `linux/aarch64`.
- Teste: `_backend/src/test/java/br/com/vistoriapredial/OracleCompatibilityIT.java`.
- Evidências: Flyway aplicou 12 migrations Oracle; Hibernate iniciou com `OracleDialect`; 3 testes passaram cobrindo identidade, CLOB, query paginada, `@Version`, unicidade e FK.

Comandos executados:

```text
./mvnw -Poracle-it -Dtest=NoUnitTests -Dsurefire.failIfNoSpecifiedTests=false -Dit.test=OracleCompatibilityIT verify
Resultado: 3 testes, 0 falhas, 0 erros.

./mvnw test
Resultado: 367 testes, 0 falhas, 0 erros, 1 skip histórico PostgreSQL (366 aprovados).

./mvnw -Poracle-it -Dsurefire.failIfNoSpecifiedTests=false verify
Resultado: 367 testes Surefire, 366 aprovados e 1 skip histórico, mais 8 testes Failsafe da análise, 2 de health HTTP e 3 testes Oracle aprovados; exit 0.
```

## T28 — Commit, rollback, concorrência e recuperação

Implementado inicialmente no commit `bb523da2627eddf4ff8191188dc79251654dc554` e reforçado nesta execução.

- `ImagemAnalysisAfterCommitIT`: evento executado depois de commit, evento não executado em rollback, retry após falha transitória, publicação duplicada com uma única chamada externa, recuperação de imagem deixada em `PROCESSANDO`, recuperação de `PENDENTE` quando o evento pós-commit foi perdido, proteção contra reprocessamento de uma análise ativa e drenagem de mais de 100 pendências em lotes.
- `AnalysisRecoveryTest`: recuperação classifica imagens `PROCESSANDO` e vistorias `AGUARDANDO_IA` como trabalho pendente, sem tratá-las como sucesso.
- Implementação: reivindicação SQL atômica por status para impedir duas chamadas externas concorrentes; `AnalysisRecovery` captura até 100 ids por status no `ApplicationReadyEvent`, incluindo `PROCESSANDO` uma única vez para recuperação de reinício, agenda o lote no executor existente e drena lotes seguintes a cada 30 s apenas para `PENDENTE` e `AGUARDANDO_IA`, isolando falhas para preservar retry dos demais itens sem bloquear o startup.
- Gate focado: 9 testes aprovados; incluído no gate completo do backend.

## T29 — Adapter OCI

Validado no commit `bb6e6272e6386100450e6feb897f876ca291afca`, usando a suíte existente do adapter.

- Gate focado: 31 testes aprovados.
- Cobertura: payload SDK, associação de ambiente/imagem, data URI, limites, timeout, throttling/HTTP, JSON/schema inválido, falhas de storage e análise individual.
- Nenhuma inferência OCI real foi chamada.

## T30 — Adapter Google

Implementado nesta execução.

- `GoogleIdTokenVerifierAdapterTest`: 9 testes com certificado RSA sintético e transporte HTTP controlado.
- Cobertura: assinatura válida, assinatura inválida, `kid` desconhecido, issuer, audience, expiração, `email_verified`, client-id ausente e falha de transporte.
- Nenhuma conta, credencial ou endpoint Google real foi usado.
- Gate focado: 9 testes aprovados; incluído no gate completo do backend.

## T31 — Health IA

Implementado nesta execução.

- `OciGenAiHealthControllerTest`: 3 testes de metadados permitidos, autenticação ausente e ausência de chamada externa.
- `OciGenAiHealthHttpIT`: bean configurado respondendo por HTTP com Spring Security real (200 autenticado e 401 anônimo).
- `ConfigEndpointSecurityTest`: health protegido sem autenticação (401) e rota ausente (404) quando o bean condicional não existe, inclusive com JWT válido.
- Nenhum segredo, compartment OCID ou inferência é exposto pelo payload; nenhuma chamada externa foi feita.
- Gate focado: 8 cenários aprovados; incluído no gate completo do backend.

Não houve chamada real a OCI, Google ou email, nem uso de credenciais de produção.

Limitação identificada: a execução inicial herdava `H2Dialect` e falhou contra Oracle por consultar `INFORMATION_SCHEMA.SEQUENCES`; o teste passou a sobrescrever explicitamente `spring.jpa.database-platform` com `org.hibernate.dialect.OracleDialect`.
