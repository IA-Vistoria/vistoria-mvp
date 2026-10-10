# Manual de continuação (para outro agente, ex.: ChatGPT)

Atualizado em 2026-10-09. Leia este arquivo inteiro antes de mexer no código.

> **Próximo passo (2026-10-10):** o PR #19 foi mergeado. As pendências estão em `.specs/PLANO-IMPLEMENTACAO-2026-10-10.md`. Siga esse plano. Depois dele, siga `.specs/GUIA-IMPLEMENTACAO-UX-IA-2026-10-10.md` (qualidade do chat e do PDF, gestão da vistoria, agenda e conta).

## 1. Onde estamos

- Branch: `claude/sweet-cori-kucm6b`, com o PR aberto em https://github.com/IA-Vistoria/vistoria-mvp/pull/19. Merge e deploy são feitos pelo dono do projeto.
- O deploy para produção roda sozinho (`.github/workflows/deploy.yml`) quando o workflow "Qualidade isolada" passa na `main`. Os runs "cancelled" no PR são pushes seguidos (concorrência), não falhas.
- Entregue e validado:
  - `.specs/features/correcoes-pos-revisao/`: defeitos F0-1 a F0-10 do relatório. Spec, tasks, execução e `validation.md` PASS.
  - `.specs/features/vinculo-google-seguro/`: login Google na conta com senha de mesmo e-mail (decisão AD-010 em `.specs/STATE.md`).
  - Fora de spec própria:
    - prompt da IA sem "critério normativo" (versão `oci-gemini-evidencia-v2.1`);
    - helper `primeiroNome` em `_frontend/src/lib/auth.ts`, usado na abertura da captura.
- Relatório completo de melhorias, com o que fazer, onde e critério de aceite: `.specs/relatorio-melhorias-2026-10-09.md`. A Fase 0 está feita; as demais estão pendentes.
- Guia de execução UX/IA (`.specs/GUIA-IMPLEMENTACAO-UX-IA-2026-10-10.md`): Fases Q (Q1 a Q6), G (G1 a G6), AG (AG1 a AG5) e CT (CT1 a CT5) totalmente concluídas na branch `claude/sweet-cori-kucm6b`.

## 2. Progresso após o manual

- [x] Guia 2026-10-10 integralmente implementado:
  - Fase Q · Qualidade da conversa e PDF: perguntas/opções da IA até a verificação (Q1), consolidação determinística de achados repetidos e separação de limpeza (Q2), verificação consolidada (Q3), contagem corrigida e selo "Leve" (Q4), PDF com pedidos à construtora e sem poeira (Q5), Prompt v5 sem repetição e com memória recente (Q6).
  - Fase G · Gestão e defeitos: exclusão segura de vistoria (G1), edição de endereço e ambientes (G2), listagem completa sem limite de 10 (G3), compartilhamento/envio do relatório à construtora (G4), recuperação de senha honesta com status SMTP (G5), remoção de promessas/redundâncias (G6).
  - Fase AG · Agenda: data e hora da vistoria (AG1), vistorias agendadas e próxima vistoria na Home (AG2), download de arquivo `.ics` para calendário (AG3), data da vistoria no relatório e PDF (AG4), informativo de prazos CDC/CC (AG5).
  - Fase CT · Conta: perfil com dados reais e edição de nome (CT1), troca de senha com invalidação de sessões antigas (CT2), exclusão completa de conta e arquivos (CT3), páginas de Ajuda e Privacidade (CT4), perfil sem opções em breve (CT5).

