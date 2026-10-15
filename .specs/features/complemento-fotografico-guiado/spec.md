# Complemento fotográfico guiado — spec

Data: 14/10/2026. Estado: implementação local e gates concluídos; homologação
física/acessível e de precisão real pendente. Ver validation.md e handoff.md.
Pedido atual autoriza gerar o plano; não autoriza execução, publicação, deploy ou IA paga.
Fonte de experiência: ../revisao-ux-complemento-fotografico-2026-10-14/audit.md e 34 capturas em evidencias/.
Base inspecionada: f0d9153259393d5e38c272806cb3e759ba90daf5; origin/main d4e55e0 tem árvore idêntica.
As decisões abaixo são recomendações técnicas para revisão, não aprovações atribuídas ao usuário.

## Problema e resultado esperado

O roteiro sabe quais elementos faltam fotografar, mas não oferece uma segunda foto
ligada à dúvida detectada. Cobrir paredes não significa esclarecer um indício na parede.
Hoje ImagemAnaliseService faz uma chamada por foto; SolicitacaoAnaliseIa com uma lista
não garante comparação conjunta. O ID a-imagem-indice da consolidação depende do
representante e pode mudar. A primeira resposta e as fotos não podem desaparecer
quando chega um detalhe melhor.

A pessoa deve entender o que chamou atenção, onde fotografar, por que um detalhe
ajuda e o que mudou depois. Mais imagens não garantem maior precisão: a comparação
pode reforçar o indício, não sustentá-lo nas imagens ou permanecer inconclusiva.

## Fluxo recomendado

Foto → resultado com título/localização por ponto → escolher um ponto →
“Fotografar detalhe deste ponto” ou “Continuar roteiro” → conferir alvo e foto original →
enviar uma foto → comparar original e detalhe → mostrar resultado com limites →
resposta humana → retomar exatamente o roteiro ou a revisão.

A ação também existe em Checklist e Verificação. Câmera e galeria são alternativas.
Cancelar antes do envio não reabre nem altera a vistoria. Ao enviar a partir da revisão,
reabrir atomicamente, preservando análises individuais, resposta anterior e referência.
A pessoa não precisa refotografar cômodos que já registrou.

## Escopo

- Complemento explícito, uma imagem por envio, ligado ao achado de origem.
- Comparação multimodal real de duas imagens na mesma chamada, somente nos
  providers que implementarem o contrato; mock determinístico para desenvolvimento.
- Histórico das comparações, original e manifestações anteriores preservados.
- Cobertura dos elementos separada de pontos a esclarecer e respostas humanas.
- Recuperação de falha, concorrência, retomada e autorização no backend.
- PDF novo mostra evidências relacionadas, comparação e resposta humana separadas.
- Validação futura inclui experiência manual, além dos gates técnicos.

## Fora de escopo

Chat livre, redesenho visual integral, novo cadastro global de defeitos, análise de
todas as fotos do imóvel a cada upload, diagnóstico estrutural/causal, promessa de
acurácia, revisão jurídica, mudança da meta de quatro gerais, novas cotas de upload,
retroprocessamento de históricos, edição de PDF formalizado, push/PR/deploy automático.
O VLM legado não ganha suporte fictício; permanece indisponível para este recurso.

## Critérios observáveis e rastreabilidade

