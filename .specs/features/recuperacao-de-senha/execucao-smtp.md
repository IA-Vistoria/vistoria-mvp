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


## T4: verificação independente fresh, 2026-10-08

**Veredito: PASS para preparação local.** Produção SMTP, entrega humana e
QA-20 continuam sem aceite real. Verificador diferente do autor, diff
`e29e708..52d8b2687da25a90b845d97f91c7255b369569ab`.
A cópia própria foi criada com `git archive HEAD`; node_modules foi clonado
por APFS, sem symlink externo. Nenhum teste ou sensor executou no principal.

**Gate próprio:** `bash scripts/check-quality.sh`, exit0, em scratch:
629 backend total, 628 aprovados, 1 skip histórico, 0 falhas/erros; lint,
typegen, tsc e build aprovados; Vitest 65/65 para cada base; infra 53/53.
Skip: `PostgreSqlMigrationIntegrationTest`, PostgreSQL deixou de ser alvo.
O aviso histórico Surefire após `System.exit(0)` está em `quality.log:3311`;
`BUILD SUCCESS` e exit0 comprovam o gate, sem alegar shutdown limpo.
Infra tinha 36 testes na base e ganhou 17; diff não remove testes nem enfraquece
assertions existentes. Backend/frontend não mudaram neste diff.
`validate_tasks.py recuperacao-de-senha --root <checkout>` retornou 0 erros
com um aviso esperado para T3 documental (`Tests: none`).

### Resultados ancorados no contrato

QA-21 define endpoints, TTL, uso único, Google, limites e revogação na subspec.
QA-22 exige a jornada local; `PasswordRecoveryAcceptanceTest.java:91/94/99`
asserta 202, link absoluto e somente hash; `:113/120` asserta 400 por
expiração/reuso; `:131/134/137/140` asserta reset204, senha antiga401,
senha nova200 e JWT antigo401. O gate próprio executou seus 13 testes.
A preparação não altera essa jornada. Os critérios operacionais estão na
subspec `spec.md:73` e nos done-when T1/T2/T3 de `tasks.md`.
Não há IDs SR-21/SR-22 em docs/.specs deste HEAD; não foram inventados aliases.
Não existe design.md nesta subfeature; o desenho operacional está no contrato.

Linhas abaixo referem-se a `_infra/tests/test_smtp_deploy.py` no HEAD verificado.
Cada teste novo mapeia ao contrato operacional, sem teste não reclamado:

| Resultado definido por spec/tasks | Evidência/assertion atual | Resultado |
| --- | --- | --- |
| Valores literais, sem saída; privado e idempotente (T1) | `:52/53` stdout/stderr vazios; `:57` config == expected; `:59` modo0600; `:62` bytes iguais | PASS |
| Vazio/ausente preserva SMTP manual (T1/T2) | `:70/71` bytes e senha manual iguais; `:170` todos os valores workflow iguais | PASS |
| Enabledtrue exige host/usuário/senha/remetente/HTTPS/proxy (T1) | `:81/82/83` exit !=0, bytes iguais, segredo ausente, para seis campos | PASS |
| HTTPS/auth/STARTTLS obrigatórios (T1) | `:92/93` exit !=0 e bytes iguais nos três casos | PASS |
| Desativado aceita ausência de credenciais (T1) | `:97/98` false no consumer, sem senha | PASS |
| Configuração persistida inválida bloqueia sem exposição (T1) | `:104/105/106` exit !=0, bytes iguais, segredo ausente | PASS |
| Senha multiline é recusada sem mutação/exposição (T1) | `:111/112/113` exit !=0, bytes iguais, segredo ausente | PASS |
| Check ignora env recebido, não escreve e rejeita persistência incompleta (T1) | `:119/120` exit0 e bytes iguais; `:125/126` exit !=0 e bytes iguais | PASS |
| Workflow usa secrets privados para usuário/senha (T2) | `:154/155` secrets diferentes das vars; `:162` consumer == expected | PASS |
| Ansible explícito e manual preservado chegam ao consumer (T2) | `:179/187` config == expected; `:192` default disabled | PASS |
| Ansible multiline/incompleto não passa check (T2) | `:201/202/203` exit !=0, bytes iguais e segredo ausente | PASS |
| Senha com dólar, aspas e barra final permanece literal (T1/T2) | `:57/210/213` password == expected no Docker Compose real | PASS |
| Slurp privado, template0600, check antes dos containers (T2) | `:220/222/223/224/228/229/230` ordem, no_log, modo e check | PASS |
| Runbook separa configuração de autenticação/entrega (T3) | `docs/architecture/deploy-na-vm.md:496/526/543/554/562` condições, quota inconclusiva, alternativa e smoke pendente | PASS documental |

