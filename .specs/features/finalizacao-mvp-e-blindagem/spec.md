# Finalização e Blindagem do MVP Specification

## Problem Statement

A auditoria técnica pré-lançamento identificou vulnerabilidades de segurança e robustez (CORS rejeitando DELETE, ausência de cota de fotos contra abuso de custos e DoS), riscos de concorrência em transações de download de PDF (UnexpectedRollbackException), imprecisão no cálculo de aprovação de ambientes por apontamentos de baixa confiança ou sujeira residual de obra, e fragilidades na UX mobile (falta de timeout no cliente HTTP, travamento em caso de perda de conexão e rodapés sobrepostos na área do home indicator do iOS).

## Goals

- [ ] Eliminar bloqueios de segurança e requisições HTTP cross-origin no backend.
- [ ] Blindar a API contra abusos de cota de upload e custos descontrolados de inferência da IA.
- [ ] Garantir transações resilientes e sem rollback indevido no download concorrente do PDF formalizado.
- [ ] Calibrar o cálculo do resultado da análise da IA para não reprovar ambientes por indícios de baixa confiança ou poeira de obra.
- [ ] Proteger o cliente em rede instável com timeouts determinísticos, recuperação clara de erros e adaptação à safe-area do iOS.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
| --- | --- |
| Chamadas reais à API OCI GenAI em testes automatizados | Os testes automatizados utilizam mocks determinísticos para preservar custos de produção e garantir repetibilidade. |
| Redesenho completo da infraestrutura de nuvem e certificados SSL externos | A gestão de certificados TLS e DNS reside fora do código da aplicação nesta etapa de release. |
| Upload em segundo plano com sincronização offline complexa (PWA Background Sync) | Complexidade arquitetural desproporcional para o MVP, postergada para versões pós-lançamento. |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here - nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Limite de fotos por ambiente | Máximo de 30 fotos por ambiente | Suficiente para cobertura completa de cômodos grandes sem sobrecarregar IA e armazenamento | y |
| Limite de fotos por vistoria | Máximo de 120 fotos por vistoria | Previne abuso de custos mantendo folga para imóveis de múltiplos cômodos | y |
| Comportamento de achado ALTO com confiança BAIXA | Ambiente recebe APROVADO_COM_RESSALVAS com rótulo de indício | Evita que alucinações pontuais da IA reprovem indevidamente a entrega do imóvel | y |
| Apontamentos de limpeza de obra | Classificados na seção de Limpeza final pendente sem reprovar ambiente | Conforme decisão de produto AD-006 e guia de implementação pós-PR #19 | y |
| Timeout padrão do cliente HTTP no frontend | 30 segundos para operações gerais e 60 segundos para download de PDF | Evita travamento de tela em áreas de baixa conectividade no celular do cliente | y |

**Open questions:** none - all resolved or logged above (required before the spec is confirmed).

---

## User Stories

### P1: Blindagem de Segurança e Controle de Cota ⭐ MVP

**User Story**: Como administrador e comprador do sistema, eu quero que as requisições seguras da aplicação sejam aceitas pelo CORS e que o envio de fotos possua cotas rígidas para que o sistema não seja vulnerável a abusos, DoS ou custos descontrolados de IA.

**Why P1**: Bloqueador direto de operações em navegadores de produção e vetor crítico de segurança e custo.

**Acceptance Criteria**:

1. WHEN o frontend realiza uma requisição preflight OPTIONS ou requisição DELETE na API THEN o sistema SHALL responder com cabeçalhos CORS permitindo o método DELETE.
2. WHEN o cliente envia uma foto para um ambiente que já atingiu o limite de 30 fotos THEN o sistema SHALL rejeitar o upload com HTTP 422 e tipo ProblemDetail urn:vistoria:problem:quota-exceeded.
3. WHEN o cliente envia uma foto para uma vistoria que já atingiu o limite global de 120 fotos THEN o sistema SHALL rejeitar o upload com HTTP 422 e tipo ProblemDetail urn:vistoria:problem:quota-exceeded.
4. The system SHALL validar a cota de fotos antes de persistir o arquivo em disco ou disparar o evento de inferência de IA.

**Independent Test**: Disparar chamadas CORS com método DELETE e simular uploads acima da cota máxima por ambiente e vistoria.

---

### P1: Resiliência de Download do PDF Formalizado ⭐ MVP

**User Story**: Como comprador, eu quero baixar o relatório PDF formalizado de forma concorrente sem sofrer falhas de transação interna para que o documento esteja sempre acessível.

**Why P1**: Evita erro 500 para o usuário final em caso de duplo clique ou downloads simultâneos.

**Acceptance Criteria**:

1. WHEN duas requisições simultâneas solicitam o download de um relatório formalizado sem PDF pré-gravado THEN o sistema SHALL servir os bytes do PDF com sucesso em ambas as respostas sem lançar UnexpectedRollbackException.
2. IF ocorrer conflito de concorrência otimista ao persistir o caminho do PDF formalizado THEN o sistema SHALL recarregar a entidade e entregar o arquivo persistido pela transação vencedora.

