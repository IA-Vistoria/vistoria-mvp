# Complemento fotográfico guiado — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir esclarecer um ponto com uma segunda foto vinculada, comparar o par e apresentar o que mudou sem perder evidências ou respostas.
**Architecture:** Registro persistido de complemento + referência/hash da origem, porta comparativa e worker assíncrono; módulos puros separados do roteiro; revisão e PDF usam o mesmo snapshot versionado.
**Tech Stack:** Java 21 / Spring Boot 3 / JPA / Flyway H2 e Oracle / JUnit + Mockito; Next.js 16.3.8 / React 19 / TypeScript / Vitest / Playwright.
**Spec:** spec.md. **Design:** design.md. **Estado:** C01–C12 implementadas;
C13 encerramento local registrado, com homologações externas/manuais explicitamente
pendentes em validation.md. Sem autorização de publicação/ativação.

## Global Constraints

- AGENTS.md prevalece: execução inline com executing-plans; não criar subagentes,
  novo chat ou worktree sem autorização explícita. Este documento não autoriza execução.
- Antes de implementar: conferir Git, STATE, AGENTS raiz/backend/frontend e possíveis
  mudanças simultâneas; partir da árvore f0d9153/d4e55e0 ou reavaliar divergências.
  Se a branch atual já foi publicada/mesclada, criar branch local codex/complemento-fotografico
  quando houver autorização de implementação, sem reescrever a branch publicada.
- Migrations após V20; V21 por fornecedor é nome proposto, reconfirmar disponibilidade.
  Migração aplicada nunca é alterada. Oracle local via Testcontainers, sem wallet real.
- Backend: Java 21 via SDKMAN; comandos abaixo partem de _backend e usam
  env -u JWT_SECRET ./mvnw. Providers mock/transportes stub; nunca OCI/Gemini reais.
- Frontend: comandos partem de _frontend; consultar documentação instalada do Next
  (App Router use-router e searchParams async) antes de editar rotas.
- Manter AD-014, META_VISAO_GERAL=4, cotas atuais, 44px, foco e reduced-motion.
- B = _backend/src/main/java/br/com/vistoriapredial;
  BT = _backend/src/test/java/br/com/vistoriapredial;
  F = _frontend/src/features/vistoria. São prefixos de caminhos exatos abaixo.
- Em cada tarefa: tipos novos podem ter scaffold mínimo para compilar o teste RED;
  o RED deve falhar pela regra ausente, não só por import/compilação. Registrar saída.
  Não enfraquecer teste existente para acomodar implementação.
- Depois do GREEN, revisar diff e stage somente os arquivos próprios nomeados na
  tarefa; commit local proposto apenas quando autorizado e AGENTS/gate permitem.
  Não usar git add ., diretórios amplos, push/PR/deploy.
- validation.md será criado na execução com evidências reais; este plano não é prova
  de resultado. Falha de ambiente/build deve ser registrada, nunca chamada de sucesso.

## Review Focus

| Falha de maior risco | Teste discriminante / tarefa |
|---|---|
| Alterar formalizado, usar origem de outra conta/ambiente ou reabrir antes do upload persistir | bloqueiaFormalizadoSemStorage e rollbackPreservaPreLaudo / C02 |
| Duplo evento/resposta antiga sobrescreve tentativa nova ou recria foto removida | respostaAtrasadaNaoGrava e eventoDuplicadoChamaProviderUmaVez / C05 |
| Mudança de representante duplica ponto, mistura defeitos ou perde resposta anterior | representanteMudaMasOrigemPermanece e novoComplementoExigeNovaCiencia / C06 |
| Galeria múltipla ou retomada usa alvo errado e trava roteiro | rejeitaDoisArquivos e retomaOrigemAposReload / C09 |
| PDF/resultado sugere certeza falsa ou modifica bytes já formalizados | insuficienteNaoConfirma e downloadAntigoMantemHash / C03,C11 |

## Dependências e entregas

C01 → C03 → C04 → C02 → C05 → C06.
C02+C03 → C07 → C08; C05+C07+C08 → C09; C06+C09 → C10.
C06+C10 → C11; C09+C10+C11 → C12 → C13.
C03/C04 antecedem C02 porque o upload precisa verificar a capacidade real.
Ordem de execução: C01, C03, C04, C02, C05, C06, C07, C08, C09, C10, C11, C12, C13.
Não expor CTA em produção antes da capacidade real e gate final.

### C01 — Identidade, histórico e migrations aditivas

**Consome:** referência canônica e campos definidos em design.md.
**Produz:** ReferenciaAchado, ReferenciaAchadoFactory, ComplementoFotografico,
ComplementoFotograficoRepository e V21 H2/Oracle; sem backfill.

