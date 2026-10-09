# Tarefas — paridade visual V1 e conversa guiada

- [x] T1 — Corrigir shell, recorte do roteiro e card de progresso; adicionar
      regressão visual autenticada para 08/09 em 390×844.
- [x] T2 — Reorganizar cadastro e roteiro segundo 07/08, sem prometer leitura
      de memorial, preservando criação e `PUT /roteiro`.
- [x] T3 — Harmonizar 01–06 e 09, incluindo estados reais. O ícone de marca
      e o avatar da IA usam os SVGs originais de `prototipo/v1/`.
- [x] T4 — Reconstituir conversa de captura 10–12 por foto e por análise,
      inclusive retomada, timeout e falha, sem chat livre.
- [x] T5 — Reorganizar 13–17 e opções contextuais de verificação sem alterar
      semântica de revisão ou PDF.
- [x] T6 — Executar QA comparativo das 15 telas web (01–10, 13–17) em três
      viewports, E2E da jornada autenticada e gates frontend/backend; corrigir
      os P1/P2 encontrados.
- [ ] T7 — Conferir 11–12 em dispositivo com câmera real e obter a revisão
      visual independente final. O subchat de revisão adicional foi
      interrompido por limite de uso, sem parecer conclusivo.

As capacidades simuladas pelo protótipo que exigem backend novo serão
especificadas em entregas seguintes, não marcadas como prontas aqui.

## Correções após auditoria e pedido de 2026-10-08

- [x] T8 — Remover contadores/chips de cômodos da criação; iniciar roteiro
      válido e concentrar edição/atalhos no plano, com teste unitário e E2E.
- [x] T9 — Expor qualidade/orientação por imagem no DTO aditivo e mostrar
      recaptura contextual na captura; testar contrato e interface.
- [x] T10 — Manter a última orientação visível após carregamento tardio da
      miniatura, com regressão de layout/comportamento.
- [x] T11 — Oferecer respostas estruturadas específicas para umidade/fissura,
      preservando as três decisões e fallback para tipos desconhecidos.
- [x] T12 — Corrigir interpretação de timestamps UTC na UI e no PDF, com
      teste na virada do dia local.
- [x] T13 — Repetir gates backend/frontend, fluxo E2E e comparação visual
      móvel; documentar o que segue dependente de dispositivo/serviço real.
- [x] T14 — Fechar achados da revisão independente: contestação com motivo,
      recaptura ordenada por ID, UTC na origem da criação e tipos comuns no
      editor; repetir testes focados e gates completos.
