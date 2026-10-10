# Guia de implementação · qualidade da IA, relatório e experiência do app

Atualizado em 2026-10-10, sobre a `main` em `c8d8c45`. Este guia é para outro agente executar.
Ele vem **depois** de `.specs/PLANO-IMPLEMENTACAO-2026-10-10.md`. Termine aquele plano primeiro, ou ao menos as fases A e B dele.

Leia antes, nesta ordem:
1. `AGENTS.md` (raiz), `_backend/AGENTS.md` e `_frontend/AGENTS.md`.
2. `.specs/MANUAL-CONTINUACAO.md`, seções 4 (regras), 5 (como rodar) e 6 (armadilhas).
3. `.specs/PLANO-IMPLEMENTACAO-2026-10-10.md`. Este guia cita as tarefas de lá (B1, B2, D1, D2…).

As linhas citadas valem para a `main` em `c8d8c45`. Se o plano anterior já mexeu no arquivo, procure pelo nome do método.

## 0. Decisões do dono do projeto (já tomadas, não reabrir)

| Tema | Decisão |
|---|---|
| Público | O app é do **próprio comprador** que recebe as chaves (decisão AD-006). Nada de "cliente", vistoriador ou várias contas. |
| Sujeira de obra | **Não é apontamento.** Vira uma nota "Limpeza final pendente" por cômodo. Não entra na verificação nem na contagem. |
| Apontamentos repetidos | O mesmo defeito, no mesmo elemento do mesmo cômodo, fotografado várias vezes, vira **um** apontamento com várias fotos. |
| Gravidade baixa | O rótulo é **"Leve"**, nunca "OK na foto". |
| Chat da captura | A IA só pede outra foto quando falta algo de verdade. Fora isso, diz que está registrado e sugere o próximo item. |
| Data da vistoria | Opcional. O lembrete é um arquivo de calendário (`.ics`), sem notificação push. |
| Prazos de garantia | Texto **informativo**, com aviso de que não é orientação jurídica. Alguém com formação jurídica revisa o texto antes de publicar. |
| Enviar à construtora | É o compartilhamento do próprio celular (WhatsApp, e-mail…). O servidor **não** envia e-mail para a construtora. |
| Memorial descritivo | Sai da tela. Volta ao backlog, porque depende da IA ler PDF. |
| Conta | Ver dados, editar nome, trocar senha (contas com senha) e excluir conta. O login com Google continua como está. |
| Fora agora | Chamadas reais à OCI em teste, Fase 5 (infra), notificação push, chat livre com a IA, app offline e planos pagos. |

## 1. Regras para executar

- Mesmas regras do plano anterior (seção 1 de lá):
  - uma tarefa por vez;
  - RED → GREEN → gate;
  - um commit por mudança lógica, em Conventional Commits em português com até 72 caracteres;
  - não enfraquecer testes;
  - erros em RFC 9457.
- **Migrations:** use sempre o **próximo número livre**, conferindo as três pastas (`db/migration/`, `db/migration-h2/`, `db/migration-oracle/`). Se o plano anterior criou V16 e V17, a primeira deste guia é a V18. Migration simples de `ALTER TABLE ... ADD` vai num arquivo só, na pasta comum, no estilo da `V15__bind_password_reset_to_auth_version.sql`.
- **Armazenamento:** o `LocalStorageService` não aceita subpastas. Ele lê e apaga só pelo nome do arquivo. Qualquer arquivo novo fica na raiz da pasta de uploads, com prefixo próprio.
- **IA:** testes nunca chamam a OCI. Mudança no prompt sobe `PROMPT_VERSION` e atualiza o teste que fixa a versão. A qualidade real só é medida pelo roteiro da tarefa Q7, feito pelo dono no app publicado.
- **Contratos:** campos novos em records de resposta entram **no fim**, mantendo um construtor com a assinatura antiga, para não quebrar os testes existentes.
- **Gate do front:** `npm run lint && npx tsc --noEmit && npm test && npm run build`.
- **Gate do back:** `env -u JWT_SECRET ./mvnw -B verify`.
- **Testes de navegador:**
  - as specs com API simulada rodam com `next start` (veja o manual);
  - as specs com backend real (`e2e/relatorio.spec.ts` e outras) rodam em `scripts/check-browser.sh`, que exige Docker, ou no CI.
- Ao terminar cada tarefa, marque `[x]` aqui com uma linha sobre o que foi feito.

---

## Fase Q · Qualidade da conversa e do relatório

**Diagnóstico** (vistoria real "Casa 2", PDF `vistoria-101`): **22 apontamentos para 10 fotos** de um único quarto. Entre eles, o mesmo dano da porta aparece 4 vezes e há 9 itens de poeira. No chat, a IA pede "uma foto mais ampla" na foto de perto e "uma mais de perto" na foto ampla, sem parar.

Causas no código (não é a VM):
- O prompt manda **sempre** sugerir outra foto (`OciGenAiIntegrationService.java`, por volta da linha 341).
- O prompt manda registrar sujeira como achado (linhas 318–321).
- Cada foto vira uma lista própria de apontamentos, e nada junta os repetidos.
- A "memória" do cômodo pega as **5 primeiras** observações, não as mais recentes (`ImagemAnaliseService.java`, linhas 224–231).
- O rótulo da gravidade baixa é "OK na foto" (`RelatorioPdfService.java`, linha 580, e `_frontend/src/features/vistoria/severity.ts`).

Material de apoio, em `.specs/fixtures/`:
- `achados-vistoria-101.json`: os 22 apontamentos reais (área, descrição, gravidade, confiança) e o **resultado esperado** da consolidação, que são 8 apontamentos mais limpeza em 2 elementos.
- `regra-consolidacao-referencia.py`: a regra em Python, que gerou o resultado esperado. A versão Java deve dar o mesmo resultado. Rode com `python3 -I .specs/fixtures/regra-consolidacao-referencia.py .specs/fixtures/achados-vistoria-101.json`.

### Q1 · Levar as perguntas e opções da IA até a verificação (defeito do F1-8)

- [ ] **Problema:** `verificationQuestion` e `answerOptions` são gravados na análise de cada foto (`AnaliseVistoriaDocumentFactory.ObservacaoAchado`, campos `perguntaVerificacao` e `opcoesResposta`), mas se perdem na montagem final:
  - a conversão para `AnaliseVistoria.AchadoIa` (factory, por volta das linhas 70–88) não os copia;
  - `findingNode` (por volta da linha 158) não os grava;
  - `PreLaudoParser.parseFinding` (por volta da linha 229) não os lê.

  A `VerificacaoScreen` lê `vistoria.analiseIa`, então **sempre** cai nas opções padrão.
