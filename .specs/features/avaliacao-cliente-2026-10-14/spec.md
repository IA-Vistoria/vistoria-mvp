# Experiência confiável de vistoria — proposta após auditoria

Status: execução autorizada em 14/10/2026 por “prossiga e quando o token estiver
acabando faca esse checkout”. Base `2b38d52`; checkout significa passagem de contexto
(handoff), não troca de branch. Critérios continuam pendentes até evidência em validation.

Atualização de 14/10: implementação local e evidências finais registradas em
`validation.md`; T16 tem revisão operacional/jurídica pendente e AC23 não está
integralmente aprovado pelo gate deste host. Usuário autorizou push/PR após perguntar
pelo andamento; essa autorização não inclui merge do PR nem deploy.

A autorização inclui a implementação local deste plano, testes e commits locais,
sem push, PR, deploy, produção, novos worktrees ou subagentes. `tlc-spec-driven` não
foi localizada; fallback registrado: spec → design → tasks → ledger/validation,
TDD e gates existentes, sem editar LESSONS ou alegar execução do TLC ausente.

## Objetivo

Permitir que o cliente documente o imóvel com menos atrito, compreenda o resultado
de cada foto, revise conscientemente as limitações e exporte evidências rastreáveis.
Preservar a identidade visual atual e a arquitetura Spring/Next, sem chat livre novo.

## Decisões propostas

1. A conversa é a região principal da captura; checklist completo fica sob demanda.
2. Cada resultado fala sobre sua foto. Somente a instrução atual fala do próximo passo.
3. O caminho recomendado é fotografar → analisar → feedback → repetir ou próximo.
   Continuar enquanto analisa permanece opção secundária, explicitamente assíncrona.
4. Registrar foto, considerar cobertura e confirmar achado são estados distintos.
5. Manter `META_VISAO_GERAL = 4`, pulo após foto suficiente, alvos únicos e dispensa.
   Não alterar a decisão vigente de alvo suficiente contar como registro dirigido.
6. Parcialidade é permitida e visível, não equivale a aprovação do imóvel.
7. Toda instrução do chat vem da aplicação (AD-014), inclusive na verificação.
8. PDF é resumo de registros assistidos, não laudo pericial nem assinatura digital.
9. Na primeira entrega, não calcular prazo personalizado usando datas do app.
10. Trabalho local futuro pode ter commits por tarefa após gates; sem push/deploy/produção.

## Critérios observáveis e rastreabilidade

| AC | Critério | Tarefas |
| --- | --- | --- |
| 01 | Em 360×640 e 390×844 sem teclado virtual, conversa de captura tem ≥40% da altura útil da viewport, sem sobreposição; CTA alcançável | T01,T02 |
| 02 | Checklist compacto mostra alvo, quantidades e pendências; painel completo permite selecionar/dispensar/reverter com teclado e toque ≥44px | T02,T06 |
| 03 | Selecionar alvo, terminar outra análise ou dispensar item não muda texto factual de resultado já exibido | T03 |
| 04 | Resultado suficiente confirma registro; insuficiente pede repetir o mesmo alvo; falha oferece retry; pendente não é coberto | T03,T04 |
| 05 | Sem próximo pendente mas com item em análise, app não afirma checklist completo | T04 |
| 06 | Recarga recupera coerentemente fase, fotos/dispensas e alvo; galeria multifoto não herda alvo único | T04 |
| 07 | Home/ambientes/checklist diferenciam fotos enviadas, evidências suficientes e pendências sem chamar lacuna de “tudo certo” | T05,T09 |
| 08 | Perguntas e comandos de captura/verificação são templates locais; dados maliciosos do provider não viram instrução | T03,T07 |
| 09 | Decisão sobre achado exige foto carregada; falha de imagem tem retry; foto integral e demais evidências são acessíveis | T07 |
| 10 | Contexto pode ser cancelado sem perder decisão; rever item/última resposta é explícito e funciona após recarga | T08 |
| 11 | Última fala/evento é anunciado sem reler toda conversa; foco e Escape previsíveis; reduced-motion respeitado | T06,T07,T08 |
| 12 | Antes de formalizar, mostrar respostas/ausências/insuficiências; pessoa confirma documento parcial conscientemente | T09 |
| 13 | Formalizar mantém autorização, idempotência e imutabilidade; não reapresentar “não avaliado” como confirmado | T09,T11 |
| 14 | PDF tem identificação e paginação, não gera página só de aviso e mantém títulos junto ao conteúdo | T10 |
| 15 | Fotos do documento têm IDs legíveis e referência aos apontamentos; foto integral não é substituída pelo recorte | T11 |
| 16 | PDF registra cômodo sem foto, evidência insuficiente, dispensa e decisão humana sem prosa imperativa do provider | T11 |
| 17 | Não exibir data-limite/“prazo encerrado” derivado de criação, análise, agendamento ou formalização | T12 |
| 18 | Exportação tem operação única, preview e cancelamento; não diz enviado/copiado sem confirmação da respectiva operação | T13 |
| 19 | Rotas incompatíveis com estado têm redirecionamento seguro; leitura com falha permite retry/retorno; GET não submete | T14 |
| 20 | Ajuda/perfil/formulários não transbordam em 360px; reset sem token dá saída direta; alterações não salvas são protegidas | T06,T14,T16 |
| 21 | Listas paginadas não apresentam contagens de página como total nem perdem agendadas em páginas posteriores | T15 |
| 22 | Privacidade descreve fatos verificáveis e limitações; aprovação jurídica não é inferida; fontes legais identificadas | T16 |
| 23 | Gates locais e matriz de cenários discriminantes passam; limitações de Oracle/IA/device reais ficam declaradas | T17 |

## Fora da primeira entrega

Nova IA conversacional, notificações reais, cobrança, aplicativo nativo, vídeo,
diagnóstico elétrico/estrutural, assinatura digital/certificação pública, produção,
fila offline durável e rastreamento de obras/correções.

Incrementos candidatos para specs separadas: data efetiva de entrega; testes manuais
de itens não visuais; histórico pesquisável; acompanhamento de pendências; fila offline
com avaliação de privacidade e idempotência. Não aprovar todos implicitamente ao
implementar uma correção desta proposta.
