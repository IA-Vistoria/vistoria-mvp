# Validação — complemento fotográfico guiado

Data: 14/10/2026. Branch `claude/complemento-fotografico`.
Base recebida: `12d59ae`; correções finais: `b3a0959`.
Implementação C01–C12 recuperada dos commits, não refeita. Fechamento C13 local.
Não é aprovação de produção, precisão de IA ou compatibilidade de dispositivo físico.

## Gates executados nesta retomada

Java 21 via SDKMAN (`21.0.12+1.1-tem`); `JWT_SECRET` externo neutralizado.
Comandos na raiz do worktree, exceto Oracle em `_backend/`.

| Gate | Comando | Resultado |
|---|---|---|
| Canônico | `env -u JWT_SECRET bash scripts/check-quality.sh` | exit 0; backend 1010 contabilizados, 0 falhas/erros, 1 skip; lint/typegen/tsc; Vitest 582/582 nas duas bases de API; build Next/Turbopack; infra 78 OK |
| Oracle local | `env -u JWT_SECRET ./mvnw -Poracle-it verify` | exit 0; mesmos 1010 contabilizados/1 skip, mais 18 ITs aprovados; sem encerramento forçado do fork |
| Navegador | `COMPOSE_PROJECT_NAME=vistoria-codex-c13 E2E_PORT=8184 E2E_SUBNET=172.31.5.0/24 bash scripts/check-browser.sh` | exit 0; comum 229 pass/1 skip, falha 2 pass, Google controlado 6 pass; total 237 pass/1 skip |
| Diff | `git diff --check` e inspeção de stage | sem whitespace inválido; apenas arquivos desta entrega |

Logs locais temporários (não versionados; podem expirar):
`/tmp/vistoria-c13-quality-final.kl7TjR`,
`/tmp/vistoria-c13-oracle-full.EWZLVB`,
`/tmp/vistoria-c13-browser-clean.WTpku2`.
O teste Google usa stub local; nenhum provider pago/OCI/Gemini real foi chamado.
Oracle é container local Free 23.5: não prova compatibilidade do banco de produção,
wallet, rede OCI ou execução de DDL externo.
Skip backend preexistente: PostgreSqlMigrationIntegrationTest (PostgreSQL não é
mais o banco-alvo). Skip E2E: medida de captura móvel ignorada no projeto desktop;
o mesmo caso passou no mobile. Nenhum teste novo foi desabilitado para liberar gate.

## Defeitos encontrados e corrigidos (RED/GREEN)

1. Detalhe herdava `elementoAlvo` da câmera da foto original, mesmo se o achado
   escolhido fosse outro. Três casos (original sem alvo, PORTA, PISO_RODAPE)
   falharam esperando PAREDES; agora o alvo vem do achado selecionado e é validado
   no catálogo do ambiente. Teste `detalheUsaElementoDoAchadoEJamaisHerdaOutroAlvoDaFotoOriginal`.
2. Revisão individual/lote sem ID da comparação atual retornava 200 e substituía
   a manifestação anterior. Dois REDs HTTP esperavam 409. Agora exige ciência
   da comparação atual, preservando contratos antigos sem complemento.
   Teste `respostaSemCienciaDaComparacaoAtualRetorna409SemAlterarManifestacao`.
3. Escape no aviso de câmera fechava também o detalhe ao fundo. RED reproduzido
   contra o hook original; apenas o modal superior recebe teclado agora.
   Dois testes de componente e E2E desktop/mobile verificam Escape, Tab e foco.
4. Oracle terminava os testes, mas o shutdown do Spring aguardava recursos de
   contextos cujo container já parara. Evidência em thread dump original:
   `SpringApplicationShutdownHook` → `DefaultLifecycleProcessor`, scheduler/Hikari.
   `@DirtiesContext(AFTER_CLASS)` nas três classes Oracle fecha cada contexto antes
   do teardown do container. Gate completo repetido, sem elevar timeout nem ocultar aviso.
5. E2Es antigos tinham seletores/copy desatualizados por U01/U04. Corrigidos
   “Continuar:”, header de análise (continua medindo análise em %) e texto de parcial;
   `exact:true` distingue título e contagem de respostas. Asserções de foco, consentimento,
   ausência de escrita e estado do servidor mantidas. Primeiras rodadas falharam
   (20, depois 2 casos); somente a rodada final completa acima é aceita como gate.

