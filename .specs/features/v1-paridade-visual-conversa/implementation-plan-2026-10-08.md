# Ajustes finais da V1 — plano de implementação

> Execução neste chat, tarefa por tarefa, com teste falhando antes de cada alteração de produção. Nenhum commit ou publicação sem pedido específico.

**Objetivo:** eliminar a seleção duplicada de cômodos e resolver as falhas de orientação guiada e data constatadas na auditoria local.

**Arquitetura:** preservar `POST /vistorias`, `PUT /roteiro` e os três valores de decisão da revisão. Acrescentar apenas os dados de qualidade já existentes ao GET da análise por imagem; usar o plano como editor único do roteiro. Interpretar os timestamps persistidos como UTC apenas na apresentação.

**Stack:** Next.js 16/React/Vitest/Playwright e Java 21/Spring Boot/JUnit.

**Spec:** `.specs/features/v1-paridade-visual-conversa/spec.md` e `design.md`.

## Restrições globais

- Não criar chat livre, leitura de memorial, capacidade de câmera fictícia ou chamada OCI real.
- Preservar os três arquivos já modificados na worktree antes deste pedido.
- Não alterar schema, dados persistidos, rotas existentes ou semântica das decisões de revisão.
- Validar com testes focados, depois `npm run lint`, `npm test`, `npm run build`, `./mvnw test` e E2E local.

## Foco de revisão

- Imóvel comercial não deve receber quartos ou cozinha por padrão: cobrir em teste de criação.
- Plano com cômodo repetido deve criar nome único e tipo correto: cobrir em teste do editor.
- Análise pendente/sem orientação não deve pedir recaptura: cobrir em teste do DTO e captura.
- Orientação depois de carregar a miniatura deve ficar no fim do chat sem bloquear fotos: cobrir em teste da captura e E2E.
- Tipo desconhecido deve manter decisões estruturadas seguras e datas próximas de meia-noite devem usar o dia local: cobrir em testes de verificação/relatório.

## T8 — Cadastro e roteiro único

**Arquivos:** `ImovelNovoScreen.tsx` e teste; `PlanoScreen.tsx` e teste; `e2e/captura.spec.ts`/layout conforme necessário.

- [x] Testar que a criação não exibe contadores/chips, envia roteiro inicial válido e leva ao plano; testar apartamento e comercial. Rodar teste focado e confirmar falha.
- [x] Testar que o plano adiciona segundo quarto/banheiro com nome único e tipo correto. Rodar e confirmar falha.
- [x] Remover os controles duplicados da criação, ajustar cópia e atalhos do plano. Rodar testes focados até passarem.

## T9 — Orientação de recaptura por imagem

**Arquivos:** `ImagemAnaliseResponseDto.java`, `VistoriaControllerTest.java`, `types.ts`, `CapturaScreen.tsx` e teste.

- [x] Testar o GET com qualidade insuficiente/orientação e com análise pendente. Rodar JUnit focado e confirmar falha.
- [x] Testar captura priorizando instrução de refazer somente para foto insuficiente. Rodar Vitest focado e confirmar falha.
- [x] Acrescentar campos ao DTO e consumi-los na captura. Rodar os testes focados até passarem.

## T10 — Orientação visível após miniatura

**Arquivos:** `CapturaScreen.tsx`, `CapturaScreen.test.tsx` e E2E da captura.

- [x] Testar que o carregamento tardio da imagem rola o chat até a mensagem mais recente. Confirmar falha.
- [x] Ajustar a rolagem sem alterar a lógica de análise; validar o comportamento no teste focado e o layout no E2E móvel.

## T11 — Respostas específicas e estruturadas

**Arquivos:** `VerificacaoScreen.tsx`, `VerificacaoScreen.test.tsx`.

- [x] Testar opções de umidade/fissura e payloads `CONCORDO`, `CONTESTO`, `CONTEXTO_ADICIONAL` com contexto predefinido; testar fallback desconhecido. Confirmar falha.
- [x] Implementar mapeamento por tipo conhecido, sem chat livre; rodar teste focado até passar.

## T12 — Data local sem mudar persistência

**Arquivos:** utilitário de data do frontend e consumidores em relatório/início/lista, testes correspondentes; `RelatorioPdfService.java` e teste.

- [x] Testar UTC `2026-10-09T00:03:48` como `08/10/2026` em São Paulo na UI e no PDF. Confirmar falha.
- [x] Corrigir apenas a apresentação; rodar os testes focados até passarem.

## T13 — Gates e revisão final

- [x] Rodar lint, testes frontend, build e testes backend completos; verificar saída e códigos de retorno após revisão independente.
- [x] Rodar E2E da jornada e medir as telas web 07–10 e 13–17 em 390/768/1440; conferir ordem e ausência de recorte. Câmera nativa 11–12 segue pendente.
- [x] Revisar diff/segredos e atualizar `_frontend/design-qa-v1.md` com achados e limitações restantes.
