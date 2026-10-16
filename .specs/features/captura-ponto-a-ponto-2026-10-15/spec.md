# Captura ponto a ponto (15/10/2026)

## Evidência (produção, vistoria 326, Gemini real, 15/10)
- Quarto: 1ª foto de visão geral → 4 de 6 itens "cobertos"; 2ª → 5 de 6; 4ª → 6 de 6, sem nenhuma foto de detalhe.
- Banheiro: **1** foto de visão geral → 7 de 7 cobertos; o botão "Concluir Banheiro e avançar" já aparece.
- "Foto N" não seguia a ordem de envio (a foto 2 apareceu como "Foto 1"): `Vistoria.imagens` sem `ORDER BY`.
- Causa: `coberturaNovaPorFoto` (roteiro-captura.ts) cobre **todo** elemento que a IA lista em `elementosVisiveis`
  (E11 da spec anterior) e, em detalhe, também o alvo mesmo quando a IA não o viu.

## Decisão (delegada pelo dono: "ponto a ponto, conduzido, gradual")
1. **Visão geral não cobre item**: dá contexto à IA e registra achados, mas o checklist não avança.
2. **Uma foto avança um ponto**: foto de detalhe só cobre o **alvo** que o app pediu, e só se a IA o listar em
   `elementosVisiveis` (qualidade SUFICIENTE). Outros elementos que apareçam não contam.
3. Se a IA não vê o alvo, o chat diz qual item faltou e como enquadrar; o item continua pendente.
   Para não travar o cliente: a **2ª** foto suficiente para o mesmo alvo o cobre mesmo sem a IA listá-lo.
4. O app conduz: o próximo alvo é sempre o primeiro pendente na ordem do catálogo do ambiente.
5. Resposta da visão geral não afirma "consegui ver X, Y, Z" como cobertura.
6. Ordem das fotos: por id (envio), no backend (`@OrderBy`) e no front.
7. Prompt `gemini-visual-v4`: em DETALHE, `elementosVisiveis` só inclui `elementoAlvo` se estiver claramente enquadrado.

## Critérios de aceite
- AC-1: só visão geral → 0 itens cobertos, qualquer que seja `elementosVisiveis`.
- AC-2: detalhe com alvo X e X listado → só X coberto.
- AC-3: detalhe com alvo X, X não listado → X pendente; com 2ª foto suficiente do mesmo alvo → X coberto.
- AC-4: detalhe sem alvo → não cobre nada.
- AC-5: o chat de detalhe sem o alvo pede nova foto do item; o de visão geral não afirma cobertura.
- AC-6: fotos exibidas em ordem crescente de id.
