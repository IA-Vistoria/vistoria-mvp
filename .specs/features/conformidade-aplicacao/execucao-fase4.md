# Execução da fase 4: checklist e relatório

Base: `8352042`. Checkout exclusivo: `/Users/teste/.codex/worktrees/fase4-relatorio/vistoria-mvp`. Branch: `codex/fase4-relatorio`.
Java 21, Node 24.21.0/npm 11.19.0. Spring Boot, filtros/JWT, serviços, Flyway/JPA/H2 e storage reais. IA é o único dublê nesta fase. Nenhuma chamada externa. Arquivos em diretório temporário exclusivo, H2 `relatorio-fase4`. H2 não comprova Oracle.

A execução paralela foi autorizada em AD-004. A dependência T19 será revalidada no gate integrado pelo coordenador. A fase 4 não encerra a feature nem substitui T44.

## T20: submissão completa e parcial

13 cenários integrados novos; foco com Service/domínio existente: 79 aprovados, zero falhas/erros/skips. Comando: `./mvnw -Dtest=SubmissaoVistoriaIntegrationTest,VistoriaServiceTest,VistoriaAnaliseTest test`.

Não houve mudança de produção. Primeira execução teve duas expectativas novas equivocadas (`409` para roteiro incompleto). O contrato existente em `VistoriaControllerTest.java:381` e `GlobalExceptionHandler.java:245` define `422`; correção autorizada pelo coordenador, mantendo dados e estado. Isso não é RED de bug da aplicação. A transação externa de concorrência passou a finalizar com rollback explícito após HTTP 409, sem mudar a expectativa 202/409.

O primeiro gate completo parou no TypeScript por ausência dos tipos Next no checkout novo. `npx next typegen` gerou somente artefatos ignorados. Gate completo repetido sobre esse ambiente: `bash scripts/check-quality.sh`, exit 0. Backend 457 total/456 aprovados/1 skip histórico PostgreSQL; frontend 56 aprovados em cada base absoluta e `/api`; lint/tsc/build aprovados; infraestrutura 14 aprovados. Logs locais `/tmp/vistoria-fase4-t20-gate-green.log`. A correção do gate em checkout limpo será commit corretivo separado ligado a T6.

### Adequação A e C

Prefixo de evidência: `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/`.

| Critério / cenário | Evidência, assertion e valor esperado | Rastreabilidade reversa |
| --- | --- | --- |
| Completa 202 e estado persistido depois do commit | `SubmissaoVistoriaIntegrationTest.java:19` `jsonPath("$.status").value("AGUARDANDO_IA")`; `:21` `getStatus()).isEqualTo(AGUARDANDO_IA)`; `:22` `observedStatus.get(id)).isEqualTo(AGUARDANDO_IA)` | T20 / QA-11, manter |
| Análise real do grafo e IDs | `:25` `analysis.get("images")).hasSize(2)`; `:26` `containsExactlyInAnyOrder(first,second)`; `:27` `environments.hasSize(2)`; `:28` `calls(id)).isEqualTo(2)` e conclusão preenchida | T20 / QA-11, manter |
| Parcial somente com opt-in; não remove ambiente | `:32` `isUnprocessableEntity()` e `ambientesAusentes[0]="Cozinha"`; `:33` `EM_RASCUNHO`, chamadas zero; `:35` ambientes 2/imagens 1; `:36` chamadas 1 | T20 protocolo, manter |
| DETALHE não substitui VISAO_GERAL | `:40` `isUnprocessableEntity()` e `ambientesAusentes.length()=2`; `:41` estado rascunho/chamadas zero | T20 protocolo, manter |
| Ausência de foto nunca vira sucesso | `:45` HTTP 422; `:46` `EM_RASCUNHO` e chamadas zero | T20 evidência obrigatória, manter |
| Repetição não duplica processamento | `:51` HTTP202 e versão igual; `:53` chamadas 1, com estado final REVISAO_PENDENTE esperado em `:52` | T20 idempotência, manter |
| Duas transações na mesma versão | `:57` `containsExactlyInAnyOrder(202,409)`; `:59` chamadas 2 para 2 imagens e documento com 2 imagens | T20 concorrência, manter |
| Rollback não dispara evento nem transição | `:64` `getStatus()).isEqualTo(EM_RASCUNHO)` e `calls(id)).isZero()` | T20 AFTER_COMMIT, manter |
| Cinco estados inelegíveis | `:69` HTTP409, `getStatus()).isEqualTo(state)` e chamadas zero | T20 conflito, manter |
| Dono/perfil, ausência e JWT | `:73` HTTP403/403; `:74` HTTP404; `:75` HTTP401; `:76` estado EM_RASCUNHO | EP12 / QA-06, manter |

