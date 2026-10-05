# Análise incremental por imagem (em vez de em lote no fim)

Status: **em desenvolvimento**, branch `feature/analise-incremental-por-ambiente`.
Decisão tomada em 2026-10-05, depois do pitch já estar próximo. Critério de
aceite no final deste documento decide se isso vai pro `main` a tempo do
pitch ou se o pitch usa a versão atual (lote no fim) enquanto o trabalho
continua.

## Problema observado

Testando no celular com só **2 fotos**, a tela "Montando seu checklist"
(`GerandoScreen.tsx`) já demorava visivelmente. Dois problemas juntos:

1. **A análise da IA é feita em lote, no fim.** `submeterVistoria` só
   dispara a análise depois que o usuário termina de fotografar *todos* os
   ambientes (ou aperta "Gerar checklist com o que já tenho"). Nesse
   momento, `VistoriaAnalysisProcessor.process()` pega *todas* as imagens
   da vistoria de uma vez e `OciGenAiIntegrationService.analisar()` chama o
   Gemini **uma vez por imagem, em sequência** (loop `for`, não paralelo) —
   ver `OciGenAiIntegrationService.java`, método `analisar()`. Com N fotos,
   o tempo de espera é a soma de N chamadas sequenciais ao Gemini, não o
   tempo de uma chamada só.
2. **Zero visibilidade real.** `GerandoScreen.tsx` mostra 4 frases fixas
   (`STEPS`) que trocam sozinhas a cada 2.2s, **sem relação nenhuma** com o
   que está realmente acontecendo no backend. A pessoa não sabe se travou,
   quantas fotos faltam, ou se está processando a foto 1 ou a foto 9.

## Decisão

Em vez de só paralelizar as chamadas do lote final (opção mais simples,
discutida e descartada por enquanto), vamos pro caminho mais trabalhoso
mas mais correto: **analisar cada imagem assim que ela é enviada**,
aproveitando o tempo que a pessoa já gasta andando pela casa fotografando
os outros ambientes. Quando ela finalmente aperta "Gerar checklist", a
maior parte (ou tudo) já está pronto — a espera final tende a ficar perto
de zero, e o que ainda estiver processando aparece visivelmente, por
imagem, em vez de um teatro de 4 frases genéricas.

### Refinamento em relação à ideia original

A ideia original era disparar a análise "quando o usuário conclui aquele
cômodo". Decidi disparar por **imagem enviada**, não por ambiente
concluído:

- A IA já analisa por imagem, não por ambiente (uma chamada ao Gemini por
  foto) — granularidade de imagem é a que já existe, não precisa inventar
  um conceito novo de "ambiente completo" no backend.
- A maioria dos ambientes tem só 1 foto obrigatória (visão geral) — pro
  caso comum, "enviar a foto" e "concluir o ambiente" já são a mesma
  coisa.
- Menos lógica nova: dispara no upload (`VistoriaService.uploadImagem`),
  que já é o ponto onde cada imagem passa a existir.

## Como funciona hoje (referência)

- `VistoriaService.uploadImagem` (`VistoriaService.java:141`) só guarda o
  arquivo e cria a `ImagemVistoria` — nenhuma análise é disparada aqui.
- `VistoriaService.submeterVistoria` (`VistoriaService.java:210`) é o
  único lugar que muda o status pra `AGUARDANDO_IA` e publica
  `VistoriaSubmetidaEvent`.
- `VistoriaAnalysisListener.onSubmitted` (`@Async("analysisExecutor")`)
  escuta esse evento e chama `VistoriaAnalysisProcessor.process(vistoriaId)`
  numa thread separada (pool `analysisExecutor`: 2-4 threads, ver
  `AsyncConfig.java`).
- `VistoriaAnalysisProcessor.process()` junta **todas** as imagens da
  vistoria numa `SolicitacaoAnaliseIa` e chama
  `iaIntegrationService.analisar(solicitacao)` **uma vez**, que por dentro
  faz um `for` sequencial chamando o Gemini uma vez por imagem
  (`OciGenAiIntegrationService.analisar()`), monta o JSON final inteiro
  (`AnaliseVistoriaDocumentFactory.criar()`) e só então persiste
  `Vistoria.preLaudoIa` (um único blob de texto pra vistoria inteira) via
  `Vistoria.registrarAnalise()`, mudando o status pra `REVISAO_PENDENTE`.
- Não existe hoje nenhum conceito de "status de análise por imagem" — só
  o status da vistoria inteira (`VistoriaStatus`).

## Arquitetura proposta

### 1. Novo estado por imagem

Adicionar em `ImagemVistoria`:

- `statusAnalise` (enum novo `StatusAnaliseImagem`: `PENDENTE`,
  `PROCESSANDO`, `CONCLUIDA`, `FALHOU`), default `PENDENTE` na criação.
- `analiseJson` (`TEXT`, nullable) — guarda o resultado dessa imagem
  sozinha, no mesmo formato que `ObservacaoImagem` já produz hoje (reaproveitar
  a serialização que `AnaliseVistoriaDocumentFactory` já sabe fazer, só que
  por imagem em vez de pra vistoria inteira).

Precisa de migration Flyway nova (`tb_imagem_vistoria` ganha as duas
colunas).

### 2. Disparo no upload

`VistoriaService.uploadImagem` publica um novo evento (`ImagemEnviadaEvent`,
mesmo padrão de `VistoriaSubmetidaEvent`) depois de salvar a imagem. Um
listener assíncrono (mesmo pool `analysisExecutor` — ele já limita a
concorrência a 2-4 chamadas simultâneas ao Gemini, o que já throttla
naturalmente mesmo se várias fotos forem enviadas rápido):