**Arquivos:** criar B/vistoria/application/analysis/ReferenciaAchado.java e
ReferenciaAchadoFactory.java; B/vistoria/domain/ComplementoFotografico.java;
B/vistoria/persistence/ComplementoFotograficoRepository.java;
_backend/src/main/resources/db/migration-h2/V21__create_complemento_foto.sql;
_backend/src/main/resources/db/migration-oracle/V21__create_complemento_foto.sql;
BT/vistoria/persistence/ComplementoFotograficoRepositoryTest.java (novo);
BT/vistoria/application/analysis/ReferenciaAchadoFactoryTest.java (novo);
BT/OracleCompatibilityIT.java (existente).

- [x] RED: testar JDBC tabela/FKs/unique e hash canônico sem depender de entity inexistente.
  ~~~java
  assertThat(hashIndividual).isEqualTo(hashNoPreLaudo);
  assertThatThrownBy(() -> inserirMesmaSolicitacao()).isInstanceOf(DataIntegrityViolationException.class);
  ~~~
  Banco sem V21 falha por tabela ausente; após scaffold, hash divergente falha assert,
  não NumberFormatException. Incluir round-trip CLOB/snapshot e leitura legacy.
- [x] Rodar RED: env -u JWT_SECRET ./mvnw -Dtest=ComplementoFotograficoRepositoryTest,ReferenciaAchadoFactoryTest test.
- [x] GREEN: implementar DDL/entidade com campos completos de design, inclusive
  dispensadoEm, fingerprintUpload, token, snapshots, FKs/índices; hash de projeção
  tipada com ordem fixa. Persistir snapshot das respostas anteriores; UUID não dado
  pelo provider. Não fazer relação cascade que exclua origem com filho.
- [x] Rodar comando anterior; depois env -u JWT_SECRET ./mvnw -Poracle-it -Dit.test=OracleCompatibilityIT verify
  contra container local. Se indisponível, declarar Oracle pendente, não substituir
  por H2 como prova.
- [x] Revisar diff, stage arquivos próprios exatos e commit proposto:
  feat: persistir origem e historico de complementos fotograficos.

### C02 — Upload vinculado, leitura, dispensa e segurança transacional

**Consome:** C01,C03,C04, upload/storage/ProblemDetail existentes.
**Produz:** endpoints e DTOs do design; envio 201/replay 200; sem comparação ainda.

**Arquivos:** criar B/vistoria/application/ComplementoFotograficoService.java;
B/vistoria/application/command/RegistrarComplementoCommand.java;
B/vistoria/web/ComplementoFotograficoController.java e ComplementoResponseDto.java;
alterar B/vistoria/application/VistoriaService.java (helpers e remoção vinculada);
B/vistoria/web/VistoriaController.java, ImagemAnaliseResponseDto.java e
ApontamentoResponseDto.java (referência e construtores compatíveis);
B/shared/web/error/GlobalExceptionHandler.java e ProblemTypes.java;
criar B/vistoria/application/exception/ComplementoConflictException.java e
ComplementoNotFoundException.java para 409/404 com mensagens adequadas;
criar BT/vistoria/web/ComplementoFotograficoIntegrationTest.java;
alterar BT/vistoria/web/RemocaoFotoIntegrationTest.java,
ReaberturaVistoriaIntegrationTest.java e ExclusaoVistoriaIntegrationTest.java.

- [x] RED: upload válido dá 201; formalizado/aguardando 409 antes do storage; origem
  alheia não autorizada; outra região/índice/hash inválido rejeitado; cotas existentes.
  ~~~java
  assertThat(resposta.getStatus()).isEqualTo(409);
  verifyNoInteractions(storageService, comparador);
  assertThat(vistoriaAposRollback.getPreLaudoIa()).isEqualTo(preLaudoAntes);
  ~~~
  Testar replay mesmo UUID/fingerprint (uma foto/evento), mesmo UUID/outro arquivo
  (409), duas solicitações para mesma origem ativa e exclusão de conta/vistoria.
- [x] RED: env -u JWT_SECRET ./mvnw -Dtest=ComplementoFotograficoIntegrationTest,RemocaoFotoIntegrationTest,ReaberturaVistoriaIntegrationTest,ExclusaoVistoriaIntegrationTest test.
- [x] GREEN: validar dono/estado/version/origem; reusar validator/cotas; imagem
  DETALHE e complemento em um commit, reabrir revisão apenas nesse commit; snapshots
  antes de limpar pré-laudo; evento após commit; compensar storage em rollback.
  GET é leitura pura. Dispensa só FALHOU em rascunho, version válido, sem chamada ativa.
  Restrição idempotente no banco e serialização da vistoria, não apenas pré-check.
  Bloquear remoção isolada vinculada; exclusão explícita limpa filhos/arquivos no fluxo atual.
- [x] GREEN: repetir comando RED, incluir UploadVistoriaIntegrationTest,ConsultaVistoriaIntegrationTest
  em segunda rodada para retrocompatibilidade.
- [x] Stage próprio e commit: feat: receber e consultar foto complementar com vinculo seguro.