B: assertions de estado/IDs/payload acompanham as chamadas da IA; contagem não substitui resultado persistido. D: `_backend/AGENTS.md`, `design.md` e matriz de testes seguidos. Todos os cenários mapeiam para T20, sem teste especulativo. Nenhum teste preexistente alterado, removido ou desabilitado.

## Correção ligada a T6: gate em checkout limpo

RED real: `/tmp/vistoria-fase4-t20-gate.log`, oito erros TS2304 de PageProps/LayoutProps no checkout sem `.next`. Regressão do script real com executores controlados: 5 cenários, 2 falhas antes da correção, exit 1 (`42 != 0`, `0 != 31`). Não houve alteração dos testes existentes.

Mudança mínima: `scripts/check-quality.sh` executa `npx next typegen` antes de `npx tsc --noEmit`. Foco: `python3 -m unittest discover -s _infra/tests -p 'test_quality_pipeline.py'`, 5 aprovados, exit 0. Gate: `bash scripts/check-quality.sh`, exit 0; backend 457 total/456 aprovados/1 skip histórico, frontend 56 por base, lint/typegen/tsc/build aprovados, infraestrutura 16 aprovados. Log `/tmp/vistoria-fase4-gate-fix-green.log`.

| Critério | Evidência e valor | Reverso |
| --- | --- | --- |
| Checkout sem tipos alcança tsc e restante do gate | `_infra/tests/test_quality_pipeline.py:61` `assertEqual(result.returncode, 0)`; `:62` arquivo de tipos existe; `:64` typegen precede tsc | T6/QA-17, manter |
| Falha em typegen interrompe testes/build | `:71` `assertEqual(result.returncode, 31)`; `:73` última execução next typegen; `:74` tsc ausente; `:75` testes/build ausentes | T6/QA-17, manter |

Adequação A/B/C/D aprovada: teste executa o script e observa saída/efeitos, sem apenas buscar texto no shell. Tipos são artefatos locais ignorados. Todos os critérios dessa correção têm evidência, sem mudança de produto ou dependências.

## T21: manifestações separadas da IA

17 cenários HTTP novos. Foco `./mvnw -Dtest=RevisaoVistoriaIntegrationTest,RevisaoAchadoStoreTest,VistoriaServiceTest test`: 73 aprovados, zero falhas/erros/skips. Nenhuma mudança de produção. O suporte de corrida aceita requisições PUT e continua com duas transações na mesma versão, filtros/JWT/serviço/JPA reais.

Prefixo `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/RevisaoVistoriaIntegrationTest.java`.

