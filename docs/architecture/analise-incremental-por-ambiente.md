# Análise incremental por imagem — como funciona

Movido de `spec/joao/` pra cá em 2026-10-06: implementado e validado de
ponta a ponta na VM, contra o Gemini real (não só mock). **Ainda não
mergeado em `main`** — segue na branch
`feature/analise-incremental-por-ambiente` (commit mais recente:
`2ace840`). Critério de decisão original (abrir PR se funcionar, manter
`main` pro pitch se não desse tempo): funcionou, falta só decidir o
momento do merge.

## Problema que motivou

Testando no celular com só 2 fotos, a tela "Montando seu checklist"
já demorava visivelmente. Dois problemas juntos:

1. A análise da IA era feita em lote, só no envio final — `N` chamadas
   sequenciais ao Gemini, não paralelas, então o tempo de espera era a
   soma de todas.
2. Zero visibilidade real — a tela mostrava 4 frases fixas trocando
   sozinhas, sem relação com o que estava realmente acontecendo.

## Decisão

Analisar cada imagem assim que ela é enviada (durante a captura), em vez
de só no envio final — aproveitando o tempo que a pessoa gasta
fotografando os outros ambientes. Quando aperta "Gerar checklist", a
maior parte (ou tudo) já está pronto.

Disparo por **imagem enviada**, não por "ambiente concluído": a IA já
analisa por imagem (uma chamada por foto), e a maioria dos ambientes tem
só 1 foto obrigatória — pro caso comum, as duas coisas já são a mesma.

## Como funciona (as-built)

### 1. Status por imagem

`ImagemVistoria` ganhou `statusAnalise` (enum `StatusAnaliseImagem`:
`PENDENTE`/`PROCESSANDO`/`CONCLUIDA`/`FALHOU`, default `PENDENTE`) e
`analiseJson` (`TEXT`, nullable — guarda o resultado dessa imagem sozinha,
serializado como `AnaliseVistoriaDocumentFactory.ObservacaoImagem`, o
mesmo formato que a montagem final já usava internamente). Migration
`V11__add_analise_por_imagem.sql`.

### 2. `ImagemAnaliseService` — o núcleo da feature

Novo serviço central (`vistoria/application/analysis/ImagemAnaliseService.java`),
usado tanto pelo gatilho do upload quanto pela montagem final:

- `processar(imagemId)`: ponto de entrada assíncrono. Marca a imagem
  `PROCESSANDO` (transação curta, CAS: só avança se ainda estiver
  `PENDENTE`/`FALHOU` — evita chamar a IA duas vezes se outra thread já
  estiver processando), chama `IaIntegrationService.analisarImagem(vistoriaId, evidencia)`
  **fora** da transação, e persiste `CONCLUIDA`+`analiseJson` ou `FALHOU`.
  Atualiza `ImagemVistoria` direto pelo seu próprio repositório — nunca
  resalva o agregado `Vistoria` inteiro, pra não disputar o `@Version`
  otimista da vistoria com o que o usuário estiver fazendo ao mesmo tempo
  (ex: enviando a próxima foto).
