# Clareza da jornada cliente — spec

Data: 14/10/2026. Implementação local e gates concluídos; revisão manual ampliada
de acessibilidade/dispositivos pendente. Evidências em validation.md.
Base e auditoria: ../revisao-ux-complemento-fotografico-2026-10-14/audit.md.
Plano independente do backend comparativo. Pode ser entregue primeiro, mas não substitui
a prioridade P1 do complemento fotográfico. Nenhuma nova biblioteca ou redesign global.

## Objetivo

Tornar progresso, acesso às fotos, fechamento parcial e exportação compreensíveis
sem sugerir aprovação do imóvel ou confirmação de um problema.

## Escopo e critérios

| ID | Resultado observável | Tarefa |
|---|---|---|
| UX01 | Home/ambientes/captura nomeiam a medida: ambientes com foto, itens registrados ou etapa; sem percentual genérico concorrente. | U01 |
| UX02 | Uma foto enviada ou suficiente não equivale a ambiente integralmente vistoriado nem checklist aprovado. Zero denominador não vira 100%. | U01 |
| UX03 | “Não avaliado” conta como resposta registrada, não como confirmação; resumo e fechamento explicitam essa diferença. | U01 |
| UX04 | Ler chat/fotos e abrir galeria não exige aviso/permissão de câmera na entrada do cômodo. | U02 |
| UX05 | Câmera só é solicitada ao fotografar; recusa/cancelamento permite galeria e não perde contexto. Aviso local não afirma conceder permissão do sistema. | U02 |
| UX06 | Mensagem de exportação com zero pedidos registra o relatório sem pedir “correção dos 0 pontos”; singular/plural corretos. | U03 |
| UX07 | “Data da vistoria” vem de dataVistoria; dataConclusao de formalizado é rotulada formalização, não usada como data da visita. Data ausente é declarada. | U03 |
| UX08 | Footer prioriza baixar/preparar envio; excluir fica em Mais opções com confirmação e aviso de perda atuais. | U03 |
| UX09 | Tutorial/Plano/Ajuda explicam indícios/limites e a possibilidade de detalhe; não afirmam diagnóstico ou instruem assinar/não assinar. | U04 |
| UX10 | “Gerar relatório parcial” explica lacunas e irreversibilidade sem esconder consentimento; revisão humana continua explícita. | U01,U04 |
| UX11 | Toque44px, foco/teclado, contraste, reduced-motion e rolagem interna preservados; conteúdo legível em 390×844 e desktop. | U01–U05 |
| UX12 | Rascunho da política continua visível até aprovação operacional/jurídica; o plano não declara revisão legal concluída. | U04,U05 |

## Fora de escopo

Alterar modelos/provider/cotas, mudar META_VISAO_GERAL=4, reescrever PDF formalizado,
recalcular data antiga por suposição, redesign de todas as páginas, busca de histórico
sem evidência de necessidade, aprovação jurídica automática ou apagar aviso de rascunho.

## Sequência sugerida

U02 e U03 são entregas pequenas e independentes; U01 acompanha o novo checklist
quando o plano principal for executado, para evitar duas edições concorrentes.
U04 pode preparar copy neutra agora, mas só promete complemento disponível quando
a capacidade informada pelo backend for verdadeira. Gate e revisão manual em U05.