> Nota de execução C02: `referenciaComplemento` em `ApontamentoResponseDto`/achado por foto passou
> para a C06 (onde o mapper e a seleção da origem canônica são alterados); `reanalise` e `dispensa`
> HTTP ficam na C05 junto do worker. C02 entrega envio, replay, listagem, consulta, bloqueio de
> remoção isolada e limpeza de filhos em exclusão de vistoria/conta. Lock pessimista
> (`VistoriaRepository.findByIdParaAtualizacao`) serializa a vistoria; validação em Oracle real fica para C13.

### C03 — Porta tipada e validação comparativa, sem certeza automática

**Consome:** C01, EvidenciaAnaliseIa/ObservacaoImagem existentes.
**Produz:** ComparacaoEvidenciasIa, SolicitacaoComparacaoIa, ResultadoComparacaoIa,
ResultadoComparacao enum, CorrespondenciaRegiao enum e validador.

**Arquivos:** criar os seis tipos acima em B/vistoria/application/ia/;
criar B/vistoria/application/analysis/ResultadoComparacaoValidator.java;
BT/vistoria/application/analysis/ResultadoComparacaoValidatorTest.java.

- [x] RED: IDs/hash errados, índices fora/duplicados, região diferente com “reforça”,
  JSON truncado, strings gigantes, área fora de 0..1 e detalhe insuficiente.
  ~~~java
  assertThat(validar(insuficienteComAltaConfianca).resultadoComparacao())
      .isEqualTo(ResultadoComparacao.INCONCLUSIVO);
  assertThat(validar(outraRegiao).indicesAchadosRelacionados()).isEmpty();
  ~~~
  Resultado estrangeiro deve rejeitar, não normalizar para o alvo local.
- [x] RED: env -u JWT_SECRET ./mvnw -Dtest=ResultadoComparacaoValidatorTest test.
- [x] GREEN: implementar records/signaturas exatas de design; copiar listas e
  aplicar limites atuais de qualidade/achados mais coerência comparativa.
  suportaComparacao default false e comparar default indisponível; adaptar serviços
  em C04 para que sempre exista exatamente um bean dessa porta por provider/perfil.
  Porta não chama storage ou texto do provider como comando.
- [x] GREEN: comando RED e AnaliseVistoriaContractTest.
- [x] Stage próprio e commit: feat: definir contrato seguro de comparacao de evidencias.

### C04 — Mock, Gemini e OCI com par na mesma requisição

**Consome:** C03. **Produz:** comparação real em uma chamada, capacidades/flag.
**Arquivos:** alterar B/vistoria/application/MockIaIntegrationService.java;
B/integration/gemini/GeminiIntegrationService.java e GeminiVisualContract.java;
B/integration/oci/genai/OciGenAiIntegrationService.java;
B/integration/vlm/VlmIntegrationService.java (capacidade false explícita);
_backend/src/main/resources/application.properties (flag default false);
criar B/vistoria/application/ia/ComparacaoVisualContract.java;
alterar BT/vistoria/application/MockIaIntegrationServiceTest.java,
BT/integration/gemini/GeminiIntegrationServiceTest.java,
BT/integration/oci/genai/OciGenAiIntegrationServiceTest.java,
BT/integration/vlm/VlmIntegrationServiceTest.java;
criar BT/vistoria/web/CapacidadesCapturaIntegrationTest.java.

- [x] RED: capturar payload em transportes stub e afirmar exatamente uma chamada,
  dois blocos imagem ORIGINAL/DETALHE, origem/hash e prompt comparativo versionado.
  ~~~java
  verify(chatClient, times(1)).chat(any());
  assertThat(blocosImagem(payload)).hasSize(2);
  assertThat(prompt(payload)).contains("ORIGINAL", "DETALHE");
  ~~~
  Fixture reforçado/não sustentado/inconclusivo, inválido/timeout e VLM incapaz.
- [x] RED: env -u JWT_SECRET ./mvnw -Dtest=MockIaIntegrationServiceTest,GeminiIntegrationServiceTest,OciGenAiIntegrationServiceTest,VlmIntegrationServiceTest,CapacidadesCapturaIntegrationTest test.
- [x] GREEN: reutilizar leitura/orientação/limites/timeout; montar requisição única
  com duas imagens e resposta C03. Prompt declara limites e não exige confirmar
  hipótese. Capacidade = flag && provider.suportaComparacao(); endpoint autenticado.
  Não trocar provider padrão, chaves ou modelos para fazer o teste passar.
- [x] GREEN: repetir comando; confirmar que transporte stub impede acesso real.
- [x] Stage próprio e commit: feat: comparar foto original e detalhe nos providers suportados.

### C05 — Worker único, fencing, recuperação e falha não bloqueante

**Consome:** C01–C04. **Produz:** resultado persistido+observação do detalhe em uma
transação; polling comum/novo consistente; dispensa técnica explícita.

**Arquivos:** criar B/vistoria/application/analysis/ComplementoAnaliseService.java;
alterar B/vistoria/application/analysis/ImagemAnaliseService.java, AnalysisRecovery.java;
B/vistoria/persistence/ComplementoFotograficoRepository.java e ImagemVistoriaRepository.java;
B/vistoria/application/ComplementoFotograficoService.java (retry/dispensa);
criar BT/vistoria/application/analysis/ComplementoAnaliseServiceTest.java;
alterar BT/vistoria/application/analysis/ImagemAnaliseServiceTest.java;
alterar BT/vistoria/application/analysis/AnalysisRecoveryTest.java (existente).

