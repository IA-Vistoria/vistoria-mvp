# Paridade visual V1 e conversa guiada

## Intenção e limite desta entrega

O usuário quer a experiência das 17 referências em `prototipo/v1/telas/`
no aplicativo real, sem regressão da jornada cliente → fotos → análise →
revisão → PDF. A conversa é personalizada por ambiente, foto e achados da
análise, mas permanece estruturada; não é chat livre.

## Ajustes solicitados após a auditoria de 2026-10-08

A solicitação atual prevalece sobre a composição literal da tela 07 do
protótipo: o cadastro do imóvel não deve oferecer uma segunda seleção de
cômodos. Ele coleta endereço e tipo, cria um roteiro inicial válido para o
contrato existente e leva ao plano (08), que passa a ser o único lugar para
adicionar, nomear e remover ambientes. Os atalhos do plano devem cobrir
quartos, banheiros e os demais ambientes comuns sem inventar leitura de
memorial.

Na captura, uma orientação contextual disponível deve permanecer visível
depois que a miniatura carregar. Quando a análise por imagem indicar
qualidade insuficiente e trouxer `orientacaoNovaCaptura`, a instrução de
refazer a foto tem prioridade sobre a orientação genérica de detalhes.
Na verificação, tipos de achado conhecidos recebem respostas estruturadas
específicas, mapeadas para as decisões e o campo `contexto` já persistidos;
outros tipos conservam o fallback seguro. Não há chat livre.

Datas UTC sem offset devolvidas pelo backend devem ser exibidas no horário
de São Paulo nas telas e no PDF, sem alterar timestamps persistidos.

Esta feature usa os contratos HTTP existentes. Não inventa leitura de
memorial, diagnóstico de qualidade, envio de e-mail ou disponibilidade de
flash/zoom quando o dispositivo ou backend não fornecerem esses recursos.
As capacidades novas são entregas separadas na sequência do V1 operacional.

## Referências e prioridade

1. Comportamento real comprovado pelo código e testes.
2. Esta spec e seu `design.md`.
3. `prototipo/v1/GUIA-HANDOFF-DEV.md`, HTML navegável e PNGs 01–17 como
   referência de hierarquia, posicionamento, tokens e linguagem.
4. A spec histórica `frontend-v1-conformance`, cujo `tasks.md` marcado não
   comprova que os critérios visuais foram aceitos.

## Critérios observáveis

### Fluxo e aparência

- [ ] A comparação de cada uma das 17 telas com sua referência é registrada
      no QA, com estados reais e limitações documentadas, sem diferença P1/P2
      aberta na hierarquia visual ou na interação.
- [x] Em 390×844, 768×1024 e 1440×900, as 15 telas web verificadas permanecem
      acessíveis sem corte, sobreposição, overflow horizontal ou CTA encobrindo conteúdo.
- [x] O roteiro (08) apresenta cabeçalho, orientação contextual honesta,
      ambientes editáveis em linhas individuais, inclusão explícita, atalhos
      e ação principal conforme o V1; 1 a 30 ambientes continuam persistidos
      pelo contrato atual.
- [x] A tela de ambientes (09) mantém todo o card de progresso, anel,
      etapas e ação visíveis e navegáveis em celular, sem colisão com a grade.
- [x] Os assets de marca e avatar da IA do V1 são usados onde a referência os
      prevê; os estados de erro, vazio e carregamento mantêm a mesma linguagem.
- [x] A rota de cadastro (07) coleta os dados do imóvel sem selecionar
      cômodos; o roteiro (08) concentra a seleção e não afirma que um
      memorial/planta foi lido enquanto o upload não estiver operacional.

### Conversa estruturada

- [x] Na captura (10), cada foto enviada aparece vinculada ao seu estado
      `PENDENTE`, `PROCESSANDO`, `CONCLUIDA` ou `FALHOU`; continuar fotografando
      não depende do resultado da IA.
- [x] Um achado de confiança MEDIA/ALTA com `mensagemGuiada` não vazia
      orienta a próxima foto ou o detalhe do mesmo ambiente. Ausência de
      achado, baixa confiança ou falha usa mensagem neutra, nunca uma
      observação inventada.
- [x] Ao recarregar/retomar a captura, a orientação é reconstituída a partir
      dos IDs de imagem e da API de análise; resultado tardio ainda pode
      atualizar o roteiro enquanto a tela estiver aberta.
- [x] A verificação (15) mostra foto, marcação quando disponível, texto
      contextual e escolhas estruturadas que mapeiam para os três tipos de
      revisão existentes; observação livre vira contexto de revisão, não
      conversa livre com IA.
- [x] Não se anunciam “luz boa”, “nítida”, “enviado”, “analisado” ou
      “concluído” sem sinal verificável do dispositivo ou backend.

### Preservação e validação

- [x] Login, Google, cadastro, roteiro, upload, revisão, formalização e
      download de PDF continuam funcionando com os payloads atuais.
- [x] Testes de unidade cobrem decisões da conversa e retomada; integração
      cobre API de análise e revisão com estados; E2E cobre 07→08→09→10 e
      telas autenticadas nos três tamanhos.
- [x] `npm run lint`, `npm test`, `npm run build` e `./mvnw test` passam.
- [ ] O QA visual registra medidas e capturas de telas autenticadas, e uma
      revisão independente aponta diferenças residuais antes de concluir.

## Não objetivos desta feature

- Chat livre ou geração de respostas após cada texto do usuário.
- Trocar endpoints, quebrar campos existentes dos DTOs, alterar autenticação
  ou criar migrations nesta fatia. Os dois campos aditivos da análise por
  imagem são a exceção prevista no desenho desta revisão.
- Simular recursos do protótipo que só alternam estado local: leitura de
  memorial, agendamento, e-mail à construtora, microfone, câmera com flash,
  zoom ou disparo automático sem capacidade real.
- Publicar, fazer push, merge ou alterar produção sem autorização própria.
