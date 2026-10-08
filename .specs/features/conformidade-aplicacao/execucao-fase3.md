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

## T15

Hipótese: ordenação fixa por data/id evita empate instável; paginação inválida
precisa ser rejeitada. Arquivos: ListagemVistoriaIntegrationTest, controller apenas
se RED e registros TLC. Sucesso: owner/filtro/páginas/total e defaults exatos,
empate data→id DESC, página vazia, 400 status/page/size inválidos. Parâmetros
negativos/zero são inválidos, sem adicionar teto arbitrário ao size.

RED: 9 casos, 4 falhas: page/size não numéricos, page=-1 e size=0 retornavam
200 por normalização silenciosa do resolver Pageable. Correção mínima na
borda EP08: parâmetros int explícitos com defaults preservados; negativos/zero
rejeitados com 400 pelo handler existente. Sort continua fixo por dataCriacao/id.

Gate: focado e `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH ./_backend/mvnw -f _backend/pom.xml test`: 431 total, 430 aprovados, 1 skip histórico PostgreSQL. Sem testes legados alterados/removidos/desabilitados.

| Critério / requisito | Evidência `file:line` + assertion e valor esperado | Coberto |
| --- | --- | --- |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:39` `var first = json(list(owner, "?page=0&size=2&sort=endereco,asc").andExpect(status().isOk())` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:40` `.andExpect(jsonPath("$.pagina").value(0)).andExpect(jsonPath("$.tamanho").value(2))` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:41` `.andExpect(jsonPath("$.totalElementos").value(3)).andExpect(jsonPath("$.totalPaginas").value(2)));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:42` `assertThat(first.get("content").get(0).get("id").longValue()).isEqualTo(ownIds.get(2));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:43` `assertThat(first.get("content").get(1).get("id").longValue()).isEqualTo(ownIds.get(1));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:44` `var second = json(list(owner, "?page=1&size=2").andExpect(status().isOk()));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:45` `assertThat(second.get("content").size()).isEqualTo(1);` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:46` `assertThat(second.get("content").get(0).get("id").longValue()).isEqualTo(ownIds.get(0));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:47` `assertThat(first).isEqualTo(json(list(owner, "?page=0&size=2")));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:48` `assertThat(first.toString()).doesNotContain("\"id\":" + otherId + ",");` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:49` `assertThat(first.get("content").get(0).get("clienteId").longValue()).isEqualTo(owner.getId());` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:56` `list(owner, "?status=FALHA_IA").andExpect(status().isOk())` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:57` `.andExpect(jsonPath("$.totalElementos").value(1)).andExpect(jsonPath("$.content.length()").value(1))` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:58` `.andExpect(jsonPath("$.content[0].id").value(failed.get("id").longValue()))` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:59` `.andExpect(jsonPath("$.content[0].status").value("FALHA_IA"));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:60` `list(owner, "?status=EM_RASCUNHO").andExpect(jsonPath("$.content[0].id").value(draft.get("id").longValue()));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:64` `list(user(), "").andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty())` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:65` `.andExpect(jsonPath("$.pagina").value(0)).andExpect(jsonPath("$.tamanho").value(10))` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:66` `.andExpect(jsonPath("$.totalElementos").value(0)).andExpect(jsonPath("$.totalPaginas").value(0));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:71` `list(owner, "?page=9&size=2").andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty())` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:72` `.andExpect(jsonPath("$.pagina").value(9)).andExpect(jsonPath("$.totalElementos").value(1));` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:76` `list(user(), query).andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400))` | Sim: valor/estado explícito na assertion |
| T15 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:77` `.andExpect(jsonPath("$.content").doesNotExist());` | Sim: valor/estado explícito na assertion |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções `file:line` da tabela T15, incluindo payload, erros e estado persistido | T15, requisitos da tarefa | Sim |

Adequação A–D: cada cenário do contrato possui resultado específico; estado persistido e leitura posterior onde aplicável; assertions não se limitam a contagem de mocks. Testes necessários ao contrato, convenções AGENTS backend. Nenhum desvio da spec.