- [x] RED: eventos duplicados (provider uma vez), falha preserva origem, status
  espelhados, restart, compare-and-set token, exclusão com resposta em voo.
  ~~~java
  processarDuasVezesMesmoEvento();
  verify(comparador, times(1)).comparar(any());
  assertThat(resultadoAposRespostaAntiga).isEqualTo(resultadoTentativaAtual);
  ~~~
  Retry aplica limite de três reanálises (a quarta é rejeitada); dispensa FALHOU libera fechamento,
  mantém foto e limitação; PROCESSANDO não pode ser dispensado.
- [x] RED: env -u JWT_SECRET ./mvnw -Dtest=ComplementoAnaliseServiceTest,ImagemAnaliseServiceTest,AnalysisRecoveryTest test.
- [x] GREEN: dispatch imagem vinculada -> processar(complementoId), claim atômico
  e token; chamada fora da transação; persistência condicional de filho+imagem;
  limpar busy por estado final, ignorar resposta obsoleta/inexistente.
  Claim só PENDENTE; FALHOU só retorna à fila por retry explícito limitado, não por
  evento repetido. O fencing protege persistência, não prova cobrança externa única
  durante um crash. Conferir topologia antes de recuperar jobs de outra instância.
  Recuperação usa protocolo já existente, não assume que uma chamada lenta morreu.
  Dispensa gera observação insuficiente controlada para montagem final e mantém
  resultado técnico FALHOU separado; não converter em achado “ok”.
- [x] GREEN: comando RED e VistoriaAnalysisProcessorTest.
- [x] Stage próprio e commit: feat: processar complementos com idempotencia e recuperacao.

> Nota de execução C05: os testes RED/GREEN do worker ficaram em
> `BT/vistoria/web/ComplementoAnaliseIntegrationTest.java` (precisam do provider controlável de
> `RelatorioIntegrationSupport`, que é do pacote `web`) em vez de `ComplementoAnaliseServiceTest`.
> Despacho da foto vinculada fica em `ImagemAnaliseService.tentarProcessarAgora`/`recuperarEProcessar`,
> que cobre também `AnalysisRecovery` sem alterá-lo. Endpoints `POST .../reanalise` e
> `PUT .../dispensa` entregues aqui; `submeterVistoria` recusa esclarecimento FALHOU não dispensado.
> Topologia: a recuperação de PROCESSANDO segue o protocolo existente (só no startup, instância única);
> não foi verificada recuperação entre múltiplas instâncias.

### C06 — Snapshot v3, consolidação e ciência da nova comparação

**Consome:** C05 e referências C01. **Produz:** version 3, agrupamento explícito,
resposta ligada à comparação atual e histórico anterior preservado.

**Arquivos:** alterar B/vistoria/application/analysis/AnaliseVistoria.java,
AnaliseVistoriaDocumentFactory.java, PreLaudoParser.java, VistoriaAnalysisProcessor.java,
ConsolidadorAchados.java; B/vistoria/application/review/RevisaoAchado.java;
B/vistoria/application/command/RevisarAchadoCommand.java, RevisarLoteCommand.java;
B/vistoria/application/VistoriaService.java (revisão/formalização);
B/vistoria/web/VistoriaResponseDto.java, VistoriaResponseMapper.java, ApontamentoResponseDto.java;
testes existentes BT/vistoria/application/analysis/AnaliseVistoriaContractTest.java,
AnaliseVistoriaDocumentFactoryTest.java, VistoriaAnalysisProcessorTest.java;
BT/vistoria/application/analysis/ConsolidadorAchadosTest.java e PreLaudoParserTest.java;
BT/vistoria/application/review/RevisaoAchadoStoreTest.java e
BT/vistoria/web/RevisaoVistoriaIntegrationTest.java, FormalizacaoRelatorioIntegrationTest.java.

- [x] RED: dois defeitos na parede não se fundem; representante muda sem trocar
  referência; índices explicitamente relacionados juntam, os outros não;
  zero achados no detalhe mantém suspeita original e apresenta não sustentado.
  ~~~java
  assertThat(apDepois.referenciaComplemento()).isEqualTo(apAntes.referenciaComplemento());
  assertThat(apDepois.respondido()).isFalse();
  assertThat(snapshot.manifestacoesAnteriores()).contains(respostaAntes);
  ~~~
  Resposta com complementoId antigo dá 409. JSON v1/v2 continua parseável.
  Formalizar com processamento ativo impede e não grava PDF.
- [x] RED: env -u JWT_SECRET ./mvnw -Dtest=AnaliseVistoriaContractTest,AnaliseVistoriaDocumentFactoryTest,VistoriaAnalysisProcessorTest,ConsolidadorAchadosTest,PreLaudoParserTest,RevisaoAchadoStoreTest,RevisaoVistoriaIntegrationTest,FormalizacaoRelatorioIntegrationTest test.
  As oito classes já existem na base inspecionada; não usar flag para ignorar “no tests”.
