# Preparação SMTP: execução local

Base `e29e7086`, branch `codex/prepara-smtp-producao`, checkout isolado.
Sem produção, envio, credenciais reais, DNS ou instalação de dependências.

## T1: helper

RED: `/tmp/vistoria-smtp-s1-red.log`, 7 testes/22 assertions falharam por vars
não encaminhadas e habilitação insegura não bloqueada. RED literal no consumer
real: `/tmp/vistoria-smtp-s1-literal-red.log`, senha recebeu duas barras em vez
de uma. RED check: `/tmp/vistoria-smtp-s1-check-red.log`, arquivo não validado
isoladamente. GREEN: `/tmp/vistoria-smtp-s1-green.log`, 9/9; regressão
`/tmp/vistoria-smtp-env-regression.log`, 7/7.

| Critério | Evidência/assertion | Resultado |
| --- | --- | --- |
| Vars/credencial literal no consumer Compose | `_infra/tests/test_smtp_deploy.py:52`, `assertEqual(config.get(key), expected)` | PASS |
| Arquivo privado/idempotente | `test_smtp_deploy.py:54`, `stat & 0o777 == 0o600`; `:57`, bytes iguais | PASS |
| Ausências preservam manual | `test_smtp_deploy.py:65`, bytes originais + CORS; `:66`, senha manual igual | PASS |
| Incompleto não grava/não expõe | `test_smtp_deploy.py:76`, exit !=0; `:77`, bytes iguais; `:78`, segredo ausente | PASS |
| HTTPS/auth/TLS exigidos | `test_smtp_deploy.py:87`, exit !=0; `:88`, bytes iguais | PASS |
| Desligado sem credencial | `test_smtp_deploy.py:92`, exit0; `:93`, false no consumer | PASS |
| Config manual inválida bloqueia | `test_smtp_deploy.py:99`, exit !=0; `:101`, segredo ausente | PASS |
| Senha multiline recusada | `test_smtp_deploy.py:106`, exit !=0; `:107`, bytes iguais | PASS |
| Check isolado do env e sem escrita | `test_smtp_deploy.py:114`, exit0; `:115`, bytes iguais | PASS |

Todos os testes novos se ancoram nos três done-when de T1 e nas condições
operacionais QA-21/QA-22. Sem mocks do helper/Compose. Consumer `alpine:3.22`
executa somente env, em network_mode none, com dados descartáveis.
Adequação: PASS; um deliverable, sem Java/dependência/abstração adicional.
