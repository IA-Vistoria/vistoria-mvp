# T63–T65: revisão e correções do login Google

## Revisão da ação do Claude

Commit3d25153e na branchclaude/wonderful-tesla-b3fmme adiciona37linhas no adapter,semnovos testes. Essa branch e commit são preservados; não foram integrados. Houve revisão independente read-only pelo agentereview_claude_google. A main0ef14bd e seus commits de infra/protótipo foram incorporados por merge normal na branch de correção, sem reset/rebase ou descarte.

Adicionar diagnóstico é útil, mas a conclusão não é bug de código não decorre dos18testes. O caso positivo antigo sobrescreve a URL e entrega mapaPEM; a integraçãoHTTPmocka a portaGoogleTokenVerifier. A URLdefaultv3/JWKS não era exercitada. O log novo atua só no retorno nulo, não no catch das falhas de certificados/transporte; issuer/audience vêm de claims sem assinatura verificada e podem conter quebras de linha, valores excessivos ou dados pessoais. Preferir categorias/comparações limitadas caso diagnóstico adicional seja necessário; não publicar claims brutas. Nenhuma verificação de autenticação foi removida no patchClaude, mas ele não é solução do login.

## Defeito de certificados reproduzido

Dependência localgoogle-api-client2.7.0. Adapterdefaultusa/oauth2/v3/certs (JWKS); GooglePublicKeysManager.refresh espera cada valor comoX509PEM. Metadata pública conferida manualmente, semtokens/usuários/GoogleOAuth: v3temkeys/listaJWK;v1mapa de stringsPEM. Artefatos públicos `/tmp/vistoria-public-google-{v1,v3}-certs.json`; não entram no repositório. [Fonte oficial do parser2.7.0](https://github.com/googleapis/google-api-java-client/blob/v2.7.0/google-api-client/src/main/java/com/google/api/client/googleapis/auth/oauth2/GooglePublicKeysManager.java#L146).

Reprodução isolada usa a mesma chaveRSA local nos dois formatos e tokenválido paraaudience/issuer/tempo. RespostaCache-Controlmax-age3600. Primeiroverifyfalha comCertificateException; atualização deixa lista de chaves vazia com expiraçãofutura; segundoverifydo mesmo token retorna nulo e produz exatamente Token do Google inválido ou expirado. Essa caracterização de comportamento da biblioteca permanece só no scratch, não é teste do contrato a preservar. `/tmp/vistoria-google-certs-repro-red.log`:2executados,1falha deassertion/0erros; caracterizaçãoPASS. Compatível com a mensagem relatada, mas não prova o caminho da tentativa real. [Fluxo oficial do verifier](https://github.com/googleapis/google-api-java-client/blob/v2.7.0/google-api-client/src/main/java/com/google/api/client/googleapis/auth/oauth2/GoogleIdTokenVerifier.java#L153).

Regressão publicada no teste usa construtordefault+transportefiel aosdoisURLs/formats, sem substituir o URLde produção. Esperaidentidadeexata e repetiçãoaceita; não asserta mock/chamada de método. REDprincipal19Google:18PASS/1FAIL/0erros, causaX509/JWKS; `/tmp/vistoria-google-default-red.log`. Correção mínima usaGoogleOAuthConstants.DEFAULT_PUBLIC_CERTS_ENCODED_URL, da mesma biblioteca, semtrocardependência, tolerância, audience ouissuer. GREEN19Google/0falhas/0erros/0skips: `/tmp/vistoria-google-default-green.log`. Backend completo eT65 ainda pendentes neste registro inicial.

## WWW bloqueado antes do verifier

Workflowdiagnóstico37799624451 na branchcorrigida passou e leubackend/nginx reais: Oracle identificado; POST/api/auth/google403 em2026-10-08T15:15:29UTC comreferrerWWW. Semlogs de JWT/email compartilhados ouversionados.

Agenteindependente realizouHEAD/OPTIONS semcredenciais: WWW/login200HTML semredirect; preflightWWW403InvalidCORSrequest; apex200ACAOexato; terceiroexterno.test403. Defaultgerador/Ansiblepermite somenteapex; varCORS_ALLOWED_ORIGINS não existe no repositório (lista de nomesconferida, semexpor valores ousegredos). É defeitoCORScomprovado, distinto do erro de certificados. T64acrescentará somenteWWW ao default, preservando allowlistexplícita e bloqueioterceiros.

## Console e fluxo real

Usuário informou ambasorigensHTTPS já autorizadas, appTesting ebrandingpendente. Código usaGoogleIdentityServicescallbackJS, response.credential→POST/api/auth/google; não háoauth2Login/authorization_code/redirect_uri/backendclientsecret. Assim, o callbacklocalhost listado no console não é usado por esse fluxo. Adicionarcallbackdeprodução não corrige a validação atual. [CallbackJS e redirecionamento são opções distintas](https://developers.google.com/identity/gsi/web/guides/display-google-one-tap#credential_response).

Google documenta exceção de usuáriosdeteste/autorizações7dias paraSign in with Google semoutrosescoposOAuth; códigoatual não pede escoposadicionais. [Público e teste](https://support.google.com/cloud/answer/15549945). Links dehomepage/privacidade/termos e domínioverificado são pendências reais de publicação/branding, independentesdessasfalhas de código. [Requisitos de branding](https://support.google.com/cloud/answer/15549049). Nenhumaconfiguração de console foi alterada por estes agentes.

## Limites

Não atestadoGoogleOAuthreal apósfix, SMTPreal ouinferênciaOCI. Oracleviawallet foi identificado apenas no log; não há novo teste de dados ou migration produtiva. DNSlocal alterna respostas antigas deapex; as provasHTTPS comCloudflare eWWW mantêmcertificadovalidado. GatefreshT65,CIHEAD/maindeploy e smokesWWW posteriores ainda obrigatórios;T56intermitência e segurança parcial prévia permanecem registrados.

## Gate T63 do autor

`./mvnw test`:626total/625PASS/1skip histórico/0falhas/0erros,BUILD SUCCESS, `/tmp/vistoria-google-backend-full.log:3307`. TestesGoogle19PASS antesdo gate. Nenhum teste removido; +1regressão do endpointdefault. API/formato/status/guardsemailverificado/LOCAL×Google409 permanecem.

## Gate T64 do autor

Antes da alteração, os testes de defaults falharam nas duas expectativas
apex + WWW (`/tmp/vistoria-www-env-red.log`:7 testes,2 falhas,0 erros).
A integração HTTP falhou nos três cenários WWW, com403 em vez de200/401/401
(`/tmp/vistoria-www-cors-red.log`:7 testes,3 falhas,0 erros). Os controles
apex e origem externa passaram.

A mudança acrescenta somente WWW aos defaults do gerador de ambiente e
Ansible. Configuração explícita do operador continua literal e não recebe
origens adicionais. Não há wildcard nem alteração na autenticação.

GREEN CORS:7 testes,0 falhas/erros/skips (`/tmp/vistoria-www-cors-green.log`).
Infraestrutura:35 testes aprovados (`/tmp/vistoria-www-infra-green.log`).
Gate integrado `bash scripts/check-quality.sh`:629 backend,628 aprovados e
1 skip histórico,0 falhas/erros; lint e tipos aprovados;63 testes frontend
para cada base de API; build das16 páginas;35 testes infra aprovados.
Evidência `/tmp/vistoria-google-www-quality.log`; exit0. Nenhum teste removido.

T64 está aprovada localmente. Verificador T65, CI Oracle/browser, merge,
deploy da nova versão e smoke WWW permanecem pendentes. O teste Google real
exige uma nova tentativa humana após o deploy; não é inferido destes gates.


## T65: verificação independente fresh após 66d25b6

**Verdict: PASS local no escopo T63–T65.** Autor e verificador são agentes diferentes. A aprovação deriva das assertions e de execuções próprias, sem usar o gate do autor como prova. Data: 2026-10-08.

- HEAD verificado: `66d25b6898f32fc1b6dd4da8fe3cf32cdcc0b3f3`.
- Diff: `2e7226052b2cec9b1356949454be1c3c065f87dc..66d25b6898f32fc1b6dd4da8fe3cf32cdcc0b3f3`, 15 arquivos, +393/−34 linhas. `origin/main` apontava para o primeiro SHA.
- Evidências próprias: `/tmp/vistoria-t65-verifier-l44n_lyn/`.
- Skill dona: `/tmp/vistoria-tlc-spec-driven/SKILL.md`; `references/validate.md`, `sub-agents.md` e `coding-principles.md` lidos integralmente. Diretrizes AGENTS da raiz/backend/frontend conferidas.

### Outcomes rederivados

São seis requisitos rechecados no escopo da correção. QA-30 foi conferido como regressão geral pelo gate, pois sua implementação está fora deste diff. A aprovação não recertifica toda a feature histórica.

| Critério | Resultado exigido, arquivo:linha e assertion | Resultado |
| --- | --- | --- |
| QA-03 | RED→GREEN sem enfraquecer testes. `_backend/src/test/java/br/com/vistoriapredial/integration/google/GoogleIdTokenVerifierAdapterTest.java:157` exige `assertThatCode(() -> adapter.verificar(token)).doesNotThrowAnyException()`; `:158` exige identidade exata. M1 reproduziu uma assertion FAIL, e controle restaurado passou. `_backend/src/test/java/br/com/vistoriapredial/config/security/DeployCorsIntegrationTest.java:50`, `:38`, `:68` exigem 200/401/401; M5 reproduziu três WWW403, e controle passou. Nenhum teste removido ou assertion enfraquecida. | PASS local |
| QA-04 | Apex e WWW aceitam CORS gerado pelo deploy; credencial inválida continua `401 application/problem+json`. `DeployCorsIntegrationTest.java:33` parametriza as duas origens. `:38`–`:41` exigem `status().isUnauthorized()`, `contentTypeCompatibleWith(APPLICATION_PROBLEM_JSON)`, `$.status=401` e ACAO=origem. `:50`–`:52` exigem preflight 200, ACAO=origem e headers Authorization/Content-Type; `:59`–`:60` exigem terceiro 403 sem ACAO; `:68`–`:69` exigem recurso protegido anônimo 401. `_infra/tests/test_deploy_env.py:29` exige lista literal apex+WWW, `:30` proíbe wildcard, `:54`–`:55` preserva allowlist explícita e `:64` exige o mesmo valor no Ansible renderizado. | PASS:7 HTTP e 7 defaults |
| QA-05 | Identidade verificada gera JWT utilizável e corresponde à conta persistida. `GoogleIdTokenVerifierAdapterTest.java:158` exige `GoogleIdentity("fixture@example.com", "Fixture User", true)`; `:160` confirma email na repetição. `_backend/src/test/java/br/com/vistoriapredial/usuario/web/GoogleLoginIntegrationTest.java:77` compara usuarioId ao banco; `:78`–`:82` exigem nome/email/providerGOOGLE/perfilCLIENTE/senha ausente; `:90`, `:93`, `:94` exigem criação 201, leitura 200 e dono correto usando JWT retornado. `:101`–`:104` exigem repetição 200/mesmoID/uma conta; `:111`–`:120` mantêm LOCAL×Google409 sem JWT e sem mutação. A porta externa é mockada (`:45`), por isso essa integração não prova Google real. | PASS local |
| QA-19 | Relatório próprio com evidência e sensor isolado. As cinco regressões T65 foram mortas pelas assertions `GoogleIdTokenVerifierAdapterTest.java:157`, `:76`, `:90`, `:83` e `DeployCorsIntegrationTest.java:50`, `:38`, `:68`.602 arquivos principais e596 arquivos archivedHEAD ficaram sem diferenças; porcelain antes/depois idêntico. O T60 histórico de ownership/persistência/transição permanece íntegro; esses sensores históricos não foram reexecutados nem substituídos por T65. | PASS no escopo T65 |
| QA-20 | Aprovação local distinta de CI/release/UAT e serviços reais. `docs/architecture/deploy-na-vm.md:438`, `:449`–`:453` mantêm critérios e pendências Google/OCI/SMTP/persistência. Os logs próprios abaixo provam ambiente local descartável. O verificador não fez chamadas reais Google/OCI/SMTP, operações remotas ou mudanças de produção. | PASS documental |
| QA-30 | Revogação de links de recuperação, não expiração de token Google. `_backend/src/test/java/br/com/vistoriapredial/usuario/web/PasswordRecoveryAcceptanceTest.java:328`–`:329` exigem primeiro reset204/link anterior400; `:341`–`:342` provam independência de outro cliente; `:348`–`:351` provam novo link204/authVersion2/login e antigo400; `:368` exige concorrência exatamente204/400. `_backend/src/test/java/br/com/vistoriapredial/support/PasswordTokenMigrationContract.java:43`–`:57` preservam IDs/dono/hash/conta e invalidam legados; `:52` exige usedAt não-nulo; `:55`–`:57` preservam versão/senha/nome. Casos passaram no gate próprio com H2. A etiqueta QA-30 em T63 não redefine o requisito. Oracle não foi reexecutado neste T65. | PASS como regressão geral; fora do diff |

### Critérios T63, T64 e T65

T63: o construtor testado usa o endpoint default sem sobrescrever a URL (`GoogleIdTokenVerifierAdapterTest.java:155`). O transporte local responde PEM em v1 e JWKS em v3 (`:170`–`:173`) com a mesma chave RSA. A identidade exata é aceita em verificações repetidas (`:158`–`:160`). Audience/expiração/issuer/assinatura/kid desconhecido continuam rejeitados (`:76`, `:83`, `:90`, `:104`, `:122`). Falta de config (`:139`) e falha de transporte (`:149`) permanecem explícitas. O diff não adiciona logs de JWT/email/claims, não muda API ou persistência.

A caracterização independente temporária do cache, com default regredido a JWKS, confirmou primeira `InvalidGoogleTokenException` com causa imediata `CertificateException` e raiz `IOException: Empty input`; a segunda verificação do mesmo token foi rejeitada com mensagem exata `Token do Google inválido ou expirado`. Chave/token sintéticos, transporte controlado e Cache-Control max-age3600. Comando: `./mvnw -Dtest=GoogleIdTokenVerifierAdapterTest#caracterizaCacheVazioAposJwksNoEndpointIncompativelT65 test`;1 PASS/0 falhas/0 erros/0 skips. A caracterização não pertence aos testes permanentes e foi descartada após restaurar bytes. Prova: `M1-cache-characterization.log`, `.xml` e `sensor.py`. Não atribui o caminho da tentativa humana real.

T64: defaults helper/Ansible explicitam apex+WWW sem wildcard; configuração do operador permanece literal. Os7 casos HTTP e7 defaults conferem configuração gerada e contrato, incluindo terceiro 403. A publicação de `tasks.md:1129` permanece pendente nesta verificação: novo CI/main/readinessSHA e smokeHTTPSWWW200/422/401.

T65: gate próprio completo após último commit, cinco sensores, restauração e controles verdes comprovados. O diff contém fixes Google/CORS, diagnóstico autorizado e evidências. Não altera frontend/protótipo, dependências ou migrations. Infraestrutura da main permanece no HEAD com somente as alterações explícitas de CORS/diagnóstico. `3d25153e6ed82e296227d6734f0ad31f01b68480` continua no ref `origin/claude/wonderful-tesla-b3fmme`; `git merge-base --is-ancestor 3d25153e HEAD` retornou1, portanto não foi integrado. Nenhum reset/rebase/stash foi utilizado.

### Gate próprio completo

Scratch criado com `git archive HEAD`, dependências e backend/target isolados. Ambiente: macOS, Java21.0.12.1, Node24.21.0, npm11.19.0 e Docker local.

Comando: `bash scripts/check-quality.sh <scratch-66d25b6>`; `gate.exit=0`.

| Gate | Resultado próprio | Evidência |
| --- | --- | --- |
| `./mvnw verify` |629 total,628 PASS,0 falhas,0 erros,1 skip | `gate.log:3309`, BUILD SUCCESS `:3318`; `gate-counts.json`, `gate-surefire/` |
| Lint/typegen/tsc | Todos aprovados na sequência obrigatória | `gate.log` e sequência exit0 |
| Vitest base absoluta |63/63 em11 arquivos | `gate.log:3337`–`:3338` |
| Vitest base `/api` |63/63 em11 arquivos, mesmos casos | `gate.log:3350`–`:3351` |
| Build `/api` | Aprovado:16 páginas de produto mais not-found | `gate.log`, tabela após compilação |
| Infra/Docker |35/35,0 falhas/erros/skips | `gate.log:3399` eOK; `gate.exit=0` |
| Controle após restauração |Google19+CORS7=26 PASS/0 falhas/0 erros/0 skips;infra35PASS | `control-backend.log:205`, BUILD SUCCESS `:208`; `control-infra.log`, `control-counts.json` |
| Estrutura TLC | `validate_state`, `validate_spec --strict`, `validate_tasks --strict`: todos exit0/0 erros, spec/tasks sem avisos | `validate-state.log`/`.exit`, `validate-spec.log`/`.exit`, `validate-tasks.log`/`.exit` |

Skip único: `PostgreSqlMigrationIntegrationTest#shouldApplyAllMigrationsOnEmptyPostgreSqlDatabase`, desativado porque PostgreSQL não é alvo (`_backend/src/test/java/br/com/vistoriapredial/PostgreSqlMigrationIntegrationTest.java:24`). Não conta como aprovação Oracle. O gate também registrou o aviso conhecido Surefire de encerramento forçado após 30s de System.exit(0) (`gate.log:3305`); BUILD SUCCESS e zero falhas de teste não provam shutdown limpo.

Integridade: nenhum teste removido ou assertion enfraquecida. Delta rederivado das fontes contra 2e722605: +1 caso Google default, +3 casos WWW parametrizados, +2 casos infra diagnóstico; frontend inalterado.629 backend e35 infra reconciliam-se com 625/33 anteriores, sem tratar contagem documental anterior como execução própria do baseline. `test-integrity.json` registra a distinção. `git diff --check` no range passou.

Primeira tentativa do gate: exit1 porque Turbopack rejeitou node_modules symlink fora de sua raiz. Os testes backend/frontend passaram, mas a execução não contou como gate aprovado. Dependências foram copiadas via APFS para o scratch e o gate completo repetido com exit0. Logs da falha: `gate-attempt1-symlink.log`/`.exit`.

A primeira caracterização scratch-only usou incorretamente assertion da causa raiz CertificateException; falhou 1 assertion/0 errors, pois a raiz era IOException. A assertion temporária foi corrigida para verificar causa imediata CertificateException e raiz IOException. Nenhum teste permanente foi alterado e esse ensaio não conta como sensor morto. `M1-cache-characterization.log.attempt1` e `sensor-runner.log.attempt1` preservados.

### Sensor: cinco mutações compiláveis

Arquivos restaurados byte a byte entre mutações. Suíte inteira do adapter10 em M1–M4 e suíte CORS7 em M5. Cada mutant morto exigiu assertionFailure; erro de compilação/configuração/JUnit não conta. Resultado:5 mortos/0 sobreviventes.

| Mutação | Fault no scratch e assertion discriminante | Execução própria |
| --- | --- | --- |
| M1 | `GoogleIdTokenVerifierAdapter.java:30`: PEMdefault→`https://www.googleapis.com/oauth2/v3/certs`. Teste`:157` falha porque verify lança exceção; identidade não é aceita. |10 tests,9 PASS/1 FAIL/0 errors/0 skips,exit1; `M1-endpoint.log`/`.xml` |
| M2 | Adapter`:46`: `.setAudience(null)`. Teste`:76` exige `InvalidGoogleTokenException` para outro client-id; mutant aceita. |10 tests,9 PASS/1 FAIL/0 errors/0 skips,exit1; `M2-audience.log`/`.xml` |
| M3 | Builder insere `.setIssuers(null)`. Teste`:90` exige `InvalidGoogleTokenException` para issuer externo; mutant aceita. |10 tests,9 PASS/1 FAIL/0 errors/0 skips,exit1; `M3-issuer.log`/`.xml` |
| M4 | Builder insere `.setAcceptableTimeSkewSeconds(3600)`. Teste`:82` cria expiração−600s;`:83` exige `InvalidGoogleTokenException`; mutant aceita. |10 tests,9 PASS/1 FAIL/0 errors/0 skips,exit1; `M4-expiration.log`/`.xml` |
| M5 | `_infra/scripts/update-deploy-env.py` default retira WWW. HTTP`:50` esperava 200,`:38`/`:68` esperavam 401, todos recebem 403; `_infra/tests/test_deploy_env.py:29` também falha na lista exata. |7 HTTP,4 PASS/3 FAIL/0 errors/0 skips,exit1;defaults7,6 PASS/1 FAIL/0 errors,exit1; `M5-www.log`/`.xml`, `M5-www-defaults.log` |

`sensor-results.json` e `sensor.exit=0` comprovam encerramento do sensor; `control-results.json` comprova ambos os controles exit0. Não há mutant sobrevivente ou falha nova de produto para gerar fix-task/lesson. A caracterização inicialmente incorreta e a falha symlink são preparação do verificador, não defeitos de produto.

### Isolamento, histórico e limites

Antes e após todos os ensaios,602 arquivos tracked+untracked do principal, incluindo dirt alheio AGENTS/CLAUDE/docs, ficaram byte-idênticos; porcelain idêntico.596 arquivos tracked do scratch restaurado corresponderam exatamente aos git blobs de HEAD, sem caracterização temporária residual. `baseline-bytes.pkl`, `baseline-hashes.json`, `baseline-porcelain.txt`, `post-sensor-porcelain.txt`, `isolation-before-report.json` e `scratch-cleanup.json` preservam a prova. Scratch descartado; logs/XML/metadados permanecem em/tmp. Escrita principal limitada ao append desta seção e ponteiro T65 em validation.md; prefixos anteriores, incluindo T60, preservados.

**Ranked gaps locais bloqueantes:** nenhum no escopo T63–T65.

Pendências externas, por ordem de release:

1. CI do SHA publicado com Oracle/browser, readinessSHA e smokeHTTPSapex/WWW.
2. Nova tentativa humana Google após deploy, conta autorizada e branding. Fonte do Console: relato do usuário de duas JS origins HTTPS autorizadas, app Testing e homepage/privacy/terms ausentes. Nada no T65 verifica ou altera o Console.
3. SMTP/OCI/wallet produtiva/câmera física e persistência/recreate de fotos reais.

Fluxo conferido: `_frontend/src/features/auth/GoogleSignInButton.tsx:35`–`:37` recebe GIS JS credential callback; `auth-service.ts:42`–`:46` envia idToken para auth/google. O fluxo não usa redirect OAuth2/authorization_code/backend client secret. Aprovação local não resolve Google humano/SMTP/OCI/fotosstorage, não modifica os limites da segurança parcial T42 e não conclui a intermitência T56.

## T66: falha do gate da main após o merge

PR12 foi mergeada em46262001 após CI37804999960 verde no HEAD4a8168e:629backend/628PASS+1skip,17IT,63front por base,35infra e62browser/0flaky. O merge tem a mesma árvore do HEAD. Entretanto, [qualidade da main37807072605](https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/37807072605) falhou no caso permiteRetryPersistidoDepoisDeFalhaDoProvedor: esperava JSON exato, recebeu nulo. Failsafe17casos,16PASS/1FAIL/0erros/skips. Esse caso usa H2, embora rode no perfil oracle-it. Não comprova defeito do Oracle produtivo. [Deploy37808272839](https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/37808272839) foi skipped, como exige QA-17. Produção permanece2e72260; os fixes Google/WWW ainda não foram implantados.

### Premissas, escopo e critério antes da correção

O requisito permanece observar a falha persistida e, após retry, estado CONCLUIDA com JSON exato. Suposição investigada: o polling concorrente H2 observa dados antigos após commit. Arquivos de implementação limitados à URL H2 e assertion de timeout em ImagemAnalysisAfterCommitIT; evidência, tasks e handoff acompanham a mudança. Nenhuma configuração produtiva, dependência, migration ou prazo é alterado. Sucesso exige mesmos oito casos, backend completo, perfil Oracle e verificador independente com sensores de persistência.

### Diagnóstico isolado e RED/GREEN

Agente diagnostico_retry_ia_ci criou scratch gitarchive de4626200. Classe original inicialmente8/8, mas o mesmo retry com30repetições e pathsUUID falhou19vezes em167,7s; worker ocioso e duas chamadas do provedor. Instrumentação temporária confirmou UPDATE/commit CONCLUIDA e JSON exato no JDBC, enquanto findById do polling retornava PROCESSANDO. O scheduler de30s não participou da falha original da CI, cujo contexto/tentativa terminaram antes disso. A instrumentação não entra no produto.

Única diferença no mesmo ensaio: URL H2 com OPTIMIZE_REUSE_RESULTS=FALSE,30/30PASS em2,710s. Alternativa QUERY_CACHE_SIZE=0 também5/5, mas desativa mais cache do que necessário. A classe original inteira, restaurada sem repeated/instrumentação e apenas com a opção específica,8/8PASS em3,723s.

A [issue primária H2#3894](https://github.com/h2database/h2database/issues/3894) descreve resultado antigo após commit com consultas concorrentes/pool e a mesma opção de contorno. H2 local2.2.224 confirmado pelo jar gerenciado no build. O mecanismo interno de invalidação continua inferido, pois um ensaio mínimo com latches não reproduziu20rodadas; o efeito da opção específica foi comprovado. Não se atribui todo retry intermitente a essa causa.

Provas locais não versionadas: /tmp/vistoria-retry-harness-repeat.log, reusefalse.log, sql-evidence.log e fullclass-green.log. Principal preservado durante diagnóstico.

Correção publicada desativa reutilização somente no H2 dessa classe. Helper aguardar passa a exigir o estado esperado ao vencer os mesmos5s, em vez de retornar silenciosamente o estado divergente e produzir mensagem enganosa de JSONnulo. Casos e assertions de JSON/rollback/concorrência não foram retirados nem enfraquecidos.

### Adequação

| Critério | Assertion e outcome | Cobertura |
| --- | --- | --- |
| Falha persistida sem JSON | ImagemAnalysisAfterCommitIT.java:116–117, aguardar(FALHOU) e assertThat(falhou.getAnaliseJson()).isNull() | QA-09/T66 |
| Retry conclui e preserva JSON exato | :121–122, aguardar(CONCLUIDA) e isEqualTo(resultadoJson("uploads/retry.jpg")); JSON inclui path, qualidade, resumo, limitações, orientação e achados | QA-09/T66 |
| Timeout não declara conclusão | :287–289, assertThat(atual.getStatusAnalise()).isEqualTo(esperado), prazo5s mantido | T66 |
| Rollback não processa nem salva resultado | :100–103, statusPENDENTE e analiseJsonnull | QA-09 |

Mapeamento reverso: todas as assertions acima são necessárias a T66/QA-09; oito casos existentes permanecem, sem teste textual de configuração ou duplicação da biblioteca. Resultado/estado real é observado, não apenas chamada mock. Orientações backend/TDD atendidas. Gate e verificador ainda pendentes neste registro inicial.

### Gate do autor T66

- ./mvnw -Dtest=ImagemAnalysisAfterCommitIT test:8/8PASS,0falhas/erros/skips,exit0; /tmp/vistoria-t66-focused.log.
- ./mvnw test:629total/628PASS,0falhas/erros,1skipPostgreSQL legado,exit0; /tmp/vistoria-t66-backend.log.
- ./mvnw -Poracle-it verify: backend629/628PASS+1skip e Failsafe17/17PASS,0falhas/erros/skips,exit0; /tmp/vistoria-t66-oracle.log. Há oito casos H2 e nove outros casos de integração nesse perfil; não tratar17como17testes Oracle de banco.
- Os gates registram aviso Surefire de encerramento forçado após30s, já observado no baseline. BUILD SUCCESS comprova tests, não shutdown limpo. Caso Oracle de unicidade produz ORA-00001 esperado e assertion passa.
- gitdiff--check e validators spec/tasks strict:exit0. Adequação acima PASS, contagem preservada. T66 concluída localmente; T67 independente e publicação continuam pendentes.

## T67: verificação independente da observação após commit

**Verdict: PASS local no escopo T66–T67.** Verificador fresh, distinto do autor, em 2026-10-08. HEAD `0071dee4d823ab65557d555248acc690b9199035`, branch `codex/corrige-leitura-retry-h2`, diff `46262001..0071dee4`. Gate próprio completo, perfil de integração e dois sensores comportamentais aprovados. Nenhum gap local bloqueante identificado. T67 atende seus dois critérios de conclusão; publicação continua condicionada aos gates do SHA publicado.

### Escopo e integridade

Foram lidos o contrato TLC completo e suas referências validate/coding-principles, AGENTS aplicáveis, contrato backend, spec e T66/T67. A análise partiu do diff e das assertions, sem herdar o resultado do autor. O diff de código contém somente a URL H2 da classe e a exigência de estado ao terminar o mesmo prazo de5s. Uma comparação automática de4626200 com HEAD confirmou exatamente essas alterações, oito `@Test` antes/depois e nenhuma alteração das demais assertions ou prazos. Não há diff em `_backend/src/main`, frontend ou infra desde66d25b6, último código Google/CORS aprovado. Sem dependência, migration ou configuração produtiva alterada.

A spec registra leitura após commit e falhas/concorrência como bordas; T66 fixa o outcome desta imagem: FALHOU/JSONnulo, seguido por CONCLUIDA/JSONliteral correto após retry. Isso é regressão AFTER_COMMIT vinculada a QA-09, sem confundir o estado da imagem com REVISAO_PENDENTE/FALHA_IA da vistoria inteira em QA-11. O mecanismo interno de cache H2 não foi rederivado neste T67; o diagnóstico anterior permanece uma evidência histórica separada.

### Outcomes rederivados e evidência

| Critério | Outcome exigido | Assertion conferida | Resultado |
| --- | --- | --- | --- |
| T66: falha persistida | FALHOU e JSONnulo | `ImagemAnalysisAfterCommitIT.java:116` chama aguardar(FALHOU); `:117` exige isNull(); `:284` só retorna cedo com estado igual e `:287`–`:289` exige isEqualTo(esperado) no timeout | PASS |
| T66: retry após falha | CONCLUIDA e JSONexato | `ImagemAnalysisAfterCommitIT.java:119`–`:122` publica novo evento em transação e exige isEqualTo(resultadoJson("uploads/retry.jpg")); `:308`–`:310` define storagePath, qualidadeSUFICIENTE, resumook, limitacoes[], orientacaoNovaCapturanull e achados[] | PASS |
| T66: observação e prazo | Nenhum estado divergente aceito após5s | `ImagemAnalysisAfterCommitIT.java:279` fixa5s; `:282` limpa contexto; `:283` relê repository; `:287`–`:289` exige estado esperado | PASS, sensor de estado detectado pela assertion nova |
| QA-09/AFTER_COMMIT: rollback | PENDENTE, JSONnulo e zero chamada ao provedor | `ImagemAnalysisAfterCommitIT.java:98` exige after(1000).never(); `:100`–`:103` exige estadoPENDENTE/JSONnulo | PASS, controle completo |
| QA-19/T67: verificação independente | Falhas de estado e persistência detectadas em scratch | Assertions acima, XML dos dois mutantes com AssertionFailedError/0errors e controles8/8 | PASS |
| QA-18/QA-20/T67: isolamento e limites | Testes descartáveis, integrações externas controladas; prova local separada do real | `ImagemAnalysisAfterCommitIT.java:46` H2mem e `:71`–`:72` MockBean; Oracle Testcontainers e HTTP controlado no perfil; hashes/porcelain e limites abaixo | PASS local |

Caminho completo das referências abreviadas: `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/analysis/ImagemAnalysisAfterCommitIT.java`.

Mapeamento reverso dos oito casos preservados, todos ligados aos critérios T66/T67 e às bordas AFTER_COMMIT/persistência/concorrência da spec: `:75` commit→JSONexato; `:89` rollback→semprocessamento/PENDENTE/JSONnulo; `:107` falha→retry/JSONexato; `:126` evento duplicado→uma chamada/JSONexato; `:149` dreno não duplica análise ativa/JSONexato; `:181` recuperação após reinício→uma chamada/JSONexato; `:203` recuperação de evento perdido→uma chamada/JSONexato; `:220`101pendências→101conclusões/101chamadas. Nenhum teste textual de configuração adicionado. Nenhum caso, assertion, prazo ou skip foi enfraquecido. As leituras conferem banco real da fixture, com dublê somente no provedor.

### Gates próprios

Ambiente: macOS, Java21.0.12.1, Node24.21.0/npm11.19.0, Docker29.4.0. Scratch criado por `git archive HEAD`, com dependências Node clonadas APFS dentro da cópia, sem symlink externo, sem stash. Evidências próprias preservadas em `/tmp/vistoria-t67-verifier-mf0zy06f/`.

| Comando / camada | Resultado atual | Evidência |
| --- | --- | --- |
| `bash scripts/check-quality.sh <scratch>` | exit0;629backend:628PASS/0falhas/0erros/1skip | `gate.log:3315`, BUILD SUCCESS `:3325`; gate-result/counts e XML Surefire |
| Lint/typegen/tsc/build frontend | PASS, gate continua atéinfra | `gate.log`, sequência completa exit0 |
| Vitest baseabsoluta e/api |63/63 em11arquivos em cada base, mesmos63casos | `gate.log:3345` e`:3358` |
| Infra |35/35PASS,0falhas | `gate.log:3406`, OK seguinte |
| `./mvnw -Poracle-it verify` | exit0;629backend/628PASS+1skip;17Failsafe/17PASS/0falhas/0erros/0skips | `oracle.log:3307`,`:3775`, BUILD SUCCESS`:3780`; XML Failsafe eoracle-counts.json |
| Estrutura | validate_spec/tasks --strict:0erros/avisos,exit0; gitdiff--check exit0 | `structure-result.json`; validação própria |

Os17Failsafe são oito H2 desta classe, sete contra Oracle Free isolado e dois OciGenAiHealthHTTP com integração controlada. Não são17testes de banco Oracle. Contagens629backend/63frontend/35infra e oito cenários da fixture permanecem iguais à base; não houve remoção. Único skip: PostgreSqlMigrationIntegrationTest#shouldApplyAllMigrationsOnEmptyPostgreSqlDatabase, dialeto legado abandonado, já ignorado na base. Não comprova Oracle.

Os gates ainda registram encerramento forçado Surefire após30s de System.exit(0): `gate.log:3311`, `oracle.log:3303` e`:3771`. Os comandos tiveram BUILD SUCCESS/exit0; isso prova aprovação dos testes, não shutdown limpo. Esse aviso não foi resolvido nem mascarado.

### Sensores de discriminação

Dois defeitos independentes no comportamento de `ImagemVistoria.registrarAnaliseIndividual`, somente em scratch. Teste de cada mutante: `./mvnw -Dtest=ImagemAnalysisAfterCommitIT#permiteRetryPersistidoDepoisDeFalhaDoProvedor test`. Fonte original restaurada byte a byte entre os sensores; recompilação efetiva e XML arquivado. Falhas de compilação/setup não contam como mutante morto.

| Mutação | Outcome observado e assertion | Resultado |
| --- | --- | --- |
| Estado, `ImagemVistoria.java:151`: salvar PROCESSANDO em vez deCONCLUIDA, mantendoJSON | Retry falha na assertion nova `ImagemAnalysisAfterCommitIT.java:289`: expectedCONCLUIDA/butwasPROCESSANDO; AssertionFailedError | Morto:1executado/1falha/0erros/0skips,exit1; `mutant-estado.log:131` eXML |
| JSON, `ImagemVistoria.java:150`: salvarnull em vez doJSON, mantendoCONCLUIDA | Retry chega aCONCLUIDA e falha em `ImagemAnalysisAfterCommitIT.java:122`: JSONliteralexato esperado/butwasnull; AssertionFailedError | Morto:1executado/1falha/0erros/0skips,exit1; `mutant-json.log:130` eXML |

Após cada restauração: `./mvnw -Dtest=ImagemAnalysisAfterCommitIT test`,8/8PASS/0falhas/0erros/0skips,exit0. Provas `control-estado.log:113` e`control-json.log:113`; `sensors-results.json` registra os quatro resultados e mensagens. Sensorleve proporcional à fixture:2/2mortos,0sobreviventes. Não foi usado ensaio intermitente de timing/cache como sensor determinístico. Sem novo sinal de lesson: nenhum mutante sobrevivente, gap de precisão, AC descoberto sem evidência ou desvio de spec neste escopo.

### Isolamento, qualidade e limites

Antes dos appends documentais, os602arquivos do principal mantiveram seus hashes e porcelain idênticos ao baseline. Os596arquivos do archive também foram conferidos restaurados byte a byte, após controles, antes de descartar o scratch. Evidências: principal-baseline.json, archive-hashes.json, isolation-pre-append.json ecleanup.json. Scratch descartado; logs, XML, diffs dos mutantes, runner e metadados permanecem em/tmp. Trabalho alheio AGENTS/CLAUDE/docs preservado. Histórico T60/T65 preservado integralmente; somente este append e um ponteiro ao fim devalidation.md foram autorizados no principal. A verificação final exige prefixos históricos idênticos e hashes intactos fora desses dois arquivos.

Qualidade PASS: mudança mínima, sem abstração/dependência/escopo adicional, padrão existente preservado, assertions de outcomes e diretrizes AGENTS/backend/TLC atendidas. Não houve commit, push, operação remota, deploy ou chamada real Google/OCI/SMTP. E2E de navegador não foi reexecutado neste ajuste de fixture.

PASSlocal não atesta CI do novoSHA nem produção. Falha main37807072605 e deploy37808272839skipped continuam registrados; produção permanece2e72260 conforme o registro anterior, sem nova consulta remota neste T67. CI/main/deploy/readiness do SHAexato, smokeHTTPSapex/WWW e Googlehumano fresco após deploy continuam pendentes. SMTP/OCI/walletprod/câmerafísica/fotosreais, branding e adapterObjectStorage ausente permanecem limites separados. T56intermitência409 e segurança parcialT42 não são encerrados por esta verificação.

Fechamento do orquestrador: agente atingiu limite de uso ao entregar a resposta final, depois de salvar relatório, sensores, controles e cleanup completos. Artefatos próprios confirmam os resultados acima; nenhum gate foi assumido com base apenas no chat. Checagem final de602hashes confirmou mudanças somente nos dois appends autorizados e prefixos históricos íntegros; /tmp/vistoria-t67-verifier-mf0zy06f/isolation-post-append-root.json. validate_state e diffcheck exit0. T67 concluída localmente; CI/release permanecem separados.

## T68: leitura antiga na stack de navegador

PR13CI37813207968 teve conclusão success, mas a conferência dos artefatos detectou um flaky mobile em relatorio-falha:54comuns+1failureestável+1flaky+6Google. O parser de evidências bloqueou merge, como exige a política de estabilidade. Não houve rerun remoto cego nem descarte dessa ocorrência.

Trace da primeira tentativa: APIRequest observou FALHA_IA/version2 às17:14:11.400UTC. Browser recebeu AGUARDANDO_IA/version1 às17:14:11.829,17:14:14.385 e17:14:16.921; todas respostas200 com Cache-Control:no-cache,no-store,max-age0,must-revalidate. A tela mostrou Aguardando suas fotos. Controller/repository não usam SpringCache/Hibernatequerycache; buscarVistoria é transação readonly por consulta. A regressão de versão após leitura de commit é compatível com o cache de resultados H2 2.2.224 já discriminado em T66. O mecanismo interno dessa tentativa remota continua inferido; não atribuir a falha inicial ao botão retry, que não foi clicado nessa tentativa.

Menor contorno: URL explícita do H2 descartável em docker-compose.e2e.yml com OPTIMIZE_REUSE_RESULTS=FALSE, mantendo os demais parâmetros e isolando o efeito da produção/Oracle. Nenhum código frontend, query, prazo ou assertion alterado nesta tarefa. A propriedade é aceita ao iniciar o contexto real; stack eHTTP completos passam.

Comparação isolada com teste existente, desktop+mobile,15repetições por projeto,retries0:30PASS antes e30PASS depois; /tmp/vistoria-t68-browser-red.log egreen.log. O nome red.log não representa REDlocal: esse ensaio não reproduziu a intermitência. REDobservado é o traceCI; a comparação local não prova causalidade da ocorrência remota. A evidência causal anterior T66, a versão regressiva/HTTPno-store e a configuração específica sustentam o contorno, com essa limitação preservada. Não declara T56/409 histórico resolvido.

Gate autor: check-quality exit0,629backend/628PASS+1skip,63front por base,lint/types/build,35infra. check-browser exit0:54+2+6=62PASS,0falhas/flaky. Provas /tmp/vistoria-t68-quality.log e /tmp/vistoria-t68-browser-full-restored.log. Primeira preparação do browser falhou por subnet sobreposta com a stack focada ainda ativa; nenhuma assertion foi executada. Foi encerrada somente a stack própria focada e repetido o browser, sem repetir o gate já verde. /tmp/vistoria-t68-browser-full.log preserva essa falha; ambas stacks foram limpas. Primeira cópia scratch falhou por Python local sem parâmetro tarfilefilter; foi refeita com gitarchive/tar, sem mudança do produto.

Adequação: relatorio-falha.spec.ts:37–40 exige FALHA_IA persistido, :44 exige heading Não deu certo desta vez e :45 exige botãoTentar novamente; QA-11/15/T68. Os mesmos outcomes/casos/tempos permanecem; nenhuma assertion espelha texto de configuração. Mapeamento reverso: esses três outcomes são necessários à jornada de falha;62casos existentes foram preservados. Contorno exclusivamente de fixture aprovado localmente; T69 guard anti-flaky e T71 retryUI precedem T70fresh e publicação.

## T69: flaky bloqueia o gate automaticamente

QA-17 exige que falha de teste bloqueie a release. O CLI real instalado aceita --fail-on-flaky-tests, conforme help local e [documentação oficial](https://playwright.dev/docs/test-cli). check-browser passa essa opção nas três configurações, mantendo os retries e artefatos existentes. Não houve alteração dos casos/prazos.

Novo teste de consumidor em BrowserPipelineTest: executa o script real com stackstub e CLI Playwright real, recebendo uma fixture que falha inicialmente e passa no retry. Controle estável é uma entrada de sucesso dessa fixture, não teste da aplicação. REDverdadeiro: gate retornou0 apesar de1flaky e executou as três suítes; assertion returncode1 falhou. GREEN: gate retorna1, grava logs, limpa stack e impede suítes seguintes; com entrada estável, as três suítes passam. /tmp/vistoria-t69-red.log efocused-green.log. Primeiro ensaio do wrapper passou argumento extra playwright ao CLI e não gerou flaky; erro de preparação preservado em red-setup-error.log, não conta como REDdo contrato. Wrapper corrigido com shift antes da execução, sem mudar código do produto para tratar esse erro.

Adequação/reverso: test_browser_pipeline.py:93 exigeexit1, :94 confirma resultadoflakyreal, :96 exige uma suíte somente, :97–99 exigem logs/cleanup; :103 exige controleexit0 e :105–106 três suítes/sem logs de falha. Todos mapeiam QA-17/T69, não à grafia de uma opção ou mock de navegador. Não removidas assertions existentes.

Gates: foco5PASS, infra36PASS, check-quality629backend/628PASS+1skip,63front por base,lint/types/build e36infra; check-browser54+2+6=62PASS/0flaky, todos exit0. Provas /tmp/vistoria-t69-focused-green.log,infra-green.log,quality.log ebrowser.log. T69 concluída localmente. T71 corrige retomada da consulta no cliente, ainda pendente; publicação exige novo CI e verificação T70.

## T71: consulta retomada após reenviar análise

Defeito real do componente, separado da primeira falha mobileCI: ao observar FALHA_IA, poll parava; tentarNovamente fazia POST202 e zerava o erro, mas não agendava nova consulta, pois o effect dependia apenas de router/id. A tela permanecia Aguardando suas fotos. Premissa e critério: após retry aceito, consultar novo resultado e exibir nova falha ou encaminhar ao checklist; manter fotos/permitirParcial e prazos existentes. Mudança de produção limitada a GerandoScreen e seus testes, sem alteração de API/segurança.

REDcomponente: dois casos com router estável, para não induzir reruns artificiais do effect pelo mock, falharam: heading de nova falha ausente e zero navegação ao checklist. /tmp/vistoria-t71-component-red.log. REDE2E no frontend compilado antigo, backend/proxy reais e H2E2E corrigido: reenvio202,permitirParcialtrue e mesmos IDs de fotos passaram; heading de nova falha não voltou em5s, screenshot mostrou espera permanente. /tmp/vistoria-t71-e2e-red.log/traces. Usou maxfailures1: um caso falhou por assertion, o segundo foi interrompido; mensagem global Testing stopped early não é outro defeito do produto.

Correção mínima: contador tentativa incrementado após POST aceito e incluído nas dependências do effect, que reinicia o mesmo polling. Mantém API, fotos, envio parcial, intervalo2500ms, tempo mínimo1600ms e prazo de teste5s. Guia Nextlocal use-router foi lido; nenhuma API nova ou routerrefresh foi introduzido.

Adequação/reverso: GerandoScreen.test.tsx:44–46 exige heading/botão de falha após retry; :56 exige destino literal /imovel/10/checklist para resultadoREVISAO_PENDENTE. E2E relatorio-falha.spec.ts:52 exige202, :53 permitirParcialtrue, :54 IDs de fotos idênticos, :55–56 nova falha/botão visíveis. Cobrem T71/QA-11/15/16, sem sucesso fictício. Dois casos de componente necessários aos dois outcomes novos; os62casos browser anteriores permanecem, com assertions adicionais no caminho de falha. Não removido/enfraquecido teste ou aumentado timeout.

GREEN: componente2/2; check-quality629backend/628PASS+1skip,65front em12arquivos em cada base,lint/types/build,36infra,exit0; check-browser54+2+6=62PASS/0flaky,exit0, com guard anti-flaky ativo. Provas /tmp/vistoria-t71-component-green.log,quality.log ebrowser.log. T71 concluída localmente; T70fresh e novo CI/main/deploy pendentes. Google humano/SMTP/OCI/celular ainda não atestados.


## T70: verificação independente do navegador, gate e retry

**Verdict: PASS local no escopo T68/T69/T71/T70.** Verificador fresh, distinto do autor, em 2026-10-08. HEAD `19f2bd405730f1c93a5f175fb33ddfcf664c2499`, branch `codex/corrige-leitura-retry-h2`, diff de implementação `2e8e271..19f2bd4`; base da PR/main `4626200`. Os três gates próprios passaram, o navegador não teve flaky e os três sensores foram mortos por assertions. Nenhum gap local bloqueante neste recorte. A publicação exige CI do HEAD publicado, CI/main e deploy do SHA exato.

### Outcomes rederivados

Foram lidos o TLC e validate/coding-principles completos, AGENTS aplicáveis, contrato backend, spec, T68/T69/T71/T70 e diff. QA-11 define REVISAO_PENDENTE/FALHA_IA; T71 fixa os outcomes de retry, fotos e decisão parcial; QA-17 exige bloquear a release quando o gate falha. Esta verificação cobre a superfície do diff; não substitui T60/T65/T67 nem afirma nova revisão de todos os 30 QA.

| Critério / requisito | Outcome exigido | Evidência arquivo:linha + assertion | Resultado |
| --- | --- | --- | --- |
| T68/QA-11: falha persistida e visível | FALHA_IA na consulta, heading de falha e botão retry | `_frontend/e2e/relatorio-falha.spec.ts:41` toBe("FALHA_IA"); `:45` heading.toBeVisible(); `:46` botão.toBeVisible() | PASS desktop/mobile |
| T71/QA-11/15/16: novo resultado de falha após retry | Nova falha e ação disponíveis, sem navegar ao checklist | `_frontend/src/features/vistoria/GerandoScreen.test.tsx:45` getByRole(heading).toBeDefined(); `:46` botão.toBeDefined(); `:47` router.replace.not.toHaveBeenCalled(); E2E `relatorio-falha.spec.ts:55`–`:56` toBeVisible() após resposta202 | PASS |
| T71: novo resultado de sucesso após retry | REVISAO_PENDENTE leva ao checklist da vistoria10 | `GerandoScreen.test.tsx:52` resultadoREVISAO_PENDENTE; `:56` toHaveBeenCalledWith("/imovel/10/checklist"); `:57` botão.toBeNull() | PASS |
| T71: preservar submissão e fotos | POST202, permitirParcialtrue e IDs de fotos idênticos | `_frontend/e2e/relatorio-falha.spec.ts:52` status.toBe(202); `:53` query.toBe("true"); `:54` imagens.toEqual(fotos) | PASS API/proxy/frontend reais |
| T69/QA-17: flaky bloqueia release | CLI real: exit1, interromper após uma suíte, salvar logs e limpar stack | `_infra/tests/test_browser_pipeline.py:93` returncode==1; `:94` "1 flaky"; `:96` uma execução; `:97`–`:99` logs/cleanup | PASS; sensor reproduz aprovação indevida |
| T69: controle estável | exit0 e três configurações, sem logs de falha | `test_browser_pipeline.py:103` returncode==0; `:105` três execuções; `:106` zero logs de erro | PASS |
| QA-14: regressão Oracle separada de H2 | Integrações/mappings/versionamento aprovados contra OracleFree | `_backend/src/test/java/br/com/vistoriapredial/OracleCompatibilityIT.java:67` CLOB exato; `:75` version.isEqualTo(1L); XML Failsafe: 17/0 falhas/0 erros | PASS local;7 casos Oracle Free |
| QA-18/19/20 e T70: isolamento/evidência | Zero serviços reais, defeitos detectados, principal preservado, limites explícitos | `docker-compose.e2e.yml:8` provider mock; `scripts/check-browser.sh:11` Google stub; assertions acima, `isolation-pre-append.json`, `cleanup.json` e limites abaixo | PASS local |

T68 altera somente a URL H2 descartável (`docker-compose.e2e.yml:9`). T69 altera somente a invocação do CLI (`scripts/check-browser.sh:31`), preservando retries/configurações/artefatos. T71 acrescenta contador/dependência e reinicia o mesmo effect depois de POST aceito. Nenhuma dependência, migration ou configuração Oracle/produção foi alterada nesse diff. Os 2 testes de componente cobrem os 2 outcomes de retry; o teste novo de infra cobre bloqueio/controle; as assertions E2E adicionais cobrem POST/fotos/decisão/nova falha. Mapeamento reverso completo desses testes a T69/T71 eQA11/15/16/17. Todos os62 casos E2E anteriores permanecem; frontend 63→65, infra 35→36, backend 629 inalterado. Nenhum caso/assertion/prazo/retry/skip foi removido ou enfraquecido.

### Gates próprios e contagens

Scratch criado por `git archive HEAD`, Node clonado APFS dentro da cópia, sem symlink externo para Turbopack, sem stash. Ambiente macOS/Java21.0.12.1/Node24.21.0/npm11.19.0/Docker29.4.0. Único projeto E2E `vistoria-t70-abee2`, porta8298, nunca duas stacks E2E simultâneas; browser com CI=true/retries2 e guard anti-flaky. Evidências preservadas em `/tmp/vistoria-t70-verifier-abee2_fc/`.

| Gate | Resultado próprio | Evidência |
| --- | --- | --- |
| `bash scripts/check-quality.sh` | exit0;629 backend:628 PASS/0 falhas/0 erros/1 skip; lint/typegen/tsc/buildPASS;65 Vitest em12 arquivos em cada base;36 infra PASS | `quality.log:3315`, `:3325`, `:3345`, `:3358`, `:3406`; `gate-counts.json` |
| `_backend/./mvnw -Poracle-it verify` | exit0;629 backend/628 PASS+1 skip;17 Failsafe PASS/0 falhas/0 erros/0 skips | `oracle.log:3309`, `:3733`, `:3738`; `gate-counts.json`, XML em `surefire-reports/` e `failsafe-reports/` |
| `bash scripts/check-browser.sh` | exit0;54 comuns+2 falha IA+6 Google=62 PASS/0 falhas/0 flaky | `browser.log:275`, `:462`, `:656`; `browser-counts.json`, blobs em `quality-results/`:62onTestEndpassed e62onTestBeginretry0 |
| Estrutura/diff | validate_spec evalidate_tasks--strict:0 erros/avisos;git diff --check exit0 | `structure-result.json` e `structure-*.log` |

Os 17 Failsafe são8 H2 (ImagemAnalysisAfterCommitIT),7 Oracle Free (OracleCompatibility 3 ePasswordTokenMigration/PasswordRecoveryOracle/LegacyEngineerMigration/FormalizacaoTimestampOracle1 cada) e2 HTTP controlados (OciGenAiHealthHttpIT). Não são17 testes Oracle. Único skip: PostgreSqlMigrationIntegrationTest#shouldApplyAllMigrationsOnEmptyPostgreSqlDatabase, dialeto legado abandonado, preservado da base. Os logs continuam registrando encerramento forçado Surefire após 30s de System.exit(0): `quality.log:3311`, `oracle.log:3305`. BUILD SUCCESS/exit0 comprovam os testes, não shutdown limpo. Aviso não corrigido nem mascarado.

### Sensor de discriminação

Três defeitos independentes, somente em scratch, com restauração dos bytes entre eles. Compilação/setup não contam como mortos. Controles verdes após cada restauração. `sensors-results.json`, `sensors-assertions.json`, logs/diffs individuais e JSON/traces do browser preservam os resultados.

| Mutação | Falha observada | Controle restaurado | Resultado |
| --- | --- | --- | --- |
| `GerandoScreen.tsx:82`: retirar setTentativa após retry aceito e manter apenas stoppedRef=false | Vitest 2/2 falham por heading ausente em `GerandoScreen.test.tsx:45` e navegação ausente em`:56`;exit1; `mutant-consulta.log:15`,`:120` | `control-consulta.log`:2/2 PASS,exit0 | Morto |
| `scripts/check-browser.sh:31`: retirar --fail-on-flaky-tests | CLI real produz 1 flaky, gate retorna0 e executa três suítes; assertion returncode 1 falha em `test_browser_pipeline.py:93`;1 teste/1 falha/0 erros,exit1; `mutant-gate.log:8` | `control-gate.log`:1/1 PASS,exit0, incluindo entrada estável | Morto |
| `GerandoScreen.tsx:81`: permitirParcial true→false | Frontend compilado/API/proxy reais: POST202 passa, assertion de query true recebe false em `relatorio-falha.spec.ts:53`, desktop+mobile 2 falhas/0 skips/0 flaky/exit1; `mutant-parcial.log:25`,`:59`; JSON/traces | `control-parcial.log` eJSON:2/2 PASS/0 flaky,exit0, fonte original recompilada | Morto |

Sensor leve: 3/3 mortos,0 sobreviventes. O terceiro prova o contrato do flag num consumidor real; a fixture desta jornada já satisfaz completude e não prova, por esse sensor, rejeição de uma vistoria incompleta pelo backend. Nenhum novo sinal de lesson: sem mutante sobrevivente, critério descoberto sem evidência ou desvio de spec no escopo.

### Integridade, qualidade e limites

Antes dos appends,603 arquivos principais mantiveram hashes/porcelain iguais;597 arquivos originais do archive foram restaurados byte a byte. `principal-baseline.json`, `archive-hashes.json` e `isolation-pre-append.json`. Scratch descartado, containers/network/volumes próprios removidos e as duas imagens próprias apagadas; `cleanup.json`. Somente este append e ponteiro final em validation.md autorizados no principal; histórico T60/T65/T67 integralmente preservado. Checagem posterior registra prefixos/hash fora dos dois arquivos em `isolation-post-append.json`. Nenhum commit/push/consulta remota/deploy/Google/OCI/SMTP real.

Qualidade PASS: alterações cirúrgicas, padrões existentes preservados, sem abstração/configurabilidade extra, testes de outcomes ligados à spec e AGENTS/TLC atendidos. T68 não é alteração frontend; T71 corrige separadamente o botão retry. O primeiro flaky CI não clicou retry. O trace CI37813207968 continua evidência histórica: API FALHA_IA/version2 seguida deGETs browser AGUARDANDO_IA/version1,no-store. Cache H2 como causa intermediária permanece inferido;30 PASS local antes e30 depois não são RED local nem prova causal nova. O E2E atual exige estado/UI exatos; não acrescentou assertion literal do campo version nem prova independentemente seu mecanismo de invalidação. A spec não fixa número literal de versão para essa jornada; Oracle version 0→1 é regressão de contrato separada. T56/409 histórico não é encerrado.

PASS local não atesta CI do SHA publicado, merge/main/deploy/readiness nem smoke HTTPS apex/WWW. Google humano fresco após deploy, SMTP/OCI/walletprod/câmera física/fotos reais, branding, adapter ObjectStorage ausente e segurança parcial T42 permanecem limites separados. T70 tem evidência local para seus critérios; o orquestrador mantém atualização de tasks/STATE e publicação fora deste relatório. validate_state é registrado em `validate-state.log`/`validate-state.exit` e não substitui os gates executados.


## Publicação T64 após PR13

PR13 CI37820267583 noHEAD e29e7086d3bd7071a3ac3e8b22ac6e12fba72fbf e mainCI37822265058 no merge1042b7fecfc72a459a280b588f2dcca327b80dd7:629backend/628PASS+1skip histórico,17Failsafe (8H2/7OracleFree/2HTTPcontrolados),65Vitest porbase,36infra,62browser=54+2+6/0flaky,lint/types/build aprovados. XML e logs recontados, não apenas badge success. Árvores iguais. Provas /tmp/vistoria-pr13-final-ci-proof.json e /tmp/vistoria-pr13-main-ci-proof.json; artefatos/logs/metadados nos respectivosdiretórios /tmp/vistoria-pr13-*-ci-*.

Deploy37824042457 success noSHA1042b7f, check-deployment confirmou readiness/revisão em2026-10-08T18:27:16Z. Smokes6checks emapex eWWW PASS após publicação: loginHTML200/configJSON200,preflightorigemprópria200,GoogleDTOvazio422ProblemJSON,recursoanônimo401ProblemJSON,terceiro403semallow-origin. Não usa tokenGoogle nem enviaemail. Provas /tmp/vistoria-google-www-smoke-vistoria-app.com.json e /tmp/vistoria-google-www-smoke-www.vistoria-app.com.json; logs /tmp/vistoria-apex-after-release.log e /tmp/vistoria-www-after-release-publicdns.log; metadata/logs deploy em /tmp/vistoria-pr13-deploy-*.

Limitação DNSobservada: resolverlocalWWW devolveuIPs antigos15.197.148.33/3.33.130.190 e TLSunrecognizedname; controleantescomeçava200 usandoDNSsistema, logo nãoéfalha causada por novaAPI. ConsultasDNSpúblicas1.1.1.1/8.8.8.8 paraamboshostnames deramCF172.67.201.62/104.21.76.212. Smokesusaram--resolve104.21.76.212 comvalidaçãoTLSnormal; nenhumaexceção-k oualteração deresolver. Esta prova atestaorigem/edgeviaDNSpúblico, não todos os cachesDNS locais.

Tentativas humanas antesdopublish18:13:58Z/18:14:29Z retornaram401 noapex, capturadas emdebug37823022736 combackend/nginx. Backend não trouxe exceçãoGoogle nestecaixote; nãoatribuircausaexata datentativa real semevidência. Logsprivados /tmp/vistoria-google-before-release-debug-raw.log e filtrados/redigidos-redacted.log, semtokens/emailversionados. Nova tentativa humana solicitada apósreadiness/smokes; GoogleOAuthreal ainda nãoatestado. PublicaçãoT64concluída; SMTP/OCI/celular/ObjectStorage/demo/branding/segurançaparcial permanecemseparados.
