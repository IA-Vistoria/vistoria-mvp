# Validação da experiência — implementação e auditoria

## Fechamento local — 14/10/2026

T01–T15 implementadas; conteúdo de T16 implementado, aprovação operacional/jurídica
pendente. T17 executada localmente com as ressalvas abaixo: **AC23 não está totalmente
aprovado**, pois o gate canônico deste host terminou com exit 1 no Turbopack.
Não confundir testes verdes e builds alternativos com gate integral aprovado.

Continuação do Claude integrada por fast-forward até `b236e0f`. Ajustes finais:
`d2c903d` (encerramento Surefire/A18) e `8881be0` (foco, revisão final e retry de imagem).
A reconciliação Git `ad5c12c` não alterou nenhum arquivo: a árvore de `origin/main`
(`498fc7a`, squash do PR29) é idêntica à base `2b38d52`. Não houve rebase, force-push
ou descarte de trabalho. O usuário autorizou push e novo PR nesta sessão; merge do
PR e deploy **não** estão autorizados.

### Comandos finais e resultados

| Verificação | Evidência atual |
| --- | --- |
| `env -u JWT_SECRET JAVA_HOME=/Users/teste/.sdkman/candidates/java/21.0.12+1.1-tem bash scripts/check-quality.sh` | **Exit 1**: Turbopack/PostCSS no host não consegue criar processo/abrir porta (`Operation not permitted`). Script e proteções inalterados |
| Backend `./mvnw verify`, dentro do gate | BUILD SUCCESS; 902 contabilizados, zero falhas/erros, 1 skip; nenhum encerramento forçado do Surefire |
| Lint, `next typegen`, TypeScript, dentro do gate | Passaram |
| Vitest, dentro do gate, API absoluta e relativa | 52 arquivos, **467/467 em cada configuração** |
| `NEXT_PUBLIC_API_URL=/api npx next build --webpack` em `_frontend` | Exit 0; compilação, TypeScript e rotas aprovadas; alternativa, não substituição do gate |
| Stack Docker recompilada com fonte final | Next 16.3.8/Turbopack compilou; stack mock iniciou e respondeu `/api/config` |
| `E2E_BASE_URL=http://127.0.0.1:8180 E2E_GOOGLE_BASE_URL=http://127.0.0.1:8182 E2E_FAILURE_BASE_URL=http://127.0.0.1:8183 npm run test:e2e` em `_frontend` | Exit 0; **221 pass, 1 skip intencional mobile-only no desktop**; sem excluir specs Google/falha nem ignorar snapshots |
| `/usr/bin/python3 -m unittest discover -s _infra/tests -p 'test_*.py'` | Exit 0, **78 OK**; execução separada porque o gate interrompeu antes da infra |

O skip Java é o teste PostgreSQL já fora do alvo do projeto. H2/Oracle mode não
comprova Oracle. A CI do novo PR ainda precisa validar o SHA publicado; resultado
remoto não é presumido a partir desta evidência local.

Logs temporários: `/private/tmp/vistoria-final-{quality,e2e,infra,webpack}.log`.
Não são garantia de retenção; os resultados duráveis estão neste documento.

### Revisão final e regressões discriminadas

Revisão manual nesta sessão, sem subagentes/worktrees novos. Revisor atual é diferente
do executor Claude nas T05–T16, mas os próprios ajustes finais não tiveram revisor
independente; não alegar review de agente separado.

- AC09: imagem integral corrompida permanecia no cache, impedindo recuperação.
  RED exigiu novos bytes/URL; GREEN descarta e revoga o blob ruim. E2E em ambos os
  projetos confirma segundo GET da mesma foto, carregamento real e nenhuma gravação
  de revisão ao navegar evidências.
- AC11: Tab escapava dos diálogos de revisão final e exportação. Três testes novos
  falharam antes da correção; hook compartilhado limita Tab/Shift+Tab, trata Escape e
  devolve foco ao gatilho. Testes de componente e teclado no navegador aprovados.
- AC12: acesso direto ao relatório formalizava sem revisão consciente de parcialidade.
  RED comprovou chamada prematura à API; GREEN leva ao checklist e reutiliza a única
  confirmação final. PDF permanece indisponível antes da formalização. E2E começa
  pela rota direta, cancela, retorna e confirma documento parcial explicitamente.
