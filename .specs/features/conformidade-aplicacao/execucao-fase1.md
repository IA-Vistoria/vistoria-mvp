# Evidências da fase 1

## T1: ambiente restaurado, gate diagnóstico aprovado

- Base: `2e9229d539482ce4a54f4457805551d9b6df8815`, branch `codex/corrige-cors-producao`.
- `brew install openjdk@21`: exit 0, instalação local aprovada.
- `java --version` com PATH do JDK: exit 0, OpenJDK 21.0.12.1.
- `JAVA_HOME=... PATH=... ./mvnw --version`: exit 0, Maven 3.9.16/Java 21.0.12.1.
- `orbctl start`, `orbctl status`: exit 0, Running.
- `docker info --format '{{.ServerVersion}}'`: exit 0, 29.4.0.
- `node --version`, `npm --version`: exit 0, v24.21.0/11.19.0.

| Critério / checagem | Evidência e resultado esperado | Coberto |
| --- | --- | --- |
| JDK21 e wrapper | `docs/architecture/ambiente-dev.md:12`: comandos acima retornam Java21/Maven3.9.16 | Sim |
| Docker disponível | `docs/architecture/ambiente-dev.md:17`: docker info retorna Server29.4.0 | Sim |
| Node/npm registrados | este relatório: versões v24.21.0/11.19.0 e exit0 | Sim |

Adequação: checks operacionais necessários a QA-02; não foram criados testes documentais ou asserções tautológicas. Essas evidências confirmam runtime, não sucesso da aplicação.

## T2: baseline registrada, gate diagnóstico aprovado com RED conhecido

Arquivos: inventario.md, tasks.md, spec.md. Pressuposto: a primeira execução
deve medir o código existente; nenhuma correção ou teste novo pertence ao
baseline. Sucesso: contagem/SHA/ambiente/resultados e 20 endpoints classificados.

| Critério | Evidência e expressão do resultado | Coberto |
| --- | --- | --- |
| Backend sem alterações | Surefire total: `tests=348, failures=0, errors=0, skipped=1` | Sim |
| Frontend nas duas bases | Vitest: `43 passed`; `/api:42 passed,1 failed` | Sim |
| Todos endpoints enumerados | `inventario.md:57` até EP20: matriz contém 20 método/rota e cenários | Sim |
| Compilação e estática | lint/types/build exit0 | Sim |

Adequação: diagnóstico documental/operacional ancorado em QA-01/QA-02;
nenhum novo teste de conteúdo documental. A falha legítima de URL será
corrigida em T4, sem reduzir a cobertura.

## T3: CORS corrigido na configuração gerada, gate full aprovado

Arquivos: workflow deploy, script update-deploy-env.py, defaults/env Ansible,
DeployCorsIntegrationTest e test_deploy_env.py. Sem alterar a política do
SecurityConfig: a causa era ausência da origem real no .env.

Reprodução anterior: produção retornou 403 plaintext Invalid CORS request
com Origin real; sem Origin retornou 401 JSON. Novos testes de geração
falharam antes do script (7 cenários finais). Depois: 7 testes infra aprovados,
4 testes HTTP novos aprovados e 3 CORS existentes preservados; suíte backend
352 registrados, 351 aprovados, 0 falhas/erros, 1 skip histórico.

Gate full proporcional: backend completo + env/HTTP reais. Frontend /api
permanece RED independente conforme T2/T4; não foi marcado como aprovado.

| Critério QA-04 / done-when | file:line + asserção | Resultado da spec |
| --- | --- | --- |
| Origem real aceita e erro JSON | DeployCorsIntegrationTest.java:36 `status().isUnauthorized()` e :37 `contentTypeCompatibleWith(APPLICATION_PROBLEM_JSON)` | 401 JSON |
| Preflight auth/json | DeployCorsIntegrationTest.java:49 `header().string(...,"Authorization, Content-Type")` | Headers aceitos |
| Origem externa negada | DeployCorsIntegrationTest.java:56 `status().isForbidden()` e :57 `doesNotExist(...)` | 403 sem allow-origin |
| CORS não bypassa JWT | DeployCorsIntegrationTest.java:64 `status().isUnauthorized()` | 401 |
| Redeploy idempotente | test_deploy_env.py:37 `assertEqual(first,self.file.read_bytes())` | Bytes iguais |
| Segredos não gerenciados preservados | test_deploy_env.py:38 `assertIn(b'JWT_SECRET=sentinela-jwt...',first)` e :49 `assertIn('DB_PASSWORD=anterior...')` | Sem sobrescrita indevida |
| Literal/sem expansão | test_deploy_env.py:72 `assertEqual(result.stdout.rstrip('\n'),self.env['DB_PASSWORD'])` | Senha exata no container descartável |
| Ansible coerente | test_deploy_env.py:62 `assertIn('CORS_ALLOWED_ORIGINS=https://vistoria-app.com',rendered)` | Mesma origem |

