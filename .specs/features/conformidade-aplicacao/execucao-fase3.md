# Execução da fase 3

Base: f39a28c, backend 399 total/398 aprovados/1 skip histórico PostgreSQL.
TLC lido integralmente, validate_tasks sem erros. Sem chamadas externas reais.
Spring Boot, filtros/JWT, serviço e JPA reais; cada classe usa H2 próprio,
sem rollback automático que oculte eventos AFTER_COMMIT.

## T13

Hipótese: criação existente atende ao contrato; não fabricar RED onde já passa.
Arquivos: suporte de integração e CriacaoVistoriaIntegrationTest; registro, inventário,
tasks/spec/STATE. Sucesso: 201, dono/endereço/tipo/roteiro persistidos, leitura posterior,
422 estrutural e 400 JSON/enum, sem gravação em erro. Gate focado + backend completo.

Gate: focado e `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH ./_backend/mvnw -f _backend/pom.xml test`: 407 total, 406 aprovados, 1 skip histórico PostgreSQL. Sem testes legados alterados/removidos/desabilitados.

| Critério / requisito | Evidência `file:line` + assertion e valor esperado | Coberto |
| --- | --- | --- |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:28` `assertThat(created.get("clienteId").longValue()).isEqualTo(owner.getId());` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:30` `assertThat(stored.getCliente().getId()).isEqualTo(owner.getId());` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:31` `assertThat(stored.getEndereco()).isEqualTo("Rua da fixture, 123");` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:32` `assertThat(stored.getTipoImovel()).isEqualTo(TipoImovel.APARTAMENTO);` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:33` `assertThat(stored.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:34` `assertThat(stored.getVersion()).isZero();` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:35` `assertThat(stored.getDataCriacao()).isNotNull();` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:36` `assertThat(stored.getDataConclusao()).isNull();` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:37` `assertThat(stored.getPreLaudoIa()).isNull();` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:38` `assertThat(stored.getImagens()).isEmpty();` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:39` `read(owner, id).andExpect(status().isOk())` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:40` `.andExpect(jsonPath("$.id").value(id)).andExpect(jsonPath("$.clienteId").value(owner.getId()))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:41` `.andExpect(jsonPath("$.endereco").value("Rua da fixture, 123"))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:42` `.andExpect(jsonPath("$.tipoImovel").value("APARTAMENTO"))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:43` `.andExpect(jsonPath("$.status").value("EM_RASCUNHO"))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:44` `.andExpect(jsonPath("$.version").value(0)).andExpect(jsonPath("$.dataCriacao").isNotEmpty())` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:45` `.andExpect(jsonPath("$.dataConclusao").isEmpty()).andExpect(jsonPath("$.analiseIa").isEmpty())` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:46` `.andExpect(jsonPath("$.manifestacoes").isEmpty()).andExpect(jsonPath("$.imagens").isEmpty())` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:47` `.andExpect(jsonPath("$.ambientes.length()").value(2))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:48` `.andExpect(jsonPath("$.ambientes[0].id").isNumber()).andExpect(jsonPath("$.ambientes[0].tipo").value("SALA"))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:49` `.andExpect(jsonPath("$.ambientes[0].nome").value("Sala")).andExpect(jsonPath("$.ambientes[0].ordem").value(0))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:50` `.andExpect(jsonPath("$.ambientes[1].id").isNumber()).andExpect(jsonPath("$.ambientes[1].tipo").value("COZINHA"))` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:51` `.andExpect(jsonPath("$.ambientes[1].nome").value("Cozinha")).andExpect(jsonPath("$.ambientes[1].ordem").value(1));` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:59` `create(user(), input).andExpect(status().isUnprocessableEntity())` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:60` `.andExpect(jsonPath("$.errors[0].pointer").value("#/" + field));` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:61` `assertThat(inspections.count()).isEqualTo(before);` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:68` `create(user(), input).andExpect(status().isUnprocessableEntity())` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:69` `.andExpect(jsonPath("$.errors[0].pointer").value("#/ambientes/0/nome"));` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:70` `assertThat(inspections.count()).isEqualTo(before);` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:79` `.andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:80` `assertThat(inspections.count()).isEqualTo(before);` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:87` `.andExpect(status().isUnauthorized()).andExpect(jsonPath("$.status").value(401));` | Sim: valor/estado explícito na assertion |
| T13 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/CriacaoVistoriaIntegrationTest.java:88` `assertThat(inspections.count()).isEqualTo(before);` | Sim: valor/estado explícito na assertion |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções `file:line` da tabela T13, incluindo payload, erros e estado persistido | T13, requisitos da tarefa | Sim |

Adequação A–D: cada cenário do contrato possui resultado específico; estado persistido e leitura posterior onde aplicável; assertions não se limitam a contagem de mocks. Testes necessários ao contrato, convenções AGENTS backend. Nenhum desvio da spec.

Status: T13 concluída localmente; feature/verificador final continuam pendentes.
