# Inventário e evidências de conformidade

Referência: `origin/main` em `2e9229d539482ce4a54f4457805551d9b6df8815`.
Data: 2026-10-08. Levantamento estático e execução parcial das suítes existentes.
Uma linha com teste existente não significa cobertura suficiente ou teste
aprovado nesta execução.

## Baseline inicial verificada

| Item | Resultado | Evidência |
| --- | --- | --- |
| Oracle em produção | Confirmado | Actions `37721652554`: conexão `T4CConnection`, Flyway com Oracle, schema 12, 13 migrations validadas. |
| Login pelo domínio público | Falha confirmada de CORS | Mesma execução: Google, cadastro e login retornam `403`; POST com `Origin: https://vistoria-app.com` reproduziu `Invalid CORS request`. Sem Origin, token inválido devolveu `401` RFC 9457. |
| Frontend, ambiente padrão | 43 testes aprovados, 9 arquivos | `_frontend`: `npm test -- --reporter=dot`, exit 0. |
| Frontend, lint | Aprovado | `_frontend`: `npm run lint`, exit 0. |
| Frontend, TypeScript | Aprovado | `_frontend`: `npx tsc --noEmit`, exit 0. |
| Frontend, build | Aprovado; 14 páginas compiladas | `_frontend`: `npm run build`, exit 0. Não comprova interação no navegador. |
| Frontend, suíte completa com `/api` | 42 testes aprovados, 1 falha | `NEXT_PUBLIC_API_URL=/api npm test -- --reporter=dot`, exit 1; mesma falha do helper de blob. |
| Cliente HTTP com `/api` | 1 falha, 5 aprovados | `NEXT_PUBLIC_API_URL=/api npm test -- src/lib/api.test.ts --reporter=dot`: `Invalid URL` em `api.ts:127`. |
| Backend | Não executado nesta etapa | Java 21 ausente; Docker instalado, daemon indisponível. |
| Arquivos Java com testes | 39; 338 anotações de métodos | Contagem estática de `@Test` e `@ParameterizedTest`, sem expandir parâmetros; não é contagem de testes executados. Inclui classe de contexto. |
| Rotas backend | 20 combinações método/rota | 4 autenticação, 14 vistoria, 1 config, 1 health IA condicional. |
| Páginas frontend | 14 | Arquivos `page.tsx` em `_frontend/src/app`. |
| E2E browser | Não encontrado | Sem Playwright/configuração/script E2E no frontend. |
| Qualidade no CI | Não encontrada nos workflows versionados | `.github/workflows` contém apenas deploy e debug de logs. |

Os testes do frontend na configuração padrão não provaram os caminhos
alcançados pela configuração relativa do deploy. A falha do helper HTTP não
é, por si, prova de que toda tela de fotos esteja quebrada: rastrear seus
chamadores integra a tarefa de correção.

## Achados e hipóteses priorizados

