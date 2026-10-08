# T53 — seleção de email e inicialização sem SMTP

Data: 2026-10-08. O gate browser inicial passou 54 execuções comuns e 2 de
falha IA, mas o modo Google sem perfil test falhou no startup por ausência de
PasswordMailSender. O fallback usava ConditionalOnMissingBean em componente
escaneado, cuja condição não produziu um adapter nesse conjunto integrado.

## RED e correção

`PasswordRecoveryUnavailableContextTest` reproduziu o problema com Spring
real, H2 isolado, profiles demo/e2e e SMTPfalse: dois casos registrados,
dois erros de ApplicationContext (nenhum bean PasswordMailSender). Exit1 em
`/tmp/vistoria-mail-profiles-red.log`. Não se enfraqueceu autenticação ou a
asserção de inicialização para obter verde.

O fallback agora usa !test e SMTPfalse/default. SMTP usa !test e flagtrue;
caixa local usa somente test. Condições exclusivas tornam a seleção explícita.

## GREEN e adequação

- `./mvnw -Dtest=PasswordRecoveryUnavailableContextTest,PasswordRecoveryAcceptanceTest,SmtpPasswordMailSenderIntegrationTest,PasswordRecoveryMailConfigurationTest test`:
 16/16 aprovados, exit0, `/tmp/vistoria-mail-profiles-green.log`.
- `./mvnw -Dtest=PasswordMailProfilesTest,PasswordRecoveryUnavailableContextTest test`:
 6/6 aprovados, exit0, `/tmp/vistoria-mail-partition-green.log`.
- `PasswordRecoveryUnavailableContextTest.java:25`: bean fallback real,
 disponibilidadefalse e GETconfig200; `:32`: local/ausente503 ProblemDetail.
- `PasswordMailProfilesTest.java:13`: quatro combinações test/prod e SMTPtrue/
 false, com assertiva de um único adapter e classe exata esperada.
- Browser completo repetido após a correção; resultado final ficará em
 `execucao-integracao-final.md`, sem contar a tentativa inicial como PASS.

A caixa E2E passa a ignorar .gitkeep e operar somente em recovery-*.eml;
.gitignore impede versionar links de reset gerados e traces de qualidade.
Não houve envio por provedor real nem leitura de token fora da caixa de teste.

Gate conjunto posterior: `check-quality.sh`, `/tmp/vistoria-final-quality-2.log`,621/620aprovados/1skip backend,63frontend em cada base,33infra, lint/tipos/build, exit0; `check-browser.sh`, `/tmp/vistoria-final-browser-3.log`,62/62 aprovados, incluindo startup demo,e2e semtest, exit0. `.gitignore` protege caixas de email, logs e traces gerados; helperE2E lê/limpa apenas recovery-*.eml e preserva .gitkeep.