1. Marca a imagem como `PROCESSANDO`.
2. Chama o Gemini só pra essa imagem (reaproveita o método que já existe
   em `OciGenAiIntegrationService`, só que por imagem avulsa em vez de
   dentro do loop do `analisar()` — provavelmente vale extrair um método
   `analisarImagem(EvidenciaAnaliseIa)` que tanto o fluxo novo quanto um
   eventual fallback em lote podem chamar).
3. Salva `analiseJson` + `statusAnalise = CONCLUIDA`, ou `FALHOU` se der
   erro (categoriza a falha do mesmo jeito que já existe).

**Risco técnico a testar com cuidado**: atualizar `ImagemVistoria` a
partir de uma job assíncrona não pode disputar o `@Version` otimista da
`Vistoria` inteira com o que o usuário estiver fazendo ao mesmo tempo (ex:
enviando a próxima foto). Atualizar a imagem via um repositório dela
mesma (não resalvando o agregado `Vistoria` inteiro) evita
`StaleInspectionException` falso-positivo nesse cenário.

### 3. Montagem final em `submeterVistoria`

Em vez de sempre dar `iniciarAnalise()` + disparar tudo de novo:

- Pra cada imagem da vistoria: se já `CONCLUIDA`, reaproveita
  `analiseJson`; se `PROCESSANDO`, só espera (nenhuma chamada nova); se
  `PENDENTE` ou `FALHOU`, dispara agora (fallback de segurança, ex:
  servidor reiniciou no meio do caminho).
- Vistoria entra em `AGUARDANDO_IA` só enquanto sobrar alguma imagem não
  `CONCLUIDA`. Quando a última termina, monta o `preLaudoIa` final a
  partir dos `analiseJson` já salvos (reaproveitando
  `AnaliseVistoriaDocumentFactory.criar()` tal como já existe) e vai pra
  `REVISAO_PENDENTE`.
- Caso comum esperado: na hora de "Gerar checklist", a maioria (ou tudo)
  já está `CONCLUIDA` — a tela de espera deve aparecer por muito menos
  tempo que hoje, às vezes quase instantânea.

### 4. Visibilidade real

- `GET /vistorias/{id}`: cada imagem no JSON ganha `statusAnalise`.
- `AmbientesScreen.tsx`: em vez de só ✓/○, calcular um status agregado por
  ambiente (o "pior" status entre as fotos dele) e mostrar 4 estados:
  ○ não fotografado · 🟡 (girando) processando · ✓ verde analisado ·
  ⚠ falhou (permite tentar de novo). Vale manter um polling leve nessa
  tela também (mesmo padrão de 2.5s do `GerandoScreen`), pra quem ainda
  está fotografando ver os ambientes anteriores virando ✓ sozinhos.
- `GerandoScreen.tsx`: trocar os 4 `STEPS` fixos por uma lista real dos
  ambientes/imagens pendentes, com o status de cada um vindo do polling —
  a pessoa vê exatamente o que falta, não um teatro genérico.

### 5. Reabrir vistoria (`reabrirParaNovasFotos`)

Mantém o comportamento atual de "zera tudo": ao reabrir, resetar também
`statusAnalise = PENDENTE` e `analiseJson = null` em todas as imagens já
existentes (a mesma razão de sempre — reanálise completa gera índices de
achados novos, que não podem conviver com os antigos). Fotos novas
tiradas depois da reabertura já entram no fluxo incremental normalmente.

## Fora de escopo (V1 desta mudança)

- PDF e verificação guiada não mudam — continuam lendo o `preLaudoIa`
  final, montado do mesmo jeito de sempre.
- Não inclui cancelar/pausar uma análise em andamento.
- Não resolve o caso de o usuário fechar o app no meio e nunca voltar
  (job assíncrono roda e salva mesmo assim; só não há tela acompanhando).

## Plano de execução e critério de decisão

1. Branch `feature/analise-incremental-por-ambiente`, partindo do `main`
   atual (commit `a3eb400` em 2026-10-05).
2. Implementar backend (migration, evento, listener, mudança em
   `submeterVistoria`, DTO) + frontend (status por imagem nos dois
   telas).
3. Testar local com IA mockada (fluxo completo: upload dispara
   processamento, status muda sozinho, submeter com tudo já pronto é
   quase instantâneo).
4. Rodar a suíte de testes inteira (backend + frontend).
5. Deploy **dessa branch** na VM pra teste real: o playbook já aceita
   `-e "app_git_branch=feature/analise-incremental-por-ambiente"` (variável
   `app_git_branch`, default `main`, em
   `_infra/ansible/roles/app/defaults/main.yml:13`) — não precisa mudar
   nada no Ansible.
6. Testar no celular contra a IA real: confirmar que (a) a espera final
   cai de verdade com 2+ fotos, (b) a visibilidade por imagem/ambiente
   aparece certo, (c) nenhuma regressão nos fluxos existentes (parcial,
   reabrir, falha de IA, PDF, verificação guiada).
7. **Se funcionar e resolver o problema**: abrir PR pra `main`, mergear, e
   fazer deploy do `main` (agora com essa mudança já dentro) — volta a
   usar `app_git_branch=main` (ou omite a flag, que já é o default).
8. **Se não estiver pronto/estável a tempo do pitch**: redeploy do `main`
   como está hoje (`-e "app_git_branch=main"`, ou simplesmente rodar o
   playbook sem a flag de branch) pra garantir que o pitch usa a versão
   já validada, e o trabalho da branch continua depois, sem pressa.