| Critério / cenário | Evidência, assertion e valor | Reverso |
| --- | --- | --- |
| Concordar/contestar/contexto persistidos separadamente | `:31` HTTP200; `:33` `getPreLaudoIa()).isEqualTo(original)` e análise DTO igual; `:34` imagem exata/índice 0; `:35` decisão exata/contexto normalizado; `:36` tipoCorrigido null/revisadoEm presente; `:37` leitura após commit igual; `:38` versão +1/REVISAO_PENDENTE | T21 / QA-12, manter |
| Upsert da mesma manifestação | `:44` tamanho 1 e CONTESTO; `:45` contexto "É uma sombra"; `:46` IA original igual | T21 repetição, manter |
| Índice e imagem inválidos | `:64` 422 para índice negativo/ausente, 404 para índice inexistente/imagem alheia/inexistente; `:65` IA igual; `:66` revisão null/versão e estado iguais | T21 referências, manter |
| Contexto >1000, contestação/contexto vazios, decisão legada/ausente | `:64` status exato422/RFC9457; `:65–66` original/revisão/versão/estado preservados | T21 validação, manter |
| Limite 1000 e concordância sem contexto | `:70–71` HTTP200; `:72` `contexto.hasSize(1000)`; `:73` RELATORIO_DISPONIVEL/IA igual | T21 limite/estados permitidos, manter |
| Estado/dono/perfil/JWT/ausência | `:77` 403/403; `:78` 404; `:79` 401; `:80` 409; `:81` revisão null | EP13 autorização/estado, manter |
| Concorrência preserva parecer do usuário | `:86` `containsExactlyInAnyOrder(200,409)`; `:87` versão +1; `:88` uma manifestação; `:89` contexto exato/IA original igual | T21 controle de versão, manter |

Adequação A/B/C/D aprovada: resultado HTTP, documento e grafo persistidos têm assertions por campo; IA original comparada inteira. Todos os cenários mapeiam a T21/QA-12. Nenhum teste existente alterado, removido ou ignorado.

Gate T21: `bash scripts/check-quality.sh`, exit 0. Backend 474 total/473 aprovados/1 skip histórico; frontend 56 por base; lint/typegen/tsc/build aprovados; infraestrutura 16 aprovados. Log `/tmp/vistoria-fase4-t21-gate.log`.

## T22: formalização idempotente

10 cenários HTTP novos; foco `./mvnw -Dtest=FormalizacaoRelatorioIntegrationTest,VistoriaServiceTest,VistoriaAnaliseTest test`: 76 aprovados, zero falhas/erros/skips. Nenhuma mudança de produção. A primeira medição temporal usava o fuso da máquina (São Paulo), enquanto `TimeConfig.java:13` define Clock UTC; expectativa nova corrigida para o Clock real injetado, com autorização do coordenador e mantendo `isBetween`. Não houve RED de bug da aplicação.

Prefixo `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/FormalizacaoRelatorioIntegrationTest.java`.

| Critério / cenário | Evidência, assertion e valor | Reverso |
| --- | --- | --- |
| Transição e data de conclusão | `:23` HTTP200 e RELATORIO_DISPONIVEL; `:25` estado exato e `getDataConclusao()).isBetween(start,end)` no Clock real; `:28` versão +1 | T22 / QA-13, manter |
| Preservar documento/fotos/manifestações | `:26` JSON da IA/revisão iguais; `:27` IDs de fotos exatos | T22 formalização somente, manter |
| Repetição idempotente | `:34` DTO/data iguais; `:35` versão/JSON iguais; `:36` uma foto/RELATORIO_DISPONIVEL | T22 repetição, manter |
| Seis outros estados são conflito atômico | `:41` HTTP409/Problem.status409; `:42` estado/versão iguais; `:43` data/documento iguais | T22 estados, manter |
| Dono/perfil/JWT/ausência | `:47` 403/403; `:48` 404; `:49` 401; `:50` REVISAO_PENDENTE/versão igual | EP14 segurança, manter |
| Formalização concorrente | `:54` `containsExactlyInAnyOrder(200,409)`; `:55` versão +1; `:56` estado final/documento original; `:57` repetição retorna DTO final igual | T22 versão/idempotência, manter |

Adequação A/B/C/D aprovada: assertions verificam transição, data pelo Clock do contrato e todo payload preservado. Todos os testes mapeiam a T22. Nenhum teste preexistente alterado, removido ou ignorado.

Gate T22: `bash scripts/check-quality.sh`, exit 0. Backend 484 total/483 aprovados/1 skip histórico; frontend 56 por base; lint/typegen/tsc/build aprovados; infraestrutura 16 aprovados. Log `/tmp/vistoria-fase4-t22-gate-green.log`.

## T23: reabertura preserva fotos