- **Fazer:**
  1. `AnaliseVistoria.AchadoIa`: acrescentar no fim `String perguntaVerificacao` e `List<OpcaoResposta> opcoesResposta`, com um record `AnaliseVistoria.OpcaoResposta(String rotulo, String decisao, String contexto)`. O domínio não deve depender do record da factory. Mantenha os construtores atuais, passando `null` e `List.of()`.
  2. Na conversão da factory, copiar os dois campos de `ObservacaoAchado`.
  3. `findingNode`: gravar `verificationQuestion` e `answerOptions` (`[{label, decision, context}]`), com os mesmos nomes do contrato da IA.
  4. `PreLaudoParser.parseFinding`: ler os dois como opcionais. Descartar opção inválida com a mesma regra já usada na leitura da IA:
     - decisão em `CONCORDO`, `CONTESTO` ou `CONTEXTO_ADICIONAL`;
     - rótulo com até 30 caracteres;
     - contexto com até 120 caracteres.

     Reaproveite a validação, sem duplicar.
  5. Análises antigas, sem os campos, continuam como hoje: a tela usa as opções padrão. Não regravar nada.
- **Testes:**
  - ida e volta factory → JSON → parser preserva pergunta e opções;
  - documento antigo, sem os campos, ainda é lido;
  - `GET /api/vistorias/{id}` expõe `analiseIa.imagens[0].achados[0].perguntaVerificacao`;
  - a IA simulada (`MockIaIntegrationService`) já preenche as opções: um teste de integração confirma que elas chegam à resposta da vistoria.
- **Commit:** `fix(analise): leve as perguntas da IA até a verificação`

### Q2 · Consolidar apontamentos repetidos e separar a limpeza (backend)

- [ ] **Ideia central:** a análise guardada **não muda**. Cada foto mantém os próprios achados e índices, e as respostas continuam ligadas a (`imagemId`, `indiceAchado`). A consolidação é uma **função pura e determinística**, calculada na leitura. Não precisa de migration, não custa chamada de IA e vale também para vistorias antigas.
- **Fazer:**
  1. **Enum `vistoria/domain/TipoDefeito`**, com `rotulo()` e `normalizar(String)`, no padrão de `CategoriaAchado`:

     | Código | Rótulo | Palavras-chave (sem acento, minúsculas) |
     |---|---|---|
     | `LASCA_FURO_AMASSADO` | Lasca, furo ou amassado | lasca, furo, buraco, amassad, quebrad, dano |
     | `TRINCA_FISSURA` | Trinca ou fissura | trinca, fissura, rachadura |
     | `UMIDADE_MOFO` | Umidade ou mofo | umidade, umido, umida, infiltra, mofo, bolor, eflorescen |
     | `RISCO_ARRANHAO` | Risco ou arranhão | risco, arranh, ranhura |
     | `DESALINHAMENTO_FOLGA` | Desalinhado ou solto | desalinhad, desnivel, nivelad, torto, torta, folga, solto, solta, mal instalad, mal fixad |
     | `PECA_FALTANTE_OU_QUEBRADA` | Peça faltando | faltando, ausente, sem espelho |
     | `FALHA_ACABAMENTO` | Falha de acabamento | rolo, falha, bolha, descolad, desplacad, respingo |
     | `MANCHA` | Mancha | mancha |
     | `SUJEIRA` | Sujeira de obra | poeira, sujeira, residuo, entulho |
     | `OUTRO` | Outro | — |

     **A ordem da tabela é a prioridade.** O primeiro código cujas palavras aparecem na descrição vence. `SUJEIRA` vem por último: "dano retangular… com resíduos ao redor" é dano, não sujeira.

  2. **Elemento do achado:** use `ElementoInspecao`. Acrescente `rotulo()` ("Porta", "Piso e rodapé", "Paredes"…), igual aos `ROTULOS_ELEMENTO` de `_frontend/src/features/vistoria/room-checklist.ts`. A inferência por palavras-chave, quando o achado não traz `elementCode` (Q6), segue esta ordem:
     1. **na descrição**, os elementos específicos: tomada ou interruptor → `TOMADAS_INTERRUPTORES`; quadro elétrico → `QUADRO_ELETRICO`; interfone → `INTERFONE`. Assim, "Parede: a tomada está desalinhada" é a tomada;
     2. **na área** e, se não achar, **na descrição**, nesta ordem:
        - `portao` → `PORTAO`. Vem antes de "porta", porque "portao" contém "porta";
        - porta, batente, macaneta, fechadura → `PORTA`;
        - janela, esquadria, vidro → `JANELA_ESQUADRIA`;
        - box → `BOX_VEDACAO`;
        - ralo → `RALO_CAIMENTO`;
        - vaso, torneira, louca, registro → `LOUCAS_METAIS`;
        - bancada, cuba, pia → `BANCADA_CUBA`;
        - tanque → `TANQUE`;
        - guarda-corpo → `GUARDA_CORPO`;
        - teto, forro → `TETO_FORRO`;
        - piso, rodape → `PISO_RODAPE`. Vem antes de "rejunte": "Piso e rejuntes" é piso;
        - rejunte, revestimento, azulejo → `REJUNTE_REVESTIMENTO`;
        - parede → `PAREDES`;
     3. se nada casar, `OUTRO`.

  3. **Tipo de defeito do achado:**
     1. use o `defectCode` (Q6), se existir;
     2. senão, use a `categoriaCodigo` quando ela já for um tipo de defeito:
        - `FISSURA` e `TRINCA` → `TRINCA_FISSURA`;
        - `UMIDADE_INFILTRACAO`, `MOFO` e `EFLORESCENCIA` → `UMIDADE_MOFO`;
        - `LIMPEZA_OBRA` → `SUJEIRA`;
     3. senão, use as palavras-chave da tabela na `descricao`.

  4. **Classe `vistoria/application/analysis/ConsolidadorAchados`**, sem estado e testável sem Spring, com:
     - entrada: a `AnaliseVistoria`, os ambientes (ordem do roteiro) e as manifestações;
     - saída: `Consolidacao(List<Apontamento> apontamentos, List<LimpezaPendente> limpezaPendente)`.
  5. **Chave de junção:** (`ambienteId`, elemento, defeito). Regras:
     - defeito `SUJEIRA` → vai para `LimpezaPendente` do cômodo (lista de elementos sem repetição, na ordem em que aparecem, mais os membros). **Nunca** vira apontamento;
     - elemento `OUTRO` **ou** defeito `OUTRO` → o achado fica **sozinho**, nunca é juntado. É a trava contra junções erradas.
  6. **`Apontamento`** tem:
     - `id`: `"a-{imagemId}-{indice}"` do representante;
     - `ambienteId`, `ambienteNome`, `elemento`, `defeito`;
     - `titulo`: "{rótulo do elemento} · {rótulo do defeito, minúsculo}", por exemplo "Porta · lasca, furo ou amassado";
     - `gravidade` e `confianca`: a **maior** entre os membros;
     - `representante` e `membros`, no formato `{imagemId, indiceAchado}`;
     - `fotos`: os `imagemId`s distintos;
     - `respondido`: verdadeiro quando **todos** os membros têm manifestação;
     - `decisao`: a manifestação **mais recente** entre os membros, pelo `revisadoEm`, ou `null`.
  7. **Representante,** pelos critérios em ordem: maior gravidade → maior confiança → tem `areaMarcada` → foto `DETALHE` antes de `VISAO_GERAL` → menor `imagemId` → menor índice.
  8. **Ordem dos apontamentos:** ordem do ambiente no roteiro → gravidade decrescente → representante.
  9. **Expor:** acrescentar `apontamentos` e `limpezaPendente` no fim do `VistoriaResponseDto`, com DTOs de resposta próprios. O `VistoriaResponseMapper.toResponse` calcula com o consolidador. Sem análise, são duas listas vazias.
  10. **`VistoriaService.existeApontamentoSemManifestacao`:** passa a exigir resposta **só dos membros de apontamentos**. Sujeira não precisa de resposta. Use o mesmo consolidador para não haver duas regras.
  11. Achados de foto `INSUFICIENTE` seguem como hoje. Não mude esse tratamento aqui.
