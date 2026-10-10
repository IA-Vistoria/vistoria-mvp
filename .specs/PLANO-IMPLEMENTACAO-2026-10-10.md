# Plano de implementação · pendências pós-PR #19

Atualizado em 2026-10-10, sobre a `main` em `c8d8c45` (merge do PR #19).
Este plano é para outro agente executar. Leia antes, nesta ordem:

1. `AGENTS.md` (raiz), `_backend/AGENTS.md` e `_frontend/AGENTS.md`.
2. `.specs/MANUAL-CONTINUACAO.md`, sobretudo as seções 4 (regras), 5 (como rodar) e 6 (armadilhas).
3. As seções do relatório citadas em cada tarefa: `.specs/relatorio-melhorias-2026-10-09.md`.

Estado de partida, verificado em 2026-10-10:
- Backend: `mvn verify` com 745 testes, 1 ignorado de propósito.
- Frontend: lint, typecheck e Vitest com 203 testes, tudo verde.
- Migrations: o Flyway lê a pasta comum `db/migration/` junto com a do fornecedor (`db/migration-h2/` localmente, `db/migration-oracle/` em produção). A última é `V15__bind_password_reset_to_auth_version.sql`, na pasta **comum**. A próxima livre é a **V16**. Não use V14 nem V15: já existem, e versão repetida derruba o Flyway.

## 0. Decisões do dono do projeto (já tomadas, não reabrir)

| Tema | Decisão |
|---|---|
| Relatório formalizado (F4-1) | **Não pode mudar.** Depois de formalizado, nada altera o conteúdo do PDF: sem novas respostas, sem reabertura. |
| Reabrir vistoria (F4-2) | Reabrir só **antes** de formalizar. Reabrir **preserva** as análises das fotos antigas e as respostas da pessoa. |
| Login Google | Fica como está: e-mail e senha **ou** Google, sem restringir domínio. |
| IA na Oracle, avaliação com fotos reais, Fase 5 (infra) | **Fora deste plano.** Não chamar a OCI de verdade, não mexer em `_infra/` nem em `deploy.yml`. |

## 1. Regras para executar

- Uma tarefa por vez, na ordem deste plano. Um commit por mudança lógica, em Conventional Commits no imperativo e em português, com no máximo 72 caracteres.
- Para cada tarefa: escreva o teste que falha (RED), implemente, mostre o teste passando (GREEN) e rode o gate.
- Gate antes de cada commit:
  - backend: `cd _backend && unset JWT_SECRET && ./mvnw -B verify` (ou `mvn -B verify`);
  - frontend: `cd _frontend && npm run lint && npx tsc --noEmit && npm test && npm run build`.
- Não enfraqueça nem apague testes. Um teste que codifica o comportamento antigo pode ser **atualizado**, desde que a tarefa abaixo diga isso explicitamente (as decisões da seção 0 já autorizam).
- Erros HTTP seguem RFC 9457 (`ProblemDetail`), no padrão `urn:vistoria:problem:<tipo>` já usado no projeto.
- Migration nova simples (`ALTER TABLE ... ADD`) vai em **um** arquivo na pasta comum `db/migration/`, no estilo da V15, com tipos Oracle (`VARCHAR2`, `NUMBER`, `TIMESTAMP`), que o H2 aceita em `MODE=Oracle`. Use as pastas por fornecedor só quando o SQL precisar ser diferente. Antes de criar, confira o maior número existente nas três pastas.
- Ao terminar cada tarefa, marque `[x]` neste arquivo com uma linha sobre o que foi feito.

---

## Fase A · Pontas soltas do que já foi entregue (pequenas, obrigatórias)

### A1 · Mostrar "Falta fotografar…" na captura

- [x] Concluído: prioridade de instrução com elementos pendentes (`faltaFotografar`), indicação de ambiente completo e cobertura no Vitest.
- **Problema:** o backend já devolve `elementosSugeridos` em cada ambiente (`AmbienteVistoriaResponseDto`) e `elementosVisiveis` em cada análise de foto (`ImagemAnaliseResponseDto`). O frontend já tem `elementosPendentes()` e `textoFaltaFotografar()` em `_frontend/src/features/vistoria/room-checklist.ts`. Mas **nenhuma tela usa essas funções**: a captura só mostra o checklist fixo (`textoChecklist`).
- **Onde:** `_frontend/src/features/vistoria/CapturaScreen.tsx`, por volta das linhas 280–296 (cálculo de `instrucao`).
- **Fazer:**
  1. Calcular os pendentes do ambiente atual:
     ```ts
     const visiveis = imagensDoAmbiente
       .map((img) => analises[img.id])
       .filter((a) => a?.statusAnalise === "CONCLUIDA")
       .flatMap((a) => a!.elementosVisiveis ?? []);
     const faltaFotografar = textoFaltaFotografar(elementosPendentes(ambiente.elementosSugeridos, visiveis));
     ```
     Use a mesma lista de fotos do ambiente que a tela já usa.
  2. Prioridade da mensagem de instrução, da mais forte para a mais fraca:
     1. `refazerFoto.orientacaoNovaCaptura` (foto insuficiente);
     2. `achadoGuia.mensagemGuiada`;
     3. **novo:** `faltaFotografar`, somente na etapa `DETALHE` e quando houver ao menos uma análise concluída no ambiente;
     4. o texto fixo atual, com `textoChecklist`.
  3. Quando não houver pendentes e o ambiente já tiver análise concluída, mostrar "Tudo que eu sugeri já apareceu nas fotos. Pode concluir o ambiente quando quiser."
  4. Nunca bloquear "Concluir ambiente" por causa dos pendentes. É só uma sugestão.
  5. Sem `elementosSugeridos`, por exemplo em uma vistoria antiga, o comportamento fica exatamente como hoje.
- **Testes (Vitest, `CapturaScreen.test.tsx`):**
  - com sugeridos `[PISO, PAREDE, TETO]` e uma análise concluída com visíveis `[PISO]`, a instrução mostra "Falta fotografar: parede e teto." (conferir o formato real de `textoFaltaFotografar`);
  - com todos visíveis, mostra a mensagem do item 3;
  - com foto insuficiente, a orientação de nova captura continua vencendo;
  - sem `elementosSugeridos`, o texto continua o atual.
- **Commit:** `feat(captura): mostre o que ainda falta fotografar no ambiente`

### A2 · Subir a versão do prompt e gravá-la em cada foto (inclui F3-12)

- [x] Concluído: prompt v4 na OCI, componentes de auditoria versaoPrompt e modelo em ObservacaoImagem e ImagemAnaliseService, compatibilidade retroativa e cobertura JUnit.
- **Problema:** depois do PR #19, o formato da resposta da IA mudou (`verificationQuestion`, `answerOptions`, `visibleElements`, bloco `<contexto>`), mas `PROMPT_VERSION` continua `oci-gemini-evidencia-v3`. Além disso, a versão só é gravada na montagem final (`VistoriaAnalysisProcessor`). Se houver um deploy entre o envio da foto e a submissão, a versão registrada fica errada (F3-12 do relatório).
- **Fazer:**
  1. Em `_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/OciGenAiIntegrationService.java`, trocar `PROMPT_VERSION` para `"oci-gemini-evidencia-v4"`. Atualizar o teste que fixa a versão (`OciGenAiIntegrationServiceTest`, por volta da linha 601).
  2. Conferir se `MockIaIntegrationService.versaoPrompt()` precisa de versão própria. Ele não deve fingir ser a OCI: mantenha um valor distinto, como `mock-...`.
  3. **F3-12:** acrescentar dois componentes **opcionais** ao record `AnaliseVistoriaDocumentFactory.ObservacaoImagem`: `versaoPrompt` e `modelo`.
     - Mantenha o construtor antigo, que passa `null`, para continuar lendo análises antigas gravadas sem esses campos (o `@JsonCreator` já existe).
     - Preencha os dois em `ImagemAnaliseService` no momento em que o resultado da foto é gravado (`iaIntegrationService.versaoPrompt()` e `modelo()`).
  4. Não expor esses campos ao cliente final, salvo se já houver um DTO técnico para isso. São dados de auditoria.
- **Testes (JUnit):**
  - a versão do serviço OCI é `oci-gemini-evidencia-v4`;
  - uma foto analisada grava `versaoPrompt` e `modelo` no `analiseJson` da imagem (`AnaliseFotoIntegrationTest`);
  - um `analiseJson` antigo, sem os campos, continua sendo lido (teste de compatibilidade no parser ou na factory).
- **Commits:**
  - `feat(ia): suba a versão do prompt para v4`
  - `feat(analise): grave versão do prompt e modelo em cada foto`

---

## Fase B · Relatório formalizado imutável e reabertura segura (decisões da seção 0)

> Para entender o porquê: hoje o PDF é **gerado de novo a cada download**, a pessoa ainda pode **mudar respostas** depois de formalizar (`VistoriaService.revisarAchado` aceita `RELATORIO_DISPONIVEL`, por volta da linha 318) e pode **reabrir** uma vistoria formalizada (`reabrirParaNovasFotos` aceita `RELATORIO_DISPONIVEL`, por volta da linha 367). Ao reabrir, o código **apaga todas as respostas e as análises de todas as fotos** (`Vistoria.reabrirParaNovasFotos`, por volta da linha 375). Ou seja, um "relatório formalizado" ainda pode mudar ou sumir.

### B1 · Bloquear alterações depois de formalizar

- [ ] **Fazer:**
  1. `VistoriaService.revisarAchado`: aceitar **somente** `REVISAO_PENDENTE`. Em `RELATORIO_DISPONIVEL`, responder **409** com um problema novo, `urn:vistoria:problem:report-finalized`, e o texto "Este relatório já foi formalizado e não pode mais ser alterado."
  2. `VistoriaService.reabrirParaNovasFotos` e `Vistoria.reabrirParaNovasFotos`: aceitar **somente** `REVISAO_PENDENTE` e `FALHA_IA`. Em `RELATORIO_DISPONIVEL`, o mesmo 409 `report-finalized`.
  3. Frontend, `ChecklistScreen.tsx` (por volta das linhas 181–200): não mostrar o cartão "Fotografar ambientes pendentes" quando `vistoria.status === "RELATORIO_DISPONIVEL"`. No lugar, um aviso informativo: "Este relatório já foi formalizado. Para fotografar os ambientes que faltaram, crie uma nova vistoria."
  4. Frontend, verificação: se a API devolver `report-finalized`, mostrar a mensagem do backend e o botão "Ver relatório".
- **Testes:**
  - integração: `revisarAchado` em vistoria formalizada → 409 com o `type` acima, e a revisão gravada não muda;
  - integração: `POST /reabrir` em vistoria formalizada → 409 e nada muda (status, análise e respostas);
  - **atualizar** os testes que hoje esperam sucesso nesses dois casos. Procure com `grep -rn "RELATORIO_DISPONIVEL" _backend/src/test | grep -i "reabr\|revis"`. A decisão da seção 0 autoriza essa mudança;
  - Vitest: o checklist formalizado não mostra o botão de reabrir.
- **Commit:** `feat(relatorio): bloqueie alterações após formalizar`

### B2 · Gerar o PDF uma vez, guardar e servir sempre o mesmo arquivo

- [ ] **Fazer:**
  1. **Migration V16** (pasta comum, `V16__guardar_relatorio_formalizado.sql`): na tabela `tb_vistoria`, colunas `relatorio_pdf_path` (`VARCHAR2(255)`, nulo) e `relatorio_pdf_sha256` (`VARCHAR2(64)`, nulo).
  2. **Entidade `Vistoria`:** campos correspondentes, com getters e um método de domínio `registrarRelatorioFormalizado(String path, String sha256)` que só aceita ser chamado uma vez (lança `IllegalStateException` se já houver path).
  3. **`StorageService`:** novo método `String storeBytes(byte[] conteudo, String fileName)`.
     - Em `LocalStorageService`, reutilize a proteção contra path traversal de `validateFile`.
     - Em `mediaTypeFor`, aceite `.pdf` → `application/pdf`.
     - **Não use subpasta.** O `LocalStorageService` resolve `load` e `delete` só pelo nome do arquivo, na raiz da pasta de uploads (`resolveStoredPath` usa `getFileName()`), e o `store` não cria diretórios. Grave na mesma pasta das fotos, com prefixo próprio: `relatorio-vistoria-{id}-{sha8}.pdf`. O path devolvido segue o padrão das fotos (`uploads/<nome>`).
  4. **`VistoriaService.concluirRelatorio`:** depois de `disponibilizarRelatorio(...)`:
     - gerar o PDF com `relatorioPdfService.gerar(vistoria)`;
     - calcular o SHA-256;
     - guardar com `storeBytes`;
     - chamar `registrarRelatorioFormalizado`.
     - Registrar a mesma compensação do upload: se a transação não confirmar, apagar o arquivo (veja `compensarArquivoSeTransacaoNaoConcluir`).
     - A chamada repetida (vistoria já formalizada) continua idempotente e **não** gera outro PDF.
  5. **`VistoriaService.gerarRelatorioPdf`** (download):
     - se `relatorioPdfPath` existir, carregar o arquivo guardado e devolvê-lo, sem gerar de novo;
     - **vistorias formalizadas antes desta mudança** (path nulo): gerar uma vez, guardar e gravar path e hash. Isso exige transação de escrita e controle de concorrência otimista (`salvarComControleConcorrencia`); em conflito, recarregar e servir o arquivo que o outro pedido gravou.
  6. **Código de verificação:**
     - expor `relatorioCodigoVerificacao` no `VistoriaResponseDto`, com os 12 primeiros caracteres do SHA-256 em maiúsculas, ou `null`;
     - mostrar em `RelatorioScreen.tsx`, abaixo do botão de download: "Código de verificação: XXXXXXXXXXXX";
     - devolver o hash completo no cabeçalho `X-Relatorio-Sha256` do download.
     - **Não** tente imprimir o hash dentro do próprio PDF: o hash mudaria o arquivo.
- **Testes (integração):**
  - dois downloads seguidos devolvem **bytes idênticos**;
  - mudar o `preLaudoIa` no banco depois de formalizar (simulação de deriva) não muda o PDF baixado;
  - `concluirRelatorio` repetido não cria um segundo arquivo;
  - vistoria formalizada antiga (path nulo): o primeiro download gera e grava, o segundo serve o mesmo arquivo;
  - falha simulada no commit apaga o arquivo gravado (mock do storage verificando `delete`);
  - o SHA-256 do corpo baixado é igual ao cabeçalho `X-Relatorio-Sha256`.
- **Commits:**
  - `feat(relatorio): guarde o PDF formalizado e sirva sempre o mesmo arquivo`
  - `feat(relatorio): mostre o código de verificação do relatório`

### B3 · Reabrir sem perder análises e respostas (F4-2)

- [ ] **O que significa:** reabrir é o botão "Fotografar ambientes pendentes" do checklist, usado quando a pessoa enviou a vistoria sem fotografar algum ambiente. Hoje, ao reabrir, o sistema apaga a análise de **todas** as fotos e **todas** as respostas. Quando ela reenvia, a IA reanalisa tudo: paga de novo, pode mudar achados já confirmados e obriga a pessoa a responder tudo outra vez. O certo é analisar **só as fotos novas** e manter o resto.
- **Por que é seguro:** a análise de cada foto é independente e fica guardada na própria imagem (`ImagemVistoria.analiseJson`). Na submissão, `ImagemAnaliseService.obterResultado` só chama a IA para fotos `PENDENTE` ou `FALHOU`; fotos `CONCLUIDA` são reaproveitadas. O índice de cada achado é a posição dentro da análise da foto, então o par (`imagemId`, `indiceAchado`) das respostas continua válido.
- **Fazer:**
  1. `Vistoria.reabrirParaNovasFotos` (por volta da linha 375):
     - remover `imagens.forEach(ImagemVistoria::resetarAnalise)` e `revisaoUsuario = null`;
     - manter `preLaudoIa = null`, porque a montagem final é refeita, e `dataConclusao = null`;
     - atualizar o Javadoc, que hoje justifica o descarte.
  2. Fotos `FALHOU` continuam como estão: a submissão já tenta de novo (`tentarProcessarAgora`).
  3. `VistoriaService.removerImagem` (por volta da linha 216): ao remover uma foto, apagar do `revisaoUsuario` as respostas daquela `imagemId`. Use um método novo em `RevisaoAchadoStore`, por exemplo `removerDaImagem(raw, imagemId)`, para não deixar resposta órfã.
  4. Na montagem final, ignorar respostas cujo par não exista mais. Confira se `PreLaudoParser`, `existeApontamentoSemManifestacao` e o PDF já toleram isso; se não, filtrar.
  5. Frontend, `ChecklistScreen.tsx`: trocar o texto "isso reabre a vistoria e refaz a análise com as fotos novas" por "isso reabre a vistoria. Só as fotos novas serão analisadas e suas respostas continuam salvas."
  6. A verificação já pula os achados respondidos (filtro `respondidos` em `VerificacaoScreen.tsx`), então a pessoa só responde os achados das fotos novas.
- **Testes:**
  - **atualizar** `ReaberturaVistoriaIntegrationTest`, autorizado pela decisão da seção 0: depois de reabrir, as fotos antigas continuam `CONCLUIDA` com o mesmo `analiseJson`, e as respostas continuam lá;
  - reabrir → enviar uma foto nova → submeter: a IA simulada é chamada **só** para a foto nova (contar chamadas no mock);
  - depois da nova análise, as respostas antigas continuam ligadas aos mesmos achados, e `concluirRelatorio` só exige resposta para os achados novos;
  - remover uma foto em rascunho apaga as respostas dela.
- **Commit:** `feat(vistoria): preserve análises e respostas ao reabrir`

---

## Fase C · Pendências de código que ficaram do relatório

### C1 · Limite de 3 reanálises por foto (resto do F1-6)

- [ ] **Fazer:**
  - Migration **V17** (pasta comum, `V17__limitar_reanalise_por_foto.sql`): coluna `tentativas_reanalise` (`NUMBER(3)`, padrão 0, não nula) na tabela `tb_imagem_vistoria`.
  - `ImagemVistoria`: método `registrarReanalise()` que incrementa a contagem e lança exceção a partir da 4ª.
  - `VistoriaService.reanalisarImagem`: chamar esse método. No limite, 409 com `urn:vistoria:problem:analysis-retry-limit` e o texto "Esta foto já foi analisada de novo 3 vezes. Remova e tire outra."
  - Front (`CapturaScreen.tsx`): com esse erro, esconder "Tentar analisar de novo" e destacar "Remover foto".
- **Testes:** a 3ª tentativa devolve 202, a 4ª devolve 409; Vitest para o botão escondido.
- **Commit:** `feat(captura): limite a reanálise a três tentativas por foto`

### C2 · "Substituir foto" para foto insuficiente (resto do F1-7)

- [ ] **Fazer:** na `CapturaScreen`, para foto com `qualidade === "INSUFICIENTE"`, um botão "Substituir" que:
  1. confirma;
  2. chama `removerImagem`;
  3. abre o input da câmera já existente, mantendo a mesma categoria (`VISAO_GERAL` ou `DETALHE`) da foto removida.
  - Sem endpoint novo: é a composição de remover + enviar.
- **Testes (Vitest):** clicar em "Substituir" chama `removerImagem` e depois aciona o input com a categoria certa; se a remoção falhar, não abre a câmera e mostra o erro.
- **Commit:** `feat(captura): ofereça substituir foto insuficiente`

### C3 · E2E do tamanho da foto enviada (resto do F2-1)

- [ ] **Fazer:** em `_frontend/e2e/captura-downloads.spec.ts` (API simulada), enviar uma imagem grande (por exemplo, um PNG de 4000×3000 gerado no teste) e, na rota simulada de `POST /imagens`, ler o corpo da requisição. Conferir que:
  - a foto chegou como JPEG;
  - o lado maior tem no máximo 2048 px (ler o cabeçalho da imagem);
  - o corpo é menor que o arquivo original.
- **Commit:** `test(e2e): confira que a foto é reduzida antes do envio`

---

## Fase D · Melhorias recomendadas (opcionais, por ordem de valor)

Nenhuma exige Oracle nem infraestrutura. Faça na ordem; pare onde o dono decidir.

### D1 · Download do PDF no iPhone + botão "Compartilhar" (F7-2) · **recomendado**

- [ ] **Problema real:** `RelatorioScreen.tsx` (por volta das linhas 66–72) chama `URL.revokeObjectURL(url)` logo depois de `link.click()`. No Safari do iOS, isso costuma cancelar o download. O público do app usa celular.
- **Fazer:**
  - revogar a URL com atraso (`setTimeout(..., 60_000)`) e também ao desmontar a tela;
  - botão "Compartilhar" quando `navigator.canShare?.({ files: [file] })` for verdadeiro, usando `navigator.share({ files: [new File([blob], "vistoria-ID.pdf", { type: "application/pdf" })], title: "Relatório da vistoria" })`. Sem suporte, o botão não aparece. O cancelamento pela pessoa (`AbortError`) não é erro.
- **Testes:** Vitest com `navigator.share`/`canShare` simulados; a URL não é revogada no mesmo tique do clique.
- **Commit:** `feat(relatorio): compartilhe o PDF e corrija download no iOS`

### D2 · Listagem enxuta (F4-4) · **recomendado**

- [ ] **Problema:** `GET /vistorias/minhas` aceita até 2000 itens por página (`VistoriaController.java`, `TAMANHO_MAXIMO_PAGINA`) e devolve a vistoria inteira, com análise e todas as imagens. Isso pesa à medida que a pessoa acumula vistorias.
- **Fazer:**
  - `VistoriaResumoResponseDto` com id, status, endereço, tipo de imóvel, datas, `totalAmbientes`, `ambientesComVisaoGeral`, `totalFotos` e `totalAchados`;
  - limite de 100 itens por página;
  - ajustar a Home (`HomeScreen.tsx`) e os Relatórios (`ReportsScreen.tsx`) para usar as contagens em vez de `imagens`/`ambientes`.
- **Testes:** integração do formato e do limite; Vitest das duas telas com o DTO novo.
- **Commit:** `perf(vistoria): devolva um resumo leve na listagem`

### D3 · Uma consulta para todas as análises do ambiente (F1-10)

- [ ] Endpoint `GET /api/vistorias/{id}/ambientes/{ambienteId}/analises`, que devolve a lista de `ImagemAnaliseResponseDto` com `imagemId`. A captura passa a fazer **um** polling por intervalo, com o mesmo backoff da tela "Gerando", e para quando todas as fotos chegam a estado final.
  - Aceite: o Playwright com API simulada conta uma requisição por intervalo, com 1 ou 6 fotos.
  - Cuidado: `captura-downloads.spec.ts` conta as consultas por foto. Atualize esse teste junto, porque o comportamento esperado muda.
- **Commit:** `perf(captura): consulte as análises do ambiente de uma vez`

### D4 · Envio com progresso, nova tentativa e sem duplicar (F2-4)

- [ ] Útil para a entrega de chaves com sinal fraco.
  - Upload via `XMLHttpRequest` com `upload.onprogress`.
  - Até 2 novas tentativas automáticas em erro de rede ou 5xx.
  - Cabeçalho `Idempotency-Key` (UUID por foto), gravado na imagem: migration nova, coluna `chave_idempotencia` única por vistoria. Chave repetida devolve a imagem existente.
  - Aceite: duas requisições com a mesma chave geram uma única imagem.
- **Commit:** `feat(captura): envie fotos com progresso e sem duplicar`

### D5 · Achado de confiança baixa não reprova sozinho (F3-11) · **precisa de "sim" do dono antes**

- [ ] Hoje `ResultadoAnaliseCalculator.calcularAmbiente` ignora a confiança: um único achado de gravidade ALTA com confiança BAIXA reprova o ambiente e o imóvel.
  - Proposta: reprovar só com confiança MEDIA ou ALTA. Com BAIXA, o achado continua na verificação e no PDF, mas o ambiente fica "Aprovado com ressalvas" e o PDF rotula "Indício — confiança baixa".
  - **Não implemente sem confirmação**: muda o resultado dos relatórios.

---

## 2. Fora deste plano (não fazer agora)

- Qualquer chamada real à OCI, avaliação com fotos reais (F3-6, F3-7, F3-8, F3-13) e calibração de luz e nitidez (F2-2).
- Toda a Fase 5 (TLS até a origem, backup das fotos, cotas de IA, cabeçalhos, deploy com rollback, observabilidade).
- Restringir o login Google por domínio (decisão: não restringir).
- F3-10 (juntar achados repetidos): sem fotos reais para medir, o risco de esconder um defeito é maior que o ganho.
- F7-1 (app instalável e offline), F7-4 (LGPD: termos, exclusão de conta) e F7-7 (planos): são decisões de produto e jurídicas maiores. Registrar como próximos passos, não implementar.

## 3. Checklist final para o agente

- [ ] Fases A, B e C concluídas, cada uma com testes e o gate verde.
- [ ] Fase D até onde o dono autorizar (D5 só com confirmação explícita).
- [ ] `.specs/MANUAL-CONTINUACAO.md` atualizado: itens marcados e números de testes novos.
- [ ] PR aberto com descrição por fase, apontando as migrations V16 e V17 e as mudanças de comportamento (B1 e B3), que alteram testes antigos com autorização.
