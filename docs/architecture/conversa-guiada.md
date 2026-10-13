# Tom da conversa guiada

A Lente fala em português brasileiro, com “você”, frases curtas e instruções concretas. Não diagnostica a estrutura, promete segurança nem transforma ausência de achados em aprovação do ambiente. O estado, a certeza e as opções de revisão pertencem à aplicação (AD-014); observações do provider são dados sujeitos a validação.

| Situação | Mensagem deve comunicar |
| --- | --- |
| Início do ambiente | Visão geral e o que fotografar primeiro |
| Foto pendente/processando | Quantas fotos estão em análise; a captura pode continuar |
| Foto suficiente sem achados | Nada visível **na área da foto**, sem conclusão sobre o ambiente inteiro |
| Achado médio/alto | Há apontamento visual para a pessoa conferir |
| Sinal de baixa confiança | Precisa de outra evidência; não nomear defeito como certo |
| Foto insuficiente | Por que refazer e como enquadrar, sem reprovar o ambiente |
| Análise falhou | Não foi possível analisar; oferecer nova tentativa |
| Retomada da verificação | Quantos itens do total já foram respondidos |
| Verificação | Foto, contexto, escolhas auditáveis e confirmação real da API |

Os textos fixos e suas variações estáveis ficam em `conversa-textos.ts`; a decisão de qual ramo mostrar fica em `photo-reply.ts` e nas telas. Nome da pessoa é local ao frontend, opcional e não é enviado à IA. Textos livres do modelo não controlam próximo passo ou decisão.