- **Testes (unitários, sem Spring):**
  - **regressão com o caso real:** copie `.specs/fixtures/achados-vistoria-101.json` para `_backend/src/test/resources/fixtures/consolidacao/`. Monte uma `AnaliseVistoria` com **um achado por imagem sintética** (`imagemId` = `ref`, todas no mesmo ambiente "Quarto", fotos `DETALHE` e sem `areaMarcada`). O resultado deve bater **exatamente** com `esperado`: 8 apontamentos (membros, gravidade e representante) e limpeza em `PISO_RODAPE` (`1, 2, 5, 11, 13, 20`) e `PORTA` (`7, 17`);
  - elemento `OUTRO` ou defeito `OUTRO` não juntam;
  - os mesmos elemento e defeito em **cômodos diferentes** não juntam;
  - cada regra de desempate do representante;
  - `respondido` e `decisao` (a mais recente vence);
  - "portão" não vira porta; "piso e rejuntes" vira piso; "parede com tomada desalinhada" vira tomada.
- **Testes (integração):**
  - vistoria só com sujeira pode ser formalizada sem respostas;
  - vistoria com apontamento sem resposta continua bloqueada, com o erro de hoje;
  - `GET /api/vistorias/{id}` traz `apontamentos` e `limpezaPendente`.
- **Commit:** `feat(analise): consolide apontamentos repetidos e separe a limpeza`

### Q3 · Verificação por apontamento consolidado

- [ ] **Backend:** `PUT /api/vistorias/{id}/revisao/lote`.
  - Corpo: `{ "membros": [{ "imagemId": 1, "indiceAchado": 0 }], "decisao": "CONCORDO", "contexto": null, "tipoCorrigido": null }`, com 1 a 50 membros e sem repetição (422 se repetir).
  - Mesmas validações e mesmo status permitido do `PUT /revisao` atual. Depois da tarefa B1 do plano anterior, só `REVISAO_PENDENTE`.
  - Cada membro precisa existir (`preLaudoParser.requireFinding`).
  - **Uma transação e um save** (`salvarComControleConcorrencia`), com upsert de cada membro em `RevisaoAchadoStore`.
  - Responde com o `VistoriaResponseDto` atualizado.
  - O `PUT /revisao` de um achado continua existindo, por compatibilidade.
- **Front (`VerificacaoScreen.tsx`):**
  1. Os itens a conferir passam a ser os `apontamentos` com `respondido = false`, na ordem que o backend devolve. Hoje a tela monta `pendentes` a partir de `analiseIa.imagens[].achados`, por volta das linhas 114–130.
  2. Para cada apontamento, use os dados do **representante**:
     - a mensagem: `perguntaVerificacao ?? mensagemGuiada ?? descricao` (agora preenchida pela Q1);
     - as opções: `opcoesParaAchado`;
     - a foto com a área marcada.

     Mostre "Visto em N fotos" quando houver mais de uma foto.
  3. A resposta chama `revisarLote(vistoriaId, { membros, decisao, contexto })`. "Desfazer última resposta" continua funcionando: volta ao apontamento anterior, e a nova resposta sobrescreve todos os membros.
  4. Crie um helper `_frontend/src/features/vistoria/apontamentos.ts`, com `listarApontamentos(vistoria)` e `resumoVerificacao(vistoria)` (`{ total, respondidos }`).
     - Se a resposta não trouxer `apontamentos` (fixtures antigas dos testes simulados), o helper gera um apontamento por achado, **sem** os de `categoriaCodigo === "LIMPEZA_OBRA"`.
     - Use esse helper em todas as telas da Q4, para não duplicar a regra.
- **Testes:**
  - integração do lote: grava todos os membros; membro inexistente devolve 404/422 sem gravar nenhum; status errado devolve 409;
  - Vitest: um apontamento com 4 membros gera **uma** pergunta e **uma** chamada `revisarLote` com os 4; "Visto em 4 fotos" aparece; desfazer reenvia o lote.
- **Atenção, testes de navegador com backend real:** `e2e/relatorio.spec.ts` (por volta da linha 256) responde **um achado por vez** e espera `manifestacoes.length` crescer de 1 em 1. A IA simulada repete o cenário a cada 4 fotos (`MockIaIntegrationService.criarCenario`, `index % 4`). Com junção, isso muda. Ajuste essas specs para iterar sobre `apontamentos` e conferir as manifestações pelos membros. Rode `scripts/check-browser.sh` ou confira no CI.
- **Commit:** `feat(verificacao): confira cada apontamento consolidado uma vez`

### Q4 · Telas que contam apontamentos e o rótulo "Leve"

- [ ] Trocar a contagem "achado por achado" pelo helper `apontamentos.ts` em:
  - `HomeScreen.tsx`: `progressoDe` e `percentualReal` (linhas 16–52);
  - `ChecklistScreen.tsx`: linhas 85–107 e a lista por ambiente (linhas 219–232). Mostre a nota "Limpeza final pendente: piso e rodapé, porta" no cômodo, sem selo de gravidade;
  - `RelatorioScreen.tsx`: linhas 57–59, a estatística da linha 123 e a lista de apontamentos.