- [x] GREEN: lista aditiva complementos em v3/overload de factory, defaults vazios
  para legacy; snapshot imutável de comparações e respostas. Agrupamento só sobre
  origem+índices validados; preservar correlação gravidade/confiança do representante.
  RevisaoAchado.complementoId nullable; aceitar ciência somente da comparação atual.
  PDF/mapper usam esse mesmo documento; consulta draft lê filhos em lote,
  sem N+1 na Home; pré-laudo inválido continua erro visível, não “nenhum ponto”.
- [x] GREEN: comando RED e VistoriaResponseMapperTest.
- [x] Stage próprio e commit: feat: consolidar esclarecimentos preservando revisoes e legado.

> Nota de execução C06: testes novos em `ConsolidadorComplementoTest`, `RevisaoAchadoStoreTest`,
> `PreLaudoParserTest`, `AnaliseVistoriaDocumentFactoryTest` e `web/ComplementoRevisaoIntegrationTest`.
> O teste `deveRejeitarVersaoNaoSuportada` passou a usar `version: 4` (a v3 agora é suportada).
> Decisões: documento v3 só quando há complementos (sem eles continua v2 byte a byte); fotos de detalhe
> de complemento nunca se agrupam por heurística, só por vínculo explícito (REFORCA_INDICIO + MESMA_REGIAO +
> índices relacionados); `Apontamento` ganhou `origemComplemento` (origem canônica estável) e
> `complementoAtualId`; `respondido` exige ciência com o `complementoId` atual em todos os membros;
> `VistoriaResponseDto` não embute a lista de complementos (o cliente usa `GET .../complementos`).
> `GET .../imagens/{id}/analise` e `.../ambientes/{id}/analises` agora trazem `referenciaComplemento` por achado.

### C07 — Tipos e cliente HTTP com retomada

**Consome:** C02/C03. **Produz:** ReferenciaAchado/ComplementoFotografico tipados,
funções HTTP e capacidade opcionais compatíveis com backend antigo.

**Arquivos:** F/types.ts, vistoria-service.ts, vistoria-service.test.ts.
- [x] RED: multipart único envia referência/version/UUID; replay usa mesmo UUID;
  GET não POST; resposta/lista/capacidade ausente não inventa sucesso.
  ~~~typescript
  expect(body.get("solicitacaoId")).toBe(idDaTentativa);
  expect(url).not.toContain("storagePath");
  expect(request.method).toBe("GET");
  ~~~
- [x] RED: npm test -- src/features/vistoria/vistoria-service.test.ts.
- [x] GREEN: adicionar enviarComplemento(vistoriaId, command, file),
  listarComplementos(vistoriaId), buscarComplemento(vistoriaId,id),
  reanalisarComplemento(vistoriaId,id), dispensarComplemento(vistoriaId,id,version),
  buscarCapacidadesCaptura(vistoriaId). Command segue C02; nunca pluralidade de files.
  Campos complementos/referenciaComplemento/complementoId opcionais para legacy.
  UUID pertence à tentativa mantida até confirmação; erro de rede reconcilia GET
  por solicitacaoId listado antes de reenviar; reuso com outro arquivo é novo UUID.
- [x] GREEN: comando RED; npx next typegen; npx tsc --noEmit.
- [x] Stage próprio e commit: feat: adicionar cliente de complemento fotografico.

### C08 — Intenção e feedback puros sem alterar cobertura

**Consome:** C07, roteiro-captura atual. **Produz:** complemento-captura.ts,
templates comparativos e seleção de ponto com origem definida.

**Arquivos:** criar F/complemento-captura.ts e complemento-captura.test.ts;
alterar F/photo-reply.ts, photo-reply.test.ts, conversa-textos.ts;
preservar F/roteiro-captura.ts; ampliar roteiro-captura.test.ts só se necessário.
- [x] RED: dois achados selecionáveis, coberto com suspeita, detalhe insuficiente,
  falha, não sustentado e continuar roteiro sem mudar próximo alvo.
  ~~~typescript
  expect(respostaDoComplemento(inconclusivo)).not.toMatch(/confirmado|resolvido/i);
  expect(proximoAlvo(roteiroDepoisDeCancelar)).toBe(alvoAntes);
  expect(estadoEsclarecimento([insuficiente])).toBe("inconclusivo");
  ~~~
- [x] RED: npm test -- src/features/vistoria/complemento-captura.test.ts src/features/vistoria/photo-reply.test.ts src/features/vistoria/roteiro-captura.test.ts.
- [x] GREEN: IntencaoCaptura/EstadoEsclarecimento do design, usa dados estruturados;
  templates “O detalhe reforça o indício nas fotos”, “O detalhe não sustenta o
  indício inicial; isso não descarta um problema” e “Ainda não foi possível esclarecer”.
  Resultado antigo não muda para indicar novo próximo passo. Só instrução viva guia
  etapa; prioridade contextual não cancela manualmente cobertura.
