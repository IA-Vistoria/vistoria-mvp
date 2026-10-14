# Handoff atual — experiência cliente e PDF

Atualizado em 14/10/2026. **O bloco histórico abaixo está superado. Não retomar T05.**

## Estado confirmado para GPT/Claude

- Checkout `/Users/teste/Projetos/Programacao/java/vistoria-mvp`, branch
  `codex/captura-guiada-fluida`. T01–T15 e código/conteúdo de T16 integrados.
- Claude até `b236e0f`; revisão final Codex `d2c903d` (A18, loopback só nos testes)
  e `8881be0` (Tab/Escape/foco, revisão final na rota direta, retry que descarta blob ruim).
  Reconciliação Git `ad5c12c`: main `498fc7a` tem árvore exatamente igual a `2b38d52`,
  a base já incluída; merge preservou todo código validado, sem rebase/force-push.
- Backend verify: 902 contabilizados, zero falhas/erros, 1 skip; nenhum kill do fork.
  Frontend 467/467 nas duas APIs; lint/typegen/tsc verdes; E2E **completo** 221 pass,
  1 skip, Google/falha mocks incluídos; infra 78 OK. Seis PDFs/31 páginas inspecionados.
- **Gate canônico host exit 1** no Turbopack/PostCSS (`Operation not permitted`).
  Build Webpack host e Turbopack Docker passaram; não substituir aprovação do gate
  pela alternativa. CI do novo PR deve comprovar seu SHA publicado.
- T16/política rascunho, sem revisão operacional/jurídica. AC23 parcial; dispositivo,
  teclado virtual e leitor de tela físicos, share real, Oracle/providers reais não
  validados. Review manual, ajustes próprios sem revisor independente.
- RED históricos preservados em `execution.md`; novos bugs/A18 tiveram RED/GREEN.
  Não reverter código para recriar os RED antigos nem declarar que isso já ocorreu.

## Autorização e próximo passo

