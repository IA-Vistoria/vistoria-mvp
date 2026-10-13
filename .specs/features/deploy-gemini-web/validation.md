# Validation — deploy Gemini web

## Validation: PASS

Data: 2026-10-12 (local), confirmação final `2026-10-13T02:39:22.690Z`.
Gate local revalidado após T7; CI PR/main, deploy SHA/provider e HTTPS aprovados.
9/9 critérios comprovados; nenhuma inferência visual real presumida.
Revisão pelo autor, **não independente**; o usuário não autorizou subagentes ou
worktrees. Specs/TLC, TDD, depuração, pipeline frontend e regras React orientaram
o trabalho. Tasks é o ledger canônico; não há um segundo fluxo de execução.

## Critérios e asserções

| Critério | Resultado esperado e evidência | Estado |
|---|---|---|
| AC-1 | `_infra/tests/test_gemini_deploy.py:70` exige os três valores exatos no container offline, com chave vinda de secrets em vez da var pública; linha 66 exige saída vazia. | PASS |
| AC-2 | `_infra/tests/test_gemini_deploy.py:83` preserva chave/modelo privados e banco diante de ausência/valor vazio; linhas 71–73 preservam JWT/banco/demo. | PASS |
| AC-3 | `_infra/tests/test_gemini_deploy.py:59` exige código não zero; linha 60 exige bytes intactos e 61 segredo ausente. Chamadas 90/94/95 cobrem ativação e config persistida/check. | PASS |
| AC-4 | `_infra/tests/test_gemini_deploy.py:100` e linha 106 aplicam a mesma asserção de rejeição sem gravação/vazamento para chave multiline/modelo inválido. | PASS |
| AC-5 | `_infra/tests/test_gemini_deploy.py:121` exige uma ocorrência por chave; linha 122 modo 0600 e linha 124 bytes idênticos no redeploy. | PASS |
| AC-6 | `_infra/tests/test_deployment_readiness.py:143` exige provider gemini/keyConfigured true; linha 145 impede segredo em logs/recibo. Fixture executa shell real da consulta. | PASS |
| AC-7 | `_infra/tests/test_deployment_readiness.py:152` rejeita OCI mesmo com HTTP válido; linha 160 rejeita chave ausente; linha 166 rejeita probe falhando. Caso legado na linha 86 permanece aprovado sem expectativa. | PASS |
| AC-8 | `publication.md:41` registra PR CI success; linha 51 main CI success; linhas 66/67 exigem o mesmo SHA aed2868 e provider gemini no readiness real; linhas 75/77/78/79/80 registram 4/4 HTTPS pós-deploy com status 200/contrato válido e exit 0. | PASS |
| AC-9 | `_frontend/src/features/vistoria/CapturaScreen.test.tsx:220` exige texto visual limitado após POST→GET antigo no mesmo lote; linha 222 exige dois GETs e 223 botão de retry ausente. Caso sequencial: linhas 193/198/199/200 exigem GET prévio, texto exato, dois GETs e botão ausente. | PASS |

## RED → GREEN

- T1: 8 testes, 11 falhas esperadas no código antigo; 32 testes Gemini/env/SMTP
  aprovados após implementação. Testes Docker usam somente dados fictícios e rede
  desabilitada; primeira tentativa sandbox negou acesso ao socket e foi repetida
  com a permissão necessária antes de considerar o RED válido.
- T2: 11 testes, 4 falhas/1 erro esperados por contrato ausente; 11 aprovados após
  implementação. Primeira tentativa sandbox bloqueou loopback; repetição
  autorizada confirmou o RED comportamental, sem conexão com produção.
- T5: caso existente falhou no gate e isoladamente; novo caso determinístico
  também falhou. Ambos passaram após invalidar consultas por revisão; o gate
  completo de captura aprovou 37/37, sem enfraquecer assertions ou aumentar timeout.

## GATE-1 — falha real e causa corrigida

