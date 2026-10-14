# Evidência da avaliação — não da implementação proposta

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