- `severity.ts`: `SEVERITY_LABEL.ok` passa a ser **"Leve"**.
  - **Cuidado:** o `ChecklistScreen` usa `SEVERITY_LABEL.ok` no selo de cômodo **sem** apontamentos (linha 223). Ali o texto deve ser fixo, "Sem apontamentos". Senão, um cômodo sem problemas mostraria "Leve".
- **Testes:** os Vitest das três telas, com a fixture de 4 membros em 1 apontamento e uma nota de limpeza. O total e o progresso contam apontamentos, não achados.
- **Commit:** `feat(vistoria): conte apontamentos consolidados nas telas`

### Q5 · PDF mais assertivo

- [ ] Em `RelatorioPdfService`, que já monta o HTML a partir do `VistoriaResponseDto`:
  1. **Cabeçalho:** "{N} apontamentos" passa a contar **apontamentos consolidados**. A linha "Verificação X de N…" (`resumoVerificacao`) também.
  2. **Nova seção no topo: "O que pedir à construtora".** É uma lista numerada dos apontamentos **não contestados** (decisão diferente de `CONTESTO` e `REJEITADO`), por gravidade decrescente. Cada linha traz:
     - "{n}. {Ambiente} · {titulo} — {descrição do representante}";
     - "Pedido: {recomendação do representante}".

     É a lista que a pessoa vai mandar à construtora.
  3. **Por cômodo,** um cartão por **apontamento**, no lugar de um por achado:
     - foto do **representante** com a área marcada (a regra de recorte atual não muda);
     - selo **Leve**, **Checar** ou **Atenção** (`labelGravidade`: `BAIXA` → "Leve");
     - "Visto em N fotos" quando N for maior que 1;
     - a confiança, a descrição, a recomendação e a localização do representante;
     - a manifestação do apontamento.
  4. **Por cômodo,** quando houver sujeira, uma linha "Limpeza final pendente: {elementos}", fora da contagem.
  5. Relatórios **já formalizados** e guardados pela tarefa B2 continuam com o arquivo antigo. Não regerar.
- **Testes (`RelatorioPdfServiceTest`, extraindo o texto com PDFBox como os testes atuais):**
  - com a fixture de 4 achados do mesmo dano, o PDF mostra **um** cartão com "Visto em 4 fotos";
  - "O que pedir à construtora" lista só os não contestados, na ordem de gravidade;
  - "Limpeza final pendente" aparece e não entra no total;
  - não existe mais "OK na foto" no texto;
  - os testes visuais de marcação e recorte continuam passando.
- **Commit:** `feat(relatorio): agrupe apontamentos e liste o que pedir à construtora`

### Q6 · Prompt novo: resposta do chat sem ciclo, memória do cômodo e códigos

- [x] **Concluído:** prompt v5 com `elementCode`, `defectCode`, memória recente sem sujeira, sem repetição de pedidos de foto e pedidos à construtora.
- **Versão:** suba `PROMPT_VERSION` para a próxima (`oci-gemini-evidencia-v5`, se a tarefa A2 do plano anterior já usou a v4). Atualize o teste que fixa a versão.
- **Contexto enviado à IA** (`ImagemAnaliseService.criarEvidencia`, linhas 203–246, e `EvidenciaAnaliseIa`; novos componentes no fim, mantendo os construtores):
  - `observacoesAnteriores`:
    - as **mais recentes primeiro**. Ordene explicitamente por `id` decrescente, porque `Vistoria.imagens` não tem `@OrderBy`;
    - sem sujeira;
    - no máximo 8;
    - no formato `"{elemento} · {defeito} · gravidade {G} · {descrição até 120 caracteres}"`, usando a inferência da Q2;
  - `fotosNoAmbiente`: `{ "visaoGeral": n, "detalhe": m }`;
  - `elementosComFotoAmpla`: os `visibleElements` das fotos `VISAO_GERAL` do cômodo;
  - `faltaFotografar`: `elementosSugeridos` menos `jaFotografados`;
  - **monte o bloco `<contexto>` com `objectMapper.writeValueAsString(mapa)`.** Hoje `formatarContexto`/`listaParaJson` (linhas 421–441) só escapa aspas: quebra de linha ou barra invertida numa descrição corrompe o bloco.
- **Novos campos por achado** (opcionais na leitura):
  - `elementCode`: um nome de `ElementoInspecao`, ou `OUTRO`;
  - `defectCode`: um nome de `TipoDefeito`.

  Guarde-os em `ObservacaoAchado`, `AnaliseVistoria.AchadoIa` e no documento final, com o mesmo cuidado de ida e volta da Q1. A Q2 já os prefere quando existem.
- **Regras novas no texto do prompt** (substituem o parágrafo do `"reply"` e o da sujeira):
  ```
  Escreva também "reply": até 200 caracteres, para a pessoa que tirou a foto, em tom de conversa e
  sem jargão. Não comece com "A foto mostra", "Sua foto mostra" nem "Nesta foto". Siga esta ordem:
  1. Se imageQuality for INSUFICIENTE: diga em uma frase o que impediu a análise e como refazer.
  2. Se houver achado com confiança MEDIA ou ALTA: nomeie o mais importante de forma concreta, com o
     tipo (lasca, furo, risco, mancha, fissura, desalinhamento…), o elemento e onde está. Se esse
     problema já estiver em observacoesAnteriores, diga que ele já está registrado, sem descrevê-lo
     de novo.
  3. Termine com UM próximo passo, escolhido assim:
     - peça uma foto ampla só se o elemento do problema NÃO estiver em elementosComFotoAmpla;
     - peça uma foto de perto só se esta foto for ampla (etapa VISAO_GERAL) e o problema estiver
       pequeno ou cortado;
     - nos demais casos, diga que está registrado e sugira um item de faltaFotografar; se a lista
       estiver vazia, diga que o ambiente pode ser concluído.
  Nunca peça foto de perto de um problema que esta foto já mostra de perto e com nitidez.
  Não fale de poeira nem de sujeira de obra no reply.
  Exemplos de reply:
  - "Achei uma lasca na folha da porta, perto da maçaneta. Já tenho a foto ampla, então ficou
    registrado. Agora mostre a janela."
  - "Essa lasca da porta já está registrada. Pode seguir para as tomadas."
  - "Não vi problema na parede. Falta fotografar: teto e janela."
  - "Ficou escura e não dá para ver o rodapé. Acenda a luz e fotografe de novo, a um passo de
    distância."

  Sujeira de obra (pó, resíduo, respingo fácil de limpar) não é defeito. Registre no máximo UM achado
  de sujeira por foto, com categoryCode "LIMPEZA_OBRA", defectCode "SUJEIRA" e severidade "BAIXA",
  citando as áreas na descrição.

  Descreva cada achado de forma concreta: o tipo, o elemento, a posição e o tamanho aproximado em
  relação ao próprio elemento (ex: "pequena, perto da maçaneta"; "ocupa um quarto da largura da
  folha"). Nunca invente medidas em centímetros.

  Escreva a recomendação como o pedido que a pessoa fará à construtora (ex: "Solicitar à construtora
  o reparo ou a troca da folha da porta antes de assinar o termo de recebimento"). Evite "avaliar a
  extensão".

  Para cada achado, preencha "elementCode" (um destes: <lista de ElementoInspecao> ou OUTRO) e
  "defectCode" (um destes: <lista de TipoDefeito>).
  ```
  Gere as listas `<...>` a partir dos enums, sem escrever à mão. Acrescente `elementCode` e `defectCode` ao exemplo de JSON do prompt.
