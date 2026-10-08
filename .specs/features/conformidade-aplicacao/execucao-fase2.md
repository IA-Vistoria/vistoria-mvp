
## T7: Configuração pública

Hipóteses: flags públicas são o contrato de EP01; demo true/false e Google ausente são comprovados também pelos 4 testes unitários existentes. Arquivos: PublicConfigIntegrationTest, AuthForm.test e artefatos TLC. Critério: 200 sem JWT, flags exatas e apenas dois campos públicos; falha config mantém entrada por senha. Nenhuma correção de produção necessária, testes novos já GREEN. Focado: 6 backend + 16 componente aprovados. Gate full: ./mvnw test, 353 total/352 aprovados/1 skip histórico PostgreSQL; npm test e NEXT_PUBLIC_API_URL=/api npm test, 52 aprovados em cada base. Testes existentes ConfigControllerTest:16/23/31/39 cobrem true/false/clientId/config ausente.

### Adequação: `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T7 EP01, QA-01/QA-03 | `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java:24` `.andExpect(status().isOk())` | Conforme resultado esperado |
| T7 EP01, QA-01/QA-03 | `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java:25` `.andExpect(jsonPath("$.demoMode").value(false))` | Conforme resultado esperado |
| T7 EP01, QA-01/QA-03 | `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java:26` `.andExpect(jsonPath("$.googleClientId").value("config-publico.apps.googleusercontent.com"))` | Conforme resultado esperado |
| T7 EP01, QA-01/QA-03 | `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java:29` `assertThat(fields.size()).isEqualTo(2);` | Conforme resultado esperado |
| T7 EP01, QA-01/QA-03 | `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java:30` `assertThat(fields.has("jwtSecret")).isFalse();` | Conforme resultado esperado |
| T7 EP01, QA-01/QA-03 | `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java:31` `assertThat(fields.has("password")).isFalse();` | Conforme resultado esperado |
| T7 EP01, QA-01/QA-03 | `_backend/src/test/java/br/com/vistoriapredial/config/PublicConfigIntegrationTest.java:32` `assertThat(fields.has("codigoConvite")).isFalse();` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T7 EP01, QA-01/QA-03 | Sim |
### Adequação: `_frontend/src/features/auth/AuthForm.test.tsx`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:64` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:65` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:78` `await waitFor(() => expect(register).toHaveBeenCalledWith({` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:84` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:103` `expect(await screen.findByRole("alert")).toBeDefined();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:104` `expect(senha.value).toBe("");` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:105` `expect((screen.getByLabelText("Nome completo") as HTMLInputElement).value).toBe("Ana Cliente");` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:106` `expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("ana@exemplo.com");` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:114` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:122` `expect(screen.queryByLabelText("Perfil")).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:123` `expect(screen.queryByLabelText("CREA")).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:124` `expect(screen.queryByLabelText("Código de convite")).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:125` `expect(screen.queryByText(/engenheir/i)).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:132` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:144` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:145` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:152` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:159` `expect(screen.queryByRole("button", { name: "Entrar com o Google" })).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:171` `expect(loginGoogle).toHaveBeenCalledWith("id-token-google-fake");` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:172` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:173` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:185` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:204` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:207` `expect(replace).not.toHaveBeenCalled();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:213` `expect(` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:234` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:237` `expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe(` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:247` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:248` `expect(screen.queryByRole("button", { name: "Entrar com o Google" })).toBeNull();` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:252` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T7 configuração e UI, QA-01 | `_frontend/src/features/auth/AuthForm.test.tsx:253` `expect(getSession()).toEqual(clientSession);` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T7 configuração e UI, QA-01 | Sim |

Adequação A–D: resultados específicos do contrato, estado/payload efetivos e bordas negativas; testes legados preservados. Convenções: AGENTS raiz/backend/frontend. Sem desvio da spec.

## T8: Cadastro e unicidade concorrente

