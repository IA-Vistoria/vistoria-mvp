# Correções pós-revisão (Fase 0) Specification

## Problem Statement

A revisão de 09/10/2026 reproduziu defeitos que prejudicam a conversa guiada e a confiança no relatório. Na verificação, as opções de resposta ficam abaixo da tela e as respostas específicas não reconhecem "rachadura" nem "Infiltração". A captura baixa de novo todas as fotos a cada envio, e a verificação acumula fotos na memória. A API gera PDF sem análise afirmando "Nada chamou atenção" e aceita formalizar sem revisar os apontamentos. A tela Relatórios pode omitir relatórios, o e-mail diferencia maiúsculas e o aviso de câmera é impreciso. São correções baratas que afetam a primeira impressão do produto e preparam a feature de conversa personalizada.

## Goals

- [ ] Nenhum defeito F0-1 a F0-10 do relatório de revisão permanece, cada um com teste de regressão.
- [ ] Abrir a captura com N fotos e enviar M fotos gera no máximo N downloads de conteúdo (hoje: soma crescente, 18 para N=3 e M=3).
- [ ] Nenhum PDF é obtido fora do estado permitido, e nenhum PDF afirma ausência de apontamentos sem análise suficiente.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Resposta da IA por foto, nome na conversa, retorno imediato, checklist por ambiente, prompt v3 | Feature seguinte: conversa personalizada |
| Miniaturas no servidor, compressão no celular, progresso e retry de upload | Feature de envio de imagens |
| Taxonomia fechada no prompt da IA | Feature de assertividade da IA; aqui só normalizamos no front |
| Imutabilidade e snapshot do relatório formalizado | Decisão de produto separada (F4-1) |
| TLS, backup, cotas e rate limit | Exigem autorização de produção; feature própria |
| Migração de dados de e-mails já gravados | Depende da decisão registrada em Assumptions |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Estados em que o PDF pode ser baixado | Somente RELATORIO_DISPONIVEL; outros estados recebem 409 | A tela já só libera nesse estado e evita documento sem análise. Substitui o teste `clientePodeObterDocumentoNosEstadosPermitidosAtuais` | y (2026-10-09) |
| Status impresso no PDF | Rótulo "Relatório formalizado" em vez do nome do enum | Documento lido por leigos e construtora | y (2026-10-09) |
| Formalização com apontamentos sem resposta | Backend recusa com 409 `INCOMPLETE_REVIEW`; fixtures de teste passam a revisar antes de formalizar | A tela já exige e a exceção já existe; regra só no front é contornável pela API | y (2026-10-09) |
| Estratégia de e-mail | Normalizar na aplicação (trim e minúsculas ao cadastrar; busca sem diferenciar maiúsculas, priorizando a correspondência exata); sem migração de dados | Corrige recuperação e duplicidade sem risco de falhar o deploy; dados legados intactos | y (2026-10-09) |
| Texto do aviso de câmera | "Eu procuro sinais de fissura, umidade e outros problemas nas suas fotos. Elas são analisadas por um serviço de inteligência artificial e ficam guardadas na sua vistoria." | Preciso sobre o destino das fotos e sem prometer certeza | y (2026-10-09) |
| Textos da verificação | "Confirmo" no lugar de "Registrar"; fissura: "Confirmo, está assim", "É só marca ou sujeira", "É só na pintura", "Contestar com motivo", "Outra observação"; umidade mantida | Linguagem de entrega de chaves, não de locação | y (2026-10-09) |
| Ambiente cujas fotos analisadas são todas INSUFICIENTE | PDF escreve "As fotos deste ambiente não permitiram análise" | Princípio do produto: nunca afirmar ausência sem evidência | n (padrão do agente, não discutido) |
| Paginação da tela Relatórios | 20 por página com botão "Carregar mais" | Mesmo tamanho usado hoje; padrão simples para lista curta | n (padrão do agente, não discutido) |

**Open questions:** none - todas as decisões estão registradas acima com padrão e justificativa.

---

## User Stories

### P1: Opções da verificação sempre visíveis ⭐ MVP

**User Story**: Como pessoa verificando os apontamentos no celular, quero ver as opções de resposta assim que a foto aparece, para não procurar onde responder.

**Why P1**: Defeito reproduzido em 390×844: o primeiro botão ficou em top = 951 px.

**Acceptance Criteria**:

1. WHEN a foto de um apontamento termina de carregar THEN a verificação SHALL rolar a conversa até o fim, deixando o primeiro botão de resposta inteiro dentro da área visível da conversa.
2. WHILE a foto do apontamento ainda não carregou, a verificação SHALL reservar para ela uma área com altura mínima de 200 px.

