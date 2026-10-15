# Clareza da jornada cliente — desenho

Estado: implementado localmente; evidências e limites em validation.md.

## 1. Medidas explícitas, não um percentual de “aprovação”

Home: substituir percentualReal ponderado (25/50/75) por status da etapa + contagem
“N de M ambientes com foto”. Em revisão: “N de M respostas registradas”, mais
“X não avaliados”; formalizado: “Relatório formalizado”. Não mostrar 100% de aprovação.
Ambientes: contagem com/sem fotos e indicador de análise/insuficiência existentes.
Captura: header conta fotos; checklist conta itens registrados/dispensados/em análise.
Não repetir no header o percentual baseado no número de gerais como se fosse cobertura.
Se houver barra, aria-label explicita dimensão/denominador; removê-la é preferível a
unificar medidas diferentes numa fórmula arbitrária.

Reutilizar resumo-evidencias.ts e classificarDecisao/listarApontamentos. Novo módulo
puro progresso-jornada.ts somente para apresentação:
~~~typescript
interface ProgressoJornada { etapa: string; resumo: string; naoAvaliados: number }
function resumirProgressoJornada(vistoria: VistoriaResponse): ProgressoJornada;
~~~
Não altera estado persistido ou regra backend de formalização. Complementos opcionais
entram como contagem separada quando a API os trouxer; ausência não significa resolvido.

## 2. Câmera sob intenção

AmbientesScreen.openRoom navega sempre à captura, sem camera-permission gating.
Captura continua com leitura/galeria disponíveis. CameraPermissionSheet, se mantido,
é explicação acionada pelo botão fotografar e tem rótulo “Continuar para a câmera”,
não promessa de concessão nativa. grantCameraPermission deve virar estado de aviso
lido com nome honesto ou ser removido se não houver uso; não consultar credenciais.
Permissão efetiva é do navegador/sistema ao abrir input capture; nenhuma abertura
automática ao montar tela. Cancelar retorna ao acionador; galeria não segue bloqueada.
Compartilhar essa política com ComplementoCaptureSheet sem dois avisos sobrepostos.

## 3. Exportação fiel ao conteúdo

report-export.montarMensagemEnvio:
- pedidos=0: “Encaminho o relatório para registro e conhecimento”, sem pedido de correção.
- pedidos=1/>1: redação atual adequada em singular/plural.
- dataVistoria presente: “vistoria realizada em ...”.
- somente dataConclusao em RELATORIO_DISPONIVEL: “relatório formalizado em ...”.
- sem dataVistoria: a tela indica “Data da vistoria não informada”; não inventar a data
  da visita a partir de criação/conclusão. Código de verificação e exclusões continuam.

RelatorioScreen apresenta ambas datas com nomes quando presentes. Footer com ação
principal Baixar PDF, secundária Preparar envio; Mais opções abre menu acessível e
contém excluir, com confirmação existente. Preservar share/download/copy honestos,
busy único, cancelamento da share sheet e fallback sem clipboard/Web Share.
Não refazer PDF antigo nem usar esta tarefa para atualizar bytes persistidos.

## 4. Conteúdo contextual e parcialidade

Onboarding/Plano/Ajuda: “A análise identifica indícios visíveis nas fotos. Confira os
pontos no local; se algo não ficar claro, registre outro ângulo ou sua dúvida.”
Ajuda ensina geral/detalhe sem exigir aproximação em situação que exige foto ampla.
Plano substitui aconselhamento sobre assinatura por orientação neutra sobre reunir
registros e buscar avaliação adequada; não alegar garantia/decadência jurídica nova.
Fechamento: “Gerar relatório parcial” quando há lacuna, com resumo explícito dos
ambientes sem fotos aproveitáveis/pontos não avaliados; preserva checkbox obrigatória.
Frase de retorno “Continuar: Sala” evita gênero/preposição incorretos. O redesenho de
chips de escolha de cômodos fica fora desta entrega, salvo ajuste mínimo comprovado.

Política continua rascunho, com pendência humana documentada; nenhuma alteração que
pareça aprovação. Imagens, tokens e layout de prototipo/v1 preservados.

## Integração

Não trabalhar C09/C10 e U01/U02 simultaneamente nos mesmos arquivos. Aplicar o plano
secundário primeiro ou após contratos principais, revalidando junto. U03 é isolado.
Feature flag/capacidade falsas não permitem que tutorial prometa comparação ativa.

