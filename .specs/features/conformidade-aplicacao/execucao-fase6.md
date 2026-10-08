# Execução da fase 6 — navegador

Checkout isolado: `/Users/teste/.codex/worktrees/fase6-e2e/vistoria-mvp`. Evidência da execução atual, não inferida das checkboxes. `npx playwright test` executou **54/54 testes aprovados**, 0 falhas e 0 skips: 27 cenários em Chromium desktop e os mesmos 27 em mobile-Chromium. Frontend é build Next de produção atrás do nginx; `/api` atinge controller/service/JPA/H2 e uploads persistidos em volume da stack. Não se intercepta nenhuma rota da aplicação. Fake apenas nas bordas externas de IA (provider `mock` já existente) e, no caso específico Google, script GIS e validador E2E no backend. Câmera física e entrega externa ficam fora do teste automatizado.

## T32 — stack e harness isolados

- `docker-compose.e2e.yml` e `scripts/e2e-stack.sh`: projeto Compose determinado pelo checkout ou `COMPOSE_PROJECT_NAME`; imagens, portas e volumes próprios; `down` aplica-se somente ao projeto informado. `frontend` e `backend` não expõem portas diretas, somente nginx expõe `E2E_PORT`.
- `_backend/Dockerfile.e2e` insere `src/e2e/java` **só** no JAR de teste. `jar tf` do JAR de produção não listou `E2eGoogleTokenVerifier`; o JAR da imagem E2E listou `BOOT-INF/classes/.../E2eGoogleTokenVerifier.class`.
- `_frontend/playwright.config.ts`: Playwright fixado em lockfile, desktop/mobile, um worker, trace/screenshot/vídeo em falha. `.gitignore` e `.dockerignore` impedem versionar ou enviar artefatos do navegador ao build.
- `smoke.spec.ts` (2 cenários × 2 projetos) cobre entrega do frontend, proxy/API e credencial inválida; `mobile.spec.ts` (1 × 2) cobre viewport. Total de infraestrutura: 6 execuções verdes.
- Isolamento adicional: login com `e2e-google:guard@vistoria.test` no stack padrão (sem perfil/flag de fake) retornou `401` com detalhe “Login com Google não está configurado neste ambiente”.

## T33 — acesso e sessão

`auth.spec.ts`: 8 cenários × 2 projetos = 16 execuções. Cadastro→onboarding, login existente, credencial inválida, rota protegida sem sessão, JWT **assinado mas expirado** com limpeza do storage, reload, duas identidades com dados isolados, logout pela tela de perfil. `auth-google.spec.ts`: 2 cenários × 2 projetos = 4 execuções; script GIS interceptado apenas no domínio externo, callback real de frontend, `/api/auth/google` real com validador E2E estritamente condicionado a perfil `e2e` **e** `APP_E2E_GOOGLE_STUB=true`; primeiro login cria conta, segundo reutiliza a identidade, JWT acessa rota protegida, token inválido dá `401` RFC 9457. Total T33: 20 execuções verdes. O provedor Google público não foi chamado.

## T34 — imóvel e captura

`captura.spec.ts`: 2 cenários × 2 projetos = 4 execuções. Cadastro do imóvel pela UI, roteiro de três ambientes, PNG real por ambiente, recuperação de bytes iguais, reenvio, rejeição de arquivo de texto, reload e viewport móvel sem overflow. A câmera física fica para UAT; o teste usa o controle de arquivo do navegador e backend real.

## T35 — análise, revisão e relatório

`relatorio.spec.ts`: 10 cenários × 2 projetos = 20 execuções; `relatorio-falha.spec.ts`: 1 × 2 = 2 execuções. Sucesso de IA mock persistido com achado vinculado à imagem, submissão completa/parcial, falha controlada resultando em `FALHA_IA` e tela de erro, concordância separada do achado, contestação/contexto com validação de texto, reabertura que limpa análise/manifestações e preserva foto/bytes, formalização persistida, PDF HTTP `200` com MIME `application/pdf`, assinatura `%PDF-` e corpo > 1 KB, sessão inválida que não formaliza, erro de finalização que não navega como sucesso. A suíte unitária `RelatorioPdfServiceTest` ainda cobre renderização de marcação na imagem; o E2E não substitui inspeção humana de legibilidade de todas as páginas.

## T36 — páginas e promessas

`paginas.spec.ts`: 1 cenário com **14 etapas de rota** × 2 projetos = 28 checagens de página, todas verdes. `inventario.md` classifica cada rota, controles e limites. Ajustes de honestidade: relatório diz “formalizar”, não “enviar à construtora”; “salvar para depois” não promete lembrete; cartões estáticos do perfil anunciam indisponibilidade. Recuperação permanece decisão da fase 7. Loading, erro e vazio têm checagens dirigidas no navegador; teclado/foco e leitor de tela exigem UAT complementar.

## Comandos e gate

```text
COMPOSE_PROJECT_NAME=vistoria-e2e-fase6 E2E_PORT=8180 ./scripts/e2e-stack.sh up
COMPOSE_PROJECT_NAME=vistoria-e2e-fase6-falha E2E_PORT=8181 APP_IA_MOCK_FAIL_ALL=true ./scripts/e2e-stack.sh up
COMPOSE_PROJECT_NAME=vistoria-e2e-fase6-google E2E_PORT=8182 E2E_SPRING_PROFILES=demo,e2e E2E_GOOGLE_STUB=true E2E_GOOGLE_CLIENT_ID=e2e-client.apps.googleusercontent.com ./scripts/e2e-stack.sh up
cd _frontend && npx playwright test # 54 passed
cd _frontend && npx next typegen # tipos de rotas para tsc, enquanto a correção do script central tramita em paralelo
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home bash scripts/check-quality.sh # resultado a registrar abaixo
```

Gate full: **aprovado**. `./mvnw verify`: 422 testes, 0 falhas, 0 erros, 1 skip preexistente (`PostgreSqlMigrationIntegrationTest`, integração opcional sem PostgreSQL); ESLint e TypeScript aprovados; Vitest 56/56 com cada uma das duas configurações de URL; build Next aprovado; infraestrutura Python 14/14. O gate não executa Playwright, portanto o comando de 54 testes acima foi rodado separadamente.

Teardown: `down` foi executado individualmente para `vistoria-e2e-fase6-google`, `vistoria-e2e-fase6-falha` e `vistoria-e2e-fase6`. Após remover a stack Google, as stacks padrão e de falha permaneceram em execução e responderam `/api/config` nos ports 8180/8181. Após os três `down`, nenhum container ou volume com prefixo `vistoria-e2e-fase6` permaneceu. Cada comando removeu somente seus containers, rede e volume de upload; não houve limpeza global de Docker.