- A18: baseline reproduziu bloqueio de shutdown após 901 testes. Teste novo foi RED
  ao exigir encerramento em 3s; bind de teste em `127.0.0.1` foi GREEN. Servidor real
  continua sendo usado; produção, dependências e timeout do Surefire não mudaram.
  Evidência e limites da causa em `../encerramento-surefire-a18/validation.md`.

Os RED/GREEN históricos T01–T16 estão em `execution.md`; não foram revertidos os
commits para reproduzir cada RED antigo nesta sessão. Todos os GREEN entraram nas
suítes finais. Ajustes desta sessão tiveram RED/GREEN novos; a caixa de reexecução
literal de todos os RED históricos permanece aberta em T17.

Primeira rodada E2E expôs rótulo antigo de formalização; teste foi alinhado ao caminho
de revisão, mantendo a asserção de PDF desabilitado. Repetições de recuperação de
senha na mesma stack atingiram o limite real de cinco solicitações por hora.
Somente o backend mock próprio foi reiniciado para a rodada final isolada; regra e
testes de limite não foram enfraquecidos. Resultado final acima inclui recuperação.

### PDF: inspeção integral das fixtures regeneradas

Todos os **31 lados/páginas** foram renderizados e inspecionados visualmente, incluindo
atlas integral, recortes adicionais, texto longo, identificação e numeração. Não foi
observado corte, título órfão ou página composta apenas de aviso nestas fixtures.

| Fixture em `_backend/target/pdf-inspecao/` | Páginas | Bytes |
| --- | --- | --- |
| auditoria | 4 | 371923 |
| parcial | 4 | 309062 |
| rastreabilidade | 4 | 371923 |
| texto-longo | 3 | 125082 |
| zero-achados | 2 | 131908 |
| cinquenta-fotos | 14 | 1880651 |

Fixture de 50 fotos: geração medida pelo teste em **1495ms**, não SLA. Fotos sintéticas,
não dados de clientes. PDFBox/integrações aprovadas incluem paginação (5),
rastreabilidade (9), serviço (36), formalização (9) e download (10).
Renderizações locais de QA em `.superpowers/sdd/tasks-avaliacao-cliente-2026-10-14/`;
sem certificação PDF/UA, PDF-A, jurídica, assinatura digital ou auditoria profissional.

### Rastreabilidade e limites de aceite

AC01–21 têm evidência automatizada nas tarefas e suítes finais, com as regressões
AC09/11/12 reforçadas acima. A matriz cobre as 18 rotas e os cenários existentes de
captura/reload/multifoto/storage/falha/revisão/parcialidade/exportação/autorização em
desktop/mobile e testes específicos 360×640/390×844. Isso não certifica toda ação em
todo dispositivo. AC22 atende copy honesta/rascunho, **não aprovação humana**.
AC23 permanece parcial pelo gate do host e homologações pendentes.

Não usados Oracle real, OCI/Gemini/VLM reais, Google/SMTP reais, câmera física,
teclado virtual físico, leitor de tela real ou destinatário de compartilhamento.
Login Google e falha de provider foram mocks explícitos. Política segue rascunho;
revisão operacional/jurídica obrigatória antes de publicação definitiva.

### Grafo e preservação

`graphify update .`: exit 0, AST local e cabeçalhos Markdown determinísticos sem
API/LLM; primeiro snapshot de código `8881be0` (6638/17659/337), atualizado após a
documentação em `c960d19`: **6651 nós, 17672 arestas, 353 comunidades**, zero fontes
em `.claude/worktrees`. Documentos/imagens não tiveram extração semântica nova.
27 SQL, 34 Terraform e 1 HCL
sem parser; 28 arquivos de código sem símbolos e 40 não classificados. Grafo guia
navegação; `.specs/` e código vigente continuam sendo a fonte de verdade.

Stacks Google/falha criadas nesta sessão foram paradas, sem excluir containers ou
volumes. Stack mock principal 8180 ficou disponível; stack preexistente Claude 8181
não foi alterada. Wallet, handoffs antigos e os demais graphify-out preservados,
fora dos commits. Sem credenciais reais, exclusão de dados, produção ou deploy.