11 cenários HTTP novos; foco `./mvnw -Dtest=ReaberturaVistoriaIntegrationTest,VistoriaServiceTest,VistoriaAnaliseTest test`: 77 aprovados, zero falhas/erros/skips. Nenhuma mudança de produção.

Prefixo `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/ReaberturaVistoriaIntegrationTest.java`.

| Critério / cenário | Evidência, assertion e valor | Reverso |
| --- | --- | --- |
| REVISAO_PENDENTE/RELATORIO_DISPONIVEL/FALHA_IA → rascunho | `:28` HTTP200/EM_RASCUNHO; `:29` estado persistido EM_RASCUNHO; `:31` versão +1 | T23 / QA-12, manter |
| Limpar documentos e cache | `:25` dados anteriores não vazios; `:30` preLaudoIa/revisaoUsuario/dataConclusao null; `:31` manifestações vazias/analiseIa null; `:35` imagem PENDENTE/json null | T23 limpeza prevista, manter |
| Preservar todos os dados/bytes da foto | `:32` quantidade1; `:33` ID/url iguais; `:34` protocolo/data iguais; `:37` HTTPconteúdo bytes iguais aos anteriores; `:38` chamada IA continua1 | T23 preservação, manter |
| Cinco estados inelegíveis | `:44` HTTP409; `:45` estado/versão iguais/uma imagem; `:46` ID e bytes iguais | T23 conflitos, manter |
| Dono/perfil/JWT/ausência | `:50` 403/403; `:51` 404/401; `:52–53` estado/análise/versão preservados | EP15 segurança, manter |
| Corrida na mesma versão | `:57` `containsExactlyInAnyOrder(200,409)`; `:58` versão +1/rascunho; `:59` IDs exatos; `:60` cache PENDENTE/JSON null/chamadas1 | T23 atomicidade, manter |
| Captura/reanálise depois de reabrir | `:67` multipart real200; `:70` submissão completa202 e aguarda REVISAO_PENDENTE; `:71` duas fotos/revisão null; `:72` análise nova/dois resultados; `:73` todos caches CONCLUIDA/JSON presentes; `:74` três chamadas (original/nova foto/reanálise antiga) | T23 novo ciclo, manter |

Adequação A/B/C/D aprovada: estado e bytes persistidos por HTTP e storage reais, limpeza comprovada com pré-condições não vazias. Todos os cenários mapeiam a T23. Nenhum teste preexistente alterado, removido ou ignorado.

Gate T23: `bash scripts/check-quality.sh`, exit 0. Backend 495 total/494 aprovados/1 skip histórico; frontend 56 por base; lint/typegen/tsc/build aprovados; infraestrutura 16 aprovados. Log `/tmp/vistoria-fase4-t23-gate.log`.

## T24: PDF parsável, fotos, marcações e recomendação

15 cenários HTTP novos e 3 novos cenários de renderização; foco `./mvnw -Dtest=DownloadRelatorioIntegrationTest,RelatorioPdfServiceTest test`: 26 aprovados, zero falhas/erros/skips.

RED confirmado (`/tmp/vistoria-fase4-t24-red-confirmado.log`): 24 cenários, 6 falhas. Quatro comprovaram recomendação ausente no documento; duas comprovaram que achado legado era contado como "1 apontamentos", mas o corpo dizia "Sem apontamentos". As primeiras expectativas novas de apresentação foram alinhadas ao CSS existente (ambientes em maiúsculas e gravidade MEDIA como "Checar"), sem mudar campos/resultados. A recomendação continua comparada ao texto exato persistido.

Causa: `RelatorioPdfService` não renderizava `recomendacao`; a seleção por ambiente exigia `ImagemAnalise.ambiente`, ausente no contrato legado v1. Mudança mínima: renderizar recomendação não vazia com `escape`, seguindo os campos existentes; usar o ambiente da foto já presente no DTO como fallback legado. Não buscar fotos/IDs externos. Primeiro fix eliminou as quatro falhas de recomendação; segundo eliminou as duas de legado. Requisitos QA-13 e promessa existente do README ligada a QA-16.

Prefixo HTTP `_backend/src/test/java/br/com/vistoriapredial/vistoria/web/DownloadRelatorioIntegrationTest.java`.

