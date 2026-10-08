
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

## T9: Login por senha

Hipóteses/arquivos antes da alteração: contrato já implementado, ampliar LoginIntegrationTest e AuthForm.test, sem alterar autenticação se casos esperados forem verdes. Seis cenários backend derivados de EP03: conta LOCAL persistida com BCrypt, JWT consumido e payload correspondente; senha incorreta/ausente/GOOGLE exclusivo 401 sem token; DTO422 com ponteiros; JSON400 seguro. UI: falha401/500 não cria sessão, não navega e limpa senha. Serviços, banco e JWT reais. Focado backend6 e componente18 aprovados; nenhuma correção de produção necessária. Gate full ./mvnw test:373 total/372 aprovados/1 skip histórico; frontend padrão e /api:54 aprovados cada. Testes legados intactos.

### Adequação: `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:44` `var response = login(user.getEmail(), "SenhaDeTeste123!").andExpect(status().isOk())` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:45` `.andExpect(jsonPath("$.usuarioId").value(user.getId()))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:46` `.andExpect(jsonPath("$.nome").value("Conta local"))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:47` `.andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:48` `.andExpect(jsonPath("$.tipo").value("Bearer"))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:49` `.andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:52` `.andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty());` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:53` `assertThat(users.findById(user.getId()).orElseThrow().getSenha()).isEqualTo(user.getSenha());` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:59` `login(user.getEmail(), "SenhaIncorreta123!").andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:60` `.andExpect(jsonPath("$.detail").value("Credenciais inválidas"))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:61` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:66` `login(UUID.randomUUID() + "@example.test", "SenhaDeTeste123!").andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:67` `.andExpect(jsonPath("$.detail").value("Credenciais inválidas"))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:68` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:74` `login(user.getEmail(), "SenhaDeTeste123!").andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:75` `.andExpect(jsonPath("$.detail").value("Credenciais inválidas"))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:76` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:77` `assertThat(users.findById(user.getId()).orElseThrow().getSenha()).isNull();` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:82` `login("email-invalido", "").andExpect(status().isUnprocessableEntity())` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:83` `.andExpect(jsonPath("$.errors[0].pointer").value("#/email"))` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:84` `.andExpect(jsonPath("$.errors[1].pointer").value("#/senha"));` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:90` `.andExpect(status().isBadRequest())` | Conforme resultado esperado |
| T9 EP03, QA-01/QA-05 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/LoginIntegrationTest.java:91` `.andExpect(jsonPath("$.detail").value("O corpo da requisição contém JSON inválido ou incompatível."));` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T9 EP03, QA-01/QA-05 | Sim |
### Adequação: `_frontend/src/features/auth/AuthForm.test.tsx`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:64` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:65` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:78` `await waitFor(() => expect(register).toHaveBeenCalledWith({` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:84` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:103` `expect(await screen.findByRole("alert")).toBeDefined();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:104` `expect(senha.value).toBe("");` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:105` `expect((screen.getByLabelText("Nome completo") as HTMLInputElement).value).toBe("Ana Cliente");` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:106` `expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("ana@exemplo.com");` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:114` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:122` `expect(screen.queryByLabelText("Perfil")).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:123` `expect(screen.queryByLabelText("CREA")).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:124` `expect(screen.queryByLabelText("Código de convite")).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:125` `expect(screen.queryByText(/engenheir/i)).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:132` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:144` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:145` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:152` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:159` `expect(screen.queryByRole("button", { name: "Entrar com o Google" })).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:171` `expect(loginGoogle).toHaveBeenCalledWith("id-token-google-fake");` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:172` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:173` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:185` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:204` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:207` `expect(replace).not.toHaveBeenCalled();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:213` `expect(` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:234` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:237` `expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe(` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:247` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:248` `expect(screen.queryByRole("button", { name: "Entrar com o Google" })).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:252` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:253` `expect(getSession()).toEqual(clientSession);` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:266` `expect((await screen.findByRole("alert")).textContent).toBe("Não foi possível autenticar.");` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:267` `expect(getSession()).toBeNull();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:268` `expect(replace).not.toHaveBeenCalled();` | Conforme resultado esperado |
| T9 UI sem sessão fictícia, QA-03/QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:269` `expect((screen.getByLabelText("Senha") as HTMLInputElement).value).toBe("");` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T9 UI sem sessão fictícia, QA-03/QA-05 | Sim |

Adequação A–D: resultados específicos do contrato, estado/payload efetivos e bordas negativas; testes legados preservados. Convenções: AGENTS raiz/backend/frontend. Sem desvio da spec.

## T10: Google na aplicação

Pré-implementação: somente GoogleLoginIntegrationTest, GoogleUnconfiguredIntegrationTest e artefatos TLC; hipótese de contrato existente, sem mudar produção se resultados forem verdes. Oito cenários: primeira conta GOOGLE/sem senha/ROLE_CLIENTE/dados reais/criadoAgora; JWT cria e consulta vistoria de dono correspondente; repetição mesmoID/uma conta/criadoAgora false; contaLOCAL mantém provider e senha; email não verificado401 sem persistência; token externo inválido401 sem persistência; DTO422; JSON400; sem config401 e config pública vazia. Mock apenas GoogleTokenVerifier (porta externa); adapter real usado para config ausente, sem rede. Focado8 aprovados. Gate full ./mvnw test:381 total/380 aprovados/1 skip; frontend54 aprovados nas duas bases. Nenhuma correção de produção necessária. Google real e assinatura/transporte controlado têm tarefas posteriores, não inferidos desta prova de aplicação.

### Adequação: `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:52` `var response = login("google-test-token").andExpect(status().isOk())` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:53` `.andExpect(jsonPath("$.criadoAgora").value(true))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:54` `.andExpect(jsonPath("$.nome").value("Conta Google"))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:55` `.andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:56` `.andExpect(jsonPath("$.tipo").value("Bearer"))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:57` `.andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:60` `assertThat(json.get("usuarioId").longValue()).isEqualTo(user.getId());` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:61` `assertThat(user.getNome()).isEqualTo("Conta Google");` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:62` `assertThat(user.getEmail()).isEqualTo(email);` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:63` `assertThat(user.getSenha()).isNull();` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:64` `assertThat(user.getAuthProvider()).isEqualTo(AuthProviderEnum.GOOGLE);` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:65` `assertThat(user.getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE);` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:73` `.andExpect(status().isCreated()).andReturn().getResponse();` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:76` `.andExpect(status().isOk()).andExpect(jsonPath("$.endereco").value("Imóvel Google"));` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:77` `assertThat(inspections.findById(id).orElseThrow().getCliente().getId()).isEqualTo(user.getId());` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:83` `var first = mapper.readTree(login("google-test-token").andExpect(status().isOk()).andReturn().getResponse().getContentAsString());` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:84` `login("google-test-token").andExpect(status().isOk())` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:85` `.andExpect(jsonPath("$.criadoAgora").value(false))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:86` `.andExpect(jsonPath("$.usuarioId").value(first.get("usuarioId").asLong()));` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:87` `assertThat(users.findAll().stream().filter(u -> u.getEmail().equals(email)).count()).isEqualTo(1);` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:94` `login("google-test-token").andExpect(status().isOk())` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:95` `.andExpect(jsonPath("$.criadoAgora").value(false))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:96` `.andExpect(jsonPath("$.usuarioId").value(local.getId()))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:97` `.andExpect(jsonPath("$.nome").value("Conta existente"));` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:99` `assertThat(stored.getSenha()).isEqualTo("hash-local-preservado");` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:100` `assertThat(stored.getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:106` `login("google-test-token").andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:107` `.andExpect(jsonPath("$.detail").value("E-mail do Google não verificado"))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:108` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:109` `assertThat(users.findByEmail(email)).isEmpty();` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:116` `login("invalid-token").andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:117` `.andExpect(jsonPath("$.detail").value("Token do Google inválido ou expirado"))` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:118` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:119` `assertThat(users.count()).isEqualTo(before);` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:124` `login("").andExpect(status().isUnprocessableEntity())` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:125` `.andExpect(jsonPath("$.errors[0].pointer").value("#/idToken"));` | Conforme resultado esperado |
| T10 EP04, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:131` `.andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T10 EP04, QA-01/QA-05/QA-18 | Sim |
### Adequação: `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleUnconfiguredIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T10 config ausente, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleUnconfiguredIntegrationTest.java:24` `mvc.perform(get("/api/config")).andExpect(status().isOk()).andExpect(jsonPath("$.googleClientId").value(""));` | Conforme resultado esperado |
| T10 config ausente, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleUnconfiguredIntegrationTest.java:26` `.andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T10 config ausente, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleUnconfiguredIntegrationTest.java:27` `.andExpect(jsonPath("$.detail").value("Login com Google não está configurado neste ambiente"))` | Conforme resultado esperado |
| T10 config ausente, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleUnconfiguredIntegrationTest.java:28` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |
| T10 config ausente, QA-01/QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleUnconfiguredIntegrationTest.java:29` `assertThat(users.count()).isZero();` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T10 config ausente, QA-01/QA-05/QA-18 | Sim |

Adequação A–D: resultados específicos do contrato, estado/payload efetivos e bordas negativas; testes legados preservados. Convenções: AGENTS raiz/backend/frontend. Sem desvio da spec.

## T11: Demo e flag de produção

Pré-implementação: DemoIntegrationTest, DemoDisabledIntegrationTest, AuthForm.test e artefatos TLC. Hipótese: seeder já idempotente; provar com banco/JWT/storage reais em diretório temporário, sem mocks. Casos: flagtrue/contaROLE_CLIENTE/hash/payload/JWT/exemplo; repetição preserva mesmoID/contagens de usuários,vistorias,2fotos,2arquivos; demo true sem conta401 (UPDATE da fixture em transação com rollback, nenhum dado real alterado); flagfalse sem bean/sem conta/401; UI flagtrue/false existentes + indisponibilidade sem sessão/navegação e nova tentativa. Focado7 backend incluindo3legados e19componente aprovados. Gate full: ./mvnw test385 total/384aprovados/1skiphistórico; frontend55 em cada base. NEXT_PUBLIC_API_URL=/api npm run build aprovado; scan de todos bundles JS:zero senha demo padrão/de teste,JWTsecret e convite conhecidos. Sem correção de produção. Flags Google/demo em configuração real também cobertas por T10/T11.

### Adequação: `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:55` `mvc.perform(get("/api/config")).andExpect(status().isOk()).andExpect(jsonPath("$.demoMode").value(true));` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:57` `assertThat(demo.getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE);` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:58` `assertThat(passwords.matches("senha-demo-apenas-teste", demo.getSenha())).isTrue();` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:59` `var response = mvc.perform(post("/api/auth/demo-login")).andExpect(status().isOk())` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:60` `.andExpect(jsonPath("$.usuarioId").value(demo.getId()))` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:61` `.andExpect(jsonPath("$.nome").value("Conta demo"))` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:62` `.andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:63` `.andExpect(jsonPath("$.tipo").value("Bearer"))` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:64` `.andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:67` `.andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(1))` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:68` `.andExpect(jsonPath("$.content[0].endereco").value("Apto 704 · Ed. Alvorada"));` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:81` `assertThat(users.findByEmail(DemoDataSeeder.DEMO_EMAIL).orElseThrow().getId()).isEqualTo(id);` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:82` `assertThat(users.count()).isEqualTo(usersBefore);` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:83` `assertThat(inspections.count()).isEqualTo(inspectionsBefore);` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:84` `assertThat(jdbc.queryForObject("select count(*) from tb_imagem_vistoria", Long.class)).isEqualTo(photosBefore);` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:85` `assertThat(photosBefore).isEqualTo(2);` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:86` `try (var paths = Files.list(uploads)) { assertThat(paths.count()).isEqualTo(filesBefore); }` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:87` `assertThat(filesBefore).isEqualTo(2);` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:95` `mvc.perform(post("/api/auth/demo-login")).andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:96` `.andExpect(jsonPath("$.detail").value("Conta demo ainda não disponível."))` | Conforme resultado esperado |
| T11 EP05, QA-05/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoIntegrationTest.java:97` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T11 EP05, QA-05/QA-18 | Sim |
### Adequação: `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoDisabledIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T11 demo desativada, QA-05 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoDisabledIntegrationTest.java:24` `assertThat(context.getBeansOfType(DemoDataSeeder.class)).isEmpty();` | Conforme resultado esperado |
| T11 demo desativada, QA-05 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoDisabledIntegrationTest.java:25` `assertThat(users.findByEmail(DemoDataSeeder.DEMO_EMAIL)).isEmpty();` | Conforme resultado esperado |
| T11 demo desativada, QA-05 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoDisabledIntegrationTest.java:26` `mvc.perform(get("/api/config")).andExpect(status().isOk()).andExpect(jsonPath("$.demoMode").value(false));` | Conforme resultado esperado |
| T11 demo desativada, QA-05 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoDisabledIntegrationTest.java:27` `mvc.perform(post("/api/auth/demo-login")).andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T11 demo desativada, QA-05 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoDisabledIntegrationTest.java:28` `.andExpect(jsonPath("$.detail").value("Modo demo desativado."))` | Conforme resultado esperado |
| T11 demo desativada, QA-05 | `_backend/src/test/java/br/com/vistoriapredial/config/demo/DemoDisabledIntegrationTest.java:29` `.andExpect(jsonPath("$.token").doesNotExist());` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T11 demo desativada, QA-05 | Sim |
### Adequação: `_frontend/src/features/auth/AuthForm.test.tsx`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:64` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:65` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:78` `await waitFor(() => expect(register).toHaveBeenCalledWith({` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:84` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:103` `expect(await screen.findByRole("alert")).toBeDefined();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:104` `expect(senha.value).toBe("");` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:105` `expect((screen.getByLabelText("Nome completo") as HTMLInputElement).value).toBe("Ana Cliente");` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:106` `expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("ana@exemplo.com");` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:114` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:122` `expect(screen.queryByLabelText("Perfil")).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:123` `expect(screen.queryByLabelText("CREA")).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:124` `expect(screen.queryByLabelText("Código de convite")).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:125` `expect(screen.queryByText(/engenheir/i)).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:132` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:144` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:145` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:152` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:159` `expect(screen.queryByRole("button", { name: "Entrar com o Google" })).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:171` `expect(loginGoogle).toHaveBeenCalledWith("id-token-google-fake");` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:172` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:173` `expect(getSession()?.usuarioId).toBe(1);` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:185` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:204` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:207` `expect(replace).not.toHaveBeenCalled();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:213` `expect(` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:234` `expect((await screen.findByRole("alert")).textContent).toContain(` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:237` `expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe(` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:247` `expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:248` `expect(screen.queryByRole("button", { name: "Entrar com o Google" })).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:252` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:253` `expect(getSession()).toEqual(clientSession);` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:266` `expect((await screen.findByRole("alert")).textContent).toBe("Não foi possível autenticar.");` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:267` `expect(getSession()).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:268` `expect(replace).not.toHaveBeenCalled();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:269` `expect((screen.getByLabelText("Senha") as HTMLInputElement).value).toBe("");` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:281` `expect((await screen.findByRole("alert")).textContent).toBe("Conta demo ainda não disponível.");` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:282` `expect(getSession()).toBeNull();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:283` `expect(replace).not.toHaveBeenCalled();` | Conforme resultado esperado |
| T11 botão demo e ausência de sessão fictícia, QA-05 | `_frontend/src/features/auth/AuthForm.test.tsx:284` `expect((screen.getByRole("button", { name: "Entrar como demo" }) as HTMLButtonElement).disabled).toBe(false);` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T11 botão demo e ausência de sessão fictícia, QA-05 | Sim |

Adequação A–D: resultados específicos do contrato, estado/payload efetivos e bordas negativas; testes legados preservados. Convenções: AGENTS raiz/backend/frontend. Sem desvio da spec.

## T12: JWT, filtros, erros e expiração de sessão

Pré-implementação: AuthSecurityIntegrationTest (14cenários), ProtectedArea.test/ProtectedArea.tsx apenas se reproduzida disputa de navegação, inventário/spec/STATE/evidências. Critério: JWTreal válido,ausente,malformado,assinatura errada,expirado; 403perfil/dono e ausência de conteúdo alheio; RFC9457 completo; preflightPOST/PUT e headers;origem externa negada;segredos ausentes corpo/log; UIlimpa sessão/remove conteúdo/anuncia expiração e mantém último destino com motivo. RED npm test -- src/features/auth/ProtectedArea.test.tsx:3passaram/1falhou; último replace era /login, esperado /login?motivo=sessao-expirada. Causa rastreada: efeito de visitante executado após handler de expiração sobrescrevia destino. Fix mínimo: efeito genérico não navega quando notice já representa expiração (deps atualizadas). Backend existente passou sem alteração. GREEN26focados backend (14novos+12existentes), frontend37focados. Gate build completo: JAVA_HOME=Java21 PATH=Java21bin:$PATH bash scripts/check-quality.sh, exit0; ./mvnw verify399 total/398aprovados/0falhas/0erros/1skiphistóricoPostgreSQL; lint/tsc/buildaprovados; frontend56 nas bases absoluta e /api; infra14aprovados. Invocação direta do script deu exit126 por não ser executável, corrigida a forma de invocação com bash sem mudar arquivo. Banco H2isolado/Flyway/JWT/filtros reais; CapturedOutput confirma ausência de valores sensíveis nos erros de credencial. Sem serviços externos reais. Revisão de hooks/aviso aria-live/contratoHTTP seguiu pipelinefrontend com docs Nextlocais; dependências ultrapowers/design não disponíveis, revisão local proporcional sem instalar plugin. E2EbrowserT32+ e OracleT27 não substituídos por esta prova.

### Adequação: `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:52` `return result.andExpect(status().isUnauthorized())` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:53` `.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:54` `.andExpect(jsonPath("$.type").value("urn:vistoria:problem:unauthorized"))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:55` `.andExpect(jsonPath("$.title").value("Não autenticado"))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:56` `.andExpect(jsonPath("$.status").value(401))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:57` `.andExpect(jsonPath("$.detail").value("Autenticação necessária para acessar este recurso."))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:58` `.andExpect(jsonPath("$.instance").value(PATH));` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:70` `assertThat(response.getContentAsString()).doesNotContain(token, secret);` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:90` `protectedGet(token(user)).andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty());` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:96` `protectedGet(token(engineer)).andExpect(status().isForbidden())` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:97` `.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:98` `.andExpect(jsonPath("$.type").value("urn:vistoria:problem:forbidden"))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:99` `.andExpect(jsonPath("$.title").value("Acesso negado"))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:100` `.andExpect(jsonPath("$.status").value(403))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:101` `.andExpect(jsonPath("$.detail").value("Seu perfil não possui permissão para acessar este recurso."))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:102` `.andExpect(jsonPath("$.instance").value(PATH));` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:109` `.andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:121` `.andExpect(status().isCreated()).andReturn().getResponse();` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:125` `.andExpect(status().isForbidden())` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:126` `.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:127` `.andExpect(jsonPath("$.type").value("urn:vistoria:problem:forbidden"))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:128` `.andExpect(jsonPath("$.title").value("Acesso negado"))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:129` `.andExpect(jsonPath("$.status").value(403))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:130` `.andExpect(jsonPath("$.detail").value("Você não tem permissão para acessar esta vistoria."))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:131` `.andExpect(jsonPath("$.instance").value(path)).andReturn().getResponse();` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:132` `assertThat(denied.getContentAsString()).doesNotContain("Endereço privado da fixture", "Sala privada", "token", "senha");` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:141` `.andExpect(status().isOk())` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:142` `.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ORIGIN))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:143` `.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, "Authorization, Content-Type"))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:144` `.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, containsString(method)))` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:145` `.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:152` `.andExpect(status().isForbidden())` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:153` `.andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:159` `.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ORIGIN));` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:169` `.andExpect(status().isUnauthorized()).andExpect(jsonPath("$.token").doesNotExist())` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:171` `assertThat(response.getContentAsString()).doesNotContain(sensitivePassword, sensitiveToken, secret);` | Conforme resultado esperado |
| T12, QA-03/QA-04/QA-06/QA-18 | `_backend/src/test/java/br/com/vistoriapredial/config/security/AuthSecurityIntegrationTest.java:172` `assertThat(output.getAll()).doesNotContain(sensitivePassword, sensitiveToken, secret);` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T12, QA-03/QA-04/QA-06/QA-18 | Sim |
### Adequação: `_frontend/src/features/auth/ProtectedArea.test.tsx`

| Critério / AC | Evidência `file:line` e asserção | Resultado |
| --- | --- | --- |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:42` `await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:43` `expect(screen.queryByText("conteúdo protegido")).toBeNull();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:66` `expect(await screen.findByText("conteúdo protegido")).toBeDefined();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:67` `expect(replace).not.toHaveBeenCalled();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:80` `expect(await screen.findByText("conteúdo protegido")).toBeDefined();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:84` `expect(await screen.findByText("Sua sessão expirou. Entre novamente para continuar.")).toBeDefined();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:85` `expect(screen.queryByText("conteúdo protegido")).toBeNull();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:86` `expect(replace).toHaveBeenCalledWith("/login?motivo=sessao-expirada");` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:91` `expect(await screen.findByText("conteúdo protegido")).toBeDefined();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:97` `await expect(apiFetch("/vistorias/minhas")).rejects.toBeInstanceOf(ApiError);` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:99` `expect(getSession()).toBeNull();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:100` `expect(screen.queryByText("conteúdo protegido")).toBeNull();` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:101` `expect(screen.getByText("Sua sessão expirou. Entre novamente para continuar.").getAttribute("aria-live")).toBe("assertive");` | Conforme resultado esperado |
| T12 expiração e proteção UI, QA-03/QA-06 | `_frontend/src/features/auth/ProtectedArea.test.tsx:102` `expect(replace).toHaveBeenLastCalledWith("/login?motivo=sessao-expirada");` | Conforme resultado esperado |

| Mapeamento reverso | Requisito | Manter |
| --- | --- | --- |
| Asserções e linhas acima (resultados HTTP, payload e estado) | T12 expiração e proteção UI, QA-03/QA-06 | Sim |

Adequação A–D: resultados específicos do contrato, estado/payload efetivos e bordas negativas; testes legados preservados. Convenções: AGENTS raiz/backend/frontend. Sem desvio da spec.

## Fechamento da fase

T7–T12 concluídas, 47 casos backend e 5 frontend acrescentados, nenhum
legado excluído/enfraquecido/desabilitado. Fase final/Verifier T44 continuam
pendentes. Mudanças alheias em AGENTS/CLAUDE/docs preservadas fora do stage.

| Tarefa | Commit local | Gate backend | Gate frontend |
| --- | --- | --- | --- |
| T7 | dca1c49 | 353 total, 352 pass, 1 skip | 52 por base |
| T8 | 3f2eaeb | 367 total, 366 pass, 1 skip | 52 por base |
| T9 | 403ebaf | 373 total, 372 pass, 1 skip | 54 por base |
| T10 | 2033d0b | 381 total, 380 pass, 1 skip | 54 por base |
| T11 | b751536 | 385 total, 384 pass, 1 skip | 55 por base, build e scan 23bundles |
| T12 | Commit desta seção | 399 total, 398 pass, 1 skip | 56 por base, lint/tipos/build; infra14 |

Bugs de T8 e T12 tiveram reprodução antes da correção. Nos outros contratos,
novos testes passaram sobre código existente e nenhuma mudança de produção
foi criada para fabricar um ciclo RED. Evidências/assertions estão nas tabelas
por tarefa. O prefixo de cada tabela identifica o requisito do resultado; o
mapeamento reverso mantém somente testes da autenticação/segurança solicitadas.

Limites: H2não provaOracle; transporte Google e OracleT27–T31 rodam na fase5;
E2Ereal via proxy T32+ ainda pendente; Actionsremoto/smokeGoogle/OCI/wallet e
produção não executados. Nenhum push/deploy/serviço externo credenciado.