- [x] GREEN: comando RED.
- [x] Stage próprio e commit: feat: separar esclarecimento de pontos do roteiro de cobertura.

### C09 — Chat e captura única por ponto

**Consome:** C05,C07,C08. **Produz:** CTA contextual/sheet, vínculo por arquivo,
polling/retomada sem ocupar ou confundir botão principal do roteiro.

**Arquivos:** F/CapturaScreen.tsx, CapturaScreen.test.tsx;
criar F/ComplementoCaptureSheet.tsx e ComplementoCaptureSheet.test.tsx;
F/RoomChecklistBar.tsx, RoomChecklistBar.test.tsx, RoomChecklistSheet.tsx;
_frontend/src/app/globals.css, globals.test.ts;
_frontend/src/app/imovel/[id]/captura/[ambienteId]/page.tsx.
- [x] RED: escolher segundo de dois pontos envia só essa referência; cancelar
  conserva fotos/etapa; “coberto” permite abrir ponto; galeria dupla rejeita sem API;
  reload com complementoId consulta origem certa; resultado antigo não altera novo.
  ~~~typescript
  expect(enviarComplemento).toHaveBeenCalledWith(vistoriaId,
    expect.objectContaining({ origem: segundoPonto }), arquivoUnico);
  expect(enviarImagem).not.toHaveBeenCalled();
  expect(screen.getByText("Uma foto por ponto")).toBeVisible();
  ~~~
- [x] RED: npm test -- src/features/vistoria/CapturaScreen.test.tsx src/features/vistoria/ComplementoCaptureSheet.test.tsx src/features/vistoria/RoomChecklistBar.test.tsx src/app/globals.test.ts.
- [x] GREEN: card lista títulos/localizações; seleção com uma ação direta por
  ponto e continuação opcional. Original/área visíveis no sheet; não pedir acesso
  à câmera para ler/galeria. Um arquivo apenas, contexto capturado antes do await.
  Busy só na tentativa, 409 reconcilia servidor, erro mostra tentativa/retorno.
  URI gerada pela aplicação com ID validado e retorno enum; page lê searchParams
  async e encaminha prop, sem inventar layout existente.
  Capacidade false/ausente oculta CTA, não transforma em upload comum silencioso.
  Focus-trap/retorno,44px,leitor de tela,blob cleanup e autoscroll existentes.
- [x] GREEN: comando RED; npm run lint; npx next typegen; npx tsc --noEmit.
- [x] Stage próprio e commit: feat: oferecer detalhe vinculado no chat de captura.

> Nota de execução C09: o detalhe de complemento fica fora de etapa, cobertura e contagens do roteiro
> (`fotosRoteiro` na `CapturaScreen`); `RoomChecklistBar`/`RoomChecklistSheet` não precisaram mudar nesta
> tarefa (a separação "Itens registrados"/"Pontos a esclarecer" é do checklist, C10). A tela também expõe
> "Comparar de novo" e "Continuar sem este esclarecimento" (endpoints da C05). Retomada por URL:
> `?complemento=<uuid>&retorno=CAPTURA|CHECKLIST|VERIFICACAO`, lida só se o formato for válido.

### C10 — Checklist e Verificação com retorno e nova resposta

**Consome:** C06,C09. **Produz:** dois objetivos no checklist, complemento na
verificação e resposta/retomada correta após reconsolidação.

**Arquivos:** F/ChecklistScreen.tsx, ChecklistScreen.test.tsx;
VerificacaoScreen.tsx, VerificacaoScreen.test.tsx; apontamentos.ts;
RevisaoFinalDialog.tsx, RevisaoFinalDialog.test.tsx;
_frontend/src/app/imovel/[id]/verificacao/page.tsx.
- [x] RED: abrir/fechar sheet na revisão não reabre; envio bem-sucedido reabre
  atomicamente pela API; depois reconsolida e retorna à origem mesmo com representante
  novo; resposta anterior aparece como histórica, nova exige ciência atual.
  ~~~typescript
  expect(reabrirParaNovasFotos).not.toHaveBeenCalled();
  expect(screen.getByText("Resposta anterior")).toBeVisible();
  expect(revisarLote).toHaveBeenCalledWith(id,
    expect.objectContaining({ complementoId: comparacaoAtual.id }));
  ~~~
  Testar insuficiente/falha dispensada visível no fechamento parcial, sem laço de fotos.
- [x] RED: npm test -- src/features/vistoria/ChecklistScreen.test.tsx src/features/vistoria/VerificacaoScreen.test.tsx src/features/vistoria/RevisaoFinalDialog.test.tsx.
- [x] GREEN: “Itens registrados” separado de “Pontos a esclarecer”; ponto coberto
  acessível; sheet compartilhado. Fotos integrais por imagem/ROI própria.
  “Voltar à revisão” submete/reconsolida; aguarda estado válido pelo gerando atual,
  retorna referência de origem validada, nunca relatorio direto.
  Enviar decisão humana explícita no lote com complementoId; não preselecionar
  confirmação por resultado IA. “Continuar sem esclarecer” conserva limitação.