- `obterResultado(imagemId)`: usado na montagem final. Se já `CONCLUIDA`,
  reaproveita o `analiseJson` sem chamar a IA de novo. Se `PROCESSANDO`,
  **espera** (poll a cada 1s, até 90 tentativas = 90s — ver "Bug: tempo de
  espera" abaixo) em vez de chamar de novo. Se `PENDENTE`/`FALHOU`,
  processa agora mesmo, sincronamente (rede de segurança).

`IaIntegrationService` ganhou `analisarImagem(Long vistoriaId, EvidenciaAnaliseIa evidencia)`
— uma chamada, um resultado por imagem — implementado em
`OciGenAiIntegrationService` (chamada real ao Gemini) e
`MockIaIntegrationService` (determinístico, por `imagemId % 4`). O método
`analisar(SolicitacaoAnaliseIa)` (lote) continua existindo nas duas
implementações (ainda testado), mas não é mais chamado por nenhum fluxo
de produção — só `analisarImagem` é usado agora.

### 3. Disparo no upload

`VistoriaService.uploadImagem` publica `ImagemEnviadaEvent(imagemId)`
depois de salvar a imagem; `ImagemAnalysisListener`
(`@Async("analysisExecutor") @TransactionalEventListener(AFTER_COMMIT)`)
chama `ImagemAnaliseService.processar(imagemId)`.

**Bug real achado aqui**: `uploadImagem` usa
`vistoriaRepository.saveAndFlush(vistoria)` numa vistoria que **já
existe** (id não nulo) — o Spring Data JPA, pra uma entidade com id não
nulo e sem implementar `Persistable`, chama `entityManager.merge()`, não
`persist()`. `merge()` devolve um **grafo gerenciado separado** do objeto
original — o `id` gerado da imagem nova aparece no objeto retornado por
`saveAndFlush`, nunca no objeto `ImagemVistoria` que o código construiu
localmente. O evento estava sendo publicado com `imagemId = null`
(silenciosamente ignorado — a async listener descartava e logava erro).
Corrigido buscando a imagem recém-criada dentro do grafo *retornado* (por
`storagePath`, que é único) antes de publicar o evento. **Só foi pego
testando local contra o H2 de verdade** — os testes unitários mockam o
repositório (`saveAndFlush` simplesmente devolve o mesmo objeto recebido),
mascarando esse comportamento real do JPA.

### 4. Montagem final (`VistoriaAnalysisProcessor`)

Continua disparado por `VistoriaSubmetidaEvent` como antes, mas em vez de
chamar `iaIntegrationService.analisar(solicitacao)` (lote), monta a lista
de `ObservacaoImagem` chamando `imagemAnaliseService.obterResultado(imagemId)`
**pra cada evidência**, depois chama `AnaliseVistoriaDocumentFactory.criar()`
diretamente (antes só o `OciGenAiIntegrationService` fazia isso). Se tudo
já estava `CONCLUIDA`, a montagem é quase instantânea — não há nenhuma
chamada nova à IA.

### 5. Bug real: tempo de espera curto demais

Primeira versão: `obterResultado` esperava no máximo 20s (40 tentativas
de 500ms) por uma imagem `PROCESSANDO`. Testando contra o Gemini real
(não mock), uma chamada isolada variou de **7 a quase 30 segundos**
(valores reais observados em produção: 7.5s, 16.8s, 17.2s, 27.9s, 29.8s).
Com 20s de teto, submeter o checklist enquanto uma foto ainda estava
sendo analisada podia fazer a **vistoria inteira falhar** por impaciência
— confirmado em log: a espera estourou **1.2 segundos antes** da chamada
em andamento terminar. Corrigido subindo o teto pra 90s (90 tentativas de
1s) — a tela já mostra progresso real durante essa espera, então um teto
maior só significa dar tempo de verdade em vez de desistir cedo demais.

### 6. Bug real: Gemini escreve enum com acento

`OciGenAiIntegrationService` desserializava `severity`/`confidence`
direto pro enum Java (`GravidadeAchado`/`ConfiancaAchado`). O Gemini às
vezes escreve "MÉDIA"/"CRÍTICA" com acento (português natural), mesmo o
prompt pedindo o token exato sem acento — isso quebrava a desserialização
inteira da imagem (`IA_INVALID_RESPONSE`), mesmo a resposta sendo
semanticamente válida. Corrigido: os campos agora chegam como `String`
(não enum) no record interno `ModelFinding`, normalizados (remove
diacríticos via `java.text.Normalizer`, maiúsculas) antes do
`Enum.valueOf` em `converterAchado()`. Achado ao vivo, numa foto real —
não reproduzível com o mock.

### 7. Pool de threads

`AsyncConfig.analysisExecutor`: `corePoolSize` 2→4, `maxPoolSize` 4→6. O
mesmo pool agora atende dois tipos de job (análise por imagem disparada
no upload + montagem final), e com poucas threads um envio rápido de
várias fotos podia deixar o job de montagem final esperando na fila sem
necessidade — visto ao vivo como ambientes já enviados ficando
"analisando" por mais tempo que o esperado.

### 8. Reabrir vistoria

`Vistoria.reabrirParaNovasFotos()` agora também chama
`ImagemVistoria.resetarAnalise()` em todas as imagens existentes
(`statusAnalise = PENDENTE`, `analiseJson = null`) — mesma lógica de
sempre (reanálise completa gera índices de achados novos).

### 9. Conta demo

Ver bug e correção em `modo-demo.md` — as fotos semente da conta demo
precisaram ser marcadas `CONCLUIDA` manualmente no seeder, porque são
inseridas direto no banco (sem passar por `uploadImagem`, então nenhum
evento de análise era publicado pra elas).

### 10. Frontend — visibilidade real

- `AmbientesScreen.tsx`: status por ambiente (pior status entre as fotos
  dele) com 3 estados visuais — `PROCESSANDO` (barra indeterminada
  amarela animada, `.progress-bar--indeterminate`), `FALHOU` (aviso,
  retry automático na montagem final), `CONCLUIDA` (✓ verde). Polling
  leve (4s) enquanto houver imagem `PENDENTE`/`PROCESSANDO`. Pedido
  explícito do usuário depois de ver só um ícone pequeno: queria uma
  barra visível de verdade, pra ter certeza de que terminou antes de
  gerar o checklist.
- `GerandoScreen.tsx`: lista real por ambiente (pronto/analisando/vai
  tentar de novo) em vez das 4 frases fixas antigas. Tempo mínimo de tela
  de 1.6s antes de redirecionar pro checklist — sem isso, quando tudo já
  tinha sido pré-analisado, a transição acontecia rápido demais e parecia
  um bug em vez de "terminou rápido". Título muda entre "Aguardando suas
  fotos" (ainda falta analisar alguma) e "Montando seu checklist" (só
  montando o documento final).

## Testado

- 330 testes de backend (suíte inteira, exceto o teste que depende de
  Docker — `PostgreSqlMigrationIntegrationTest`, falha neste ambiente por
  falta de Docker, não por regressão).
- Ponta a ponta local (IA mockada): upload dispara análise em background,
  status muda sozinho, submissão com tudo já pronto é quase instantânea,
  rede de segurança funciona com fotos ainda pendentes, reabrir reseta o
  status por imagem, revisão/relatório/PDF sem regressão.
- Ponta a ponta na VM, contra o Gemini real: fluxo completo testado pelo
  usuário no celular várias vezes, todos os bugs acima achados e
  corrigidos nesse processo.

## Fora de escopo (ainda)

- Marcação visual no PDF usando os mesmos dados de `areaMarcada` — ver
  `docs/architecture/pdf-marcacao-visual.md` (implementada numa branch
  separada, `fix/pdf-marcacao-visual`, depois que esta branch já tinha
  sido mergeada em `main`).
- Cancelar/pausar uma análise em andamento.
- Usuário fechar o app no meio do processamento (o job assíncrono roda e
  salva mesmo assim; só não há tela acompanhando).