| ID | Prioridade | Tipo | Evidência | Próxima prova |
| --- | --- | --- | --- | --- |
| B01 | P0 | Bug reproduzido | CORS rejeita origem real; `SecurityConfig.java:76`, `application.properties:39`, workflow sem `CORS_ALLOWED_ORIGINS` | Teste usando `.env` gerado; nova tentativa real após deploy autorizado. |
| B02 | P1 | Bug reproduzido em configuração de produção | `_frontend/src/lib/api.ts:127`; teste de blob falha com base `/api` | Testar base relativa, absoluta e endpoint já prefixado; rastrear usos na UI. |
| R01 | P0 até investigar | Risco de durabilidade | Compose Ansible `:37` monta wallet, não uploads; workflow `:116` recria containers; Dockerfile grava em `/app/uploads` | Ler configuração efetiva da VM e provar persistência por recriação em ambiente isolado. Não foi comprovada perda real de fotos. |
| G01 | P1 | Funcionalidade ausente | `AuthForm.tsx:204`: “Esqueci minha senha” em span, sem ação; nenhum endpoint de reset | Decidir a entrega de recuperação; especificar e testar antes de implementar. |
| G02 | P1 | Lacuna de comprovação | `VistoriaControllerTest.java:65` mocka service e repository; `AuthControllerTest.java:45` mocka service e JWT | Acrescentar fluxos HTTP com aplicação, banco e armazenamento reais. |
| G03 | P1 | Lacuna de dialeto | Teste Postgres desativado; sem equivalente Oracle automatizado | Flyway e JPA em Oracle Free isolado. |
| G04 | P1 | Lacuna de release | Deploy não executa testes; Dockerfile usa `-DskipTests` | Checks de PR e bloqueio de deploy no commit exato que será implantado. |
| G05 | P2 | Divergência entre mensagem e efeito | `RelatorioScreen.tsx:76` diz “enviado à construtora”; `VistoriaService.java:279` apenas altera status | Definir se o MVP formaliza localmente ou exige entrega externa; ajustar promessa ou planejar entrega. |
| G06 | P2 | Elementos sem funcionalidade | `ProfileScreen.tsx:8` e `:58`: lembretes, garantia e ajuda são cartões estáticos | Classificar cada item; implementar somente se entrar no escopo aprovado, caso contrário sinalizar corretamente. |
| G07 | P2 | Documentação desatualizada | README e deploy ainda afirmam H2, sem domínio/HTTPS e env mantido só por Ansible | Corrigir documentação ao consolidar evidências. |

## Matriz de todos os endpoints

Cobertura atual abaixo identifica o arquivo mais próximo encontrado, sem
auditoria exaustiva das asserções. Tarefas T7–T31 fecham os cenários faltantes.
`I` indica integração com app/banco reais; `E` indica jornada no navegador.
Para toda rota protegida: acrescentar 401 sem JWT, 401 JWT inválido/expirado e
403 por perfil/dono quando aplicável. Recursos ausentes devem seguir 404.