- **Mantenha** a temperatura em 0.1 (ela garante o formato do JSON), a regra de proteção do `<contexto>`, a regra de confiança e a do `boundingBox`.
- **IA simulada:** atualize os `reply` dos cenários de `MockIaIntegrationService` para seguir as regras (sem pedir foto à toa) e preencha `elementCode` e `defectCode`.
- **Testes:**
  - o prompt contém as regras-chave: "Nunca peça foto de perto", "LIMPEZA_OBRA", "elementCode" e o início proibido;
  - o contexto vem com observações mais recentes primeiro, sem sujeira, no máximo 8, e com `elementosComFotoAmpla` e `faltaFotografar`;
  - uma descrição com aspas, barra invertida e quebra de linha não corrompe o `<contexto>`, que é JSON válido;
  - leitura tolerante: `elementCode` ou `defectCode` desconhecido vira `null` ou `OUTRO`, sem derrubar a análise;
  - a versão nova está fixada.
- **Commits:**
  - `feat(ia): dê ao prompt a memória recente do cômodo`
  - `feat(ia): responda sem ciclo de fotos e classifique elemento e defeito`

### Q7 · Validação com a IA real (roteiro para o dono, depois do deploy)

- [ ] Não é tarefa de código. O agente registra o roteiro no PR, e o dono executa no app publicado. Cada foto custa uma chamada de IA.
  1. Crie uma vistoria de teste com um cômodo e fotografe uma porta com um dano. Tire uma foto ampla e duas de perto do mesmo dano. Depois fotografe o piso, uma parede e uma tomada (cerca de 10 fotos, como na vistoria 101).
  2. **Chat:** nenhuma resposta pede "mais ampla" depois de já existir a foto ampla, nem "mais de perto" numa foto que já é de perto. Pelo menos uma resposta diz "registrado". As respostas nomeiam o defeito ("lasca", "risco") e não falam de poeira.
  3. **Verificação:** o dano da porta aparece **uma** vez, com "Visto em 3 fotos". Poeira não aparece.
  4. **PDF:** tem "O que pedir à construtora", cartões com "Visto em N fotos", "Limpeza final pendente" e nenhum "OK na foto". Compare com o PDF da vistoria 101 (22 apontamentos).
  5. Anote no PR o que ainda ficou ruim, com print, para uma próxima rodada de prompt.

---

## Fase G · Gestão da vistoria e defeitos de navegação

### G1 · Excluir vistoria

- [x] **Backend:** `DELETE /api/vistorias/{id}` → 204.
  - Só o dono (`buscarPorIdEValidarCliente`).
  - Em `AGUARDANDO_IA`, 409 `urn:vistoria:problem:analysis-in-progress`: "Aguarde a análise terminar para excluir a vistoria."
  - Nos demais status, inclusive formalizada, é permitido. A decisão é da pessoa, e a tela avisa.
  - Na transação:
    1. guardar os caminhos dos arquivos: fotos e, se existir, o PDF formalizado da B2;
    2. apagar as linhas de `tb_vistoria_legado` com esse `vistoria_id`. É uma tabela de arquivo da V14, sem entidade e sem chave estrangeira; use um adaptador pequeno com `JdbcTemplate` em `vistoria/persistence`;
    3. apagar a entidade. O cascade já cobre ambientes e imagens, e as respostas ficam num campo da própria vistoria.
  - **Depois do commit,** apagar os arquivos, no mesmo padrão de `removerImagem` (`afterCommit`, falha só gera log).
  - A análise em segundo plano já tolera foto apagada no meio (`ImagemAnaliseService` usa `findById(...).ifPresent`). Por isso só `AGUARDANDO_IA` é bloqueado.
- **Front:**
  - "Excluir vistoria" no cabeçalho da `AmbientesScreen` (menu "⋯") e no rodapé da `RelatorioScreen`;
  - confirmação explícita. Na formalizada: "O relatório em PDF também será apagado. Baixe antes, se precisar.";
  - depois, `router.replace("/")` com aviso "Vistoria excluída".
- **Testes:**
  - integração: 204; arquivos apagados só depois do commit; 404 para outro usuário; 409 em `AGUARDANDO_IA`; linhas do arquivo legado apagadas;
  - Vitest: confirmação e redirecionamento.
- **Commit:** `feat(vistoria): permita excluir uma vistoria`

### G2 · Editar o endereço e voltar a editar os ambientes

- [x] **Backend:** `PUT /api/vistorias/{id}/dados`, com corpo `{ "version": 3, "endereco": "..." }`.
  - Mesma validação do endereço na criação: `@NotBlank` e `@Size(max = 255)`.
  - Conferência de `version` como em `atualizarRoteiro`.
  - Em `RELATORIO_DISPONIVEL`, 409 `report-finalized` (o relatório é imutável, tarefa B1).
  - Método de domínio `alterarEndereco`, sem setter público.
- **Front (`AmbientesScreen.tsx`):**
  - botão "Editar" no cabeçalho, que abre uma folha com o endereço;
  - link "Editar ambientes" → `/imovel/{id}/plano`. O backend já permite editar o roteiro no rascunho e impede remover ambiente com foto; a `PlanoScreen` já mostra esse erro. Confira que, numa vistoria com fotos, o "salvar" volta para `/ambientes`.
- **Testes:** integração (200; 409 formalizada; 409 version velha; 422 vazio) e Vitest da folha.
- **Commit:** `feat(vistoria): permita corrigir o endereço e os ambientes`