Plano pré-código: adicionar RegisterIntegrationTest (9 casos) e EmailConstraintErrorTest (5 parametrizados), corrigir somente handler se a corrida retornasse 500, atualizar STATE/artefatos TLC. Expectativas derivadas de T8: persistência cliente LOCAL/nome/CREA nulo/hash BCrypt, JWT consumido em minhas; 201/400/422/409, engenharia com CREA/convite e enum inválido. RED ./mvnw -Dtest=RegisterIntegrationTest test: 8 passaram/1 falhou, corrida teve 1 criação e 5 erros 500, esperado 5 conflitos 409. RED handler: 3 constraints conhecidas retornavam 500. Causa: exception de integridade real não era traduzida, embora V1 já declare uk_tb_usuario_email. Fix mínimo no handler genérico: classificar somente metadado Hibernate da constraint conhecida, sem inspecionar payload/SQL livre; desconhecidas permanecem 500. Sem migration nem mocks de serviço/JWT/repositório. GREEN focado: 14 aprovados. Gate full ./mvnw test: 367 total/366 aprovados/1 skip histórico; frontend nas duas bases: 52 aprovados cada. Nomes Oracle comprovados pelo teste de tradução, dialeto real fica em T27. Revisão local de camadas/erros/segurança realizada; plugin backend-design citado pelo pipeline pessoal não está disponível e não houve delegação extra.

### Adequação: `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:49` `var response = register(input).andExpect(status().isCreated())` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:50` `.andExpect(jsonPath("$.nome").value("Cliente integrado"))` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:51` `.andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:52` `.andExpect(jsonPath("$.tipo").value("Bearer"))` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:53` `.andExpect(jsonPath("$.criadoAgora").value(false))` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:54` `.andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:57` `assertThat(stored.getId()).isEqualTo(json.get("usuarioId").longValue());` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:58` `assertThat(stored.getNome()).isEqualTo("Cliente integrado");` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:59` `assertThat(stored.getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE);` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:60` `assertThat(stored.getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:61` `assertThat(stored.getCrea()).isNull();` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:62` `assertThat(stored.getSenha()).startsWith("$2").isNotEqualTo(input.get("senha"));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:63` `assertThat(passwords.matches((String) input.get("senha"), stored.getSenha())).isTrue();` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:65` `.andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty());` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:71` `.andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:77` `register(input).andExpect(status().isUnprocessableEntity())` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:78` `.andExpect(jsonPath("$.errors[0].pointer").value("#/senha"));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:79` `assertThat(users.findByEmail((String) input.get("email"))).isEmpty();` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:84` `var input = payload(); register(input).andExpect(status().isCreated());` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:85` `register(input).andExpect(status().isConflict()).andExpect(jsonPath("$.status").value(409));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:91` `register(input).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("Engenheiro deve informar o CREA"));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:97` `register(input).andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:98` `assertThat(users.findByEmail((String) input.get("email"))).isEmpty();` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:105` `register(input).andExpect(status().isCreated()).andExpect(jsonPath("$.perfil").value("ROLE_ENGENHEIRO"));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:107` `assertThat(stored.getPerfil()).isEqualTo(PerfilEnum.ROLE_ENGENHEIRO);` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:108` `assertThat(stored.getCrea()).isEqualTo("CREA-TESTE");` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:114` `register(input).andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:132` `assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue(); start.countDown();` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:135` `assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:136` `assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(5);` | Conforme resultado esperado |
| T8, QA-01/QA-03/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/RegisterIntegrationTest.java:137` `assertThat(users.findAll().stream().filter(u -> u.getEmail().equals(input.get("email"))).count()).isEqualTo(1);` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T8, QA-01/QA-03/QA-05 | Sim |
### Adequação: `_backend/src/test/java/br/com/vistoriapredial/usuario/web/EmailConstraintErrorTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T8 conflito conhecido e desconhecido, QA-03 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/EmailConstraintErrorTest.java:22` `assertThat(result.getStatusCode().value()).isEqualTo(409);` | Conforme resultado esperado |
| T8 conflito conhecido e desconhecido, QA-03 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/EmailConstraintErrorTest.java:23` `assertThat(result.getBody().getDetail()).isEqualTo("Email já cadastrado");` | Conforme resultado esperado |
| T8 conflito conhecido e desconhecido, QA-03 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/EmailConstraintErrorTest.java:24` `assertThat(result.getBody().getType().toString()).isEqualTo("urn:vistoria:problem:email-already-exists");` | Conforme resultado esperado |
| T8 conflito conhecido e desconhecido, QA-03 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/EmailConstraintErrorTest.java:33` `assertThat(result.getStatusCode().value()).isEqualTo(500);` | Conforme resultado esperado |
| T8 conflito conhecido e desconhecido, QA-03 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/EmailConstraintErrorTest.java:34` `assertThat(result.getBody().getDetail()).isEqualTo("Ocorreu um erro interno inesperado.");` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T8 conflito conhecido e desconhecido, QA-03 | Sim |

Adequação A–D: resultados específicos do contrato, estado/payload efetivos e bordas negativas; testes legados preservados. Convenções: AGENTS raiz/backend/frontend. Sem desvio da spec.