Dois probes próprios também passaram, sem editar testes versionados:
`/tmp/vistoria-smtp-t4-fresh-kje3yau_/outcome-probes.py:12/17` verifica todas
as 12 chaves, incluindo rate limit7/windowPT2H, no workflow e Ansible;
`:21/22/23` verifica update com ambiente ausente e preservação byte a byte.
`outcome-probes.log`: 2/2. O consumer é Docker Compose real com
`network_mode: none`, Alpine existente e valores fictícios; não simula entrega.

### Sensores de discriminação

Após gate próprio aprovado, mutações ocorreram apenas no helper do scratch.
Cada mutação executou a suíte focada de 17 testes; todos os failures foram
assertions, sem errors nem falha de preparação do consumidor.

| Mutação isolada | Assertion que detectou o comportamento errado | Resultado/controle |
| --- | --- | --- |
| Ausente/vazio sobrescreve privado, incluindo apagar habilitação/manual | `test_smtp_deploy.py:70` bytes diferentes; `:170` consumer perde valores | Morta, 13 failures; restauração17/17 PASS |
| Bypass validate_recovery permite enabledtrue incompleto/inseguro | `:81/92/104/125/201` exit0 deveria ser !=0 | Morta, 12 failures; restauração17/17 PASS |
| env_value duplica barra literal no container | `:57/162/170/187/210` senha com duas barras deveria ter uma, inclusive barra final | Morta, 6 failures; restauração17/17 PASS |

Resultado: 3 mutações, 3 mortas, 0 sobreviventes. Sem rerodar gate Java inteiro
nos mutantes: focused17 foi o gate proporcional à única função de infra mutada.
A análise de adequação passou: mudança limitada a deploy/runbook, sem Java,
Compose de produção, dependência nova, abstração ou comportamento extra.

### Limites e preservação

Ansible CLI não está instalado. A prova local cobre YAML/Jinja, vars, helper,
ordem declarada e consumer Compose; não equivale à execução de playbook real.
Nenhum Oracle/E2E extra, UI, OCI autenticado, DNS, GitHub, provedor SMTP real,
credencial real ou email real foi usado pelo verificador.
O teste local da jornada não atesta Google real nem SMTP de produção.

Fontes públicas oficiais foram reconsultadas em 2026-10-08:
[tabela OCI](https://docs.oracle.com/en-us/iaas/Content/General/service-limits/default.htm)
confirma Always Free0/Trial200/PAYG50.000 por24h. Isso não determina quota da
tenancy; `404 NotAuthorizedOrNotFound` registrado anteriormente não prova zero.
[Resend pricing](https://resend.com/pricing?product=transactional) confirma
3.000/mês,100/dia e3domínios; [SMTP](https://resend.com/docs/send-with-smtp)
exige domínio verificado/API key. Cadastro/domínio/credenciais seguem externos.
[OCI SPF](https://docs.oracle.com/en-us/iaas/Content/Email/Tasks/configurespf.htm)
e [Cloudflare CNAME](https://developers.cloudflare.com/dns/manage-dns-records/troubleshooting/cname-domain-verification/)
confirmam SPF Américas e CNAME DNS-only sem flattening. Endpoint OCI literal,
quota efetiva, topologia proxy e recebimento humano continuam pendentes.

Provas próprias em `/tmp/vistoria-smtp-t4-fresh-kje3yau_/`: `metadata.json`,
`quality.log`, `focused-baseline.log`, `sensor-results.json`, os três patches,
logs mutantes/controles, probes e `proof-summary.json`.
`tracked-before.json` e `tracked-after-sensors.json` comprovam os mesmos hashes
SHA-256 dos 600 arquivos rastreados. Porcelain antes/depois do sensor é igual
(vazio). O único append posterior é este parecer; prefixo T1/T2/T3 preservado.
A cópia temporária própria foi removida; logs/manifests permanecem fora do repo.
Containers do consumer usaram --rm; nenhum prune ou imagem compartilhada foi
removido. Tasks, STATE, commits/push e relatório geral ficam com o coordenador.
PASS local sem gaps ou sobreviventes: nenhuma lesson de falha a distilar.