### G3 · Tela inicial sem o limite de 10 vistorias

- [x] **Problema real:** a Home carrega só as 10 mais recentes (`listarMinhasVistorias({ size: 10 })`). A aba Relatórios só mostra as formalizadas. Uma 11ª vistoria **em andamento** fica sem acesso pela interface.
- **Backend:** `GET /api/vistorias/minhas?ativas=true` → status diferente de `RELATORIO_DISPONIVEL`.
  - Repository `findByClienteAndStatusNot`, no mesmo padrão de `findByClienteAndStatus`, mantendo `comImagensCarregadas`.
  - `status` e `ativas` juntos → 400.
- **Front (`HomeScreen.tsx`):**
  - duas chamadas em paralelo: ativas (`ativas=true&size=50`) e concluídas (`status=RELATORIO_DISPONIVEL&size=20`);
  - os chips usam `totalElementos`;
  - "Carregar mais" em cada aba, no padrão da `ReportsScreen`;
  - se a tarefa D2 do plano anterior já existir, use o DTO resumido dela.
- **Testes:** integração do filtro; Vitest com 12 vistorias ativas (todas acessíveis) e "Carregar mais".
- **Commit:** `fix(home): mostre todas as vistorias em andamento`

### G4 · "Enviar à construtora" no relatório formalizado

- [x] Substitui a tarefa D1 do plano anterior. Se a D1 já foi feita, adapte o que existe.
- **Problema:** depois de formalizar, o botão principal da `RelatorioScreen` é um "Relatório formalizado" **desativado** (linha 176), um beco sem saída. O protótipo v1 (`prototipo/v1/telas/17-relatorio.png`) mostra "Enviar à construtora" e, abaixo, "Compartilhar ou baixar PDF".
- **Fazer:**
  1. O botão principal, quando a vistoria está formalizada, é **"Enviar à construtora"**:
     - baixa o PDF (`baixarRelatorioPdf`);
     - monta `new File([blob], "vistoria-{id}.pdf", { type: "application/pdf" })`;
     - se `navigator.canShare?.({ files: [arquivo] })`, chama `navigator.share({ files: [arquivo], title: "Relatório da vistoria", text })`;
     - **sem suporte** (computador, por exemplo): baixa o PDF, copia o texto com `navigator.clipboard.writeText` e avisa "PDF baixado e mensagem copiada. Cole no e-mail ou no WhatsApp da construtora.";
     - `AbortError`, quando a pessoa cancela, não é erro.
  2. **Texto sugerido:** "Olá! Segue o relatório da vistoria de entrega do imóvel {endereço}, feita em {data}. Peço a correção dos {N} pontos listados antes da assinatura do termo de recebimento. Código de verificação: {código}."
     - {data} vem da AG1, senão da data de conclusão;
     - {N} é o número de apontamentos não contestados;
     - o código de verificação vem da B2; sem ele, a frase sai.
  3. O botão secundário é "Baixar PDF".
  4. Revogue a URL do download **com atraso** (`setTimeout(..., 60_000)`) e ao desmontar. A revogação imediata atual (linhas 66–72) pode cancelar o download no Safari do iOS.
- **Testes (Vitest):** com e sem `share`; cancelamento; texto com e sem código; nenhuma revogação no mesmo tique do clique.
- **Commit:** `feat(relatorio): envie o relatório à construtora pelo celular`

### G5 · Recuperação de senha honesta

- [x] **Problema:** se o SMTP estiver desligado em produção, o backend responde 503 (`urn:vistoria:problem:password-recovery-unavailable`). A tela `app/recuperar-senha/page.tsx` (linhas 21–22) mostra "Tente novamente", e a pessoa tenta para sempre.
- **Backend:** `ConfigController` (`PublicConfigDto`) ganha dois campos:
  - `recuperacaoSenhaDisponivel`, vindo de `PasswordMailSender.isAvailable()`;
  - `emailSuporte`, da propriedade `app.suporte.email` (variável `APP_SUPORTE_EMAIL`, vazio por padrão).
- **Front:**
  - com `recuperacaoSenhaDisponivel = false`, a página mostra de imediato "A recuperação de senha por e-mail está indisponível no momento.", mais "Fale com o suporte: {email}" quando houver e-mail, e esconde o formulário;
  - o 503 com esse `type` mostra a mesma mensagem.
- **Ação do dono (não é código):** confirmar nas variáveis do GitHub que `PASSWORD_RECOVERY_SMTP_ENABLED=true` e as demais `PASSWORD_RECOVERY_SMTP_*` estão preenchidas em produção.
- **Testes:** `ConfigController` com o mail sender disponível e indisponível; Vitest dos dois caminhos.
- **Commit:** `fix(auth): avise quando a recuperação de senha estiver indisponível`

### G6 · Tirar promessas e redundâncias das telas

- [x] `ImovelNovoScreen.tsx`:
  - remover o cartão "Enviar memorial descritivo / em construção" (linhas 81–87);
  - remover a linha "Cliente" (linhas 64–67), que sempre mostra o próprio nome;
  - a linha "Data da vistoria · Em breve" é trocada pelo campo da AG1. Se a G6 vier antes, remova só "Em breve" e o texto fixo.
- `HomeScreen.tsx`:
  - no cartão em `EM_RASCUNHO`, trocar "{nome da pessoa} · …" por "próximo: {primeiro ambiente sem foto de visão geral}", como no protótipo;
  - o avatar do cabeçalho vira um `Link` para `/perfil` (`aria-label="Abrir perfil"`).
- Ajuste os testes e o CSS que citam os elementos removidos.
- **Teste de guarda (Vitest):** as telas de nova vistoria e de perfil não contêm "Em breve", "em construção" nem "Ainda não disponível".
- **Commit:** `refactor(telas): tire promessas não implementadas e redundâncias`

---

## Fase AG · Agenda da vistoria

### AG1 · Data e hora da vistoria

- [x] **Migration** (próximo número livre, pasta comum): `ALTER TABLE tb_vistoria ADD data_vistoria TIMESTAMP NULL;`
- **Entidade `Vistoria`:**
  - `dataVistoria` (`LocalDateTime` em UTC, como as demais datas);
  - método `definirDataVistoria(LocalDateTime)` que aceita `null` para limpar.
