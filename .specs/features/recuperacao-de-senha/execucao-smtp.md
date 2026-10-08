# Preparação SMTP: execução local

Base `e29e7086`, branch `codex/prepara-smtp-producao`, checkout isolado.
Sem produção, envio, credenciais reais, DNS ou instalação de dependências.

## T1: helper (linhas no commit dd56a2b)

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

## T2: workflow e Ansible

RED `/tmp/vistoria-smtp-s2-red.log`: 15 testes,31 falhas de assertions
por wiring inexistente; sem errors. RED check
`/tmp/vistoria-smtp-s2-check-red.log`: multiline no template não era
bloqueado. RED literal `/tmp/vistoria-smtp-s2-literal-red.log`: barra final
ou antes de aspas produzia dotenv inválido no consumer real. GREEN
`/tmp/vistoria-smtp-s2-green.log`: 17/17. Infra completa
`/tmp/vistoria-smtp-s2-infra.log`: 53/53, exit0 (36 anteriores +17 novos).

Uma primeira suíte completa detectou b64decode ausente no renderizador Jinja
de um teste existente. A decodificação foi movida para vars do task Ansible;
o template consome linhas já decodificadas. Teste existente preservado;
a nova suíte completa comprova compatibilidade.

| Critério T2 | Evidência/assertion | Resultado |
| --- | --- | --- |
| Workflow usa vars/secrets e entrega campos literais | `_infra/tests/test_smtp_deploy.py:162`, `assertEqual(config.get(key), expected)`; secrets diferem deliberadamente de vars públicas | PASS |
| Ausências workflow preservam manual | `test_smtp_deploy.py:170`, valores iguais no consumer real | PASS |
| Ansible explícito/preservação | `test_smtp_deploy.py:179`, `:187`, valores iguais no consumer real | PASS |
| Defaults não enviam | `test_smtp_deploy.py:192`, enabled defaultfalse | PASS |
| Multiline/incompleto bloqueados | `test_smtp_deploy.py:201`, exit !=0; `:202`, bytes iguais; `:203`, segredo ausente | PASS |
| Aspas/barra/dólar literais | `test_smtp_deploy.py:210`, `:213`, password exatamente igual | PASS |
| Slurp privado/template0600/check antes startup | `test_smtp_deploy.py:220`, ordem; `:222`, no_log; `:224`, 0600; `:229`, check antes startup | PASS |

Todos os testes T2 mapeiam ao contrato de encaminhamento/preservação/segredo
e ativação desabilitada, com consumer real. Não existe Ansible CLI neste host:
render/vars/check foram exercitados; nenhum playbook remoto foi executado.
No Ansible a validação ocorre após render do .env e antes de containers:
configuração inválida permanece no arquivo privado até correção, mas o
playbook aborta sem recriar os serviços. O helper do workflow valida antes
de substituir o arquivo. Adequação: PASS local; sem mudança em Java/Compose.

## T3: runbook e gate integrado

`bash scripts/check-quality.sh`, `/tmp/vistoria-smtp-quality.log`, exit0:
629 backend total/628 aprovados/1 skip histórico/0 falhas/0 erros; lint,
typegen e tsc aprovados; Vitest65/65 nas bases absoluta e /api; Next build
aprovado;53/53 infra. Sem testes removidos. Maven verify inclui package;
não foi executado perfil Oracle, E2E ou smoke externo neste gate.

O skip é `PostgreSqlMigrationIntegrationTest`, dialeto legado abandonado
preservado da base. O aviso Surefire de encerramento forçado após30s de
System.exit(0) reapareceu (`quality.log:3311`); BUILD SUCCESS/exit0 provam
os testes, não shutdown limpo. Não foi mascarado ou corrigido no SMTP.

Runbook foi conferido contra helper, workflow, template e docs oficiais
Oracle/Cloudflare/Resend consultados em2026-10-08. Fontes estão junto às
afirmações. Presença de configuração não é prova de autenticação/entrega;
endpoint São Paulo continua inferido e quota da tenancy inconclusiva.
Nenhuma conta, credencial ou assinatura foi criada e nenhum email enviado.

T1/T2/T3 concluídas localmente. T4fresh independente permanece pendente e
registrada em tasks; somente seu gate/sensores/report fecharão preparação.
A produção SMTP não está atestada por este gate.