Mapeamento reverso: todas as asserções acima correspondem a QA-04/critério
de idempotência/preservação de T3; nenhuma prova fora do escopo. Adequação
aprovada: resultados HTTP reais/bytes/env, não chamadas mock; convenções
AGENTS backend seguidas. Nenhuma publicação/deploy foi executada.

## T4: base relativa corrigida, gate quick aprovado

Arquivos: api.ts e api.test.ts. Pressuposto: endpoint já prefixado deve
continuar relativo quando BASE=/api; apenas base absoluta requer URL.origin.
Oito novos cenários parametrizados preservam seis existentes. RED: 4 falhas
Invalid URL/10 aprovados antes da correção. GREEN: 14/14 focados; suíte
completa `/api`:51/51 aprovados, nove arquivos.

| Critério QA-07 | file:line + asserção | Esperado |
| --- | --- | --- |
| Sem duplicar /api ou Invalid URL | api.test.ts:137 `toBe(`${prefix}/vistorias/1`)` | Caminho exato nas duas bases e prefixos |
| Bearer preservado | api.test.ts:138 `toBe("Bearer jwt-cliente")` | Header exato |
| FormData intacto | api.test.ts:155 `toBe(body)` e :156 `has("Content-Type")).toBe(false)` | Body original, boundary definido pelo navegador |
| Blob tipo/tamanho | api.test.ts:173 `toBe("image/jpeg")`, :174 `toBe(3)` | Tipo e tamanho originais |

Reverso: cada asserção nova deriva QA-07 e critérios T4; nenhuma testa
internals ou comportamento da biblioteca. Adequação aprovada: resultados
de URL/header/body/blob, docs locais Next Vitest/env e AGENTS frontend lidos.

## T5: durabilidade local comprovada, gate full aprovado

Arquivos: template Compose, workflow, role Ansible, prepare-uploads.py,
fixture runtime e testes; seção de preservação em deploy-na-vm.md.
Pressuposto: montar um diretório vazio ocultaria fotos do container antigo.
UID/GID vêm da imagem futura sem mudar USER app, wallet ou banco. Chown do
runner não alcança uploads/backups/wallet; .env/compose continuam editáveis.

RED: template sem mount falhou; gerador de preservação ausente falhou.
GREEN final: quatro stacks locais descartáveis aprovadas (71s primeira rodada;
rodada final com fixture encerrando SIGTERM também aprovada). Backend352
registrados/351 aprovados/1skip histórico; frontend51/51 em ambas as bases.

| Critério QA-10 / T5 | file:line + asserção | Resultado esperado |
| --- | --- | --- |
| Mount efetivo | test_upload_durability.py:68 `assertTrue(...Destination == '/app/uploads'...Source == uploads)` | bind correto, sem ler env |
| Bytes após recreate | :70 `assertNotEqual(before,container())`, :74 `assertEqual(...,'foto-original')` | Container novo, mesmos bytes |
| Nova gravação não-root | :71 UID10001, :73 `assertEqual(...,b'nova-foto')` | Usuário da imagem consegue escrever |
| Backup pré-mount | :80/83 `assertEqual(...,b'foto-original')` | Host e backup iguais à foto antiga |
| Sem janela de escrita | :79 `assertEqual(State.Running,'false')` | Container antigo parado até troca |
| Conflito sem sobrescrita | :95 exit!=0, :97 bytes diferentes intactos, :99 Running=true | Aborta e recupera serviço antigo |
| Idempotência/primeiro deploy | :105 diretório existe, :106 lista vazia | Sem dados fabricados |

Reverso: testes mapeiam durabilidade/preservação/idempotência de T5/QA-10.
Adequação aprovada: bytes/mount/processo e escrita real, sem chamadas mock.
O teste Running=false detecta retorno à versão que liberava novas escritas
antigas após snapshot. Nenhum mount/dado da VM foi lido; nenhuma foto real
foi copiada. Primeira implantação real continua pendente de autorização e
backup verificado. Ansible configurado para ambas formas de imagem; deploy
registry remoto não foi executado.