- [x] GREEN: comando RED; typegen/tsc.
- [x] Stage próprio e commit: feat: integrar esclarecimento a checklist e verificacao.

> Nota de execução C10: lógica de envio extraída em `use-envio-complemento.ts` (hook compartilhado) e
> `EsclarecerPorFoto.tsx` (botão + sheet + câmera/galeria) usado por Verificação e Checklist; a reabertura
> acontece só no servidor (nenhuma chamada a `reabrirParaNovasFotos`). O retorno é `captura?complemento&retorno` →
> "Voltar à conferência" resubmete (`submeterVistoria(id, true)`) → `gerando?origem=<img>-<ind>&retorno=...` →
> `verificacao?origem=...` (ou `checklist`), nunca `relatorio`. A resposta antiga aparece como "Resposta anterior";
> a nova usa `complementoId` da comparação atual. `RevisaoFinalDialog` soma esclarecimentos sem conclusão e
> pontos dispensados (vindos dos snapshots v3) à ciência de fechamento parcial.

### C11 — PDF rastreável com original, detalhe e limites

**Consome:** C06,C10. **Produz:** layout de novos PDFs com conjunto vinculado;
bytes antigos intocados.

**Arquivos:** B/vistoria/application/report/RelatorioPdfService.java;
BT/vistoria/application/report/RelatorioPdfFixtures.java,
RelatorioPdfRastreabilidadeTest.java, RelatorioPdfPaginacaoTest.java;
BT/vistoria/web/DownloadRelatorioIntegrationTest.java,
RelatorioPdfFormalizadoIntegrationTest.java.
- [x] RED: fixtures reforçado/não sustentado/inconclusivo/falha dispensada e
  múltiplos pontos; identificar imagens específicas por dimensão/origem, não contagem
  global apenas. Formalizar uma vez e baixar após mudança de código não regenera.
  ~~~java
  assertThat(sha256(segundoDownload)).isEqualTo(hashFormalizado);
  verify(comparador, never()).comparar(any());
  assertThat(textoPdf).contains("Comparação das fotos", "Resposta anterior", "Limitações");
  ~~~
  Área de original não deve aparecer como recorte do detalhe sem ROI própria.
- [x] RED: env -u JWT_SECRET ./mvnw -Dtest=RelatorioPdfRastreabilidadeTest,RelatorioPdfPaginacaoTest,DownloadRelatorioIntegrationTest,RelatorioPdfFormalizadoIntegrationTest test.
- [x] GREEN: bloco de evidências por ponto, protocolos/data/fotos integrais/ROIs
  corretas, conclusão IA atribuída separada de declaração humana, limitações
  persistidas; origem/suspeita não apagada. Não afirmar inexistência ou aprovação
  quando comparação não sustenta/é insuficiente. Paginar com cabeçalho do ponto.
  Preservar fluxo de armazenamento/hash/idempotência de formalização.
- [x] GREEN: comando RED. Gerar PDFs somente de fixtures locais; renderizar todas as
  páginas com pdftoppm e inspecionar cada PNG (skill pdf), registrar quais páginas
  foram vistas. Testes de texto não comprovam ausência de cortes/sobreposição.
- [x] Stage próprio e commit: feat: mostrar complemento fotografico e historico no pdf.

> Nota de execução C11: testes novos em `RelatorioPdfComplementoTest` (8) e `web/ComplementoRelatorioIntegrationTest`;
> fixtures `RelatorioPdfFixtures.comComplementos/fotoComDimensao`. Rótulos do bloco ("Evidências deste ponto",
> "Comparação das fotos", "Limitações") usam classe própria sem `text-transform` para o texto ficar como no contrato.
> **Inspeção visual** (PNG por PDFBox 72 dpi; `pdftoppm` não está instalado nesta máquina): vistas as páginas 1–3 de
> `complemento-reforcado`, a página 2 de `complemento-nao-sustenta`, `complemento-inconclusivo` e
> `complemento-dispensado` e as páginas 2–3 de `complemento-dois-pontos`: sem corte nem sobreposição, ROI só na foto a
> que pertence, par original/detalhe integral. Dimensões exibidas conferidas com PDFBox (230×230 px → 172,5×172,5 pt;
> 131×230 px → 98,3×172,5 pt). Observação preexistente: a etiqueta "Visto em 2 fotos" quebra linha em títulos longos.

### C12 — Jornada completa e validação de experiência local

**Consome:** C09–C11. **Produz:** E2E discriminante e evidências manuais atuais.
**Arquivos:** criar _frontend/e2e/complemento-fotografico.spec.ts;
alterar _frontend/e2e/fixtures/vistoria-audit.ts para casos comparativos;
fixtures de provider mock nos testes backend correspondentes, sem foto pessoal.