**Independent Test**: Playwright em 390×844 com a foto atrasada em 1 s: responder o item 1 e conferir que o primeiro botão do item 2 está visível sem rolagem manual.

---

### P1: Respostas específicas reconhecem a categoria da IA ⭐ MVP

**User Story**: Como pessoa verificando uma fissura ou uma umidade, quero as opções específicas desse problema mesmo quando a IA escreve "rachadura" ou "Infiltração".

**Why P1**: Reproduzido: "RACHADURA" e "Infiltração" caem nas opções genéricas.

**Acceptance Criteria**:

1. WHEN o tipo do achado contém, sem diferenciar maiúsculas e acentos, "fissura", "trinca" ou "rachadura" THEN a verificação SHALL exibir as opções de fissura.
2. WHEN o tipo do achado contém, sem diferenciar maiúsculas e acentos, "umidade", "infiltracao", "mofo" ou "bolor" THEN a verificação SHALL exibir as opções de umidade.
3. IF o tipo do achado não contém nenhum desses termos THEN a verificação SHALL exibir as opções padrão "Confirmo", "Contestar" e "Mais contexto".

**Independent Test**: Teste de unidade com "Rachadura", "Infiltração", "mancha de umidade", "Trinca", "bolor" e "Pintura descascada".

---

### P1: Captura não baixa de novo fotos já carregadas ⭐ MVP

**User Story**: Como pessoa fotografando no 4G, quero que o app não baixe de novo fotos que já estão na tela, para economizar dados e tempo.

**Why P1**: Medido: 18 downloads para 6 fotos; o custo cresce de forma quadrática.

**Acceptance Criteria**:

1. WHEN a API confirma uma foto nova THEN a captura SHALL requisitar conteúdo somente de fotos que ainda não têm miniatura carregada.
2. WHEN a foto confirmada foi enviada deste aparelho nesta tela THEN a captura SHALL exibir a miniatura a partir do arquivo local, sem requisitar o conteúdo ao servidor.
3. WHEN a análise de uma foto chega a CONCLUIDA ou FALHOU THEN a captura SHALL parar de consultar a análise dessa foto, inclusive depois do envio de novas fotos.
4. WHEN a pessoa sai da tela de captura THEN a captura SHALL revogar todas as URLs de miniatura que criou.

**Independent Test**: Playwright contando requisições: abrir com 3 fotos e enviar 3 gera exatamente 3 downloads de conteúdo.

---

### P2: Verificação baixa cada foto uma vez e libera memória

**User Story**: Como pessoa verificando dezenas de apontamentos num celular simples, quero que o app não guarde cópias repetidas das fotos, para a tela não travar.

**Why P2**: Risco de memória confirmado no código; não reproduzido em aparelho.

**Acceptance Criteria**:

1. WHEN dois ou mais apontamentos pertencem à mesma foto THEN a verificação SHALL baixar o conteúdo dessa foto uma única vez.
2. WHEN a tela de verificação é desmontada THEN a verificação SHALL revogar todas as URLs de foto que criou.

**Independent Test**: Teste de componente com dois apontamentos da mesma foto: um download e revogação ao desmontar.

---

### P1: PDF só do relatório formalizado e sem afirmação sem análise ⭐ MVP

**User Story**: Como pessoa que entrega o PDF à construtora, quero que o documento só exista quando a vistoria foi analisada e formalizada, e que nunca diga "nada chamou atenção" sem análise.

**Why P1**: A API gera PDF de rascunho afirmando ausência de apontamentos.

**Acceptance Criteria**:

1. IF a vistoria não está em RELATORIO_DISPONIVEL THEN `GET /api/vistorias/{id}/relatorio/pdf` SHALL responder 409 com `application/problem+json` e não gerar o documento.
2. WHEN o PDF é gerado THEN o documento SHALL exibir o status como "Relatório formalizado", sem o nome técnico do estado.
3. IF todas as fotos analisadas de um ambiente têm qualidade INSUFICIENTE THEN o PDF SHALL escrever "As fotos deste ambiente não permitiram análise" no lugar de "Sem apontamentos nesta área".

**Independent Test**: Integração MockMvc para cada estado e PDF de vistoria com ambiente só de fotos insuficientes.

---

### P1: Formalização exige todos os apontamentos respondidos ⭐ MVP

**User Story**: Como produto, quero que o relatório formalizado sempre contenha a manifestação da pessoa sobre cada apontamento, também quando a API é chamada diretamente.