O primeiro Maven no sandbox falhou por Mockito/ByteBuddy sem self-attach. Gate
reexecutado fora do sandbox; nenhuma dependência foi enfraquecida para contornar.

## Rastreabilidade dos critérios

Evidências abaixo são testes realmente incluídos nos gates, somadas à inspeção.
Cobertura automatizada não é homologação física/manual de acessibilidade.

| Critério | Evidência principal / situação |
|---|---|
| AC01 | `ComplementoCaptureSheet.test.tsx`, `CapturaScreen.test.tsx`: pontos individuais; inspeção móvel do ponto com localização |
| AC02 | `complemento-fotografico.spec.ts`: adiar, cancelar, abrir/fechar sem POST/reabertura; manual Escape/retorno |
| AC03 | `ComplementoFotograficoIntegrationTest`, `ComplementoFotograficoRepositoryTest`: origem, dono e ambiente |
| AC04 | `ConsolidadorComplementoTest`, referência/hash e referência inválida na integração |
| AC05 | `ComplementoRevisaoIntegrationTest`: respostas anteriores; E2E preserva contestação após recarga |
| AC06 | `GeminiComparacaoTest`, `OciGenAiComparacaoTest`, `MockIaComparacaoTest`: par na mesma requisição, sem rede real |
| AC07 | `ResultadoComparacaoValidatorTest`, `ComparacaoVisualContractTest`: região/qualidade/contrato inválidos |
| AC08 | Validador, `photo-reply.test.ts`, `RelatorioPdfComplementoTest`; manual reforço com aviso de conferência humana |
| AC09 | `ComplementoFotograficoRollbackIntegrationTest`; E2E abrir/cancelar sem reabrir |
| AC10 | `ComplementoFotograficoIntegrationTest`, `ComplementoRevisaoIntegrationTest`; E2E duas abas/formalização |
| AC11 | replay/concorrência na integração, eventos duplicados em `ComplementoAnaliseIntegrationTest`; E2E duplo envio |
| AC12 | `CapturaScreen.test.tsx`, `ComplementoCaptureSheet.test.tsx`: uma foto por ponto |
| AC13 | `ComplementoAnaliseIntegrationTest`; E2E falha/retry/dispensa com respostas interceptadas (prova UI, não provider) |
| AC14 | token/recovery na integração; E2E recarga e comparação atrasada; cliente por ID |
| AC15 | `ConsolidadorComplementoTest`, índices validados; novos achados não fundidos por suposição |
| AC16 | RED/GREEN individual/lote acima; E2E nenhuma resposta pré-selecionada; manual não avaliado |
| AC17 | `roteiro-captura.test.ts`, `ChecklistScreen.test.tsx`; manual cobertura separada do esclarecimento |
| AC18 | componentes de evidência, PDF, manual sheet original com ROI correto; 16 páginas de fixtures inspecionadas |
| AC19 | E2E teclado/layout e componentes; manual 390×844/1280×720. Parcial: zoom200% e leitor de tela físico pendentes |
| AC20 | `ComplementoRelatorioIntegrationTest`, `RelatorioPdfComplementoTest`; inspeção dos históricos e limites |
| AC21 | download repetido/hash na integração; `RelatorioPdfFormalizadoIntegrationTest` |
| AC22 | contratos legados nos testes de consolidação/revisão/PDF; migrations V21 novas H2/Oracle no gate local |
| AC23 | capacidade/flag nos testes de serviço e cliente; VLM incompatível em `VlmComparacaoCapacidadeTest`; default false |
| AC24 | E2E desktop/mobile: dois pontos, adiar, retomar e parcial. Manual: upload inicial/detalhe, retorno, não avaliado e parcial. Caso manual com dois pontos/adiamento ainda pendente |
| AC25 | Nenhuma alegação de ganho de precisão; matriz de homologação real abaixo permanece sem execução |

## Inspeção visual e de uso

