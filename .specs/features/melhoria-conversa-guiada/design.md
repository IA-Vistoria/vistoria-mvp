# Desenho — melhoria da conversa guiada

## Princípio

A interface traduz estados persistidos em mensagens; ela não transforma prosa do provider em decisão. A apresentação da captura, a verificação e a consulta em lote têm limites separados, testáveis por seus contratos. O desenho mantém as decisões AD-013/AD-014, os DTOs atuais quando possível e a referência visual V1.

## Decisões de desenho

1. **Texto e decisão.** `photo-reply.ts` continua escolhendo o ramo por estado/qualidade/confiança. `conversa-textos.ts` fornece frases fixas e funções puras com argumentos explícitos. `docs/architecture/conversa-guiada.md` define tom e matriz de estados. A saudação recebe índice estável da mensagem; não lê sessão internamente. Não exibir `respostaConversa` nesta entrega.
2. **Personalização por evidência.** Não inferir elemento/defeito de `tipo` ou `descricao`. Primeiro observar se `categoriaCodigo` existente é suficiente para uma frase específica que não invente elemento; para combinação elemento×defeito, acrescentar campos opcionais e normalizados ao DTO somente se houver fonte estruturada confiável nos dois providers. Sem essa fonte, usar variação neutra determinística e registrar a limitação; não ampliar o prompt por conveniência.
3. **Scroll e estado.** Um hook compartilhado mantém o pin ao fundo apenas quando o usuário já estava perto dele. O botão “Novas mensagens” representa atualização não vista, não força foco. A captura agrega andamento por ambiente; cada foto mantém status discernível em selo e texto para leitor de tela. Falha terminal e foto insuficiente têm mensagens próprias.
4. **Confirmação.** Folha controlada pela captura recebe ação, texto e acionador. `Esc`/cancelamento não executa ação; foco inicia em “Voltar”, fica contido e retorna ao acionador. A remoção só ocorre após confirmação, mantendo o comportamento transacional já existente.
5. **Verificação.** Preservar lista ordenada de todos os apontamentos e derivar pendentes/contagem, sem usar `pendentes.length` como denominador global. O `revisarLote` define o tempo real do indicador. Mensagens são anexadas à conversa após confirmação; a foto e metadados pertencem ao item ativo. Respostas ficam em rodapé responsivo com safe area. Não criar um segundo estado de decisão fora do que a API persiste.
6. **Consulta em lote.** Endpoint somente leitura sob a mesma autenticação/autorização da vistoria. A consulta filtra ambiente pertencente à vistoria e devolve `imagemId` + `ImagemAnaliseResponseDto`. Carregar imagens e observações numa consulta por coleção/prefetch ou outra estratégia comprovadamente limitada; não fazer N chamadas a `consultar(id)`. A consulta individual e reanálise permanecem. Polling do front é um ciclo sequencial por ambiente, com descarte de resposta tardia, backoff e parada terminal.
7. **Miniaturas.** Medir antes de alterar armazenamento ou HTTP. Na ausência de aparelho/medição representativa, AC-14 fica pendente com limitação explícita; não presumir benefício nem implementar endpoint preventivamente.

## Contratos e compatibilidade

O endpoint em lote deve usar a rota `GET /api/vistorias/{vistoriaId}/ambientes/{ambienteId}/analises`, retornando objetos `{ imagemId, analise }` ordenados como as imagens do ambiente. Ambiente inexistente/de outra vistoria não revela dados. O frontend conserva o formato de `ImagemAnaliseResponse` dentro de `analise`; análises antigas podem não ter campos opcionais. Status pendente/falhou têm resposta, sem 404 por falta de resultado. Testes de integração provam que a leitura não inicia inferência.

Os códigos opcionais de elemento/defeito não são requisito para entregar cópia mais coerente. Se uma fonte segura não existir sem mudança de prompt/provider (fora de escopo), o desenho usa `categoriaCodigo` apenas como categoria validada e templates neutros. Esse trade-off preserva verdade à custa de menor especificidade.

## Fluxo de erros

- Falha de upload ou leitura mostra mensagem próxima da tentativa afetada e uma ação recuperável, sem duplicar fotografia já confirmada.
- Falha de polling preserva o último estado verdadeiro, apresenta “não foi possível consultar” e permite reconsulta; nunca traduz falha de transporte em foto aprovada.
- Resposta tardia de análise/retry é descartada pela revisão/escopo corrente.
- Falha de revisão mantém item ativo e escolhas disponíveis para nova tentativa, sem avançar nem anunciar ambiente concluído.

## Validação

Cada tarefa de `tasks.md` começa com teste RED, obtém GREEN e fecha com gate direcionado. Ao final, `bash scripts/check-quality.sh`; testes de contrato, acessibilidade, E2E e matriz visual V1 conforme os componentes tocados. `validation.md` registra evidência real, não expectativa. Sem push/deploy nesta autorização.
