# Plano de implementação após a revisão de experiência

Data: 14/10/2026. Status: proposta documental, nenhuma implementação iniciada.
Auditoria de origem: [audit.md](audit.md). Capturas: evidencias/.
Base: f0d9153; origin/main d4e55e0 possui árvore idêntica, verificada nesta sessão.

## Prioridade 1 — Complemento fotográfico guiado

[Spec](../complemento-fotografico-guiado/spec.md),
[desenho](../complemento-fotografico-guiado/design.md),
[13 tarefas](../complemento-fotografico-guiado/tasks.md).

A novidade principal não é só um botão de upload: é ligar a nova foto à dúvida
original e comparar ambas na mesma chamada de IA. O resultado explica se o indício
foi reforçado, não sustentado nas fotos ou segue inconclusivo. Fotos/análise/respostas
anteriores são preservadas; só a pessoa confirma sua resposta. O PDF apresenta esse
conjunto e as limitações; documentos formalizados permanecem imutáveis.

Fluxo: foto → ponto localizado → detalhe opcional → comparação → resposta humana →
retomar roteiro/revisão. Sem recaptura obrigatória para cada ponto, sem promessa de
precisão baseada em mock e sem abrir câmera automaticamente.

## Prioridade 2 — Clareza da jornada cliente

[Spec](../clareza-jornada-cliente/spec.md),
[desenho](../clareza-jornada-cliente/design.md),
[5 tarefas](../clareza-jornada-cliente/tasks.md).

Contagens compreensíveis, consulta/galeria sem exigir câmera, exportação sem “correção
dos 0 pontos”, datas de vistoria/formalização diferenciadas, exclusão menos destacada,
copy neutra e fechamento parcial claro. Não redesenha integralmente as páginas.

## Ordem recomendada

O principal é P1. Começar C01,C03,C04,C02,C05,C06,C07,C08,C09,C10,C11,C12,C13;
as dependências exigem porta/provider antes do endpoint que verifica capacidade.
U02/U03 são entregas curtas possíveis antes do principal se for desejado; U01/U02
tocam captura e devem ser executadas antes ou depois de C09/C10, nunca simultaneamente.
Ao integrar ambos, executar gates conjuntos novamente, não somar resultados antigos.

Execução futura recomendada na mesma sessão, tarefa a tarefa, preservando contexto.
Não iniciar execução a partir deste pedido de planejamento nem criar agente/worktree.
Plano inclui testes RED/GREEN e comandos futuros: nenhum teste/build/lint de produto
foi executado para elaborar estes documentos.

## Limites e decisões propostas

- Uma foto por ponto por envio, comparação de duas imagens e histórico por tentativa.
- Snapshot/hash da análise individual de origem, não ID mutável do representante.
- Até três retries técnicos conforme regra existente; após falha pode continuar
  explicitamente com limitação registrada. Insuficiente não significa “resolvido”.
- Feature flag desligada por padrão; VLM legado indisponível para comparação.
- IA real paga, homologação de precisão e câmera física exigem autorização separada.
- Push, PR, merge, deploy e ativação em produção não estão autorizados nesta entrega.
- Política de privacidade continua pendência operacional/jurídica, não se esconde rascunho.
- TLC/backend-design ausentes neste ambiente: planejamento seguiu AGENTS/.specs,
  brainstorming/writing-plans, coordenadoras backend/frontend e revisão local.
  Não houve revisão independente por agente.

Os 37 critérios (25 principais + 12 de clareza) estão ligados às tarefas.
A auto-revisão documental e suas limitações serão registradas em plan-review.md.