**Why P1**: Regra hoje existe só na tela.

**Acceptance Criteria**:

1. IF algum apontamento da análise não tem manifestação THEN `POST /api/vistorias/{id}/relatorio` SHALL responder 409 com tipo `INCOMPLETE_REVIEW`, sem alterar status, versão ou data de conclusão.
2. WHEN todos os apontamentos têm manifestação THEN `POST /api/vistorias/{id}/relatorio` SHALL mudar o status para RELATORIO_DISPONIVEL.
3. WHEN a análise não tem nenhum apontamento THEN `POST /api/vistorias/{id}/relatorio` SHALL formalizar sem exigir manifestação.

**Independent Test**: Integração: formalizar com um apontamento sem resposta (409, nada muda) e depois de responder (200).

---

### P1: E-mail sem diferenciar maiúsculas ⭐ MVP

**User Story**: Como pessoa que digitou o e-mail com maiúscula no cadastro, quero entrar e recuperar a senha digitando em minúsculas, e não ter conta duplicada.

**Why P1**: Hoje a recuperação nunca encontra essas contas e a resposta neutra esconde a falha.

**Acceptance Criteria**:

1. WHEN uma conta LOCAL é cadastrada THEN o sistema SHALL gravar o e-mail sem espaços nas pontas e em minúsculas.
2. IF já existe conta cujo e-mail difere só em maiúsculas e minúsculas THEN o cadastro SHALL responder 409.
3. WHEN a pessoa faz login com o e-mail em qualquer combinação de maiúsculas THEN o sistema SHALL autenticar a conta correspondente, inclusive conta antiga gravada com maiúsculas.
4. WHEN a recuperação de senha é pedida para um e-mail em qualquer combinação de maiúsculas THEN o sistema SHALL gerar o link para a conta LOCAL correspondente.
5. IF o login Google traz um e-mail igual, sem diferenciar maiúsculas, ao de uma conta LOCAL THEN o sistema SHALL responder 409 sem criar conta.
6. IF duas contas antigas correspondem ao mesmo e-mail sem diferenciar maiúsculas THEN login e recuperação SHALL usar só a conta com e-mail exatamente igual ao digitado e, sem ela, tratar como credencial inválida e não gerar link.

**Independent Test**: Integração: cadastro com maiúsculas, login e recuperação em minúsculas, duplicata por caixa (409) e Google contra conta LOCAL (409).

---

### P2: Relatórios lista todos os formalizados

**User Story**: Como pessoa com muitas vistorias, quero ver todos os meus relatórios formalizados.

**Why P2**: Só afeta quem tem mais de 20 vistorias.

**Acceptance Criteria**:

1. WHEN a tela Relatórios carrega THEN a tela SHALL pedir à API somente vistorias com status RELATORIO_DISPONIVEL, 20 por página.
2. WHEN existe próxima página THEN a tela SHALL exibir o botão "Carregar mais".
3. WHEN a pessoa toca "Carregar mais" THEN a tela SHALL acrescentar a página seguinte ao fim da lista, sem repetir itens.

**Independent Test**: Teste de componente com 2 páginas simuladas.

---

### P2: Aviso de câmera preciso

**User Story**: Como pessoa que autoriza a câmera, quero saber que as fotos passam por um serviço de IA.

**Why P2**: Transparência e LGPD.

**Acceptance Criteria**:

1. WHEN o aviso de permissão de câmera é exibido THEN o aviso SHALL mostrar o texto registrado em Assumptions, que informa a análise por um serviço de inteligência artificial.

**Independent Test**: Teste de componente do aviso.

---

### P3: Textos da verificação

**User Story**: Como pessoa recebendo as chaves de um imóvel novo, quero opções que façam sentido nessa situação.

**Why P3**: Melhora de linguagem; não bloqueia o fluxo.

**Acceptance Criteria**:

1. WHEN a verificação exibe as opções padrão THEN a verificação SHALL rotular a concordância como "Confirmo".
2. WHEN o achado é de fissura THEN a verificação SHALL oferecer, nesta ordem: "Confirmo, está assim" (CONCORDO), "É só marca ou sujeira" (CONTESTO), "É só na pintura" (CONTEXTO_ADICIONAL), "Contestar com motivo" e "Outra observação".
3. WHEN a pessoa escolhe uma opção com contexto pré-definido THEN a bolha da pessoa SHALL mostrar só o rótulo da opção.

**Independent Test**: Teste de componente das opções e da bolha.

---

## Edge Cases

