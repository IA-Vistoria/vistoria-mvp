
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