| ID | Método e rota | Acesso | Sucesso observado no controller | Cenários específicos a provar | Teste existente / tarefa |
| --- | --- | --- | --- | --- | --- |
| EP01 | GET `/api/config` | Público | 200 | Google configurado/ausente; demo on/off; somente campos públicos | ConfigEndpointSecurityTest; T7; I/E |
| EP02 | POST `/api/auth/register` | Público | 201 | Cliente único; payload legado não concede privilégio; duplicado 409; DTO 422; JSON 400; senha hash; corrida de unicidade | AuthControllerTest/UsuarioServiceTest; T8; I/E |
| EP03 | POST `/api/auth/login` | Público | 200 | Senha válida/inválida; usuário ausente; Google sem senha; JWT utilizável | AuthControllerTest/UsuarioServiceTest; T9; I/E |
| EP04 | POST `/api/auth/google` | Público | 200 | Conta nova/mesma conta; `criadoAgora`; email não verificado; assinatura, audiência, issuer, expiração; config ausente; 401 | UsuarioServiceTest; T10/T30; I/E assistido |
| EP05 | POST `/api/auth/demo-login` | Público | 200 | Flag ligada/desligada; conta não disponível; 401; nenhum segredo no frontend | AuthControllerTest/DemoDataSeederTest; T11; I/E |
| EP06 | POST `/api/vistorias` | Cliente | 201 | Endereço/tipo/roteiro válidos; 422; dono correto; defaults persistidos | VistoriaControllerTest/CriacaoVistoriaIntegrationTest; T13 I aprovada; E pendente |
| EP07 | PUT `/api/vistorias/{id}/roteiro` | Cliente dono | 200 | Reordenar; duplicação; remover ambiente com foto; transição indevida/conflito | VistoriaControllerTest/RoteiroVistoriaServiceTest/RoteiroVistoriaIntegrationTest; T14 I aprovada; E pendente |
| EP08 | GET `/api/vistorias/minhas` | Cliente | 200 | Paginação/ordem estáveis; filtro status; inválidos400 e clamp2000; nenhuma vistoria de outro cliente | VistoriaControllerTest/VistoriaRepositoryTest/ListagemVistoriaIntegrationTest/PaginacaoLimiteIntegrationTest; T15/T45 I aprovadas; E pendente |
| EP09 | GET `/api/vistorias/{id}` | Cliente dono | 200 | Grafo/DTO; 404; ownership; nenhum caminho físico/segredo | VistoriaControllerTest/ConsultaVistoriaIntegrationTest; T16 I aprovada; E pendente |
| EP10 | GET `/api/vistorias/{id}/relatorio/pdf` | Cliente dono | 200 PDF | Bytes PDF válidos; Content-Disposition; foto/área; achado/manifestações; foto indisponível; estágios permitidos | RelatorioPdfServiceTest/VistoriaControllerTest; T24; I/E |
| EP11 | POST `/api/vistorias/{id}/imagens` | Cliente dono | 200 | Multipart real; JPEG/PNG/WebP; MIME/signature; 7 MiB/limite+1; ambiente/categoria; rollback; análise somente após commit | EvidenceFileValidatorTest/VistoriaServiceTest/UploadVistoriaIntegrationTest; T17 I aprovada; E pendente |
| EP12 | POST `/api/vistorias/{id}/submeter` | Cliente dono | 202 | Completa/parcial; sem evidência válida; dupla submissão; status persistido; evento após commit | VistoriaControllerTest/VistoriaAnaliseTest; T20; I/E |
| EP13 | PUT `/api/vistorias/{id}/revisao` | Cliente dono | 200 | Concordar/contestar/contexto; índice/imagem inválidos; contexto excedido; versão; IA original preservada | RevisaoAchadoStoreTest/VistoriaControllerTest; T21; I/E |
| EP14 | POST `/api/vistorias/{id}/relatorio` | Cliente dono | 200 | REVISAO_PENDENTE → RELATORIO_DISPONIVEL; repetição sem duplicar; estado indevido 409 | VistoriaControllerTest; T22; I/E |
| EP15 | POST `/api/vistorias/{id}/reabrir` | Cliente dono | 200 | Estado elegível → rascunho; preservar fotos; descartar análise/manifestações conforme contrato; estado inválido 409 | VistoriaControllerTest; T23; I/E |
| EP16 | GET `/api/vistorias/{vistoriaId}/imagens/{imagemId}/conteudo` | Cliente dono | 200 imagem | Relação entre IDs; byte length/MIME/cache; 404 ausente; 403 outro dono; bytes preservados | VistoriaControllerTest/LocalStorageServiceTest/ConteudoFotoIntegrationTest; T18 I aprovada; E pendente |
| EP17 | GET `/api/vistorias/{vistoriaId}/imagens/{imagemId}/analise` | Cliente dono | 200 | Pendente/processando/concluída/falha; achados seguros; IDs e ownership | ImagemAnaliseServiceTest/VistoriaControllerTest/AnaliseFotoIntegrationTest; T19 I aprovada; E pendente |
| EP21 | POST `/api/auth/password-recovery-requests` | Público | 202; 503 sem SMTP | Conta local/inexistente/Google neutras; quota email/IP; falha de entrega sem token utilizável | PasswordRecoveryAcceptanceTest; T39/T41; I/E |
| EP22 | POST `/api/auth/password-resets` | Público | 204 | Token hash/expiração/uso único/corrida; senha anterior negada; JWT anterior revogado | PasswordRecoveryAcceptanceTest; T40/T41; I/E |
| EP20 | GET `/api/health/ia` | Autenticado; bean condicional | 200 | OCI configurado/falta config; sem chamada inferência; indisponível quando não existe bean | OciGenAiHealthControllerTest; T31; I |

OPTIONS/preflight será verificado nas rotas aplicáveis, inclusive POST/PUT e
Authorization/Content-Type. Métodos incorretos, JSON malformado, validation
errors e falhas de infraestrutura devem ter classificação consistente. A
matriz final terá evidência de teste e resultado real por cenário; hoje é
inventário inicial, não certificado de aprovação.