| Critério / cenário | Evidência, assertion e valor | Reverso |
| --- | --- | --- |
| HTTP200/MIME/Content-Disposition/documento válido | `:52` PDF200/application/pdf; `:53` filename vistoria-ID.pdf; `:55` Loader.loadPDF; `:56` páginas >0 | EP10 / QA-13, manter |
| Endereço/ambientes/achado/gravidade/localização/manifestações/recomendação | `:57–58` contains valores exatos da fixture/CONTESTO/RELATORIO_DISPONIVEL; unitário `RelatorioPdfServiceTest.java:317` contém RECOMENDAÇÃO e recomendação exata da análise | T24 / QA-13/QA-16, manter |
| Foto real, recorte preserva apontamento, marcação nos pixels | `:59` uma figura; `:60` largura=altura; `:61` >30 pixels laranja; `:62` >15 pixels da borda amarela; `:63` sem caminho físico/storagePath/provedor | T24 / QA-13/QA-06, manter |
| Recomendação longa/escape HTML/render | `:75` texto completo igual à recomendação com `<teto>` e `&`, páginas1–3; `:78` render120dpi/largura>800; `:79` salva PNG; `:81` uma foto | T24 layout/escape, manter |
| Foto ausente não inventa figura nem perde achado | `:88` descrição/ambiente/recomendação presentes, figuras vazias; `:90` análise persistida igual | T24 fallback, manter |
| Oito estados atualmente permitidos ao cliente | `:95–96` PDF200 parsável, status/ambientes exatos, sem figura fabricada | T24 estágios, manter |
| Legado null/ausente preserva achado e contagem | `:109–110` descrição/1apontamento/SALA presentes, sem falso "Sem apontamentos"/recomendação/null; `:111` uma figura real; unitário `RelatorioPdfServiceTest.java:330` mesma prova de texto/contagem | T24 contrato legado, manter |
| Dono/JWT/ausência | `:116–117` 403/RFC9457 e sem endereço; `:118` 404; `:119–120` 401 sem JWT/inválido | T24 / QA-06, manter |
| Engenheiro somente na fila legada | `:124` fora da fila409; `:125–126` PDF200, estado/achado exatos/uma figura | T24 acesso por estado, manter |

Amostra local: `_backend/target/fase4-pdf/relatorio-longo.pdf` e `relatorio-longo-1.png`, uma página. Inspecionada com `view_image` após o foco GREEN: recomendação longa inteira, marcação/foto, localização e footer legíveis, sem overflow ou sobreposição. Artefatos ignorados, fora do commit. Render PDFBox existente, sem instalar dependências.

Revisão Revisor Spring SQL: alteração permanece na camada de relatório, sem acesso novo a repository, sem modificar estado, rotas ou migrations; origem dos dados é DTO já autorizado. Guard null/blank mantém fallback legado; HTML escapado e testes reais de parser/render seguem os padrões locais. O pipeline backend foi consultado; seus agentes backend-design não estão disponíveis e a delegação adicional foi vedada. Revisão local específica executada, sem afirmar revisão de plugin inexistente.

Adequação A/B/C/D aprovada: arquivo é carregado, texto extraído, figuras/pixels e bytes do contrato HTTP conferidos; a inspeção visual complementa, não substitui, essas assertions. Todos os cenários mapeiam a T24. Nenhum teste preexistente enfraquecido, removido ou ignorado.

Limitação observada na amostra, fora desta correção de PDF: dataCriacao usa fuso local e dataConclusao usa Clock UTC, expondo diferença de três horas no Mac. Evidência: amostra antes da integração, Vistoria.onCreate versus TimeConfig. Coordenador avisado para consolidação; não se alterou a criação em T24.

Gate T24: `bash scripts/check-quality.sh`, exit 0. Backend 513 total/512 aprovados/1 skip histórico; frontend 56 por base; lint/typegen/tsc/build aprovados; infraestrutura 16 aprovados. Log `/tmp/vistoria-fase4-t24-gate.log`.
