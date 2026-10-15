# Clareza da jornada cliente — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Explicar progresso, liberar acesso às fotos e melhorar exportação/fechamento com linguagem honesta.
**Architecture:** Reutilizar módulos de evidências/revisão; pequeno módulo puro de apresentação; navegação independente de câmera; exportação por dados existentes.
**Tech Stack:** Next.js 16.3.8 / React 19 / TypeScript / Vitest / Testing Library / Playwright.
**Spec:** spec.md. **Design:** design.md. **Estado:** U01–U04 implementadas;
gates e documentação de U05 concluídos, revisão manual ampliada parcialmente pendente.

## Global Constraints

- Pedido atual é plano, não execução. Default futuro inline com executing-plans;
  AGENTS proíbe agentes/worktree/publicação sem autorização específica.
- F = _frontend/src/features/vistoria. Comandos unitários partem de _frontend.
  Ler AGENTS local e docs Next instalados; não introduzir API/browser/library nova.
- Preservar mudanças existentes, prototipo/v1, AD-014,44px,reduced-motion.
  Não mudar regras/cotas/versões de análise, nem regenerar PDF formalizado.
- Coordenar U01/U02 com C09/C10 do plano principal para não editar simultaneamente.
- RED tem falha de comportamento, GREEN prova assertions; documentar comandos reais
  apenas na execução. Antes de commit, revisar diff/stage arquivos próprios exatos.
  Commit local só quando autorizado; sem git add ., push/PR/deploy.
- Gate antigo/histórico não comprova este plano. Política jurídica continua pendente.

## Review Focus

| Falha | Cobertura |
|---|---|
| Foto enviada/Não avaliado exibidos como aprovação | medidaNaoEquivaleAConfirmacao / U01 |
| Recusa de câmera bloqueia galeria/consulta | consultaSemCamera e recusaMantemGaleria / U02 |
| Data de formalização inventa data da visita | formalizacaoNaoViraDataDaVistoria / U03 |
| Zero pedidos vira pedido de correção ou excluir domina exportação | zeroPedidosSomenteRegistro e excluirEmMaisOpcoes / U03 |
| Copy promete diagnóstico/comparação indisponível ou esconde rascunho | textoNeutroComCapacidadeAusente / U04 |

### U01 — Contagens e estados nomeados

**Consome:** resumo-evidencias.ts e verification-options.ts.
**Produz:** resumirProgressoJornada(VistoriaResponse): ProgressoJornada, design.md.

**Arquivos:** criar F/progresso-jornada.ts e progresso-jornada.test.ts;
alterar _frontend/src/features/home/HomeScreen.tsx, HomeScreen.test.tsx;
F/AmbientesScreen.tsx, AmbientesScreen.test.tsx; CapturaScreen.tsx, CapturaScreen.test.tsx;
ChecklistScreen.tsx, ChecklistScreen.test.tsx; RoomChecklistBar.tsx, RoomChecklistBar.test.tsx;
RevisaoFinalDialog.tsx, RevisaoFinalDialog.test.tsx.

- [x] RED: uma foto insuficiente, zero cômodos, 5/6 itens, item dispensado,
  Não avaliado, parcial/formalizado: contagens corretas, nenhuma “aprovação100%”.
  ~~~typescript
  expect(resumirProgressoJornada(caso).resumo).toBe("1 de 5 ambientes com foto");
  expect(resumirProgressoJornada(naoAvaliado).naoAvaliados).toBe(1);
  expect(screen.queryByText("100%")).not.toBeInTheDocument();
  ~~~
- [x] RED: npm test -- src/features/vistoria/progresso-jornada.test.ts src/features/home/HomeScreen.test.tsx src/features/vistoria/AmbientesScreen.test.tsx src/features/vistoria/CapturaScreen.test.tsx src/features/vistoria/ChecklistScreen.test.tsx src/features/vistoria/RoomChecklistBar.test.tsx src/features/vistoria/RevisaoFinalDialog.test.tsx.
- [x] GREEN: remover ponderação percentualReal como “progresso geral”; usar
  contagens/etapa no módulo puro. Header captura conta fotos, não completa cobertura;
  “respostas registradas” separado de confirmados/não avaliados.
  Dialog “ambientes com fotos aproveitáveis”, mantendo lacunas/consentimento.
- [x] GREEN: comando RED; npm run lint; npx next typegen; npx tsc --noEmit.
- [x] Stage próprio e commit proposto: fix: tornar progresso e parcialidade explicitos.