O primeiro `env -u JWT_SECRET bash scripts/check-quality.sh` terminou com exit 1:
backend 867 (0 falhas/erros, 1 skip), frontend 305/306. Log não versionado:
`/private/tmp/vistoria-quality-deploy-20261012.log`.
A investigação gerou um caso determinístico que comprovou corrida real: consulta
antiga marcava a imagem terminal após o retry, antes de o efeito React reiniciar.
Revisão por foto invalida essa resposta sincronamente. O novo gate local passou.
Não atribuir todo sintoma inicial apenas a essa corrida: CI revelou também a
precondição inválida da fixture sequencial, descrita em GATE-2.

## GATE-2 — CI e precondição do cenário sequencial

CI PR `38306639027` falhou no gate, base `/api`: 306/307 frontend; primeira base
307/307 e backend 867/0 falhas/0 erros/1 skip. Oracle/Playwright não rodaram.
Log não versionado: `/private/tmp/vistoria-pr24-failed-38306639027.log`.

Diagnóstico local instrumentado reproduziu: `Consultas antes do retry: 0; total: 1`.
O botão já é renderizado a partir do DTO FALHOU, enquanto a fixture assume que seu
primeiro GET FALHOU ocorre antes do POST. Se o efeito ainda não disparou, o GET
novo consome esse valor antigo do mock. Tornar a precondição inicial explícita,
exigir dois GETs e manter a regressão concorrente separada não enfraquece o contrato.
T6 não altera código de produto nem aumenta timeout/retries. Gate final repetido
aprovou; caso corrigido também passou em 10 execuções consecutivas, sem retry
interno e sem omitir falhas. Log: /private/tmp/vistoria-capture-fixture-repeat-20261012.log.
Nenhum merge/deploy foi feito a partir do CI reprovado; novo CI obrigatório.

## GATE-3 — fixture E2E sem qualidade da evidência

CI PR `38308130114`: gate integrado e Oracle Free isolado aprovados (17 ITs,
0 falhas/erros/skips). Jornada common: 162 aprovados/6 reprovados; são as seis
variações desktop/mobile e 390/768/1440px do mesmo cenário de captura. Demais
suítes failure/Google não executaram. Log não versionado:
`/private/tmp/vistoria-pr24-browser-failed-38308130114.log`.

Reprodução local no frontend compilado, Playwright sem retry: 1 falha esperada,
mensagem guiada ausente; snapshot registra foto visível e análise concluída,
resposta "Analisei esta foto." e próximo passo genérico. A fixture omitia qualidade
no GET da foto e usava null na análise agregada. O contrato vigente só guia a
captura com qualidade SUFICIENTE; ignorar qualidade desconhecida não é bug.

T7 completa esses dois valores na fixture, sem alterar código de produto, texto
esperado, assertions, quantidade de testes, timeout ou retries. GREEN: 6/6
variações e 90/90 casos do arquivo completo (34.9s), sem retries; lint e tsc
aprovados. Unidade frontend completa: 307/307 em 39 arquivos; avisos jsdom de
navegação não implementada, sem falhas. Log E2E:
`/private/tmp/vistoria-playwright-fixture-suite-20261012.log`.
Este gate de fixture usa frontend compilado e mocks HTTP em loopback, não substitui
a suíte completa com backend/proxy do CI. Gate canônico anterior foi mantido como
evidência histórica; novo CI do HEAD continua necessário. Nenhum merge/bypass.

## Sensor e gate final

Gate: `env -u JWT_SECRET bash scripts/check-quality.sh`, exit 0. Log não versionado:
`/private/tmp/vistoria-quality-deploy-final-20261012.log`, candidato `e7a8a79`.
O gate anterior após T6 também passou; seu log
`/private/tmp/vistoria-quality-deploy-fixture-fixed-20261012.log` permanece histórico.