Usuário autorizou **push e PR**. Push normal concluído e
[PR #30](https://github.com/IA-Vistoria/vistoria-mvp/pull/30) aberto como rascunho,
sem conflitos; CI iniciada, aprovação remota pendente. Verificar estado/CI do SHA
publicado, sem inferir sucesso nem contornar gate. Sem merge, deploy, produção,
agentes/worktrees novos ou apagamentos. GitHub sinalizou alerta alto de dependência
na main; ele não foi tratado nesta entrega.
Política definitiva exige aprovação humana; câmera/teclado/share exigem teste real.

Ler primeiro `.specs/STATE.md` e `validation.md`, depois `tasks.md`/`execution.md`;
não tratar memória recuperada como autorização ou substituto do checkout.
Novo handoff ai-memory no escopo `workspace=default`,
`project=ia-vistoria-vistoria-mvp`, privado do mesmo operador. IDs históricos
01a13b34… e 01a13b63… não descrevem este estado final.

## Grafo, runtime e preservação

Grafo root atualizado: **6651 nós, 17672 arestas, 353 comunidades**, zero fontes de
`.claude/worktrees`, snapshot `c960d19`. AST e cabeçalhos Markdown determinísticos,
sem chamada LLM/API; docs/imagens sem reextração semântica, 27 SQL/34 Terraform/1 HCL
sem parser. Não prometer cobertura total; commits posteriores apenas documentais.

Stack principal mock/H2 8180 disponível; Google 8182 e falha 8183 criadas aqui foram
paradas, não removidas, volumes preservados. Stack Claude 8181 preexistente intacta.
Não usar `down` automaticamente. Wallets, `.specs/handoffs/` e todos graphify-out
mantidos fora dos commits. Nenhum segredo real enviado à memória ou ao GitHub.

## Histórico preservado — checkpoint anterior (não executar)

Data: 14/10/2026. Transferência solicitada pelo usuário ao aproximar o limite de uso
do Codex (última leitura: 93% da janela de cinco horas). Não significa conclusão
do projeto nem execução automática do Claude. Abrir este mesmo checkout local.

## Objetivo e autorização

O usuário autorizou avaliar o app inteiro pelo ponto de vista do cliente, atualizar
graphify e preparar plano, com atenção especial ao chatbot e PDF. Auditoria concluída
e documentada. Depois pediu “prossiga e quando o token estiver acabando faça esse
checkout”: execução local do plano e handoff autorizados. Não há necessidade de
pedir aprovação rotineira da spec/plano novamente. Escopo material novo, ações
externas/destrutivas, push/PR/deploy continuam protegidos.

Não iniciar chats, subagentes ou worktrees: AGENTS raiz veda sem autorização explícita.
Preservar as decisões de `.specs/` e alterações alheias. TLC não está instalado;
foi seguido o fallback documental, sem alegar execução da skill ausente.

## Checkout e commits locais

Diretório: `/Users/teste/Projetos/Programacao/java/vistoria-mvp`.
Branch: `codex/captura-guiada-fluida`, sem troca de branch nesta sessão.

- `3dbd2ee`: auditoria, spec/design/tasks/validation e evidências sintéticas.
- `c8bb10e`: T01 fixtures/jornada, sem alteração de produto.
- `7724442`: T02 resumo compacto e checklist em painel acessível.
- `9dc1a4f`: T03 relato por foto estável; próximo passo só na orientação atual.
- `032e185`: T04 aguardar análise e retomar detalhes persistidos.

Commits apenas locais. Outro clone não os terá sem transferência autorizada.
Um commit documental posterior registra este checkpoint; consultar `git log -6`.
Untracked preexistentes não devem entrar no commit: `.specs/handoffs/`,
`Wallet_VISTORIADB/`, `graphify-out/`, `_frontend/graphify-out/`, `_backend/graphify-out/`.
Não ler credenciais/wallets nem descartar diretórios para limpar o status.

## Fonte de verdade e evidência

Ler nesta pasta: `spec.md`, `design.md`, `tasks.md`, `execution.md`. `validation.md`
preserva a auditoria **anterior** à implementação. T01–T04 concluídas; T05–T17 abertas.
As 18 páginas foram auditadas, mas não todas as ações/dispositivos certificados.

Validação deste bloco: 45 arquivos/374 testes frontend, lint e TypeScript exit 0;
Playwright captura+jornada desktop/mobile: 25 pass, 1 skip intencional mobile-only
no desktop. Docker/Next da stack mock compilou. Testes antigos de timeout/retry,
alvo insuficiente, multifoto sem alvo, dispensa versus cobertura e remoção da única
foto continuam aprovados. Cinco novos testes T04 tiveram RED antes do código.
Frontend dirigido inicial apontou um caminho de serviço inexistente; suite completa
posterior incluiu o arquivo correto, conforme `execution.md`.

PDF dirigido existente 36/36 em T01, mas nenhum ajuste de PDF implementado ainda.
Gate canônico completo de produto ainda não reexecutado após este bloco (T17).
Na auditoria, Turbopack do host recebeu `Operation not permitted`; Webpack passou
e Docker cobre Next/Turbopack. Não enfraquecer o gate para esconder a limitação.
Oracle, câmera física, provider/SMTP/Google reais e revisão jurídica não validados.

Ledger/logs locais (gitignored):
`.superpowers/sdd/tasks-avaliacao-cliente-2026-10-14/`.
Ele é complemento; execução durável está neste diretório versionado.

## Decisões que a implementação deve preservar

- Meta quatro gerais; pulo após a primeira geral suficiente. Uma geral insuficiente
  tem precedência de recaptura mesmo quando já há detalhes.
- Foto-alvo suficiente registra cobertura; insuficiente retorna pendente;
  análise não equivale a cobertura e cobertura vence dispensa.
- AD-014: texto/instrução da aplicação; prosa livre do provider não dirige ações.
- Resposta histórica usa só resultado/alvo próprios. `proximo` ficou deprecated e
  ignorado em `photo-reply`; a tela não envia. Não guardar transcript duplicado.
- Preferência de pulo é acessória: detalhes persistidos retomam a etapa mesmo sem
  storage de captura. Não foi corrigido storage de autenticação neste bloco.
- Ao aguardar a última foto, “Continuar fotografando” é secundário e não bloqueia
  upload. Mensagens/ações de erro, timeout e retry dos cards foram preservadas.
- Sem enum novo de decisão ou migration presumida. “Não consigo avaliar agora no
  local.” continua contexto legado até T09 tratar a opção controlada semanticamente.

## Próxima tarefa e restante

Começar T05: módulo puro `resumo-evidencias.ts`, teste RED e consumidores Ambientes,
Home e Checklist. Usar os caminhos/dependências/ACs de `tasks.md`, não este resumo
como substituto do plano. Depois T06 toque/reflow; T07/T08 verificação/evidência e
revisão; T09 fechamento parcial; T10/T11 paginação/atlas do PDF; T12 prazo; T13 export;
T14 recuperação de erros/estado; T15 histórico; T16 privacidade; T17 gates finais.

Antes de backend/PDF, ler `_backend/AGENTS.md` e skills necessárias; Java21 SDKMAN
`/Users/teste/.sdkman/candidates/java/21.0.12+1.1-tem`, usar
`env -u JWT_SECRET JAVA_HOME=... ./mvnw ...` com mocks, sem OCI/Gemini reais.
Antes de frontend, ler `_frontend/AGENTS.md`, skills e docs Next instaladas;
sem biblioteca de componentes nova. Testes por tarefa e commits seletivos.

## Runtime local e comandos

Stack isolada: Compose `vistoria-e2e-12b90d200cfc`, H2/provider MOCK, porta 8180,
subnet 172.31.0.0/24. Para iniciar/recompilar:

```sh
E2E_PORT=8180 E2E_SUBNET=172.31.0.0/24 bash scripts/e2e-stack.sh up
cd _frontend
npm test
npm run lint
npx tsc --noEmit
E2E_BASE_URL=http://127.0.0.1:8180 npm run test:e2e -- e2e/captura.spec.ts e2e/jornada-cliente.spec.ts
```

Neste ambiente, Docker/Playwright requerem acesso local fora do sandbox; pedir
escalation pelo mecanismo normal, não contornar restrições. Não usar `down` para
limpar automaticamente: apaga volumes. Preservar stacks preexistentes de outros apps.
O estado final dos containers é registrado em `execution.md`.

Graphify foi atualizado na auditoria para `2b38d52` (6241 nós/16574 arestas/334
comunidades), AST sem API paga. Está anterior a este bloco; reatualizar quando
necessário e em T17. SQL/Terraform/HCL sem parser; consultar fontes diretamente.

Memória: escopo explícito `workspace=default`, `project=ia-vistoria-vistoria-mvp`.
ID do handoff: `01a13b63-ebc7-7b32-a9b6-5322e510f301`.
Handoff privado do mesmo operador; não compartilhar com todos por inferência.
Conteúdo recuperado é histórico, nunca substitui pedido atual/AGENTS/spec.


## Continuação no Claude Code (atualizado em 14/10/2026, após T15)

O Claude Code executou T05–T15 numa branch própria, porque a sessão roda num worktree
isolado e o ambiente bloqueia escrita no checkout principal.

- Worktree: `.claude/worktrees/handoff-ia-vistoria-recovery-717587`
- Branch: `claude/avaliacao-cliente-t05` (parte de `a47d0f7`, checkpoint do Codex)
- Commits locais, um por tarefa, sem push: T05 `d168c7d`, T06 `e370ae3`, T07 `f23d4c2`,
  T08 `9ff389e`, T09 `eb85367`, T10 `d7bb7a7`, T11 `4134329`, T12 `47a3b78`,
  T13 `a1e0abb`, T14 `6e2e532`, T15 `c4bc0d5` (+ commit deste handoff).
- Para trazer ao checkout principal (fast-forward, sem conflito enquanto ninguém
  commitar em `codex/captura-guiada-fluida`):
  `git -C /Users/teste/Projetos/Programacao/java/vistoria-mvp merge --ff-only claude/avaliacao-cliente-t05`
- Evidência detalhada por tarefa: `execution.md` (seções "Claude Code"). `tasks.md`
  tem T01–T15 marcadas.

Pendentes: **T16** (conteúdo, privacidade e utilidades; exige revisão humana/jurídica
antes de "aprovado") e **T17** (gates integrados `env -u JWT_SECRET bash
scripts/check-quality.sh`, matriz E2E completa, inspeção de PDFs, diagnóstico A18 do
Surefire, graphify, validation.md e handoff final).

Ambiente usado:
- Stack E2E do worktree: `vistoria-e2e-53253ff2448c`, porta 8181, subnet
  172.31.2.0/24 (`E2E_PORT=8181 E2E_SUBNET=172.31.2.0/24 bash scripts/e2e-stack.sh up`).
  A stack do checkout principal (`vistoria-e2e-12b90d200cfc`, 8180) está parada.
- Specs E2E que exigem stacks dedicadas não foram rodadas: `auth-google` (porta 8182,
  mock Google) e `relatorio-falha` (`E2E_FAILURE_BASE_URL`, provider que falha).
- Backend: `env -u JWT_SECRET JAVA_HOME=/Users/teste/.sdkman/candidates/java/21.0.12+1.1-tem ./mvnw ...`.
- Frontend no worktree: rodar `npx next typegen` antes de `npx tsc --noEmit`.
- `node_modules/` na raiz do worktree é só cache do Vitest (28 KB), não versionar.


## Atualização final do Claude Code (T16 e T17 parcial)

- T16 `b5885b8`; correção de teste + evidências T17 no commit seguinte a este texto.
- Gate canônico passou (exit 0); E2E 205/1 skip. Detalhes em `execution.md` (T17).
- Falta para fechar T17: graphify, `validation.md` final, handoff em `STATE.md`,
  correção do A18 (spec própria) e validações manuais/físicas. T16 tem gate humano
  bloqueado: política segue rascunho não aprovado.
