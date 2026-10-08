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

## T14

Hipótese: edição existente preserva atomicidade. Arquivos: RoteiroVistoriaIntegrationTest,
DTOs apenas se RED de validação, registros TLC. Sucesso: reorder/rename/add/remove
persistidos, 422 IDs duplicados/alheios/DTO inválido, 409 foto/estado/versão, 403 owner,
sem alteração parcial em nenhuma rejeição. Eventos não são simulados nesta tarefa.

RED: focado executou 14 casos, 1 falha `dtoInvalidoNaoAlteraGrafo[nulo]`:
422 esperado, 500 observado. Causa: `@Valid` não impedia elemento null e
`toCommand()` desreferenciava o item. Correção mínima: `@NotNull` no elemento
da lista dos dois DTOs que compartilham esse contrato; caso de criação também
adicionado. Erro inicial de compilação da fixture usou enum inexistente,
corrigido para AGUARDANDO_IA, sem alteração de expectativa.

Gate: focado e `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH ./_backend/mvnw -f _backend/pom.xml test`: 422 total, 421 aprovados, 1 skip histórico PostgreSQL. Sem testes legados alterados/removidos/desabilitados.

| Critério / requisito | Evidência `file:line` + assertion e valor esperado | Coberto |
| --- | --- | --- |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:34` `var after = json(read(owner, before.get("id").longValue()).andExpect(status().isOk()));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:35` `assertThat(after.get("ambientes")).isEqualTo(before.get("ambientes"));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:36` `assertThat(after.get("tipoImovel")).isEqualTo(before.get("tipoImovel"));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:37` `assertThat(after.get("version")).isEqualTo(before.get("version"));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:44` `Map.of("tipo", "QUARTO", "nome", "Quarto novo")))).andExpect(status().isOk()));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:45` `assertThat(edited.get("version").longValue()).isGreaterThan(v.get("version").longValue());` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:46` `var after = json(read(owner, id).andExpect(status().isOk()));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:47` `assertThat(after.get("tipoImovel").asText()).isEqualTo("CASA");` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:48` `assertThat(after.get("ambientes").size()).isEqualTo(2);` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:49` `assertThat(after.get("ambientes").get(0).get("id").longValue()).isEqualTo(keptId);` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:50` `assertThat(after.get("ambientes").get(0).get("nome").asText()).isEqualTo("Cozinha nova");` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:51` `assertThat(after.get("ambientes").get(0).get("ordem").intValue()).isZero();` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:52` `assertThat(after.get("ambientes").get(1).get("tipo").asText()).isEqualTo("QUARTO");` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:53` `assertThat(after.get("ambientes").get(1).get("nome").asText()).isEqualTo("Quarto novo");` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:54` `assertThat(after.get("ambientes").get(1).get("ordem").intValue()).isEqualTo(1);` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:55` `assertThat(after.get("ambientes").get(1).get("id").longValue()).isNotEqualTo(v.get("ambientes").get(0).get("id").longValue());` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:67` `.andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.status").value(422));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:83` `edit(owner, v.get("id").longValue(), input).andExpect(status().isUnprocessableEntity());` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:90` `create(user(), input).andExpect(status().isUnprocessableEntity())` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:91` `.andExpect(jsonPath("$.errors[0].pointer").value("#/ambientes/0"));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:92` `assertThat(inspections.count()).isEqualTo(before);` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:101` `.andExpect(status().isConflict()).andExpect(jsonPath("$.status").value(409));` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:103` `assertThat(inspections.findById(id).orElseThrow().getImagens()).hasSize(1);` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:108` `edit(owner, id, update(v, List.of(item(v.get("ambientes").get(0), "Sala nova")))).andExpect(status().isOk());` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:110` `edit(owner, id, update(v, List.of(item(v.get("ambientes").get(0), "Sobrescrever")))).andExpect(status().isConflict());` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:118` `edit(owner, id, update(v, List.of(item(v.get("ambientes").get(0), "Sala nova")))).andExpect(status().isConflict());` | Sim: valor/estado explícito na assertion |
| T14 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RoteiroVistoriaIntegrationTest.java:125` `.andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));` | Sim: valor/estado explícito na assertion |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções `file:line` da tabela T14, incluindo payload, erros e estado persistido | T14, requisitos da tarefa | Sim |

Adequação A–D: cada cenário do contrato possui resultado específico; estado persistido e leitura posterior onde aplicável; assertions não se limitam a contagem de mocks. Testes necessários ao contrato, convenções AGENTS backend. Nenhum desvio da spec.

Status: T14 concluída localmente; feature/verificador final continuam pendentes.