Push normal confirmado e [PR #30](https://github.com/IA-Vistoria/vistoria-mvp/pull/30)
aberto como rascunho, CI iniciada e aprovação remota ainda pendente. Nenhum merge
do PR/deploy. Alerta alto de dependência na main sinalizado pelo GitHub, não tratado
nesta entrega. Registro da publicação posterior não muda o código validado.

## Evidência histórica da auditoria anterior à implementação

Este documento preserva a evidência histórica da auditoria. A implementação
autorizada depois está acompanhada em [execution.md](execution.md); T01–T04 têm
gates dirigidos, não aprovação do gate final T17.

Data: 14/10/2026. HEAD auditado: `2b38d52a9fde930e505c990b5729d270dbf780f6`.
Não houve edição de código de produto, migration, deploy, push ou commit nesta entrega.
Spec/design/tasks são propostas, com caixas de execução abertas.

## Grafo

`graphify update .`: exit 0, extração AST local, sem chamada de LLM/API paga.

| Medida | Antes | Depois |
| --- | --- | --- |
| Commit | 9baa73a | 2b38d52 |
| Nós | 6129 | 6241 |
| Arestas | 16252 | 16574 |
| Comunidades | 335 | 334 |

Conferência final por leitura estruturada de `graphify-out/graph.json`: commit,
nodes/links/communities coincidem com o comando. Sem atualização semântica dos docs
via LLM; relações antigas de texto podem continuar desatualizadas e foram confrontadas
com fontes atuais. `app-poc` aparece nas consultas, mas não foi confundido com app ativo.

Limites: 27 SQL, 34 Terraform e 1 HCL sem parser instalado; arquivos sem símbolos
AST e 40 não classificados também não fornecem cobertura completa. Não instalar
parsers extras era necessário para investigar estes achados: SQL foi lido diretamente
onde relevante. Não dizer que o grafo representa integralmente todo arquivo.

Consultas: `captura checklist verificacao relatorio pdf`,
`captura verificacao relatorio pdf` e `RelatorioPdfService`, orçamento 1000–2300.
Resultados amplos truncaram a expansão; arquivos e símbolos citados foram lidos
diretamente, sem tratar ausência nos resultados limitados como ausência de código.
`graphify reflect --if-stale` executado; não havia memórias úteis existentes.
Resposta e trilha de expansão salvas via `graphify save-result` em memória local
do grafo. Custo da extração: 0 tokens de LLM; análise do agente nesta conversa não
está incluída nessa medida.

## Ambiente e jornada visual

Stack: projeto Compose próprio `vistoria-e2e-12b90d200cfc`, porta local 8180,
subnet 172.31.0.0/24, provider mock/H2. Stack iniciou com exit 0 e readiness `/api/config`.
Projetos/containers preexistentes não foram alterados.

Fixture criada via API local: rascunho de três cômodos, relatório de dois cômodos/
oito fotos/quatro achados, revisão parcial com Sala e Cozinha sem fotos. Só imagens
de fixture do repositório e dados sintéticos. Nenhum token/senha salvo nos artefatos.

Browser: navegação real via CUA, 18 rotas, 32 screenshots do app. App e provider reais
de produção não usados. Conta e upload local validaram endpoints; aprovação das
fotos é resposta do mock, não validação da acurácia da IA.

Ações exercitadas: login; passos do tutorial; abrir cômodo; upload da galeria geral
e detalhe; aguardar resultado; pular para detalhes; dispensar/reverter; selecionar
alvo; outra observação/enviar; rever resposta; não conseguir avaliar; confirmar;
retornar ao checklist; abrir relatório/histórico/ajuda/privacidade; abrir/cancelar
editar nome, troca de senha, excluir conta e remover foto. Nenhuma exclusão confirmada.

O aviso “Permitir câmera” da aplicação guarda aceite em sessionStorage; esta execução
não concedeu permissão física de câmera e não testou fotografia de um aparelho.

Medidas reproduzidas na captura:

| Estado | Viewport | Checklist | Conversa | Problema |
| --- | --- | --- | --- | --- |
| Inicial | 390×844 | 442px | 174px | Conversa só ~21% da altura |
| Inicial | 360×640 | 442px | 46px | Rodapé sobreposto; altura total 670px |
| Após análises | 390×844 | ~422px | 131px | Histórico espremido |
| Desktop | 1440×900 | Uma linha de chips | 454px | CTA e leitura espalhados na largura toda |

Ajuda: botão do tutorial tem borda direita ~420px para viewport de 390px, causando
scroll horizontal dentro do corpo. Perfil: e-mail comprime identidade. Screenshots
salvos foram inspecionados; screenshot desktop foi recapturado via DOM para não
confundir corte do painel do navegador com corte da página.

## PDF

Download dos bytes formalizados pelo servidor local: exit 0.
Arquivo `evidencias/relatorio-sintetico.pdf`, 27.195 bytes, três páginas A4,
PDF 1.7; `pdfinfo` informou Tagged=no, Encrypted=no.

Todas as páginas foram renderizadas com Poppler e inspecionadas em imagem:
`pdf-pagina-{1,2,3}.jpg`. Fontconfig local temporário foi usado para renderizar sem
cache de fonte fora do workspace. A página 3 tem apenas aviso final. Ausência de
tagging não prova por si só todo problema de leitura; não houve certificação PDF/UA.

## Comandos e resultados desta execução

| Verificação | Resultado |
| --- | --- |
| Frontend `npm run lint`, `npx tsc --noEmit`, `npm test` | Exit 0; 45 arquivos, 359 testes |
| Backend dirigido: `env -u JWT_SECRET ./mvnw test -Dtest='RelatorioPdfServiceTest,RelatorioPdfFormalizadoIntegrationTest,DispensaElementoIntegrationTest,ImagemAnaliseServiceTest'` | Exit 0; 59 testes, zero falhas/erros |
| Gate `env -u JWT_SECRET bash scripts/check-quality.sh` | **Exit 1** no build Turbopack do host |
| Backend dentro do gate: `./mvnw verify` | BUILD SUCCESS; 881 contabilizados, 1 skip, zero falhas/erros |
| Lint, `next typegen`, typecheck dentro do gate | Passaram |
| Frontend dentro do gate com API absoluta e relativa | 359/359 em cada configuração, zero falhas |
| Build alternativo `NEXT_PUBLIC_API_URL=/api npx next build --webpack` | Exit 0; compilação, TypeScript, geração e 18 rotas |
| Infra `python3 -m unittest discover -s _infra/tests -p 'test_*.py'` inicial em sandbox | Exit 1: Docker/loopback negados; não é regressão demonstrada |
| Mesmo comando infra com permissão local para Docker/loopback | Exit 0; **78 testes**, OK |

Java utilizado: SDKMAN Java 21.0.12+1.1-tem, `JAVA_HOME` selecionado por comando.
Não havia venv/Conda identificado para esses testes de biblioteca padrão Python.

O skip Java é `PostgreSqlMigrationIntegrationTest`: banco deixou de ser alvo,
conforme mensagem explícita do teste. Não é teste Oracle aprovado.
Warning de jsdom “navigation to another Document” apareceu sem falha de teste.
Surefire forçou encerramento do fork após 30s: achado A18, apesar de BUILD SUCCESS.

Falha Turbopack: `binding to a port / Operation not permitted`, no processamento
de CSS/PostCSS. Mesmo sintoma já consta na validação anterior. O fallback Webpack
é suportado pela documentação CLI instalada e **não substitui aprovação do gate**.
Nenhum script de gate ou proteção de segurança foi alterado.

Logs completos temporários desta sessão: `/private/tmp/vistoria-audit-quality.log`,
`/private/tmp/vistoria-audit-webpack.log`, `/private/tmp/vistoria-audit-infra.log`.
Arquivos temporários não são garantia de retenção; resultados relevantes estão aqui.

## Limitações deliberadas

- Nenhum Playwright CLI E2E foi rodado nesta auditoria; navegação foi via CUA.
  Suites existentes não são prova de todas as ações/dispositivos.
- Share nativo iniciado, mas conclusão dependia da integração do navegador/SO;
  nenhum destinatário escolhido, nenhum envio externo. PDF foi validado pela API.
- Não usados Google real, SMTP real, câmera física, teclado virtual físico, leitor
  de tela real, rede móvel ruim, providers pagos nem Oracle/produção.
- Não realizadas operações irreversíveis de exclusão/troca de senha pela UI.
- Não feita auditoria de segurança exaustiva ou validação jurídica do produto.
- Skill `tlc-spec-driven` não localizada; fluxo documental seguiu AGENTS e
  writing-plans, sem iniciar implementação dependente dessa skill.

## Preservação e encerramento

Apenas diretório desta auditoria/evidências e saídas geradas do grafo foram criados/
atualizados. Alterações preexistentes em handoffs, wallets e outros graphify-out
foram preservadas e não incluídas em commit.
Viewport restaurada e tab temporária fechada. Os três containers desta auditoria
foram **parados**, não removidos; volumes preservados. Nenhum dado material apagado.
Os fixtures, scripts temporários e evidências são locais; nenhum segredo real acessado.

Critérios da avaliação atendidos com os limites acima. Critérios da proposta de produto
em spec.md não foram implementados nem marcados como concluídos.