Conta/endereços fictícios apenas em stacks locais mock. Conferidos onboarding,
Home vazia e demo, novo imóvel/Plano/Ambientes; chat com foto existente sem pedir
câmera, checklist de cobertura, insuficiente sem bloquear saída, seleção de um
achado, sheet com imagem/ROI, aviso de câmera e Escape/foco, upload de fixture
como detalhe, resultado e retomada do roteiro. Depois: checklist → verificação
com comparação → “Não consigo avaliar agora” → cancelamento e confirmação do
relatório parcial → relatório com data ausente explícita → preparar envio sem
pedir correção de zero pontos. Nenhuma mensagem foi compartilhada/enviada externamente.

Captura em 390×844 e desktop 1280×720; câmera do sistema não foi autorizada/acionada.
Não homologados manualmente nesta retomada: leitor de tela, zoom200%, dispositivo
real, dois pontos simultâneos/adiar, todos os estados de Ajuda/política/sem pedidos.
Esses limites permanecem abertos em U05; automação não foi rotulada como manual.

PDF: cinco fixtures de complemento (`reforcado`, `nao-sustenta`, `inconclusivo`,
`dispensado`, `dois-pontos`), todas as 16 páginas renderizadas em
`_backend/target/pdf-inspecao/` foram vistas. Original/detalhe e seus recortes,
limites e histórico legíveis, sem sobreposição/corte relevante. Menor oportunidade
cosmética: rótulo “Visto em 2 fotos” pode quebrar linha com título longo.
Fixtures sintéticas têm datas/respostas deliberadamente incompletas; não representam
vistoria real nem substituem validações de formalização do serviço.

## Grafo e revisão final

`graphify update .` no worktree: 7304 nós, 20644 arestas, 369 comunidades;
extração estrutural sem API. Sem `.claude/worktrees`, node_modules ou target
duplicados. SQL/Terraform/HCL sem parser; sem indexação semântica de documentos,
imagens e PDFs. Não usar ausência no grafo como ausência no código.
`graphify-out/` e node_modules raiz não entram em commit; grafo principal preservado.

Revisão local de contratos/alterações de maior risco, não review independente:
origem e proprietário, replay/claim/token, validação do par, separação revisão/IA,
imutabilidade do PDF e migrations. Só V21 H2/Oracle adicionadas; nenhuma aplicada
reescrita. Não foram criados agentes ou worktrees. Sem novo bloqueador identificado
no escopo conferido; isso não é auditoria exaustiva de segurança.

## Matriz de homologação real — pendente, não executar sem autorização

| Amostra anotada por humano independente | Verificar |
|---|---|
| Mesma região, ângulos diferentes | vínculo e reforço correto |
| Mesmo elemento, defeitos distintos | não fundir dois problemas |
| Detalhe de outra região | abster-se de confirmar/descartar |
| Baixa luz, reflexo, borrado, recorte sem contexto | qualidade, abstenção e instrução segura |
| Sem defeito aparente | falsa confirmação e cautela no descarte |
| Evidência ambígua/inconclusiva | manter limitação e decisão humana |

Antes da coleta: acordar conjunto, consentimento/privacidade, orçamento, modelos,
limites mínimos e máximos aceitos com o usuário. Medir vínculo correto, falsa
confirmação, falso descarte, abstenção, latência e custo por comparação por provider.
Não existem métricas reais nesta entrega; mock não estima esses valores.

## Rollout proposto, ainda não autorizado

1. Manter `APP_CAPTURA_COMPLEMENTO_ENABLED=false` (default de application.properties).
2. Revisão humana do branch/CI após autorização específica para push/PR.
3. Homologação física/acessível e aprovação operacional/jurídica da política.
4. Autorizar provider real e orçamento; executar matriz, avaliar os limites acordados.
5. Autorizar migrations/deploy no ambiente específico; validar capacidade/rollback.
6. Habilitar flag somente após aprovação explícita. Desligar flag impede novos
   envios, não apaga histórico/PDF. Não reverter DDL aplicada para desfazer feature.

Até o fechamento local acima, nenhum push, PR, merge, deploy, DDL em produção ou
ativação havia sido realizado. Pedido posterior do usuário autorizou PR/deploy;
resultados remotos são registrados separadamente em publication.md.