- **Criação:** `CriarVistoriaRequestDto` ganha `OffsetDateTime dataVistoria`, opcional. Converta com `withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime()`.
- **Edição:** o `PUT /dados` da G2 passa a aceitar `dataVistoria`, em que `null` limpa.
- **Validação no serviço, com o `Clock`:** entre 365 dias atrás e 730 dias à frente. Fora disso, 422 com ponteiro para `dataVistoria`: "A data da vistoria deve estar entre um ano atrás e dois anos à frente."
- **Resposta:** `dataVistoria` no `VistoriaResponseDto` (no fim), com `@JsonSerialize(using = DataUtcSerializer.class)`.
- **Front:**
  - `ImovelNovoScreen.tsx`: um campo `<input type="datetime-local">` com o rótulo "Data e hora da entrega das chaves (opcional)". Envie `new Date(valor).toISOString()`;
  - a folha de edição da G2 ganha o mesmo campo;
  - `lib/date-time.ts` ganha `formatarDataHoraVistoria`, no fuso `America/Sao_Paulo`, no padrão da função existente.
- **Testes:**
  - integração: criar com data e sem data; resposta com "Z"; limite do intervalo; editar e limpar;
  - Vitest: conversão para ISO e formatação.
- **Commit:** `feat(vistoria): registre a data e a hora da vistoria`

### AG2 · Tela inicial: "Agendadas" e "Próxima vistoria"

- [x] Como no protótipo (`prototipo/v1/telas/06-inicio.png`):
  - **classificação:**
    - **agendada** = `EM_RASCUNHO`, sem nenhuma foto e com `dataVistoria` no futuro;
    - as demais não formalizadas são **ativas**;
    - os dois grupos não se repetem;
  - **chips:** "Ativas N · Agendadas N · Concluídas N";
  - **cartão "Próxima vistoria"** (o de `dataVistoria` futura mais próxima): "{dia} {mês abreviado} · entrega das chaves às {HH:mm}" e o endereço. O toque abre `/imovel/{id}/ambientes`.
- **Testes (Vitest):** a classificação, inclusive com data passada (vira ativa) e com foto (vira ativa); o cartão mostra a mais próxima.
- **Commit:** `feat(home): mostre as vistorias agendadas e a próxima`

### AG3 · Adicionar ao calendário (`.ics`)

