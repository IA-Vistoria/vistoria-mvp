# Captura guiada personalizada por achado da IA — Specification

## Problem Statement

Hoje a análise de IA por imagem já roda de forma incremental — assim que a
foto da "visão geral" é enviada, `ImagemAnaliseService` chama o provider
(`OciGenAiIntegrationService`/`MockIaIntegrationService`) e persiste o
resultado (achados, gravidade, confiança, `mensagemGuiada` e `areaMarcada`)
em `ImagemVistoria.analiseJson`. Mas **nada disso chega na tela de
captura**: `CapturaScreen.tsx` mostra duas mensagens fixas (visão geral →
"agora os cantos, rodapés, tomadas e o batente da porta"), iguais pra
qualquer ambiente e qualquer foto. O resultado da IA só aparece depois,
na tela de Verificação guiada, quando a vistoria inteira já foi submetida.

Isso desperdiça um contrato de resposta que já foi desenhado pra isso —
o campo `mensagemGuiada` existe especificamente pra "guiar a pessoa a
confirmar isso no local" — e é exatamente o ponto citado pelo usuário:
o chat de captura "dá respostas padrões" em vez de reagir ao que a foto
mostrou.

## Goals

- Usar o resultado já calculado da análise da foto de "visão geral" pra
  personalizar a instrução da etapa de "detalhe" no mesmo ambiente.
- Reaproveitar os campos que o provider de IA já produz (`mensagemGuiada`,
  `areaMarcada`, `gravidadeNormalizada`, `confiancaNormalizada`) — nenhuma
  mudança no prompt central de achados.
- Nunca bloquear a captura esperando a IA: se a análise não estiver pronta
  a tempo, ou vier com baixa confiança, cair no script genérico atual.
- Manter a postura atual do produto: a IA sugere uma observação e uma
  ação simples de verificação, nunca uma medição ou conclusão normativa.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Medir abertura de trinca, desaprumo ou qualquer grandeza física via IA | Pesquisa mostra que não é confiável a partir de uma foto sem calibração validada; o prompt atual já proíbe isso de propósito. |
| Mudar o contrato de achados (`AnaliseVistoria.AchadoIa`) ou o prompt do provider | O contrato já tem os campos necessários (`mensagemGuiada`, `areaMarcada`, confiança); este trabalho é de orquestração, não de modelo de IA. |
| Personalizar a tela de Verificação guiada | Já consome a análise corretamente; fora do problema identificado. |
| Detecção por objeto especializado (modelo de visão dedicado antes do Gemini) | Jogada válida se a precisão do Gemini decepcionar, mas é escopo muito maior; não justificado agora. |
| Fila offline / PWA | Gap conhecido e documentado separadamente; não relacionado a este problema. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Quando personalizar | Só quando houver achado com `confiancaNormalizada` `MEDIA` ou `ALTA` | Evita alucinação em cascata (risco documentado na pesquisa: leitura errada no início guia pergunta errada depois) | y |
| Tempo máximo de espera no cliente | ~20s de polling (mais curto que o teto de 90s do backend) | É um aprimoramento progressivo, não um requisito — não vale travar a pessoa fotografando | y |
| Critério de desempate com múltiplos achados | Maior `gravidadeNormalizada`; empate resolvido pela ordem (`indice`) | Mais simples, prioriza o que mais importa pro usuário ver primeiro | y |
| Várias fotos na mesma etapa de visão geral | Considerar todas as fotos enviadas nessa etapa; agregar achados de todas antes de escolher | Etapa 1 permite `multiple`; ignorar as demais perderia achados reais | y |
| `MockIaIntegrationService` precisa gerar `mensagemGuiada`/confiança determinística | Sim | Sem isso a feature não é testável/demoável sem custo real de IA | y — confirmado no T1, já gerava |

**Open questions:** nenhuma bloqueante — o item de paridade do mock é uma
verificação a fazer no início do T1, não uma decisão de produto pendente.

---

## User Stories

### P1: Receber instrução personalizada na etapa de detalhe ⭐ MVP

**User Story**: As a cliente fotografando um ambiente, I want que a
próxima instrução leve em conta o que a IA já notou na visão geral so
that eu saiba exatamente onde focar a foto de detalhe.

**Why P1**: É o problema central relatado — hoje a instrução é sempre
genérica, independente do conteúdo da foto.