Status: T15 concluída localmente; feature/verificador final continuam pendentes.

## T16

Hipótese: leitura existente limita engenheiro à fila AGUARDANDO_ENGENHEIRO (409
fora da fila); owner sempre autorizado. Arquivos: ConsultaVistoriaIntegrationTest,
registros TLC. Sucesso: grafo e campos de foto corretos após commit, URL pública
sem path físico; 404/400/401/403 sem conteúdo; engenheiro 200 na fila e 409 nos
outros sete estados. Defaults e roteiro integral já comprovados T13.

Gate: focado e `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH ./_backend/mvnw -f _backend/pom.xml test`: 444 total, 443 aprovados, 1 skip histórico PostgreSQL. Sem testes legados alterados/removidos/desabilitados.

| Critério / requisito | Evidência `file:line` + assertion e valor esperado | Coberto |
| --- | --- | --- |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:26` `var after = json(read(owner, id).andExpect(status().isOk())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:27` `.andExpect(jsonPath("$.clienteId").value(owner.getId()))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:28` `.andExpect(jsonPath("$.endereco").value("Rua da fixture, 123"))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:29` `.andExpect(jsonPath("$.imagens.length()").value(1))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:30` `.andExpect(jsonPath("$.imagens[0].ambienteId").value(v.get("ambientes").get(0).get("id").longValue()))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:31` `.andExpect(jsonPath("$.imagens[0].ambienteNome").value("Sala"))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:32` `.andExpect(jsonPath("$.imagens[0].categoria").value("DETALHE"))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:33` `.andExpect(jsonPath("$.imagens[0].protocoloItem").value("SALA_DETALHE"))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:34` `.andExpect(jsonPath("$.imagens[0].dataUpload").isNotEmpty())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:35` `.andExpect(jsonPath("$.imagens[0].statusAnalise").value("PENDENTE"))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:36` `.andExpect(jsonPath("$.imagens[0].url").doesNotExist()));` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:38` `assertThat(after.get("imagens").get(0).get("conteudoUrl").asText())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:40` `assertThat(after.toString()).doesNotContain("diretorio-privado", "foto-fixture.jpg", "hash-fixture", "senha", "token");` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:44` `read(user(), Long.MAX_VALUE).andExpect(status().isNotFound()).andExpect(jsonPath("$.status").value(404))` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:45` `.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:50` `.andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:55` `mvc.perform(get("/api/vistorias/" + v.get("id").longValue())).andExpect(status().isUnauthorized())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:56` `.andExpect(jsonPath("$.status").value(401)).andExpect(jsonPath("$.endereco").doesNotExist());` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:61` `var denied = read(user(), v.get("id").longValue()).andExpect(status().isForbidden())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:62` `.andExpect(jsonPath("$.status").value(403)).andExpect(jsonPath("$.ambientes").doesNotExist())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:64` `assertThat(denied.getContentAsString()).doesNotContain("Rua da fixture", "Sala", "Cozinha", "clienteId");` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:70` `read(user(PerfilEnum.ROLE_ENGENHEIRO), id).andExpect(status().isOk())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:71` `.andExpect(jsonPath("$.id").value(id)).andExpect(jsonPath("$.status").value("AGUARDANDO_ENGENHEIRO"));` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:78` `read(user(PerfilEnum.ROLE_ENGENHEIRO), id).andExpect(status().isConflict())` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:79` `.andExpect(jsonPath("$.status").value(409)).andExpect(jsonPath("$.ambientes").doesNotExist());` | Sim: valor/estado explícito na assertion |
| T16 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConsultaVistoriaIntegrationTest.java:80` `assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(state);` | Sim: valor/estado explícito na assertion |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções `file:line` da tabela T16, incluindo payload, erros e estado persistido | T16, requisitos da tarefa | Sim |

Adequação A–D: cada cenário do contrato possui resultado específico; estado persistido e leitura posterior onde aplicável; assertions não se limitam a contagem de mocks. Testes necessários ao contrato, convenções AGENTS backend. Nenhum desvio da spec.

Status: T16 concluída localmente; feature/verificador final continuam pendentes.

## T17

Hipótese: upload e flush já compensam falha imediata, mas rollback depois do
retorno pode deixar arquivo órfão. Arquivos: FotosIntegrationSupport,
UploadVistoriaIntegrationTest, VistoriaService se RED; registros TLC.
Sucesso: multipart HTTP real (porta aleatória) + storage temporário + JPA,
JPEG/PNG/WebP e bytes íntegros; 7 MiB/+1, MIME/signature/vazio, nomes de travessia
neutralizados, IDs/categoria/owner/estado; repetição preserva arquivos distintos;
falha pontual de flush e rollback real depois do flush não deixam arquivo/registro
nem chamada IA. Mock somente porta IA e falha pontual do repository spy, que
normalmente delega ao banco. Awaitility com deadline drena async antes do TempDir.

RED: 20 casos, 1 falha no rollback real depois do upload/flush: registro sumiu,
IA não foi disparada, arquivo persistiu (conjunto de paths ganhou arquivo da
vistoria 6). Correção: registrar compensação afterCompletion para término sem
commit. Catch imediato de flush preservado. Falha da compensação é registrada
em log com ID operacional e causa; nenhuma resposta de sucesso fabricada.

Cenários adicionais: concorrência HTTP real com barreira (200 ou conflito409,
nenhum arquivo órfão) e I/O real com diretório temporariamente movido/restaurado.
RED I/O: 500 esperado, 400 observado no handler legado. Correção mínima distingue
IOException como causa: 500/detail seguro; path inválido sem IOException mantém400.
Uma execução ampliada observou consulta intermitente de analiseJson null após
status concluído; os três formatos isolados passaram. Investigação/revalidação
com suíte completa mantém esse sinal registrado sem enfraquecer assertions.

Investigação controlada: latches seguram IA da primeira foto e storage do segundo
upload depois de carregar o agregado; IA conclui antes do segundo flush.
`segundoUploadNaoSobrescreveAnaliseConcluidaDuranteArmazenamento` passou,
preservando status CONCLUIDA e JSON original. Não confirmou hipótese de cascade
sobrescrevendo resultado nesse interleaving; nenhuma correção especulativa aplicada.

Gate: focado e `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH ./_backend/mvnw -f _backend/pom.xml test`: 467 total, 466 aprovados, 1 skip histórico PostgreSQL. Sem testes legados alterados/removidos/desabilitados.

| Critério / requisito | Evidência `file:line` + assertion e valor esperado | Coberto |
| --- | --- | --- |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:41` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:44` `assertThat(uploaded.get("ambienteId").longValue()).isEqualTo(room);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:45` `assertThat(uploaded.get("ambienteNome").asText()).isEqualTo("Sala");` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:46` `assertThat(uploaded.get("categoria").asText()).isEqualTo("DETALHE");` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:47` `assertThat(uploaded.get("protocoloItem").asText()).isEqualTo("SALA_DETALHE");` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:48` `assertThat(uploaded.get("dataUpload").asText()).isNotBlank();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:50` `assertThat(stored.getVistoria().getId()).isEqualTo(id);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:51` `assertThat(stored.getAmbiente().getId()).isEqualTo(room);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:52` `assertThat(stored.getCategoria()).isEqualTo(CategoriaEvidencia.DETALHE);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:53` `assertThat(stored.getProtocoloItem()).isEqualTo("SALA_DETALHE");` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:55` `assertThat(name).startsWith(id + "_").doesNotContain("..", "fora-de-upload");` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:56` `assertThat(Files.readAllBytes(uploads.resolve(name))).isEqualTo(bytes);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:57` `assertThat(uploads.resolve(name).normalize().getParent()).isEqualTo(uploads);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:59` `assertThat(images.findById(imageId).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA));` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:60` `assertThat(mapper.readTree(images.findById(imageId).orElseThrow().getAnaliseJson()).get("storagePath").asText()).isEqualTo(stored.getUrl());` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:66` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:69` `assertThat(Files.readAllBytes(uploads.resolve(Path.of(stored.getUrl()).getFileName()))).isEqualTo(bytes);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:89` `assertThat(response.statusCode()).isEqualTo(422);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:90` `assertThat(mapper.readTree(response.body()).get("status").intValue()).isEqualTo(422);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:91` `assertThat(images.count()).isEqualTo(count);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:92` `assertThat(storedFiles()).isEqualTo(files);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:103` `assertThat(response.statusCode()).isEqualTo(expected);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:104` `assertThat(images.count()).isEqualTo(count);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:105` `assertThat(storedFiles()).isEqualTo(files);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:111` `assertThat(upload(owner, id, room, "VISAO_GERAL", "fixture.jpg", "image/jpeg", bytes).statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:113` `assertThat(second.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:115` `assertThat(stored).hasSize(2);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:116` `assertThat(stored).extracting(ImagemVistoria::getUrl).doesNotHaveDuplicates();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:117` `for (var image : stored) assertThat(Files.readAllBytes(uploads.resolve(Path.of(image.getUrl()).getFileName()))).isEqualTo(bytes);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:134` `assertThat(ready.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue(); start.countDown();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:137` `assertThat(statuses).allMatch(code -> code == 200 \|\| code == 409).contains(200);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:139` `assertThat(stored).hasSize((int) statuses.stream().filter(code -> code == 200).count());` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:141` `assertThat(newFiles).hasSize(stored.size());` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:142` `for (var image : stored) assertThat(Files.readAllBytes(uploads.resolve(Path.of(image.getUrl()).getFileName()))).isEqualTo(bytes);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:163` `assertThat(first.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:165` `assertThat(iaStarted.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:172` `assertThat(storageStarted.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:175` `assertThat(images.findById(firstId).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA));` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:177` `assertThat(original).isNotBlank();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:179` `assertThat(second.get(15, java.util.concurrent.TimeUnit.SECONDS).statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:181` `assertThat(images.findById(firstId).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:182` `assertThat(images.findById(firstId).orElseThrow().getAnaliseJson()).isEqualTo(original);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:183` `assertThat(inspections.findById(id).orElseThrow().getImagens()).hasSize(2);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:197` `assertThat(response.statusCode()).isEqualTo(500);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:198` `assertThat(mapper.readTree(response.body()).get("detail").asText()).isEqualTo("Não foi possível acessar o armazenamento da evidência.");` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:199` `assertThat(new String(response.body(), java.nio.charset.StandardCharsets.UTF_8)).doesNotContain(uploads.toString(), "fixture.jpg", "NoSuchFileException");` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:200` `assertThat(images.count()).isEqualTo(count);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:201` `assertThat(inspections.findById(id).orElseThrow().getImagens()).isEmpty();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:205` `assertThat(storedFiles()).isEqualTo(files);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:213` `assertThat(response.statusCode()).isEqualTo(500);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:214` `assertThat(images.count()).isEqualTo(count);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:215` `assertThat(storedFiles()).isEqualTo(files);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:216` `assertThat(inspections.findById(id).orElseThrow().getImagens()).isEmpty();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:226` `assertThat(images.count()).isEqualTo(count + 1);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:229` `assertThat(images.count()).isEqualTo(count);` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:230` `assertThat(inspections.findById(id).orElseThrow().getImagens()).isEmpty();` | Sim: valor/estado explícito na assertion |
| T17 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/UploadVistoriaIntegrationTest.java:231` `assertThat(storedFiles()).isEqualTo(files);` | Sim: valor/estado explícito na assertion |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções `file:line` da tabela T17, incluindo payload, erros e estado persistido | T17, requisitos da tarefa | Sim |

Adequação A–D: cada cenário do contrato possui resultado específico; estado persistido e leitura posterior onde aplicável; assertions não se limitam a contagem de mocks. Testes necessários ao contrato, convenções AGENTS backend. Nenhum desvio da spec.

Status: T17 concluída localmente; feature/verificador final continuam pendentes.

## T18

Hipótese: armazenamento e rota autenticada preservam bytes/cache e isolam IDs.
Arquivos: ConteudoFotoIntegrationTest, helper HTTP em FotosIntegrationSupport,
registros TLC. Sucesso: bytes JPEG/PNG/WebP exatamente iguais pelo HTTP real,
MIME/length/no-store/private; owner403, mismatch404, arquivo/imagem/vistoria ausentes404,
401/400, caminho físico inacessível404, path persistido com travessia rejeitado400
sem leitura fora da raiz, engenheiro409 fora da fila e bytes200 quando permitido.

Gate: focado e `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH ./_backend/mvnw -f _backend/pom.xml test`: 480 total, 479 aprovados, 1 skip histórico PostgreSQL. Sem testes legados alterados/removidos/desabilitados.

| Critério / requisito | Evidência `file:line` + assertion e valor esperado | Coberto |
| --- | --- | --- |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:26` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:32` `assertThat(response.statusCode()).isEqualTo(status);` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:33` `assertThat(response.headers().firstValue("Content-Type").orElseThrow()).startsWith("application/problem+json");` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:34` `assertThat(mapper.readTree(response.body()).get("status").intValue()).isEqualTo(status);` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:35` `assertThat(new String(response.body(), StandardCharsets.UTF_8)).doesNotContain(uploads.toString(), "fixture.jpg", "hash-fixture");` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:41` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:42` `assertThat(response.body()).isEqualTo(photo.bytes());` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:43` `assertThat(response.headers().firstValue("Content-Type").orElseThrow()).isEqualTo(mime);` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:44` `assertThat(response.headers().firstValue("Content-Length").orElseThrow()).isEqualTo(Integer.toString(photo.bytes().length));` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:45` `assertThat(response.headers().firstValue("Cache-Control").orElseThrow()).contains("no-store", "private");` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:51` `assertThat(response.body()).isNotEqualTo(photo.bytes());` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:78` `assertThat(Files.readAllBytes(uploads.resolve(Path.of(path).getFileName()))).isEqualTo(photo.bytes());` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:92` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T18 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ConteudoFotoIntegrationTest.java:93` `assertThat(response.body()).isEqualTo(photo.bytes());` | Sim: valor/estado explícito na assertion |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções `file:line` da tabela T18, incluindo payload, erros e estado persistido | T18, requisitos da tarefa | Sim |

Adequação A–D: cada cenário do contrato possui resultado específico; estado persistido e leitura posterior onde aplicável; assertions não se limitam a contagem de mocks. Testes necessários ao contrato, convenções AGENTS backend. Nenhum desvio da spec.

Status: T18 concluída localmente; feature/verificador final continuam pendentes.

## T19

Hipótese: consulta reflete estado da imagem, mas processamento individual não
valida schema/association antes de concluir. Arquivos: AnaliseFotoIntegrationTest,
ImagemAnaliseService se RED, registros TLC. Sucesso: PENDENTE/PROCESSANDO/CONCLUIDA/FALHOU
persistidos e expostos corretamente; payload completo de achado associado à imagem,
isolamento/IDs/engenheiro e sem sucesso fictício diante de JSON/schema/path/texto
inválidos ou timeout. Listener AFTER_COMMIT real e porta IA controlada, sem rollback
automático; latches e deadline para PROCESSANDO. Estado completo da vistoria continua
em rascunho até submissão, que é T20.

RED: 17 casos, 4 falhas: JSON malformado, schema sem qualidade, caminho de outra
foto e resumo>2000 eram persistidos CONCLUIDA. Correção mínima: deserializar com
record canônico (validações existentes) e comparar storagePath com evidência
antes de registrar sucesso. Consulta e reaproveitamento também validam associação.
Runtime inválido usa fluxo de falha existente, persistindo FALHOU/json null.

Gate: focado e `JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH bash scripts/check-quality.sh`: 499 total, 498 aprovados, 1 skip histórico PostgreSQL. Sem testes legados alterados/removidos/desabilitados.

| Critério / requisito | Evidência `file:line` + assertion e valor esperado | Coberto |
| --- | --- | --- |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:34` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:55` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:57` `assertThat(json.get("statusAnalise").asText()).isEqualTo(state);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:58` `assertThat(json.get("resumoGeral").isNull()).isTrue();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:59` `assertThat(json.get("achados").size()).isZero();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:60` `assertThat(images.findById(imageId).orElseThrow().getStatusAnalise().name()).isEqualTo(state);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:61` `assertThat(images.findById(imageId).orElseThrow().getAnaliseJson()).isNull();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:75` `assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:77` `assertThat(processing.get("statusAnalise").asText()).isEqualTo("PROCESSANDO");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:78` `assertThat(processing.get("achados").size()).isZero();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:79` `assertThat(images.findById(photo.image()).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.PROCESSANDO);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:83` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:85` `assertThat(json.get("statusAnalise").asText()).isEqualTo("CONCLUIDA");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:86` `assertThat(json.get("resumoGeral").asText()).isEqualTo("Fissura da foto " + photo.image());` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:87` `assertThat(json.get("achados").size()).isEqualTo(1);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:89` `assertThat(finding.get("indice").intValue()).isZero();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:90` `assertThat(finding.get("tipo").asText()).isEqualTo("FISSURA");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:91` `assertThat(finding.get("descricao").asText()).isEqualTo("Fissura na parede");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:92` `assertThat(finding.get("gravidade").asText()).isEqualTo("MEDIA");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:93` `assertThat(finding.get("confianca").asText()).isEqualTo("ALTA");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:94` `assertThat(finding.get("localizacao").asText()).isEqualTo("Parede esquerda");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:95` `assertThat(finding.get("mensagemGuiada").asText()).isEqualTo("Fotografe mais perto");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:96` `assertThat(finding.get("areaMarcada").get("x").doubleValue()).isEqualTo(0.1);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:97` `assertThat(finding.get("areaMarcada").get("y").doubleValue()).isEqualTo(0.2);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:98` `assertThat(finding.get("areaMarcada").get("largura").doubleValue()).isEqualTo(0.3);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:99` `assertThat(finding.get("areaMarcada").get("altura").doubleValue()).isEqualTo(0.4);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:101` `assertThat(stored.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:102` `assertThat(mapper.readTree(stored.getAnaliseJson()).get("storagePath").asText()).isEqualTo(stored.getUrl());` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:103` `assertThat(inspections.findById(photo.inspection()).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:104` `assertThat(json.toString()).doesNotContain(stored.getUrl(), "hash-fixture", "storagePath");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:120` `assertThat(stored.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.FALHOU);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:121` `assertThat(stored.getAnaliseJson()).isNull();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:123` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:125` `assertThat(json.get("statusAnalise").asText()).isEqualTo("FALHOU");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:126` `assertThat(json.get("resumoGeral").isNull()).isTrue();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:127` `assertThat(json.get("achados").size()).isZero();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:128` `assertThat(inspections.findById(photo.inspection()).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:140` `assertThat(response.statusCode()).isEqualTo(500);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:141` `assertThat(mapper.readTree(response.body()).get("achados")).isNull();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:142` `assertThat(new String(response.body(), java.nio.charset.StandardCharsets.UTF_8))` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:150` `assertThat(result.get("resumoGeral").asText()).isEqualTo("Fissura da foto " + second.image());` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:151` `assertThat(result.get("resumoGeral").asText()).isNotEqualTo("Fissura da foto " + first.image());` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:157` `assertThat(response.statusCode()).isEqualTo(403);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:158` `assertThat(mapper.readTree(response.body()).get("achados")).isNull();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:159` `assertThat(new String(response.body(), java.nio.charset.StandardCharsets.UTF_8)).doesNotContain("Ambiente visível", "resumoGeral");` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:172` `assertThat(response.statusCode()).isEqualTo(status);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:173` `assertThat(mapper.readTree(response.body()).get("status").intValue()).isEqualTo(status);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:174` `assertThat(mapper.readTree(response.body()).get("achados")).isNull();` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:179` `assertThat(httpGet(engineer, photo.path()).statusCode()).isEqualTo(409);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:182` `assertThat(response.statusCode()).isEqualTo(200);` | Sim: valor/estado explícito na assertion |
| T19 / contrato e ACs indicados na tarefa | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/AnaliseFotoIntegrationTest.java:183` `assertThat(mapper.readTree(response.body()).get("statusAnalise").asText()).isEqualTo("CONCLUIDA");` | Sim: valor/estado explícito na assertion |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções `file:line` da tabela T19, incluindo payload, erros e estado persistido | T19, requisitos da tarefa | Sim |

Adequação A–D: cada cenário do contrato possui resultado específico; estado persistido e leitura posterior onde aplicável; assertions não se limitam a contagem de mocks. Testes necessários ao contrato, convenções AGENTS backend. Nenhum desvio da spec.

Status: T19 concluída localmente; feature/verificador final continuam pendentes.

Focado T19: `./_backend/mvnw -f _backend/pom.xml -Dtest=AnaliseFotoIntegrationTest,ImagemAnaliseServiceTest test` com Java21, 26 aprovados (19 novos+7 existentes).
Gate build T19: `bash scripts/check-quality.sh`, exit0: backend verify499/498 aprovados/1 skip histórico, frontend56 nas bases absoluta e /api,
lint, tsc e build aprovados; infra14 aprovados. validate_spec/tasks sem erros.
Logs de falhas esperadas de I/O/IA/corrupção fazem parte das fixtures, não falhas do gate.

## T45

Hipótese confirmada por revisão: ints explícitos T15 removeram o teto padrão de
2000 do PageableHandlerMethodArgumentResolver. Arquivos: controller,
PaginacaoLimiteIntegrationTest e registros TLC. Sucesso: preservar clamp em2000
(comportamento anterior), inclusive size2147483647; casos inválidos400 e ordem
fixa de T15 permanecem. Gate focado (3 novos +9 existentes) e build completo.

RED T45: 3 casos, 2 falhas: tamanho2001 e2147483647 retornados, esperado2000.
Correção mínima: constante2000 e Math.min no PageRequest, preservando clamp
anterior e a validação400 de T15. Nenhuma alteração em teste já existente.

Gate T45 focado: Java21 + `./_backend/mvnw -f _backend/pom.xml -Dtest=PaginacaoLimiteIntegrationTest,ListagemVistoriaIntegrationTest test`:12 aprovados.
Gate build final: Java21 + `bash scripts/check-quality.sh`:exit0, backend verify502 total/501 aprovados/1 skip históricoPostgreSQL;
frontend56 em base absoluta e56 em/api, lint/tsc/build aprovados; infra14 aprovados.

| Critério / AC | Evidência `file:line` e assertion | Valor esperado | Coberto |
| --- | --- | --- | --- |
| T45/QA-03 preservar clamp2000 em2000/2001/2147483647 | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/PaginacaoLimiteIntegrationTest.java:20` `.andExpect(jsonPath("$.tamanho").value(2000))` | 2000 em todos os três casos | Sim |
| T45 preservar sucesso/envelope | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/PaginacaoLimiteIntegrationTest.java:19` `.andExpect(status().isOk())`; linhas21–23, pagina0/total0/content vazio | 200, pagina0, total0, [] | Sim |
| T45 conservar inválidos de T15 | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:76` `.andExpect(status().isBadRequest())` e `jsonPath("$.status").value(400)` | 400 em status/page/size inconversíveis, page negativo e size zero | Sim |
| T45 conservar ordem/isolamento de T15 | `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ListagemVistoriaIntegrationTest.java:42` `.isEqualTo(ownIds.get(2))`; linha43 `.isEqualTo(ownIds.get(1))`; linha49 `.isEqualTo(owner.getId())` | Data empatada→id DESC; somente owner | Sim |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Assertions de PaginacaoLimiteIntegrationTest:19–23 e regressões T15 citadas acima | T45/QA-03/QA-06 preservar teto e contrato | Sim |

Adequação A–D: três cenários de teto com resultado específico, regressão de
validação/ordem/owner executada; nenhum teste existente alterado. Convenções AGENTS
backend, sem desvio de spec. Status: T45 concluída localmente.

## Fechamento da fase 3

T13–T19 e correção adicionalT45 concluídas, 103 casos backend acrescentados,
zero testes legados removidos/enfraquecidos/desabilitados. Sem dependências,
migrations ou chamadas externas reais. Testes de fotos usam porta HTTP real,
JPA/H2 de cada classe e TempDir real; IA substituída somente em sua porta.
O spy do repository T17 delega normalmente e injeta apenas a falha pontual de
flush; compensation também comprovada com rollback real e sem spy da regra.
Async é drenado com deadline antes da limpeza do storage temporário.

| Tarefa | Commit local | Novos casos | Gate backend total |
| --- | --- | --- | --- |
| T13 | 88e1319 | 8 | 407/406 aprovados/1 skip |
| T14 | f05b797 | 15 | 422/421 aprovados/1 skip |
| T15 | 330c2ca | 9 | 431/430 aprovados/1 skip |
| T16 | 8352042 | 13 | 444/443 aprovados/1 skip |
| T17 | e0bf8ca | 23 | 467/466 aprovados/1 skip |
| T18 | 93143c5 | 13 | 480/479 aprovados/1 skip |
| T19 | 37518c5 | 19 | 499/498 aprovados/1 skip |
| T45 | cb36e7f | 3 | 502/501 aprovados/1 skip |

Falhas corrigidas com RED→GREEN: elemento null no roteiro500→422; paginação
inválida200→400; arquivo órfão após rollback; I/O400→500 seguro; análise inválida
CONCLUIDA→FALHOU; teto2000 perdido e restaurado. Contratos que já passavam não
receberam alterações de produção para fabricar RED.

Limites reais: H2 não comprova Oracle, E2E/proxy e serviços Google/OCI não foram
executados nesta fase, assim como deploy/push/wallet. Verificador da feature
permanece emT44, pois T20+ ainda restam. O sinal único de analiseJson null emT17
permanece registrado: não repetiu nos focados e gates posteriores nem no
interleaving controlado; nenhuma causa ou correção especulativa declarada.
Mudanças concorrentes AGENTS/CLAUDE/docs continuam fora do stage.

## T46: Conferir referências documentais da fase

Hipótese: três números de linha na tabela manualT45 estavam deslocados, e a
tabelaT17 substituiu OR lógico por barras na renderização Markdown.
Arquivos: somente registros TLC tasks/spec/inventário/STATE e este relatório.
Sucesso: referências apontam às assertions reais, operadores preservados com
escape Markdown, sem alterar código/testes nem reescrever commits anteriores.
Gate documental: confira snippets contra as fontes, validate_spec/tasks e diffcheck.

Correção: T45 ordem/owner agora cita42/43/49, envelope cita caminho completo;
T17 preserva OR lógico na expressão de status permitidos. Todos os snippets
`file:line` que reproduzem assertions no relatório foram conferidos contra as
linhas reais; resultado do comando documental registrado abaixo.

| Critério | Evidência | Resultado |
| --- | --- | --- |
| T46/QA-01/QA-02 referências coerentes | Conferência Python do texto das assertions contra arquivo/linha reais; validators TLC e git diffcheck | Referências existentes e assertions presentes; zero alteração do produto |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Checks documentais acima | T46/QA-01/QA-02 fidelidade das evidências | Sim |

Adequação: tarefa documental, sem testes novos ou alterados; gate do produto
permanece o final T45 (502/501/1skip, frontend56 por base, infra14). Status:T46
concluída. A correção documental é commit adicional, sem reescrever histórico.

Gate documental T46: 235 snippets file:line conferidos contra assertions reais; validate_spec/tasks sem erros; git diffcheck aprovado.