## Jornada e páginas

| Jornada | Páginas atuais | Validação prevista |
| --- | --- | --- |
| Acesso e primeiro uso | `/login`, `/register`, `/onboarding`, `/` | Nova/existente, erros, expiração, reload, demo e sessão Google controlada. |
| Imóvel e roteiro | `/imovel/novo`, `/imovel/[id]/plano` | Tipos/ambientes; dados persistidos; editar sem perda; botão/navegação coerentes. |
| Captura | `/imovel/[id]/ambientes`, `/imovel/[id]/captura/[ambienteId]` | Upload, preview, categoria, sugestões, polling, falha/retry; câmera em celular real por UAT. |
| Análise e revisão | `/imovel/[id]/gerando`, `/imovel/[id]/checklist`, `/imovel/[id]/verificacao` | Estados reais, parcial, manifestações, reabrir; isolamento entre clientes. |
| Relatório | `/imovel/[id]/relatorio`, `/relatorios` | Download PDF, fotos e achados, estado antes/depois de formalizar e mensagem fiel ao efeito. |
| Perfil e saída | `/perfil` | Usuário correto, logout, sessão removida, funcionalidades prometidas classificadas. |
| Recuperação de senha | `/recuperar-senha`, `/reset-password` e dois endpoints | Implementada; SMTP local, uso único, expiração, JWT e E2E na fase 7. Produção exige SMTP configurado. |

As rotas legadas `/api/vistorias/pendentes` e `/api/vistorias/{id}/analisar`
foram removidas em T47 por decisão do usuário (AD-006). A primeira colide com
`/{id}` e recebe 400 por id inválido; POST analisar recebe 404. Não são
funcionalidades disponíveis no MVP. As evidências de fases anteriores abaixo
registram o estado histórico anterior à remoção, com contagens daquela versão.

## Baseline executada em T2 (2026-10-08)

SHA de entrada: `c21a1dc` (código de produto inalterado desde `2e9229d`).
Java21.0.12.1/Maven3.9.16, Node24.21.0/npm11.19.0, Docker29.4.0.

| Comando | Resultado real | Exit |
| --- | --- | --- |
| `_backend/./mvnw test` | 348 registrados; 347 aprovados; 0 falhas/erros; 1 ignorado histórico PostgreSQL | 0 |
| `_frontend/npm test -- --reporter=dot` | 43 aprovados, 9 arquivos | 0 |
| `NEXT_PUBLIC_API_URL=/api npm test -- --reporter=dot` | 42 aprovados, 1 falha Invalid URL em api.test.ts, 9 arquivos | 1 |
| `npm run lint` | Aprovado | 0 |
| `npx tsc --noEmit` | Aprovado | 0 |
| `npm run build` | Compilado Next16.3.8, 14 páginas | 0 |

Os 20 cenários principais originais foram enumerados em EP01–EP20; EP18/19 foram retirados depois e EP21/22 adicionados; cada linha
contém cenário positivo e bordas. O gate diagnóstico está completo, com RED
conhecido no helper da base relativa registrado em B02/T4. Isso não aprova
a release. A suíte atual não comprova Oracle, E2E ou integrações externas
reais. Nenhum teste foi alterado, excluído ou desabilitado em T2. O único
ignorado é o teste PostgreSQL já desabilitado antes desta execução.

## Estado após fase 1 local

T3 corrigiu a configuração CORS gerada, T4 corrigiu URL relativa e T5
comprovou/corrigiu persistência de fotos no deploy versionado. As três
correções **não foram implantadas na VM**. Backend atualizado:352
registrados/351 aprovados/1skip histórico. Frontend:51/51 nas duas bases,
lint/tipos/build aprovados. Infra:14/14. quality.yml está pronto localmente;
execução Actions e artefatos remotos aguardam publicação autorizada.

## Estado após fase 2 local

T7–T12 comprovaram EP01–EP05 com app/Flyway/H2/JWT reais. Google foi
substituído somente na porta externa; sem configuração o adapter real nega
antes de acessar rede. Demo usa seeder e arquivos temporários reais.