| ID | Critério | Tarefa |
|---|---|---|
| AC01 | Cada ponto do resultado tem título/localização e seleção individual; dois pontos não viram um alvo genérico. | C08,C09 |
| AC02 | Complementar é opcional; continuar/cancelar conserva etapa, alvo, fotos e não escreve antes do envio. | C08,C09,C10 |
| AC03 | Foto original e nova têm vínculo persistente, mesma vistoria/ambiente e referência validada pelo servidor. | C01,C02 |
| AC04 | Referência sobrevive à mudança de representante; snapshot/hash impede vínculo com análise diferente. | C01,C02,C06 |
| AC05 | Original, análise original e respostas anteriores não são substituídos por complemento. | C01,C05,C06 |
| AC06 | Provider recebe original e detalhe na mesma requisição, com papéis distintos e um achado-alvo. | C03,C04,C05 |
| AC07 | Dados inválidos, região diferente/incerta ou qualidade insuficiente não reforçam indício. | C03,C04,C05 |
| AC08 | Resultado distingue REFORCA_INDICIO, NAO_SUSTENTA_INDICIO e INCONCLUSIVO; nenhum equivale a confirmação humana. | C03,C06,C08,C11 |
| AC09 | Subir foto pela revisão reabre apenas no envio bem-sucedido; rollback não perde revisão ou arquivos. | C02,C10 |
| AC10 | Formalizado/aguardando IA bloqueia novas escritas; proprietário, cotas e version são validados. | C02,C05,C06 |
| AC11 | Duplo clique/retry de upload com a mesma solicitação não cria foto/chamada extra; chave repetida com conteúdo diferente dá conflito. | C02,C05,C07 |
| AC12 | Galeria com mais de um arquivo não atribui o mesmo ponto a todos: rejeita seleção e explica “uma foto por ponto”. | C07,C09 |
| AC13 | Falha oferece nova tentativa limitada; insuficiente libera interface e oferece outra foto opcional, sem loop obrigatório. | C05,C08,C09 |
| AC14 | Retomada busca estado do servidor; resultado atrasado não responde outro ponto/tela nem grava sobre tentativa mais nova. | C05,C07,C09 |
| AC15 | Só achados do detalhe explicitamente relacionados e validados juntam-se ao ponto; novos pontos permanecem separados. | C03,C06 |
| AC16 | Comparação nova exige ciência/resposta humana atualizada, preserva a anterior e não resolve automaticamente o checklist. | C06,C10 |
| AC17 | Item coberto pode receber complemento; cobertura e esclarecimento usam contagens e estados distintos. | C08,C09,C10 |
| AC18 | Original/detalhe podem ser vistos inteiros; área marcada de uma imagem não é projetada sobre a outra. | C09,C10,C11 |
| AC19 | Toque >=44px, teclado, foco de retorno, anúncio só da fala nova, rolagem interna, zoom e reduced-motion preservados. | C09,C10,C12 |
| AC20 | Nova formalização inclui histórico/resultados inconclusivos sem esconder a suspeita original ou transformar IA em laudo técnico. | C06,C11 |
| AC21 | PDF já formalizado mantém bytes/hash/download; nenhum backfill ou regeneração silenciosa. | C02,C11 |
| AC22 | Contratos sem complemento e JSON antigos continuam legíveis; migrations novas funcionam em H2 e Oracle local. | C01,C03,C06,C11 |
| AC23 | Provider incompatível/recurso desativado não exibe captura vinculada enganosa nem degrada a captura existente. | C03,C04,C07,C09 |
| AC24 | Jornada manual móvel valida escolher entre dois pontos, esclarecer, adiar, retomar e fechar parcialmente sem recaptura obrigatória. | C12,C13 |
| AC25 | Ganho de precisão só é afirmado após avaliação de pares reais anotados; mock/E2E prova fluxo, não acurácia. | C13 |

## Defaults recomendados e limites

Uma comparação usa original + um detalhe; outro detalhe gera novo registro histórico
com a mesma origem, não substitui os anteriores. Uma comparação ativa por origem.
Cotas atuais: 30 fotos/ambiente e 120/vistoria; retry técnico conserva o limite existente.
Após resultado inconclusivo, oferecer “Tentar outro ângulo” e “Continuar sem esclarecer”,
sem marcar resolvido nem abrir câmera automaticamente. Não adicionar limite comercial
novo por ponto sem decisão futura.

Copy de IA sempre em templates da aplicação (AD-014). Descrição livre do provider
é observação atribuída e escapada, nunca ordem ou URL executável. Sem aconselhar
abrir equipamento elétrico, acessar altura ou fazer intervenção para conseguir imagem.

Homologação com provider real, custo/latência e câmera física é etapa separada,
dependente de autorização específica; não é condição escondida de testes locais.

