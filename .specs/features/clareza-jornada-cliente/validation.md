# Validação — clareza da jornada cliente

Data: 14/10/2026. Branch `claude/complemento-fotografico`.
U01–U04 implementadas nos commits recuperados. U05: gates/documentação concluídos;
checklist manual ampliado parcialmente aberto, não declarar homologação irrestrita.

## Gates conjuntos

Executados sobre o código final; comandos, logs, falhas intermediárias e correções
em `../complemento-fotografico-guiado/validation.md`.

- `env -u JWT_SECRET bash scripts/check-quality.sh`: exit0, backend1010
  contabilizados/1skip/0falhas, frontend582×2, lint/typegen/tsc/build, infra78.
- `env -u JWT_SECRET ./mvnw -Poracle-it verify`: exit0, mais18 ITs aprovados,
  encerramento limpo; Oracle em container local, não produção.
- `bash scripts/check-browser.sh` com projeto próprio/8184: exit0,
  comum229pass/1skip + falha2pass + Google6pass, desktop/mobile.

## Rastreabilidade

| Critério | Evidência / limite |
|---|---|
| UX01 | `progresso-jornada.test.ts`, Home/Ambientes/Captura; manual “2/4 com foto”, “2 de 6 cobertos”. Análise mantém percentual explicitamente de fotos analisadas |
| UX02 | progresso com denominador zero e foto insuficiente em testes; manual cobertura não equivale a aprovação |
| UX03 | `ChecklistScreen.test.tsx`, `RevisaoFinalDialog.test.tsx`, jornada E2E; manual “1 de 1 respostas registradas” junto de “1 não avaliado” |
| UX04 | `CapturaScreen.test.tsx` e E2E; entrada manual em duas salas existentes sem aviso de câmera |
| UX05 | testes do aviso e Escape; manual cancelamento conserva detalhe e foco, galeria funciona. Permissão física não homologada |
| UX06 | `PrepararEnvioSheet.test.tsx`, `RelatorioScreen.test.tsx`; manual zero pedidos: “registro e conhecimento”, não pede corrigir zero pontos |
| UX07 | `RelatorioScreen.test.tsx`; manual data da visita ausente e formalização separada |
| UX08 | `RelatorioScreen.test.tsx`/E2E; manual footer prioriza PDF/preparar envio, excluir fora da ação principal. Sem exclusão manual de dados reais |
| UX09 | copy de onboarding/Plano/Ajuda nos testes; onboarding/Plano manuais, sem promessa de diagnóstico. Ajuda não inspecionada manualmente nesta rodada |
| UX10 | `RevisaoFinalDialog.test.tsx`, jornada E2E; manual cancelamento, foco, checkbox obrigatório, lacunas e irreversibilidade antes do parcial |
| UX11 | layouts desktop/mobile, teclado e componentes aprovados; manual 390×844/1280×720, rolagem e foco. Leitor de tela/zoom200%/dispositivo real pendentes |
| UX12 | aviso de rascunho preservado no código/testes; aprovação operacional/jurídica NÃO realizada |

## Manual versus automação

Conferidos localmente onboarding, Home/novo imóvel, Plano, Ambientes, Captura,
checklist, Verificação, fechamento parcial, Relatório e preparar envio; original,
insuficiente, detalhe vinculado, resultado e resposta não avaliada. Conta/endereço
demo ou fictícios, imagens do projeto, IA mock. Nenhuma ação em produção.
PDFs comparativos: todas16 páginas de cinco fixtures foram vistas, além das
asserções de conteúdo/persistência/hash do gate.

Pendente de U05: leitor de tela real, zoom200%, câmera física e percurso manual
ampliado de dois pontos/adiar/retomar, Ajuda/política e todos os demais estados
(sem apontamentos/recusa do sistema etc.). A automação cobre estados adicionais,
mas não foi registrada como sessão manual. Não há ganho de acurácia demonstrado.

## Review e publicação

Revisão final local, sem agente independente autorizado. Corrigidas regressões
de teclado e contratos E2E de U01/U04; gates repetidos por completo.
Nenhum redesign/biblioteca nova ou alteração de cotas/meta de visão geral.
Política continua rascunho. Publicação/deploy foram autorizados posteriormente
nesta sessão; ativação do complemento e provider pago continuam separados.