- IF outro usuário pede o PDF ou a formalização THEN o sistema SHALL manter 403, e 404 para vistoria inexistente.
- WHEN a formalização é repetida em RELATORIO_DISPONIVEL THEN o sistema SHALL manter a resposta idempotente atual.
- IF a foto da verificação falha ao carregar THEN a verificação SHALL manter o aviso de erro e o botão "Tentar novamente".
- WHEN o e-mail digitado tem espaços nas pontas THEN o sistema SHALL ignorá-los no cadastro, login e recuperação.

## Implicit Requirements Sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | EMAIL-01; REL-01 (20 por página) |
| Failure / partial-failure states | PDF-01 e FORM-01 respondem 409 sem efeito colateral |
| Idempotency / retry / duplicates | CAP-01, VER-06; EMAIL-02; formalização repetida segue idempotente |
| Auth boundaries & rate limits | Checagens de dono inalteradas; rate limit N/A because fica na feature de produção |
| Concurrency / ordering | Corrida de cadastro coberta pela constraint única com e-mail normalizado (EMAIL-01) |
| Data lifecycle / expiry | CAP-04 e VER-07 (URLs de objeto revogadas) |
| Observability | N/A because nenhum processo novo em segundo plano |
| External-dependency failure | N/A because nenhuma chamada externa muda |
| State-transition integrity | PDF-01, FORM-01, FORM-02, FORM-03 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| VER-01 | P1: Opções sempre visíveis (AC1) | T11 | Implementing |
| VER-02 | P1: Opções sempre visíveis (AC2) | T11 | Implementing |
| VER-03 | P1: Respostas específicas (AC1) | T9 | Implementing |
| VER-04 | P1: Respostas específicas (AC2) | T9 | Implementing |
| VER-05 | P1: Respostas específicas (AC3) | T9 | Implementing |
| VER-06 | P2: Foto baixada uma vez (AC1) | T12 | Implementing |
| VER-07 | P2: Foto baixada uma vez (AC2) | T12 | Implementing |
| VER-08 | P3: Textos da verificação (AC1) | T9 | Implementing |
| VER-09 | P3: Textos da verificação (AC2) | T9 | Implementing |
| VER-10 | P3: Textos da verificação (AC3) | T10 | Implementing |
| CAP-01 | P1: Captura sem downloads repetidos (AC1) | T13 | Implementing |
| CAP-02 | P1: Captura sem downloads repetidos (AC2) | T13 | Implementing |
| CAP-03 | P1: Captura sem downloads repetidos (AC3) | T14 | Implementing |
| CAP-04 | P1: Captura sem downloads repetidos (AC4) | T13 | Implementing |
| PDF-01 | P1: PDF só formalizado (AC1) | T2 | Implementing |
| PDF-02 | P1: PDF só formalizado (AC2) | T3 | Implementing |
| PDF-03 | P1: PDF só formalizado (AC3) | T3 | Implementing |
| FORM-01 | P1: Formalização completa (AC1) | T1 | Implementing |
| FORM-02 | P1: Formalização completa (AC2) | T1 | Implementing |
| FORM-03 | P1: Formalização completa (AC3) | T1 | Implementing |
| EMAIL-01 | P1: E-mail sem maiúsculas (AC1) | T5 | Implementing |
| EMAIL-02 | P1: E-mail sem maiúsculas (AC2) | T5 | Implementing |
| EMAIL-03 | P1: E-mail sem maiúsculas (AC3) | T4, T6 | Implementing |
| EMAIL-04 | P1: E-mail sem maiúsculas (AC4) | T8 | Implementing |
| EMAIL-05 | P1: E-mail sem maiúsculas (AC5) | T7 | Implementing |
| EMAIL-06 | P1: E-mail sem maiúsculas (AC6) | T4, T6, T8 | Implementing |
| REL-01 | P2: Relatórios completos (AC1) | T15 | Implementing |
| REL-02 | P2: Relatórios completos (AC2) | T15 | Implementing |
| REL-03 | P2: Relatórios completos (AC3) | T15 | Implementing |
| PRIV-01 | P2: Aviso de câmera (AC1) | T16 | Implementing |

**Coverage:** 30 total, 0 mapped to tasks, 30 unmapped ⚠️ (mapeamento na fase Tasks)

---

## Success Criteria

- [ ] Os 30 requisitos têm teste que falha sem a correção e passa com ela.
- [ ] Gates verdes: `./mvnw test`, `npm run lint`, `npm test`, `npm run build`.
- [ ] Contagem de downloads na captura reproduzida pela revisão cai de 18 para 3.
