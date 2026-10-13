# IA Gemini direta e respostas coerentes

## Problem Statement

O backend depende hoje do Gemini hospedado na OCI. O usuário escolheu Google AI
Studio para testar um modelo externo. Trocar o modelo não resolve sozinho
contradições entre confiança, conversa, cobertura e resultado consolidado.

## Goals

- Integrar Gemini por chave exclusivamente no servidor, preservando OCI e banco.
- Impedir falsa certeza, aprovação por descarte de achados e decisões de revisão
  inventadas pelo modelo.
- Melhorar orientação, consolidação e preparação visual com testes determinísticos.
- Preparar comparação objetiva, sem alegar superioridade antes da avaliação real.

## Out of Scope

Deploy, push, PR, migrations, alteração do banco, leitura de wallets, chamadas
pagas e envio de fotos reais. Chat livre, diagnósticos estruturais conclusivos e
garantia de identificação de defeitos ocultos também estão fora do escopo.

## Assumptions & Open Questions

- O usuário autorizou execução local contínua; não há necessidade de novas
  aprovações de rotina para spec, plano, código ou testes.
- OCI permanece padrão até ativação explícita de `APP_IA_PROVIDER=gemini`.
- Modelo configurável; a documentação consultada oferece `gemini-3.8-flash`.
- Não há chave recebida; configuração real será inserida pelo usuário localmente.
- Ausência de achados significa apenas ausência de sinais visuais na foto.

Open questions: none para implementação local; chave e benchmark real pendentes.

## User Stories

### US-1 — Selecionar IA externa

- AC-1: WHEN o provedor for Gemini, o backend SHALL usar apenas a API Google
  via HTTPS e header de chave, sem depender de credenciais OCI.
- AC-2: WHEN a chave estiver ausente, o backend SHALL falhar com mensagem segura;
  o segredo SHALL nunca constar em URL, logs, DTO público ou frontend.
- AC-3: WHEN a resposta estiver bloqueada, truncada ou inválida, o backend SHALL
  sinalizar falha, sem retornar observação vazia como aprovação.
- AC-4: WHEN houver 429/5xx transitório, o cliente SHALL limitar as tentativas;
  erros de autenticação e timeouts SHALL não provocar retries cegos.

### US-2 — Entender a foto sem falsa certeza

- AC-5: WHEN a foto for insuficiente ou o achado tiver confiança baixa, a conversa
  SHALL priorizar limitação e nova captura, sem afirmar o texto livre da IA.
- AC-6: WHEN não houver achados, a conversa SHALL declarar o escopo visual da foto,
  sem afirmar integridade de todo o ambiente.
- AC-7: WHEN o usuário verificar um achado, as opções SHALL vir do catálogo
  determinístico da aplicação e SHALL preservar o significado de cada decisão.
- AC-8: WHEN uma resposta OCI contiver um achado com escala inválida, o backend
  SHALL rejeitar a resposta inteira, sem descartar silenciosamente o achado.

### US-3 — Evidência e resultado consistentes

- AC-9: WHEN achados forem consolidados, gravidade e confiança SHALL corresponder
  à mesma evidência representante; localizações explicitamente distintas SHALL
  não ser unificadas.
- AC-10: WHEN existirem fotos insuficientes sem defeitos comprovados, o resultado
  SHALL permanecer inconclusivo em vez de aprovado por uma única foto suficiente.
- AC-11: WHEN a cobertura for calculada, fotos insuficientes SHALL não contar como
  elementos fotografados; evidências de detalhe SHALL não cobrir visão ampla.
- AC-12: WHEN uma imagem JPEG tiver EXIF, IA e PDF SHALL usar a mesma orientação
  visual antes de calcular/renderizar coordenadas normalizadas.

### US-4 — Comparar qualidade

- AC-13: WHEN a avaliação offline for executada, o relatório SHALL separar
  precisão, recall e falsos positivos; ausência de dados reais SHALL ficar explícita.
- AC-14: BEFORE declarar conclusão, os gates SHALL passar e limitações de API
  real, câmera, qualidade visual e Oracle SHALL ser registradas.

## Edge Cases

Chave ausente, erro 403/429/503, recusa, ausência de candidatos, JSON inválido,
enum desconhecido, coordenada degenerada, foto escura, achado de baixa confiança,
fotos amplas repetidas, duas portas distintas, imagem com EXIF e resposta adversarial.

## Requirement Traceability

| Critério | Tarefa | Evidência verificada em validation.md |
|---|---|---|
| AC-1 | T1 | contrato HTTP |
| AC-2 | T1 | seleção e chave |
| AC-3 | T1 | resposta inválida |
| AC-4 | T1 | tentativas limitadas |
| AC-5 | T2 | resposta adversarial |
| AC-6 | T2 | escopo visual |
| AC-7 | T2 | catálogo de decisões |
| AC-8 | T2 | parser OCI |
| AC-9 | T3 | consolidação |
| AC-10 | T3 | cálculo de resultado |
| AC-11 | T4 | contexto de cobertura |
| AC-12 | T5 | orientação EXIF compartilhada |
| AC-13 | T6 | fixtures offline da avaliação |
| AC-14 | T7 | validation.md e gate integrado |

## Success Criteria

Todos os critérios acima possuem testes ou evidência verificável. Não há segredo
versionado, nem chamada externa nos testes. Ativação e benchmark real continuam
pendentes até chave local e autorização específica de custo/fotos.
