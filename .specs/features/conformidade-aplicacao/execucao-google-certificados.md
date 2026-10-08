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