**Independent Test**: Teste de integração de concorrência executando duas threads simultâneas em gerarRelatorioPdf.

---

### P1: Calibração da Avaliação da IA no Backend ⭐ MVP

**User Story**: Como comprador, eu quero que a IA avalie o ambiente com bom senso, não reprovando o imóvel por poeira ou por apontamentos de baixa confiança, para que o relatório reflita defeitos reais de entrega de chaves.

**Why P1**: Falsos positivos e reprovações indevidas geram atrito desnecessário com a construtora e invalidam a credibilidade técnica da ferramenta.

**Acceptance Criteria**:

1. WHEN um ambiente possui apenas achados de gravidade ALTA cuja confiança da IA seja BAIXA THEN o sistema SHALL classificar o ambiente como APROVADO_COM_RESSALVAS e não como NAO_APROVADO.
2. WHEN um ambiente possui achados exclusivamente do tipo LIMPEZA_OBRA THEN o sistema SHALL classificar o ambiente como APROVADO e alocar os apontamentos como nota de limpeza final pendente.
3. The system SHALL exigir gravidade ALTA ou CRITICA com confiança MEDIA ou ALTA para classificar um ambiente como NAO_APROVADO.

**Independent Test**: Teste unitário em ResultadoAnaliseCalculatorTest cobrindo cenários com confiança baixa e apontamentos de limpeza.

---

### P1: Resiliência e Usabilidade no Cliente Mobile ⭐ MVP

**User Story**: Como comprador utilizando o celular em uma obra ou subsolo com sinal oscilante, eu quero que o app informe timeouts de conexão com clareza e não me deixe preso em telas sem saída ou rodapés inacessíveis.

**Why P1**: A jornada de entrega de chaves ocorre no canteiro de obras, onde sinal 3G/4G instável é a regra.

**Acceptance Criteria**:

1. WHEN uma requisição HTTP do frontend excede o tempo limite de 30 segundos THEN o sistema SHALL abortar a chamada e apresentar mensagem amigável de conexão expirada.
2. IF ocorrer falha de carregamento de dados em qualquer tela de vistoria THEN o sistema SHALL exibir cabeçalho de navegação com botão Voltar e ação clara de Tentar Novamente.
3. WHILE o aplicativo é exibido em dispositivos móveis iOS com barra inferior the system SHALL aplicar espaçamento de segurança respeitando a safe-area-inset-bottom do dispositivo.
4. WHEN o usuário seleciona uma imagem no formato HEIC ou HEIF que não possa ser convertida nativamente THEN o sistema SHALL exibir orientação clara instruindo a captura direta pela câmera.

**Independent Test**: Testes unitários no Vitest para api.ts, CapturaScreen, photo-prep.ts e verificação CSS da classe screen__footer.

---

## Edge Cases

- IF a vistoria já possuir 119 fotos e o usuário enviar 2 fotos simultâneas THEN o sistema SHALL aceitar apenas a que respeitar o teto de 120 e rejeitar a excedente com HTTP 422.
- IF a conexão com a internet cair no momento exato do clique de formalização THEN o sistema SHALL abortar via timeout sem prender a interface em carregamento eterno.
- IF um arquivo enviado tiver nome com caracteres especiais ou sem extensão THEN o sistema SHALL sanitizar o nome e rejeitar formatos inválidos antes de verificar a cota.

---

## Requirement Traceability

Each requirement gets a unique ID for tracking across design, tasks, and validation.

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| SEC-01 | P1: Blindagem de Segurança e Controle de Cota | Tasks | Verified |
| SEC-02 | P1: Blindagem de Segurança e Controle de Cota | Tasks | Verified |
| DOM-01 | P1: Resiliência de Download do PDF Formalizado | Tasks | Verified |
| DOM-02 | P1: Resiliência de Download do PDF Formalizado | Tasks | Verified |
| IA-01 | P1: Calibração da Avaliação da IA no Backend | Tasks | Verified |
| IA-02 | P1: Calibração da Avaliação da IA no Backend | Tasks | Verified |
| UX-01 | P1: Resiliência e Usabilidade no Cliente Mobile | Tasks | Verified |
| UX-02 | P1: Resiliência e Usabilidade no Cliente Mobile | Tasks | Verified |
| UX-03 | P1: Resiliência e Usabilidade no Cliente Mobile | Tasks | Verified |
| UX-04 | P1: Resiliência e Usabilidade no Cliente Mobile | Tasks | Verified |

**Status values:** Pending → In Design → In Tasks → Implementing → Verified

---

## Success Criteria

How we know the feature is successful:

- [ ] 100% dos testes backend (./mvnw -B verify com 818+ testes) passando sem falhas.
- [ ] 100% dos testes frontend (npm test com 296+ testes) e build verde com zero erros de TypeScript e lint.
- [ ] Validação determinística do spec e tasks sem erros (validate_spec.py e validate_tasks.py).