> Nota de execução U01: `progresso-jornada.ts` (módulo puro, 7 testes). Home usa selo de contagem por etapa
> (`0/2 com foto`, `IA analisando`, `3/5 respostas`, `PDF pronto`) e perdeu a barra/percentual (`percentualReal` removido);
> Ambientes e Captura mostram `N/M` ambientes com foto (anel de Ambientes só desenha a fração); `RoomChecklistBar`
> expõe `aria-valuenow/max/text` em contagens; Checklist diz "N de M respostas registradas" e separa "não avaliados";
> o diálogo final diz "ambientes com fotos aproveitáveis". `GerandoScreen` manteve o % porque conta fotos analisadas
> (não é progresso geral) — fora do escopo listado. E2E `v1-authenticated-layout` ajustado aos novos textos.

### U02 — Consultar/galeria sem exigir câmera

**Consome:** fluxo de AmbientesScreen e CameraPermissionSheet.
**Produz:** navegação livre; aviso apenas na intenção fotografar, sem falso estado nativo.

**Arquivos:** F/AmbientesScreen.tsx, AmbientesScreen.test.tsx;
CameraPermissionSheet.tsx, CameraPermissionSheet.test.tsx;
camera-permission.ts; CapturaScreen.tsx, CapturaScreen.test.tsx;
ComplementoCaptureSheet.tsx/test apenas se C09 já existir;
_frontend/e2e/captura.spec.ts.

- [x] RED: clicar Revisitar sem aviso lido abre chat; galeria funciona; fotografar
  explica/abre ação intencional; cancelar/recusar conserva contexto/foco.
  ~~~typescript
  fireEvent.click(screen.getByRole("button", { name: /revisitar/i }));
  expect(router.push).toHaveBeenCalledWith("/imovel/96/captura/1");
  expect(screen.queryByRole("button", { name: "Permitir câmera" })).not.toBeInTheDocument();
  ~~~
- [x] RED: npm test -- src/features/vistoria/AmbientesScreen.test.tsx src/features/vistoria/CameraPermissionSheet.test.tsx src/features/vistoria/CapturaScreen.test.tsx.
- [x] GREEN: openRoom sempre navega; aviso não bloqueia leitura/galeria; estado
  local indica orientação lida, não permissão efetiva. Cancelar libera busy.
  Não getUserMedia ao montar tela nem concessão automática; conservar fallback input.
- [x] GREEN: comando RED; E2E_BASE_URL=http://127.0.0.1:8180 npm run test:e2e -- e2e/captura.spec.ts
  com stack mock existente verificada. Navegador simulado não comprova câmera física.
- [x] Stage próprio e commit: fix: solicitar camera somente ao fotografar.

### U03 — Zero pedidos, datas e hierarquia de exportação

**Consome:** dados/contratos existentes; nenhum backend novo.
**Produz:** montarMensagemEnvio correto, datas rotuladas, excluir em menu secundário.

**Arquivos:** F/report-export.ts, report-export.test.ts;
RelatorioScreen.tsx, RelatorioScreen.test.tsx;
PrepararEnvioSheet.tsx/test se necessário para prévia;
_frontend/src/app/globals.css, globals.test.ts;
_frontend/e2e/relatorio.spec.ts.
- [x] RED: zero/um/vários pedidos, contestado/não avaliado, data08/10 e formalização
  10/10, sem dataVistoria, clipboard/share ausente e cancelar; menu excluir com foco.
  ~~~typescript
  expect(montarMensagemEnvio(semPedidos)).not.toMatch(/correção dos 0/);
  expect(montarMensagemEnvio(semDataVistoria)).toContain("relatório formalizado");
  expect(screen.getByText("Data da vistoria não informada")).toBeVisible();
  ~~~
- [x] RED: npm test -- src/features/vistoria/report-export.test.ts src/features/vistoria/RelatorioScreen.test.tsx src/app/globals.test.ts.
- [x] GREEN: regras exatas de design, mantém código de verificação e exclusões;
  footer Baixar/Preparar envio, Mais opções com Excluir preservando confirmação.
  Não afirmar “enviado” só por share/copy/download nem trocar campo de data no backend.
- [x] GREEN: comando RED e PrepararEnvioSheet.test.tsx se alterado;
  E2E_BASE_URL=http://127.0.0.1:8180 npm run test:e2e -- e2e/relatorio.spec.ts.