- [x] RED: jornada escolhe segundo ponto, envia detalhe único, recarrega, resultado
  comparativo, conserva resposta anterior, responde novo estado e formaliza parcial.
  Outros caminhos: adiar, cancelar, outra região, retry/falha dispensada, dois cliques,
  duas abas e formalizado409. Não usar mesma imagem placeholder para alegar par real.
  ~~~typescript
  await expect(page.getByText("Resposta anterior")).toBeVisible();
  await expect(page.getByText("Pontos a esclarecer")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fotografar detalhe deste ponto" })).toBeEnabled();
  ~~~
- [x] RED: E2E_BASE_URL=http://127.0.0.1:8180 npm run test:e2e -- e2e/complemento-fotografico.spec.ts
  com stack mock compatível e capacidade explicitamente ativada. Conferir porta
  antes; não substituir/desligar stack de outro executor.
- [x] GREEN: corrigir implementação, não relaxar evidência; rodar ambos projetos
  chromium/mobile-chromium. Casos de contrato podem usar fixtures interceptadas;
  ao menos uma jornada integra upload/worker/mock/backend sem interceptar o resultado.
- [x] Validar manualmente local: 390×844 e 1280×720, teclado/zoom/retorno, foto
  carregando/erro, várias ocorrências na mesma parede, não conseguir esclarecer.
  Registrar screenshot/contexto e tempo percebido; sem IA paga/câmera física
  inferida a partir de autorização passada.
- [x] Stage próprio e commit: test: cobrir jornada de complemento fotografico.

> Nota de execução C12 (stack deste worktree, `vistoria-e2e-53253ff2448c`, porta 8181, sub-rede 172.31.2.0/24; a stack
> `...12b90d200cfc` na 8180 é de outro executor e não foi tocada). `docker-compose.e2e.yml` agora liga
> `APP_CAPTURA_COMPLEMENTO_ENABLED` e `APP_IA_MOCK_COMPARACAO` **somente na stack de teste** (produção segue desligada).
> `e2e/complemento-fotografico.spec.ts`: 7 casos × chromium/mobile-chromium = 14/14 (jornada integrada sem interceptar
> o resultado: upload → worker → mock → backend; adiar, cancelar, dois envios seguidos, duas abas, formalizado,
> outra região e falha dispensada por contrato interceptado). Regressão encontrada e corrigida: specs com sessão
> simulada (`captura-downloads`, `v1-authenticated-layout`, `verificacao-visibilidade`) passaram a chamar
> `/capacidades` e `/complementos` no backend real com token falso (401 expirava a sessão simulada) — agora usam
> `fixtures/sem-complemento.ts`. Validação visual 390×844 e 1280×720 (capturas atuais, mock local, sem câmera física):
> encontrou e corrigiu (1) marcação da área no sheet ancorada no container em vez da imagem, (2) botão "Voltar à
> conferência" sobreposto à conversa, (3) tipografia de "Resultado do detalhe". **Não feito**: zoom 200%, leitor de
> tela real, câmera física, tempo percebido em rede móvel real. O limitador de taxa de recuperação de senha pode
> reprovar `password-recovery` se a suíte rodar repetidas vezes na mesma stack (reiniciar o backend zera).

### C13 — Gates, handoff e critérios para habilitar

**Consome:** C01–C12. **Produz:** validation.md, handoff.md, STATE atualizado
com resultado real e pendências; nenhum deploy.

**Arquivos:** esta feature/validation.md e handoff.md; .specs/STATE.md.
- [x] Não é tarefa de comportamento, portanto não possui RED artificial.
  Revalidar AC01–AC25 contra evidências/arquivos/tests, não somente diff.
- [x] Rodar env -u JWT_SECRET bash scripts/check-quality.sh na raiz.
  Não suprimir JWT_SECRET apenas em comando direcionado e esquecê-lo no gate.
- [x] Rodar env -u JWT_SECRET ./mvnw -Poracle-it verify em _backend para suite
  Oracle local; bash scripts/check-browser.sh para gate browser canônico, respeitando
  portas/stacks existentes. Registre limitações de host/containers/build separadas;
  gate incompleto continua incompleto, sem mascarar timeout ou falhas.
- [x] Conferir diff/status, migrations novas, ausência de secrets/wallets/handoffs
  alheios. Atualizar graphify AST se houver divergência, conforme skill, sem LLM/API.
- [x] Criar matriz de homologação real pendente: pares de ângulos diferentes,
  mesmo elemento com defeitos distintos, detalhe de outra região, iluminação ruim,
  sem defeito e inconclusivo; anotação humana independente; medir vínculo correto,
  falsa confirmação, falso descarte, abstenção, latência e custo por comparação.
  Mock não mede esses índices. Definir limites de aprovação com o usuário antes de
  rodar/usar provider pago; sem resultado real não afirmar ganho de precisão.
- [x] Registrar sequência de rollout com flag desligada; pedir autorização específica
  para provider real/publicação/ativação quando pertinente. Preservar revisão
  operacional/jurídica pendente; não chamar a política de aprovada.
- [x] Commit local documental proposto somente após gates:
  docs: registrar validacao e handoff do complemento fotografico.

