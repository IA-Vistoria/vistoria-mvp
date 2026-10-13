# Melhoria da conversa guiada — plano de implementação

> Execução local linear. Não criar subagentes/worktrees. Cada tarefa usa RED → GREEN → gate direcionado; evidência real em `validation.md`. Nenhum push, PR ou deploy está autorizado.

**Objetivo:** implementar AC-01–13 e medir AC-14 da `spec.md`, preservando AD-014.

**Arquitetura:** regras de linguagem e estado puras no frontend; componentes de chat consomem essas regras; endpoint de leitura em lote autorizado e eficiente; polling sequencial por ambiente.

**Stack:** Next.js/React/TypeScript/Vitest, Spring Boot/Java 21/JUnit, CSS existente.

**Spec:** `.specs/features/melhoria-conversa-guiada/spec.md` e `design.md`.

## Restrições globais

- Não exibir `respostaConversa` nem enviar nome à IA. Sem chat livre ou novo provider.
- Não inferir defeito/elemento de prosa livre. Campos opcionais e fallback para análises antigas.
- Preservar `prototipo/v1/`, teclado, leitor de tela e safe area.
- Não tocar credenciais, wallet, produção ou mudanças alheias.
- Gates: frontend lint, typecheck, testes, build; backend `env -u JWT_SECRET ./mvnw -B verify`; integrado `bash scripts/check-quality.sh`.

## Foco de revisão

- Foto concluída/insuficiente sem orientação confiável deve pedir nova captura sem parecer aprovação.
- Resposta antiga após reanálise não pode encerrar a consulta nova.
- Ambiente com itens já respondidos não pode exibir progresso `1/N` reiniciado.
- Usuário de outra vistoria não pode ler o lote de análises.
- Teclado móvel e folha modal não podem esconder ações nem perder foco.

## Tarefas

### T1 — Linguagem central e resposta segura (AC-09–11)

**Arquivos:** `photo-reply.ts`, `photo-reply.test.ts`, novo `conversa-textos.ts` e teste, `room-checklist.ts`, `CapturaScreen.tsx`, `VerificacaoScreen.tsx`, novo `docs/architecture/conversa-guiada.md`.
**Interfaces:** funções puras por estado, `saudacao(nome: string | null, indiceMensagem: number, frase: string): string`; resposta da foto aceita índice estável para variação neutra. Nenhum código de elemento/defeito inferido.

- [x] RED: testes de falha, insuficiência, baixa confiança, ausência visual e saudação estável após reload; texto livre não governa certeza.
- [x] GREEN: centralizar textos e manter decisões em `photo-reply.ts`; usar categoria estruturada só se contrato existente permitir frase honesta, senão fallback neutro.
- [x] Verificar testes direcionados, frontend lint/typecheck e registrar limites da personalização.

### T2 — Scroll contextual nas duas telas (AC-01)

**Arquivos:** novo `use-auto-scroll.ts` e teste, `CapturaScreen.tsx`, `VerificacaoScreen.tsx` e testes.
**Interface:** hook com `containerRef`, `onScroll`, `onContentChange`, `scrollToLatest`, `hasNewMessages` e limiar de 80px; carregamento de imagem usa o mesmo pin.

- [x] RED: longe do fundo não rola e mostra controle; perto do fundo rola; clique limpa indicador.
- [x] GREEN: substituir os efeitos que sempre fixam o scroll ao fim.
- [x] Verificar testes direcionados e lint/typecheck.

### T3 — Captura: progresso, selos e erro local (AC-02–03)

**Arquivos:** `CapturaScreen.tsx`, testes, `globals.css`.
**Interface:** uma indicação agregada por ambiente; resposta por foto só terminal; selo visual com nome acessível e anúncio de estado; erro junto da tentativa/foto.

- [x] RED: duas fotos processando mostram um progresso, concluída/falhou têm respostas distintas, erro não fica isolado no rodapé.
- [x] GREEN: renderização compacta seguindo V1, sem remover informação assistiva.
- [x] Verificar testes, lint/typecheck e screenshots dos estados alterados.

### T4 — Confirmação acessível de remoção/substituição (AC-04)

