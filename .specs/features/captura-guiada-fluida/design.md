# Design — captura guiada e fluida

## Fluxo

```text
visão geral 1..4 ── análise suficiente ──> [pular para detalhes]
       │                                             │
       └── insuficiente ──> refazer visão geral      ▼
                                         item pendente selecionado
                                                   │
                                            foto com alvo
                                                   │
                         ┌──── insuficiente ────────┴──── suficiente ────┐
                         ▼                                                ▼
                    repetir o item                              cobrir o item
                                                                         │
                                                               próximo / concluir
```

O botão de câmera sempre representa uma única próxima ação. A galeria pode
aceitar múltiplos arquivos, mas o alvo é omitido nessa situação para não marcar
acidentalmente vários arquivos como evidência do mesmo item.

## Backend

`ImagemVistoria.elementoAlvo` é uma coluna opcional, criada por V19. O comando
de upload valida que o código é um `ElementoInspecao` do catálogo do ambiente e
o inclui em `EvidenciaAnaliseIa` para que o provider receba o contexto.

`AmbienteVistoria.elementosDispensados` é uma coleção de enum persistida pela
tabela V20 específica de H2/Oracle. O endpoint PUT substitui a coleção completa
e é autorizado pelo mesmo dono e estado de rascunho usados no upload. O mapper
de resposta expõe os códigos e o serviço de análise exclui-os de
`faltaFotografar`.

## Frontend

`roteiro-captura.ts` é a fonte única para etapa, estado, cobertura por foto,
próximo alvo, texto do botão e instrução controlada. `CapturaScreen` apenas
fornece dados e executa as ações de upload/dispensa; `RoomChecklistBar` só
renderiza os estados. Isso evita que regras concorrentes se espalhem entre
componentes.

Para uma foto suficiente com alvo, a cobertura calculada inclui explicitamente
o alvo, além dos `elementosVisiveis` retornados pela análise. Assim a decisão da
pessoa é preservada quando o modelo deixa de reconhecer um item óbvio. A foto
insuficiente não entra nessa união.

## Conversa, interação e erros

As mensagens são templates locais: “Marquei X no checklist. Próximo: Y.”,
“Ainda não consegui avaliar X; tente outra foto...” e equivalentes para visão
geral. Texto do provider continua sendo dado não confiável e não decide a ação.

Em análise, a tela mostra indicador de digitação e conserva a ação de recarga
já existente. Falhas de upload, consulta e dispensa usam o `ProblemDetail` da
API. Remover uma foto atualiza imediatamente o dado local, e o roteiro volta a
calcular a cobertura a partir das fotos restantes.

## Validação

Cada tarefa inicia com RED e teste direcionado; migrations são exercitadas pela
suíte Spring/H2. O encerramento roda o gate canônico
`bash scripts/check-quality.sh`, registra comandos e resultados em
`validation.md` e atualiza o handoff em `STATE.md`.