- [x] Helper `_frontend/src/features/vistoria/calendario.ts`, com `gerarIcs({ id, endereco, inicio, urlApp })` seguindo a RFC 5545:
  - quebras de linha `\r\n`;
  - escapar `\`, `;`, `,` e quebra de linha nos textos;
  - `UID:vistoria-{id}@vistoria-app`;
  - `DTSTAMP`, `DTSTART` e `DTEND` (2 horas depois), em UTC (`YYYYMMDDTHHMMSSZ`);
  - `SUMMARY:Vistoria de entrega · {endereço}`;
  - `DESCRIPTION` com dicas (celular carregado, luz) e o link do app;
  - dois `VALARM`, com `TRIGGER:-P1D` e `TRIGGER:-PT2H`.
- Botão "Adicionar ao calendário" no cartão "Próxima vistoria" (AG2) e no cabeçalho da `AmbientesScreen` quando a data é futura.
- Download como `text/calendar;charset=utf-8`, arquivo `vistoria-{id}.ics`, com revogação atrasada (veja G4).
- Remova a linha "Lembretes" do perfil (CT5).
- **Testes:** conteúdo do `.ics` (datas em UTC, escape, alarmes, `\r\n`).
- **Commit:** `feat(agenda): adicione a vistoria ao calendário do celular`

### AG4 · Data certa no relatório

- [x] **`RelatorioScreen.tsx`:** o cabeçalho mostra "Vistoria em {data e hora}" quando há `dataVistoria`. Senão, mostra a data de criação, como hoje.
- **PDF:** no resumo do topo, "Data da vistoria: {data e hora}" quando houver. Relatórios já guardados pela B2 não mudam.
- **Testes:** Vitest da tela e teste de texto do PDF.
- **Commit:** `feat(relatorio): mostre a data da vistoria`

### AG5 · Prazos para reclamar (informativo)

- [x] Helper `_frontend/src/features/vistoria/prazos.ts`:
  - base = `dataVistoria ?? dataConclusao`;
  - limite para defeitos aparentes = base + 90 dias, calculado em datas de `America/Sao_Paulo`.
- **Cartão "Prazos para reclamar"** na `RelatorioScreen` formalizada. Texto, **a revisar por alguém com formação jurídica antes de publicar**:
  - "Defeitos aparentes (que dá para ver na entrega): reclame à construtora em até 90 dias da entrega — até {data}. (Código de Defesa do Consumidor, art. 26, II e § 1º)"
  - "Defeitos ocultos: os 90 dias contam a partir de quando o defeito aparece. (CDC, art. 26, § 3º)"
  - "Solidez e segurança da construção: a construtora responde por 5 anos. (Código Civil, art. 618)"
  - "Garantia de cada sistema (impermeabilização, instalações etc.): veja o Manual do Proprietário entregue pela construtora."
  - Aviso: "Informação geral, não é orientação jurídica. Em caso de dúvida, procure um advogado ou o Procon."
- **Nos cartões de concluídas da Home:** "Prazo para defeitos aparentes: até {data}", ou "Prazo de 90 dias encerrado em {data}".
- Remova a linha "Prazo de garantia" do perfil (CT5).
- **Testes:** cálculo da data (inclusive virada de mês e de ano), antes e depois do prazo, sem data de vistoria (usa a conclusão).
- **Commit:** `feat(relatorio): mostre os prazos para reclamar à construtora`

---

## Fase CT · Conta

### CT1 · Perfil com dados reais

- [x] **Backend:** novo `usuario/web/UsuarioController`, para pessoa autenticada:
  - `GET /api/usuarios/me` → `PerfilResponseDto(id, nome, email, provedorLogin, criadoEm)`. `provedorLogin` é `LOCAL` ou `GOOGLE` (`AuthProviderEnum`);
  - `PUT /api/usuarios/me`, com corpo `AtualizarPerfilRequestDto(nome)`:
    - `@NotBlank` e `@Size(min = 2, max = 150)`, sem espaços nas pontas;
    - método de domínio `renomear(String)` em `Usuario`, sem setter público;
    - responde com o perfil atualizado.
- **Front:**
  - `features/profile/profile-service.ts`;
  - a `ProfileScreen` busca o perfil e mostra nome, e-mail e "Entra com Google" ou "Entra com e-mail e senha";
  - a folha "Editar nome" salva e atualiza a sessão (`setSession({ ...sessao, nome })`), para a Home já cumprimentar pelo nome novo.
- **Testes:** MockMvc (200, 422, 401 sem token) e Vitest.
- **Commit:** `feat(conta): mostre e edite os dados do perfil`

### CT2 · Trocar senha

- [x] **Backend:** `PUT /api/usuarios/me/senha`, com corpo `{ "senhaAtual": "...", "novaSenha": "..." }`.
  - **Conta Google** (sem senha): 409 `urn:vistoria:problem:password-not-applicable`.
  - **Senha atual errada:** **422** com ponteiro para `senhaAtual`, "Senha atual incorreta.". **Nunca 401:** o front trata 401 como sessão expirada e desloga a pessoa.
  - **Nova senha:** com 8 caracteres ou mais e diferente da atual.
  - Use `usuario.resetarSenha(encoder.encode(nova))`, que já incrementa o `authVersion`. O `JwtAuthFilter` (linhas 55–61) recusa token de versão antiga, o que **desconecta os outros aparelhos**. Por isso a resposta devolve um **token novo** (`AuthResponseDto`), gerado como em `UsuarioService` (por volta da linha 153).
- **Front:**
  - a opção "Trocar senha" aparece só para `LOCAL`;
  - no sucesso, `setSession` com o token novo e o aviso "Senha alterada. Outros aparelhos foram desconectados.".
- **Testes:**
  - integração: o token novo funciona e o antigo recebe 401; senha errada devolve 422 sem mudar o `authVersion`; conta Google devolve 409;
  - Vitest da folha.
- **Commit:** `feat(conta): permita trocar a senha`

### CT3 · Excluir conta

- [x] **Backend:** `DELETE /api/usuarios/me`, com corpo `{ "confirmacao": "EXCLUIR", "senhaAtual": "..." }` → 204.
  - A senha é obrigatória para `LOCAL`. Errada devolve 422.
  - A conta demo (`DemoDataSeeder.DEMO_EMAIL`) devolve 409.
  - Vistoria em `AGUARDANDO_IA` devolve 409: "Aguarde a análise terminar."
  - **Numa transação:**
    1. para cada vistoria da pessoa, a mesma exclusão da G1: guardar caminhos de fotos e PDFs e apagar `tb_vistoria_legado`;
    2. apagar `tb_usuario_legado` com o `usuario_id`;
    3. apagar `tb_password_reset_token` da pessoa. A chave estrangeira `fk_password_reset_usuario` exige isso **antes** de apagar o usuário;
    4. apagar as vistorias. A chave `fk_vistoria_cliente` também exige isso **antes**;
    5. apagar o usuário.
  - **Depois do commit,** apagar os arquivos.
  - O token deixa de valer sozinho: o filtro não acha mais o usuário.
- **Front:**
  - opção "Excluir conta", em vermelho, no perfil;
  - folha explicando o que será apagado (vistorias, fotos e relatórios) e "Baixe seus relatórios antes";
  - campo para digitar EXCLUIR e campo de senha (só `LOCAL`);
  - no sucesso, `removeSession()` e `/login`, com o aviso "Sua conta foi excluída.".
- **Testes (integração):**
  - pessoa com 2 vistorias, fotos, PDF guardado e token de recuperação: tudo some, os arquivos só depois do commit, e as linhas legadas também;
  - **outra pessoa não é afetada**;
  - demo devolve 409; senha errada devolve 422.
- **Commit:** `feat(conta): permita excluir a conta e todos os dados`

### CT4 · Ajuda e Privacidade

- [x] **`/ajuda`** (dentro do app):
  - como funciona, em 3 passos;
  - dicas de foto: luz acesa, uma foto ampla e depois os detalhes, a um passo de distância;
  - o que a IA faz e o que não faz: aponta indícios visuais, não é laudo;
  - link para os prazos (AG5);
  - "Rever a introdução" → `/onboarding`;
  - "Fale conosco" (`mailto:` com o `emailSuporte` da G5, escondido se vazio).
- **`/privacidade`** (pública, porque é lida antes do cadastro), em **rascunho a revisar pelo dono**:
  - dados coletados: nome, e-mail, endereço informado e fotos;
  - finalidade;
  - fotos analisadas por IA de terceiro (Oracle Cloud Generative AI, modelo Google Gemini);
  - onde ficam guardadas;
  - por quanto tempo: enquanto a conta existir;
  - como excluir tudo: Perfil → Excluir conta (CT3);
  - contato.
- Link "Política de privacidade" no rodapé do cadastro (`AuthForm`) e no perfil. **Não** criar caixa de aceite: é decisão de produto e jurídica (F7-4).
- **Testes:** Vitest de renderização e dos links; `/privacidade` acessível sem login.
- **Commit:** `feat(conta): adicione as páginas de ajuda e de privacidade`

### CT5 · Perfil sem "em breve"

- [x] Em `ProfileScreen.tsx` (`ROWS`, linhas 9–14):
  - remover "Meus imóveis" (não é ação), "Lembretes" (virou AG3) e "Prazo de garantia" (virou AG5);
  - opções novas: Editar nome, Trocar senha (só `LOCAL`), Ajuda, Privacidade, Excluir conta e Sair;
  - manter o aviso de que o app não substitui avaliação profissional.
- **Testes:** o Vitest de guarda da G6 cobre os textos proibidos.
- **Commit:** `refactor(conta): reorganize o perfil com as opções reais`

---

## 2. Ordem sugerida

1. **Fase Q**, de Q1 a Q6. É a queixa principal: o chat repetitivo e o PDF inflado. Ao final, avise o dono para fazer a Q7.
2. **Fase G**: G1, G3, G4, G5, G6 e G2.
3. **Fase AG**, de AG1 a AG5. A AG1 completa o `PUT /dados` da G2.
4. **Fase CT**, de CT1 a CT5.

Cada fase pode virar um PR próprio, o que facilita a revisão. Na descrição, liste as mudanças de comportamento e as migrations novas.

## 3. Fora deste guia (não fazer agora)

- Chamada de IA só de texto para consolidar achados. A Q2 é determinística de propósito: sem custo, testável e reproduzível.
- Envio de e-mail pelo servidor, notificação push, app offline, chat livre com a IA e várias contas ou vistoriador.
- Leitura do memorial descritivo, testes com fotos reais na OCI e a Fase 5 de infraestrutura.

## 4. Checklist final para o agente

- [ ] Cada tarefa marcada com uma linha de evidência (teste ou comando).
- [ ] Gates do back e do front verdes. As specs de navegador com backend real foram ajustadas e passaram no CI.
- [ ] `.specs/MANUAL-CONTINUACAO.md` atualizado (seção 2), com os números de testes novos.
- [ ] Roteiro da Q7 colado no PR, para o dono executar depois do deploy.