**Acceptance Criteria**:

1. WHEN a foto de visão geral é enviada e a análise dessa imagem conclui
   com ao menos um achado de confiança `MEDIA` ou `ALTA` THEN the system
   SHALL exibir, na etapa de detalhe, uma instrução derivada do
   `mensagemGuiada` desse achado em vez da instrução genérica.
2. IF a análise ainda não concluiu dentro do tempo máximo de espera no
   cliente, ou conclui sem achados com confiança suficiente, ou falha
   THEN the system SHALL exibir a instrução genérica atual ("agora os
   cantos, rodapés, tomadas e o batente da porta"), sem erro visível pra
   quem está fotografando.
3. WHEN mais de uma foto é enviada na etapa de visão geral THEN the
   system SHALL considerar os achados de todas elas antes de escolher
   qual instrução mostrar.
4. The system SHALL nunca travar o botão de "tirar fotos de detalhe"
   esperando a IA — a navegação continua disponível durante a espera.

**Independent Test**: Simular (via mock) uma visão geral com achado de
alta confiança, uma com achado de baixa confiança, uma sem achados, e uma
que demora mais que o tempo máximo — confirmar a instrução mostrada em
cada caso.

---

### P2: Consultar o resultado de uma imagem isoladamente

**User Story**: As frontend, I want consultar o status e o resultado da
análise de uma imagem específica so that eu possa reagir a ela sem
esperar a vistoria inteira ser submetida.

**Why P2**: Pré-requisito técnico da P1 — hoje não existe nenhum
endpoint que exponha o resultado por imagem antes da submissão final.

**Acceptance Criteria**:

1. WHEN o cliente consulta uma imagem que pertence a uma vistoria sua
   THEN the system SHALL responder com o `statusAnalise` atual e, se
   `CONCLUIDA`, os achados dessa imagem (achados, gravidade, confiança,
   localização, `mensagemGuiada`, área marcada).
2. IF `statusAnalise` for `PENDENTE`, `PROCESSANDO` ou `FALHOU` THEN the
   system SHALL responder com o status e achados vazios/nulos, sem
   disparar nem esperar uma nova análise.
3. IF a imagem não pertence ao cliente autenticado ou não existe THEN
   the system SHALL responder `404 Not Found`, sem revelar dados de
   outra vistoria.

**Independent Test**: Consultar uma imagem em cada status possível e
uma imagem de outro cliente.

---

## Edge Cases

- IF a etapa de visão geral não teve nenhuma foto enviada ainda (estado
  impossível na UI atual, mas defensivo) THEN the system SHALL manter a
  instrução genérica.
- IF o achado com maior gravidade tiver `areaMarcada` nula THEN the
  system SHALL usar só o texto de `mensagemGuiada`, sem tentar desenhar
  destaque algum.
- IF o usuário avançar para a etapa de detalhe antes do polling concluir
  (ex: voltando e avançando rápido) THEN the system SHALL cancelar o
  polling pendente sem aplicar uma instrução atrasada sobre uma tela que
  já mudou de estado.
- IF duas fotos de visão geral tiverem achados com a mesma gravidade
  máxima THEN the system SHALL escolher a de menor `indice` (ordem de
  chegada) para desempate, de forma determinística.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| ANALISE-IMG-01 | P2: Consultar resultado por imagem | Backend | Planned |
| CAPTURA-GUIADA-01 | P1: Instrução personalizada | Frontend | Planned |

**Coverage:** 2 total, 2 mapped a tasks (ver `tasks.md`), 0 unmapped.

---

## Success Criteria

- [x] Uma visão geral com achado relevante (confiança `MEDIA`/`ALTA`)
      produz uma instrução de detalhe diferente da genérica — confirmado
      em teste automatizado e em smoke test manual contra o backend real.
- [x] Nenhum caminho de captura trava esperando a IA além do tempo
      máximo definido no cliente (`POLL_TIMEOUT_MS`, com fallback em
      falha ou timeout).
- [x] Nenhuma regressão: 341 testes de backend (0 falhas) e suíte de
      frontend (1 falha pré-existente e não relacionada, confirmada via
      `git stash`).
- [x] Nenhuma promessa de medição física é introduzida no texto exibido
      — prompt reforça prudência, nunca mede ou certifica.