| Contrato | Cenários comprovados | Evidência e resultado | Ainda pendente |
| --- | --- | --- | --- |
| EP01 | 200 sem JWT, flags, somente campos públicos; UI mantém login quando config falha | PublicConfigIntegrationTest:24–32, ConfigControllerTest, DemoIntegrationTest:55, GoogleUnconfiguredIntegrationTest:24; AuthForm.test.tsx:247–253. Aprovado | E2E T33 |
| EP02 | Persistência, BCrypt, JWT usável; 201/400/422/409; CREA/convite e corrida com 1 criação+5 conflitos | RegisterIntegrationTest:49–137; EmailConstraintErrorTest:22–34. Aprovado | Oracle T27 e E2E T33 |
| EP03 | Dados persistidos e JWT usável; senha errada/conta ausente/GOOGLE exclusivo 401; DTO422/JSON400; UI sem sessão fictícia | LoginIntegrationTest:43–91; AuthForm.test.tsx:266–269. Aprovado | E2E T33 |
| EP04 | Primeira conta, repetição mesmo ID, criadoAgora, local preservado, email não verificado/token inválido/sem config, JWT consulta recurso próprio | GoogleLoginIntegrationTest:52–131; GoogleUnconfiguredIntegrationTest:24–29. Aprovado | Transporte/criptografia T30; Google real autorizado; E2E T33 |
| EP05 | Flag ligada/desligada, 401 sem conta, botão, seeder idempotente sem duplicar fotos/arquivos; bundle sem senhas conhecidas | DemoIntegrationTest:55–97; DemoDisabledIntegrationTest:24–29; AuthForm.test.tsx:281–284; scan 23 bundles. Aprovado | E2E T33 |
| Segurança | JWT válido/ausente/malformado/assinatura diferente/expirado, perfil/dono403, RFC9457, POST/PUT preflight, headers, CORS externo negado, logs sem senha/JWTsecret | AuthSecurityIntegrationTest; ProtectedArea.test.tsx:97–102. Aprovado | Isolamento de foto/análise/PDF nas próximas tarefas |

Novos bugs corrigidos com RED→GREEN:

- Cadastro concorrente retornava500 para constraint de email conhecida. Handler
  traduz somente `uk_tb_usuario_email` para409; desconhecidas permanecem500.
- Expiração na área protegida perdia `motivo=sessao-expirada` por navegação
  concorrente entre efeito e handler. O efeito genérico preserva o destino.

Gate final local: `bash scripts/check-quality.sh`, exit0. Backend399
registrados/398aprovados/1skip históricoPostgreSQL; frontend56aprovados
nas duas bases; lint/tipos/build aprovados; infra14aprovados. Nenhuma
publicação, deploy, chamada Google/IAreal ou validação Oraclewallet foi feita.

T13: integração real aprovada localmente, 407 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T13; Oracle e E2E não inferidos deste gate.

T14: integração real aprovada localmente, 422 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T14; Oracle e E2E não inferidos deste gate.

T15: integração real aprovada localmente, 431 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T15; Oracle e E2E não inferidos deste gate.

T16: integração real aprovada localmente, 444 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T16; Oracle e E2E não inferidos deste gate.

T17: integração real aprovada localmente, 467 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T17; Oracle e E2E não inferidos deste gate.

T18: integração real aprovada localmente, 480 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T18; Oracle e E2E não inferidos deste gate.

T19: integração real aprovada localmente, 499 total backend/1 skip histórico. Evidência, cenários e assertions em `execucao-fase3.md`, T19; Oracle e E2E não inferidos deste gate.

T45: teto2000 preservado com clamp, inclusive inteiro máximo. Focado12 e build final502/501aprovados/1skip; frontend56 em cada base; infra14, lint/tipos/build aprovados. Evidência em execucao-fase3.md.

T46: conferência documental das referências file:line e operadores nas assertions da fase3. Produto/testes inalterados, gate final T45 preservado.