- Backend: 867 testes, 0 falhas/erros, 1 skip PostgreSqlMigrationIntegrationTest
  preexistente (PostgreSQL não é o alvo), 866 aprovados. BUILD SUCCESS.
- Aviso Surefire preexistente: JVM encerrada após 30s de System.exit(0), apesar de
  testes/build/exit aprovados. Causa não investigada nesta entrega.
- Frontend: lint, typegen, TypeScript e build aprovados; 307 testes/39 arquivos
  aprovados para ambas as bases de API, 0 falhas/skips. Antes: 306; delta +1.
- Infra: 78 testes aprovados (58.428s), 0 falhas/skips. Antes: 65; delta +13.
- Avaliador offline: `node --test scripts/evaluate-vision.test.mjs`, 4 aprovados.
  Comando adicional, não faz parte do gate e não chama API.
- Spec/tasks validadores TLC: 0 erros/avisos. git diff --check: sem erros.

Sensor após gate em cópias `/private/tmp/vistoria-deploy-sensor.oPxoIM`, sem worktree:

1. Dois controles originais aprovados, exit 0.
2. Remover validação de chave: teste na linha 90 do test_gemini_deploy.py detectou
   sucesso indevido com chave vazia/espaços; mutante eliminado.
3. Ignorar provider divergente: teste na linha 152 do test_deployment_readiness.py
   detectou sucesso indevido com OCI esperado Gemini; mutante eliminado.
4. Dois controles reais novamente aprovados, exit 0; porcelain antes/depois idêntico.

Resultado: 2/2 mutantes eliminados, 0 sobreviventes. Não houve mutação real, reset,
remoção de arquivos do usuário ou revisão independente. T5 tem RED→GREEN próprio
com respostas fora de ordem determinísticas, não usa timeout aumentado/retry de teste.
Sensor repetido após o gate final de T7: os mesmos dois mutantes foram eliminados,
controles antes/depois 2/2 aprovados e porcelain real idêntico. Os scripts/testes
de infra são byte idênticos entre `da3a192` e `e7a8a79`; apenas fixture E2E e docs
mudaram no candidato final. Avaliador offline repetido: 4/4, 0 skips/cancelamentos.

## Revisão do autor e distilação

Revisado o diff de deploy `1871a7b..246377a`, scripts completos, caminho YAML →
updater → env_file backend, regex equivalente ao GeminiProperties, shell do probe
e invalidação antes/apos await em CapturaScreen. Reutilização dos contratos
existentes, nenhuma assertion preexistente enfraquecida e nenhuma dependência nova.
Revisão anterior da integração principal está em ia-gemini-e-coerencia/validation.md.
Não substituir CI Oracle/Playwright por evidência local.

GATE-1/GATE-2/GATE-3 foram destilados como L-005/L-006/L-007 candidatas pelo script lessons.py; LESSONS não foi
editado manualmente. Nenhum mutante sobrevivente ou desvio de spec não registrado.

## Revisão e limites

Publicação: PR24 mergeado sem bypass após aprovação de `e7a8a79`; merge `aed2868`
tem árvore idêntica. Main CI38336297493 e deploy38337615779 apontam ao mesmo SHA;
CI PR/main incluem 17 ITs Oracle Free e 176 casos browser, 0 falhas/flaky.
Readiness real confirma Gemini e chave presente; HTTPS público pós-deploy 4/4.
Histórico de falhas não foi apagado e nenhum CI reprovado foi usado para publicar.
As evidências e limites externos completos estão em publication.md.

Mudança restrita ao updater/readiness/workflow e ao bloqueador de reanálise.
Sem novo endpoint público, layout, dependências, migration ou reprovisionamento.
Banco/JWT/wallet/uploads existentes não são copiados do .env local. Wallet local
preexistente continua intocado e não versionado. Nenhuma foto real ou inferência
Google/OCI foi executada; readiness não prova validade/cota/qualidade do modelo.
Template Ansible ainda pressupõe OCI; revisão obrigatória antes de reprovisionar.