**Arquivos:** novo `ConfirmarAcaoSheet.tsx` e teste, `CapturaScreen.tsx` e teste, `globals.css`.
**Interface:** `onConfirm`, `onClose`, título/descrição e ref do acionador; foco inicial em “Voltar”, contenção e restauração.

- [x] RED: cancelar/Esc não remove, confirmar remove uma vez; testes de foco e opções por estado.
- [x] GREEN: trocar `window.confirm` pela folha, mantendo semântica das ações atuais.
- [x] Verificar testes, lint/typecheck e visual mobile.

### T5 — Verificação: latência real e contagem global (AC-05, AC-08)

**Arquivos:** `VerificacaoScreen.tsx`, testes, eventual helper puro `verification-progress.ts`.
**Interface:** manter ordem de todos os apontamentos e derivar `respondidos`, `total`, `posiçãoAtual`, `pendentes`; sucesso de `revisarLote` avança imediatamente.

- [x] RED: API resolvida imediatamente não espera 500ms; falha não avança; retomada mostra X/M; desfazer atualiza posição; zero tem mensagem própria.
- [x] GREEN: remover timer artificial e usar contagem global estável.
- [x] Verificar testes, lint/typecheck.

### T6 — Verificação: cartão, rodapé e transição (AC-06–07)

**Arquivos:** `VerificacaoScreen.tsx`, testes, `globals.css`.
**Interface:** foto + metadados no item ativo; escolhas/contexto no rodapé; divisória no histórico após confirmação do último item do ambiente.

- [x] RED: ações disponíveis com chat rolado, foto e selo juntos, avanço entre ambientes sem toque, desfazer retorna ao item correto.
- [x] GREEN: adaptar layout V1 e preservação de foco/teclado/safe area.
- [x] Verificar testes, lint/typecheck, E2E e screenshots em viewport móvel.

### T7 — API de análises em lote (AC-12–13, backend)

**Arquivos:** `VistoriaController.java`, `VistoriaService.java`, serviço/repositório de análise, DTO aditivo, testes de integração.
**Interface:** `GET /api/vistorias/{id}/ambientes/{ambienteId}/analises` retorna lista ordenada `{imagemId, analise}` sem inferência; autenticação e posse como consulta individual.

- [x] RED: dono recebe todas as fotos do ambiente, outro usuário/ambiente não revela dados, endpoint não dispara IA e evita N leituras por ID.
- [x] GREEN: consulta em coleção/prefetch com mapeamento puro; preservar endpoint individual.
- [x] Verificar testes direcionados e backend verify.

### T8 — Polling único no frontend (AC-13)

**Arquivos:** `vistoria-service.ts`, `CapturaScreen.tsx`, testes e E2E de captura.
**Interface:** `buscarAnalisesAmbiente(vistoriaId, ambienteId)`; um ciclo sequencial por ambiente, intervalo inicial 2,5s/backoff até 10s, cancelamento por escopo/revisão; reanálise individual mantém contrato antigo.

- [x] RED: uma consulta por intervalo com N fotos, backoff, parada terminal, nova foto/retry reinicia, resposta obsoleta descartada.
- [x] GREEN: substituir fan-out de polling individual sem alterar exibição de estados.
- [x] Verificar testes direcionados, frontend lint/typecheck/build e E2E.

### T9 — Medição, validação e handoff (AC-14 e todos)

**Arquivos:** `validation.md`; código de miniatura só se medição representativa comprovar necessidade e desenho complementar for registrado.

- [ ] Medir tráfego/memória em cenário representativo; tráfego local foi contado, mas memória/aparelho físico continuam pendentes.
- [x] Rodar `bash scripts/check-quality.sh`, matriz visual V1 e testes de acessibilidade pertinentes; registrar comandos, saídas e limitações.
- [ ] Revisar diff, preservar arquivos alheios e criar commits locais por entrega lógica validada.

## Rastreabilidade

| Critério | Tarefa |
| --- | --- |
| AC-01 | T2 |
| AC-02–03 | T3 |
| AC-04 | T4 |
| AC-05, AC-08 | T5 |
| AC-06–07 | T6 |
| AC-09–11 | T1 |
| AC-12 | T7 |
| AC-13 | T7–T8 |
| AC-14 | T9 |