- [x] F1-1 · `photo-reply.ts` (`respostaDaFoto`) + bolha `resposta-{id}` embaixo de cada foto em `CapturaScreen.tsx`; chat com `aria-live="polite"`.
- [x] F1-3 · prévia local + bolha "Recebi a foto. Estou enviando…" antes da confirmação (`enviando` em `CapturaScreen.tsx`); a mesma URL vira a miniatura, sem download.
- [x] F1-6 · `POST /api/vistorias/{id}/imagens/{imagemId}/reanalise` (202; 409 `analysis-not-retryable` se a foto não falhou ou a vistoria não está em rascunho; 403/404) + botão "Tentar analisar de novo". **Falta:** limite de tentativas por foto (exige coluna nova + migration Oracle/H2).
- [x] F3-3 · prompt focado em entrega de chaves (defeitos de acabamento) e instrução para separar defeito de sujeira de obra, sombra, reflexo e textura; versão `oci-gemini-evidencia-v2.2`.
- [x] F3-5 · leitura tolerante da resposta da IA: só `imageQuality` e `findings` obrigatórios, campos extras ignorados, padrões para opcionais, sinônimos de escala (MODERADA→MEDIA etc.), achado inválido descartado com log e uma única nova chamada quando o JSON vem quebrado. Testes antigos de "gravidade desconhecida derruba a foto" e "JSON inválido sem nova chamada" atualizados para o comportamento do relatório. **Falta:** contar essas correções em métrica (F3-9).
- [x] F2-1 · `photo-prep.ts` (`prepararFoto`): EXIF aplicado, lado maior ≤ 2048 px, JPEG 0,85 (remove metadados e GPS); formato ilegível mostra "Esse formato não é suportado…". A prévia usa o arquivo original. **Falta:** E2E que compare o tamanho do corpo enviado com o original.
- [x] PDF · ambiente fotografado sem foto analisada mostra "Fotos ainda sem análise" em vez de "Nada chamou atenção" (`RelatorioPdfService`).
- [x] F1-7 · `DELETE /api/vistorias/{id}/imagens/{imagemId}` (204; 409 fora de rascunho; 403/404; arquivo apagado só depois do commit) + botão "Remover foto" com confirmação na captura. **Falta:** ação "Substituir" para foto INSUFICIENTE (remover + abrir a câmera).
- [x] F1-4 · catálogo no backend (`ElementoInspecao`, `elementosSugeridos` no DTO) e helper `room-checklist.ts` no frontend (cálculo de `elementosPendentes` e texto "Falta fotografar…").
- [x] F1-5 · prompt `oci-gemini-evidencia-v3` enriquecido com bloco `<contexto>` delimitado como dado: recebe tipo de imóvel, nome/tipo do ambiente, elementos sugeridos, já fotografados e observações anteriores; extrai `reply` e `visibleElements` (`elementosVisiveis`), exposto no DTO e integrado no processador de vistoria.
- [x] F1-8 · verificação ordenada por ambiente e gravidade, perguntas e opções geradas pela IA (`verificationQuestion`/`answerOptions` no prompt v3), persistidas e consumidas no front (`opcoesParaAchado` em `verification-options.ts` e `VerificacaoScreen.tsx`), com fallback seguro para taxonomia/tipo e opções de escape ("Contestar com motivo", "Outra observação", "Não consigo avaliar agora").
- [x] F1-11 · tela "Gerando": consultas com intervalo crescente (2,5 s → 15 s) e aviso "Está demorando mais que o normal…" depois de cerca de 60 s.
- [x] F4-3 · PDF mostra "Confiança da IA: alta/média/baixa" em cada achado (classe `.confianca`) e, no resumo do topo, "Verificação N de M apontamentos respondidos (Contestado: 1 · …)" agrupado por decisão.
- [x] F1-2 (verificação) + F1-8 "Desfazer" · a verificação abre com "Oi, {primeiro nome}! Vou mostrar, um de cada vez…" (sem nome quando não há sessão) e a troca de ambiente diz "Boa, {nome}!". Botão "Desfazer última resposta" (no chat e na tela de troca de ambiente) volta ao item anterior; a nova resposta substitui a antiga pelo upsert já existente no backend. O nome nunca vai para a IA.
- [x] F4-5 · `DataUtcSerializer` faz `dataCriacao`, `dataConclusao` e `dataUpload` saírem em UTC com "Z" (ex.: `2026-09-30T12:00:00Z`); registros antigos não são regravados. Corrigido também o `@PrePersist` de `ImagemVistoria`, que sobrescrevia a data do relógio UTC com `LocalDateTime.now()` do fuso do servidor.
- [x] F3-2 · taxonomia fechada de achados: enum `CategoriaAchado` com 20 códigos canônicos, prioridade de patologia sobre superfície na normalização tolerante, categoria `LIMPEZA_OBRA` com gravidade `BAIXA` forçada, `categoriaCodigo` persistido no documento canônico da análise, exposto em `ImagemAnaliseResponseDto` e consumido nas opções guiadas da verificação no frontend.

