# Deploy Gemini na aplicação web

## Problem Statement

A integração Gemini está na branch publicada, mas produção permanece na main
`ec4be05` usando OCI. O workflow não encaminha a chave Gemini ao backend.
O usuário quer ativar a nova IA na aplicação web, não executar o projeto localmente.

## Goals

- Encaminhar configuração Gemini ao servidor pelo fluxo CI/CD existente.
- Bloquear configuração incompleta antes de substituir o .env de produção.
- Comprovar SHA implantado, provider selecionado e disponibilidade HTTPS.

## Out of Scope

SSH/SCP, reprovisionamento Ansible, mudanças de banco/wallet, desativação de gates,
force-push, benchmark de fotos reais, certificação de precisão visual, ajuste de
SMTP e correção do alerta Dependabot preexistente. Nenhum novo endpoint público.

## Assumptions & Open Questions

- Usuário autorizou explicitamente usar somente GEMINI_API_KEY do .env local como
  secret GitHub, configurar Gemini, abrir/mergear PR após CI e realizar deploy.
- O segredo será enviado por stdin do cliente autenticado, sem aparecer no chat,
  histórico do comando, diff, logs ou frontend. Nenhuma outra variável local será copiada.
- Usar o runner existente e gates de PR/main; não fazer publicação manual alternativa.
- Modelo configurado: gemini-3.8-flash, conforme integração e documentação anteriores.
- Sem novas migrations; banco, uploads, autenticação e configs privadas existentes
  serão preservados. O deploy existente já atualiza seu wallet; esta entrega não o lê.
- Autonomia local do AGENTS.md substitui aprovações de rotina para artefatos e plano.
- Não há autorização para subagentes/worktrees. Revisão local será identificada
  como revisão do autor, não independente.
- Ativação permite processamento das novas fotos pelo Google e consumo da cota,
  conforme aviso aceito pelo usuário. Não executar benchmark pago nesta entrega.

Open questions: none para esta entrega.

## User Stories

Ruling de execução (2026-10-12): o gate encontrou falha reproduzível na reanálise
da captura. Incluir a correção mínima desse bloqueador de coerência, sem alteração
visual/API. Uma consulta anterior pode marcar a foto terminal após o retry e
impedir a nova consulta. Preservar assertions e controlar a revisão da solicitação.

Ruling após CI: o cenário sequencial antigo também possuía uma precondição
implícita inválida: botão exibido pelo DTO antes do primeiro GET, porém fixture
devolvia FALHOU sempre ao primeiro GET, mesmo após POST de retry. Diagnóstico
instrumentado reproduziu 0 consultas antes do retry/1 depois. Tornar o GET inicial
explícito no teste, sem enfraquecer assertions; manter o caso adversarial T5 separado.

Ruling após o segundo CI: seis variações do mesmo cenário Playwright de captura
falharam porque a fixture omitia qualidade na análise por foto e usava null na
análise agregada, mas esperava orientação personalizada. Reprodução no frontend
compilado confirmou análise concluída, resposta neutra e próximo passo genérico.
A regra vigente só usa evidência suficiente; completar a fixture desse cenário
com SUFICIENTE, sem alterar texto esperado, assertions, timeout ou código de produto.

### P1 — Configuração privada de produção

- AC-1: WHEN o workflow fornecer Gemini, o atualizador SHALL persistir
  APP_IA_PROVIDER=gemini, GEMINI_API_KEY e GEMINI_MODEL_ID somente no .env do backend.
- AC-2: WHEN a chave/modelo estiverem ausentes ou vazios no workflow, o atualizador
  SHALL preservar seus valores privados existentes, JWT, banco e demais linhas.
- AC-3: IF o provider efetivo for gemini sem chave não vazia, THEN o atualizador
  SHALL falhar antes de gravar; erro SHALL não incluir valores secretos.
- AC-4: WHEN a chave contiver quebra de linha ou o modelo violar o formato do
  backend, o atualizador SHALL falhar sem mutar o arquivo nem imprimir o segredo.
- AC-5: WHEN a atualização válida repetir, o arquivo SHALL permanecer idêntico,
  sem chaves duplicadas e com permissão 0600.

### P1 — Readiness verificável

- AC-6: WHEN EXPECTED_IA_PROVIDER=gemini, o readiness SHALL exigir que o container
  reporte provider gemini e presença da chave, registrando apenas provider/boolean.
- AC-7: WHEN a configuração real divergir ou faltar chave, o readiness SHALL
  retornar código não zero mesmo com HTTP/serviços saudáveis; sem expectativa,
  o contrato legado de readiness SHALL permanecer válido.

### P1 — Publicação autorizada

- AC-8: BEFORE concluir a publicação, a entrega SHALL possuir CI de PR e main
  aprovados, deploy do mesmo SHA com Gemini confirmado e smoke HTTPS de login/config;
  cadastro, login humano e inferência visual real SHALL não ser presumidos.

### P1 — Coerência da reanálise no chatbot

- AC-9: WHEN uma reanálise for solicitada, uma resposta de consulta anterior
  SHALL não sobrescrever a nova tentativa nem impedir seu polling; a conclusão
  nova SHALL mostrar o texto visual limitado e retirar o botão de tentar de novo.

## Edge Cases

Chave ausente, segredo multiline, modelo inválido, secret GitHub vazio, redeploy
idempotente, rollback explícito para OCI, container ainda usando OCI, chave ausente
no container, CI falhando e runner indisponível. Gates não são contornados.

## Requirement Traceability

| Critério | Tarefa | Evidência |
|---|---|---|
| AC-1 | T1 | fluxo YAML → atualizador → container offline |
| AC-2 | T1 | preservação de config privada |
| AC-3 | T1 | erro sem gravação |
| AC-4 | T1 | limites de entrada |
| AC-5 | T1 | idempotência e permissão |
| AC-6 | T2 | recibo e provider |
| AC-7 | T2 | divergência e contrato legado |
| AC-8 | T4 | publication.md, URLs/SHA e smoke |
| AC-9 | T5 | consulta antiga resolvida após o retry no mesmo lote React |

## Success Criteria

T1–T3/T5 com testes locais e sensor; T4 com evidências reais de CI/deploy/smoke.
Não chamar configuração ou publicação concluídas apenas porque a página responde.