- [x] Stage próprio e commit: fix: alinhar mensagem e acoes de exportacao ao resultado.

### U04 — Copy contextual, limites e fechamento parcial

**Consome:** auditoria e capacidade opcional do complemento.
**Produz:** textos coerentes sem aconselhamento categórico ou promessa indisponível.

**Arquivos:** _frontend/src/features/onboarding/OnboardingScreen.tsx e test;
_frontend/src/features/help/AjudaScreen.tsx e test;
F/PlanoScreen.tsx, PlanoScreen.test.tsx;
conversa-textos.ts, photo-reply.test.ts; RevisaoFinalDialog.tsx/test;
AmbientesScreen.tsx/test somente rótulo “Continuar: [nome]”.

- [x] RED: textos não prometem diagnóstico; nada de “Não assine”; CTA parcial
  indica relatório parcial e consentimento continua obrigatório; complemento ausente
  não promete comparação automática; tutorial explica indícios e fotografia segura.
  ~~~typescript
  expect(screen.queryByText(/não assine o termo/i)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Gerar relatório parcial" })).toBeDisabled();
  ~~~
- [x] RED: npm test -- src/features/onboarding/OnboardingScreen.test.tsx src/features/help/AjudaScreen.test.tsx src/features/vistoria/PlanoScreen.test.tsx src/features/vistoria/photo-reply.test.ts src/features/vistoria/RevisaoFinalDialog.test.tsx src/features/vistoria/AmbientesScreen.test.tsx.
- [x] GREEN: ajustar templates da aplicação, dica conforme geral/detalhe;
  “Continuar: Sala/Cozinha”; parcialidade clara; não esconder aviso de política
  rascunho nem mudar prazos/obrigações legais sem revisão humana.
  Se C07 ainda não existir, copy neutra “registre outro ângulo” não promete par analisado.
- [x] GREEN: comando RED; conferir termos “confirmado/aprovado/suficiente” no contexto,
  não substituir globalmente palavras que registram decisão humana real.
- [x] Stage próprio e commit: fix: harmonizar orientacoes e limites da vistoria.

> Nota de execução U04: onboarding fala em "indícios visíveis nas fotos" e sugere outro ângulo/dúvida (sem "antes de
> assinar"); Plano troca "Não assine…" por orientação neutra (reunir fotos/anotações e buscar avaliação adequada);
> diálogo final com lacuna diz "Gerar relatório parcial" e "Depois de gerar o relatório parcial, ele não pode ser
> alterado" (checkbox de ciência continua obrigatória); Ambientes diz "Continuar: Sala"; foto geral insuficiente pede o
> ambiente inteiro (nunca aproximar), detalhe pede aproximar. Ajuda já ensinava geral/detalhe e limites e não foi
> alterada. Palavras como confirmado/aprovado/suficiente não foram trocadas globalmente. Política segue rascunho.

### U05 — Gate conjunto e revisão visual atual

**Consome:** U01–U04, e C09–C11 se integrados.
**Produz:** validation.md/handoff.md desta feature e referência no STATE.

**Arquivos:** .specs/features/clareza-jornada-cliente/validation.md e handoff.md;
.specs/STATE.md. Sem RED artificial: tarefa de verificação/documentação.

- [x] Rodar env -u JWT_SECRET bash scripts/check-quality.sh na raiz.
- [x] Rodar bash scripts/check-browser.sh na raiz com ambiente/portas compatíveis;
  não derrubar stacks alheias para liberar porta. Limitação fica explícita.
- [ ] Navegar manualmente onboarding→Home→Plano→Ambientes→Captura→Checklist→
  Verificação→Relatório e Ajuda; casos sem foto, insuficiente, sem pedidos, parcial,
  não avaliado, cancelamento/recusa, retorno de foco, leitor de tela e zoom200%.
  Capturas atuais em celular390×844/desktop1280×720; sem alterar produção.
  Parcial: jornada local, insuficiente, detalhe, foco, não avaliado e fechamento
  parcial conferidos. Leitor de tela, zoom200% e câmera física não homologados;
  casos restantes têm testes automatizados, que não substituem inspeção humana.
- [x] Conferir UX01–UX12; nenhuma afirmação de acurácia/compatibilidade física
  sustentada somente por mock/E2E. Registrar política pendente.
- [x] Revisar diffs/stage somente docs próprios e commit local proposto após gate:
  docs: registrar validacao da clareza da jornada cliente.