## 3. Próximos itens, em ordem

1. **F1-1** · resposta da IA embaixo de cada foto na captura (`_frontend/src/features/vistoria/CapturaScreen.tsx`).
   - O dado já vem de `GET /api/vistorias/{id}/imagens/{imagemId}/analise`: `resumoGeral`, `qualidade`, `orientacaoNovaCaptura`, `achados`.
   - A tabela de estados e o aceite estão na seção F1-1 do relatório.
2. **F1-3** retorno imediato ao escolher a foto. A miniatura local já existe (`miniaturasRef` + `URL.createObjectURL`); falta a bolha "Recebi a foto…".
3. **F1-6** tentar de novo uma foto cuja análise falhou (backend + front). **F1-7** remover ou trocar uma foto.
4. **F3-2, F3-3, F3-5** · prompt em `_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/OciGenAiIntegrationService.java`:
   - lista fechada de tipos de achado;
   - foco em entrega de chaves;
   - nova tentativa quando o JSON vier quebrado.
   - Ao mudar o prompt, suba `PROMPT_VERSION` e o teste que fixa a versão.
5. **F2-1** reduzir a foto no celular antes do envio. **F4-1** relatório formalizado não pode mudar.
6. Pendências que dependem de decisão ou acesso:
   - restringir o vínculo Google a `@gmail.com`/`hd` (decisão do dono);
   - avaliação da IA com fotos reais e itens de produção (F5), que exigem credenciais da Oracle e da VM;
 

## 4. Regras do projeto (resumo de `AGENTS.md`, `_backend/AGENTS.md`, `_frontend/AGENTS.md`)

- Português em código, commits e docs. Conventional Commits no imperativo, por exemplo `feat(captura): …`, com no máximo 72 caracteres.
- Um commit por mudança lógica. Testes antes da correção: reproduza a falha (RED) e depois prove a correção (GREEN).
- Não enfraqueça nem apague testes. Mudar um teste que codifica comportamento antigo exige autorização do dono.
- Testes nunca chamam a OCI de verdade. A IA é simulada (`app.ia.provider=mock` no perfil demo; mocks nos testes).
- Erros HTTP seguem RFC 9457 (`ProblemDetail`). Para cada tela nova, rode lint, typecheck, Vitest e build.
- Para mudança grande, siga a skill TLC spec-driven: `.specs/features/<feature>/spec.md` → `tasks.md` → execução → `validation.md`.

## 5. Como rodar

- Backend (Java 21):
  - `cd _backend && ./mvnw test`. Se o wrapper não baixar, use `mvn`.
  - Rode `unset JWT_SECRET` antes; com um segredo curto no ambiente, o `JwtServiceTest` falha.
  - Gate completo: `mvn verify`. Hoje são 818 testes, 1 ignorado de propósito.
- Front (Node 24): `cd _frontend && npm run lint && npx next typegen && npx tsc --noEmit && npm test && npm run build`. Hoje são 296 testes (39 arquivos).
- E2E com API simulada (`e2e/v1-authenticated-layout`, `verificacao-visibilidade`, `captura-downloads`): `npm run build && npx next start -p 8180`, depois `E2E_BASE_URL=http://127.0.0.1:8180 npx playwright test <spec>`.
- E2E com backend real: `scripts/check-browser.sh`, que precisa de Docker. No CI roda sozinho.

## 6. Armadilhas já encontradas

- O teste de navegador da rolagem da verificação só pega o defeito com mensagens de tamanho real (ancoragem de rolagem do Chromium).
- Na captura, enviar várias fotos seguidas reconsulta de forma legítima a análise que ainda não terminou. Testes de contagem devem esperar cada análise concluir.
- Critério com vários valores ("CONCLUIDA ou FALHOU") ou com "todas" precisa de um caso por valor e de um caso misto. Veja `.specs/LESSONS.md`.
