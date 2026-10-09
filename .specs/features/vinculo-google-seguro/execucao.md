# Vínculo seguro Google: registro de execução

Escopo médio pela régua da TLC (spec curta, desenho inline, tarefas implícitas). Execução inline em 2026-10-09, depois da decisão do usuário (AD-010). Passos: método de domínio `vincularGoogle()`, novo fluxo em `loginComGoogle`, troca dos testes que codificavam o 409 antigo (autorizada pela decisão), E2E do Google, AD-010 e notas nas specs substituídas.

**Premissas**: "mesmo e-mail" = e-mail do Google normalizado (strip + minúsculas) igual ao gravado; a busca exata usa esse valor. A conta assumida é salva pelo dirty checking da transação de `loginComGoogle`. Dois logins Google simultâneos na mesma conta disputam o `@Version` do usuário; sem teste dedicado (registrado na spec).
**Arquivos**: `Usuario.java` (`vincularGoogle`), `UsuarioService.java` (`loginComGoogle`, `respostaGoogle`); testes `UsuarioTest` (+1), `UsuarioServiceTest` (1 substituído, +1), `GoogleLoginIntegrationTest` (2 substituídos, 1 asserção reforçada), `e2e/auth-google.spec.ts` (1 substituído); `.specs/STATE.md` (AD-010), notas em `conformidade-aplicacao/spec.md` (QA-28) e `correcoes-pos-revisao/spec.md` (EMAIL-05).
**RED**: compilação (`cannot find symbol: method vincularGoogle()`); depois do método de domínio, integração `Status expected:<200> but was:<409>` nos dois testes novos e o unitário novo recebendo `UsuarioConflictException`.
**Testes substituídos (autorizados pela decisão AD-010)**: `loginComGoogleRecusaContaLocalSemModificarCredenciais`, `emailLocalExistenteRetornaConflitoSemJwtNemAlterarConta`, `cadastroAntecipadoNaoAssociaGoogleERecuperacaoRevogaAcessoAnterior` e o E2E "Google com email LOCAL mostra conflito". O cenário do cadastro antecipado continua testado, agora provando que o atacante perde acesso. O caso legado com caixa diferente ganhou asserção de senha e `auth_version` preservados.
**Gate**: `mvn -o -B verify` → 662 testes, 0 falhas, 0 erros, 1 ignorado preexistente; exit 0. Front: ESLint e `tsc --noEmit` limpos no E2E alterado. O E2E `auth-google.spec.ts` precisa da stack com o stub do Google (Docker), indisponível nesta sessão; roda no CI (`scripts/check-browser.sh`).

**Check A - Sufficient**

| Critério | `file:line` + asserção | Resultado da spec | Coberto? |
| -------- | ---------------------- | ----------------- | -------- |
| GLINK-01 | `GoogleLoginIntegrationTest.java:117-118,127` - mesmo `usuarioId`, `criadoAgora == false`, contagem de contas igual | entra na conta, sem criar outra | ✅ |
| GLINK-02 (senha e provedor) | `GoogleLoginIntegrationTest.java:122-124` - senha nula, GOOGLE, `authVersion == 1`; `UsuarioTest.java:23-25` | senha invalidada, conta GOOGLE | ✅ |
| GLINK-02 (sessão e senha antigas) | `GoogleLoginIntegrationTest.java:185-189` - JWT do cadastro → 401; login com a senha antiga → 401 sem token | acesso antigo revogado | ✅ |
| GLINK-03 | `GoogleLoginIntegrationTest.java:119,125-126,190-193` - nome e perfil preservados; vistoria criada antes acessível pelo JWT Google e com o mesmo dono | dados preservados | ✅ |
| GLINK-04 | `GoogleLoginIntegrationTest.java:136-142` - 409; conta legada com LOCAL, hash e `auth_version` 0; `UsuarioServiceTest.java:119-126` | 409 sem alterar a conta | ✅ |
| Edge: login Google repetido | `GoogleLoginIntegrationTest.java:196-199` - mesmo id, JWT Google anterior segue válido, `authVersion` continua 1 | sem nova revogação | ✅ |
| Edge: recuperação de conta assumida | `GoogleLoginIntegrationTest.java:202-207` - 202 e nenhum envio de e-mail | resposta neutra sem link | ✅ |
| Edge: e-mail não verificado | `emailNaoVerificadoRetorna401SemCriarConta` (inalterado) | 401 | ✅ |

**Check C - Necessary**: cada asserção mapeia para GLINK-01 a 04 ou um Edge Case da spec. Check B: asserções sobre estado persistido (senha, provedor, versão), respostas HTTP reais com JWT real e ownership da vistoria. Check D: `_backend/AGENTS.md` §6 (método de intenção no domínio, sem setter) e §12 (Mockito para orquestração, MockMvc + H2 para contrato).
**Veredito**: GLINK-01 a 04 cobertos; validação independente a seguir.
