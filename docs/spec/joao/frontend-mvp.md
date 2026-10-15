# Spec: frontend real do Vistoria (mobile-first, seguindo o protótipo)

> Quando esta spec estiver finalizada (todos os itens marcados), ela deve
> virar um documento em `../../architecture/`, descrevendo como o frontend
> real funciona — igual já aconteceu com `terraform.md`,
> `ambiente-dev.md` e `protecao-de-custo.md`.

## Objetivo

Construir o frontend que o produto realmente vai usar, seguindo **à risca**
o protótipo navegável em `../../../prototipo/VistorIA-prototipo-navegavel.html`
— não o layout atual herdado de `app-poc/frontend` (dashboard de desktop,
duas colunas, papel de engenheiro). O protótipo é usuário único, mobile-first,
fluxo guiado em formato de chat, terminando num relatório em PDF.

**Pré-requisito concluído**: extração do monorepo feita — ver
[estrutura-do-monorepo.md](../../architecture/estrutura-do-monorepo.md). Este
trabalho é feito em `_frontend/` (já contém o código extraído de
`app-poc/frontend/`, com `npm ci`/`lint`/`test`/`build` validados).

**Decisão de visual (confirmada com o usuário)**: segue o visual do
`prototipo/` original (claro). A direção "Lente Operacional" (escura,
proposta depois pelo Vini em `../vini/interface-lente-operacional/`, removida em 15/10/2026 e disponível no histórico do git) **não
é usada** — ignorar essa referência de visual, mesmo que o fluxo/estrutura
descrito lá ainda sirva de leitura complementar.

## O protótipo é um export de Artifact — a fonte real foi extraída

`VistorIA-prototipo-navegavel.html` não é HTML legível direto: é uma página
"Bundled Page" (export de Artifact) que descompacta em runtime, no
navegador, um app React com os assets embutidos em base64/gzip dentro de
`<script type="__bundler/manifest">`. Pra não depender de abrir isso no
navegador e adivinhar o visual por cima de um screenshot, o conteúdo real
(`<script type="__bundler/template">`) foi decodificado e salvo em
[prototipo-fonte-extraida.html](prototipo-fonte-extraida.html) — esse arquivo
tem o HTML/CSS inline exato de cada tela e, no final
(`<script type="text/x-dc" data-dc-script="">`), a classe `Component` com
toda a lógica de estado, textos e dados mockados do protótipo. É a fonte da
verdade pra implementar — mais confiável que o screenshot em
`../../../prototipo/screenshots/`.

## Design tokens exatos (extraídos do protótipo)

O protótipo usa cores inline (não as variáveis CSS `--cu-*`/`--syos-*` que
aparecem no `<head>` do bundle — essas são boilerplate de um design system
genérico não usado pelas telas reais). Os tokens reais, repetidos em todas
as telas:

| Uso | Valor |
| --- | --- |
| Primária (botões, links, destaque) | `#0F766E` (teal-700) |
| Gradiente de marca (logo, bandas escuras) | `linear-gradient(135deg, #2DD4BF, #0F766E)` |
| Texto principal / preto quase puro | `#121316` |
| Texto secundário | `#5A6072` |
| Texto terciário / desabilitado | `#9AA1B4` / `#8A90A2` |
| Fundo de tela (listas, home) | `#F6F7F9` |
| Fundo de cartão / superfície | `#fff` |
| Borda padrão | `#E8EAF0` |
| Chip/badge primário (fundo claro) | `#CCFBF1` (texto `#0F766E`) |
| Sucesso (badge "OK"/"Aceito") | fundo `#D1FADF`, texto `#027A48` |
| Atenção (badge "Checar") | fundo `#FEF3C7`, texto `#B45309` |
| Perigo (badge "Atenção") | fundo `#FEE4E2`, texto `#B42318` |
| Fundo escuro (onboarding, "gerando", resumo do relatório) | `#121316` com glow radial `#2DD4BF`/`#0F766E` |
| Fonte | Inter (todos os pesos 400–800) |
| Raio de borda padrão | `10px` (botões/inputs), `12–16px` (cards) |
| Sombra de card | `0 2px 6px rgba(15,23,41,.06)` |

A `_frontend/src/app/globals.css` atual (herdada do redesenho dos devs) é um
layout de dashboard desktop de duas colunas (`.auth-page { grid-template-columns:
minmax(24rem,.9fr) minmax(32rem,1.1fr) }`) com nomenclatura de "canteiro de
obra" (`--concrete`, `--blueprint`, `--clay`) — mesmo a cor primária batendo
por coincidência (`--primary: #0f766e`), a estrutura não serve pro wizard
mobile de uma coluna só. Reescrever do zero com os tokens acima, não adaptar.

## Inventário de telas (do protótipo, estado `s` do componente)

O protótipo é uma máquina de estados de 14 telas (`this.state.s`), navegação
com histórico (`hist`) pra botão voltar. Mapeando pra rotas do Next.js (App
Router — rotas de verdade, não um state machine de SPA única como no
protótipo, porque precisamos de deep link, botão voltar do navegador de
verdade e melhor compatibilidade com PWA/offline):

| Estado no protótipo | Rota sugerida | O que é |
| --- | --- | --- |
| `login` | `/login` | **Usa auth real** (já existe em `features/auth/`), só o visual muda — no protótipo é mockado |
| `ob` | `/onboarding` | 3 slides explicando o produto antes de pedir a primeira foto (dots de progresso, "Pular") |
| `home` | `/` | Dashboard: se não tem imóvel, explica "como funciona" + CTA cadastrar; se tem, mostra progresso da vistoria em andamento + atalho pros relatórios |
| `cad1` | `/imovel/novo` (etapa 1) | Identificação do imóvel: nome, endereço, data de entrega das chaves |
| `cad2` | `/imovel/novo` (etapa 2) | Upload de memorial/planta OU contadores manuais (quartos, banheiros) + tags (sacada, suíte, vaga, área de serviço) |
| `plano` | `/imovel/[id]/plano` | Resumo do roteiro (ambientes, tempo estimado), checklist do que levar, aviso "não assine antes de terminar" |
| `perm` | (sheet, não rota) | Pedido de permissão de câmera, contextual, antes da primeira captura |
| `captura` | `/imovel/[id]/captura/[ambienteId]` | Chat guiado: IA pede fotos em 2 passos (visão geral → detalhes/cantos), só orientação de enquadramento (decisão abaixo) |
| `ambientes` | `/imovel/[id]/ambientes` | Lista de ambientes com progresso (✓ feito / ○ pendente), barra de progresso geral |
| `gerando` | `/imovel/[id]/gerando` | Tela escura com polling real do status da vistoria (não um timer simulado) |
| `checklist` | `/imovel/[id]/checklist` | Lista de itens gerados pela IA, agrupados por ambiente, com badge de severidade (ok/atenção/checar) |
| `verif` | `/imovel/[id]/verificacao` | Segunda sessão de chat: IA mostra foto com áreas marcadas, pergunta (múltipla escolha), pede foto de perto pra confirmar |
| `relatorio` | `/imovel/[id]/relatorio` | Resumo final + lista de apontamentos + card do PDF + "Enviar à construtora" |
| `relatorios` | `/relatorios` | Lista de relatórios já enviados, com "Reenviar" |
| `perfil` | `/perfil` | Dados do usuário, atalhos (lembretes, prazo de garantia, ajuda), sair |

Barra inferior de navegação (Início / Relatórios / Perfil) aparece só em
`home`, `relatorios` e `perfil`.

## Decisões de produto (resolvidas com o usuário)

O protótipo mocka três coisas que o real não pode. Decisões tomadas:

- **Login/criar conta**: protótipo não autentica de verdade. O real já tem
  `features/auth/` com JWT contra `_backend/` — só restilizar pro visual novo,
  mantendo a chamada real.
- **Upload de memorial/PDF com leitura automática de ambientes** (`cad2`,
  "Memorial lido: 9 ambientes"): **fica só o caminho manual** (contadores de
  quarto/banheiro + tags) nesta fase. O cartão de upload de PDF continua
  visível na tela — igual ao protótipo — mas desabilitado, com um badge "Em
  construção", pra já comunicar que a funcionalidade existe no roadmap sem
  implementar o parsing agora.
- **Comentário da IA durante a captura**: o protótipo simula a IA
  comentando o achado logo após cada envio de foto ("Encontrei dois pontos
  para conferir"). **Decisão: não fazer isso nesta fase.** A verificação
  guiada (`verif`) já é o momento de comentar achados — repetir o comentário
  na captura seria redundante. Durante a captura, as mensagens da IA no chat
  são **só orientação de como fotografar** (ex: "Comece pela visão geral:
  uma foto de cada parede, o piso e o teto", "Agora os cantos, rodapés e
  tomadas"), nunca análise do conteúdo da foto. Isso também simplifica a
  implementação real: a captura não depende da latência da OCI por foto,
  só grava as fotos; a análise acontece depois, de uma vez, pro ambiente
  inteiro ou pra vistoria inteira, e aparece no checklist/verificação.
- **Verificação guiada com perguntas de múltipla escolha** (`verif`):
  decisão original era mockar com opções fixas. **Revisado ao implementar**:
  o backend (`VistoriaService`, `AnaliseVistoria`, `DecisaoRevisao`) já tem
  exatamente o contrato necessário — achados reais por imagem
  (`AchadoIa`: área, descrição, gravidade, recomendação, localização) e um
  endpoint real `PUT /{id}/revisao` que aceita decisões fixas por enum
  (`CONCORDO`/`CONTESTO`/`CONTEXTO_ADICIONAL` — as únicas que a API aceita
  do cliente; `CONFIRMADO`/`CORRIGIDO`/`REJEITADO` existem no enum mas são
  rejeitadas pelo `VistoriaService.validateReview`, parecem reservadas pro
  fluxo do engenheiro). Como isso já satisfaz "opções fixas, sem mudar o
  contrato", a implementação real usa os dados verdadeiros da IA em vez de
  inventar um mock paralelo — é estritamente melhor pro pitch (mostra
  achado de verdade, não texto fixo) sem custo extra de implementação. O
  checklist (`/checklist`) também usa `analiseIa` real pelo mesmo motivo.
  **Gap técnico encontrado**: `AchadoIa` não tem coordenadas de bounding box
  — só um campo de texto livre `localizacao`. A tela de verificação mostra a
  foto da evidência original (via `GET /imagens/{id}/conteudo`) e o texto de
  localização, mas **não desenha as marcações vermelhas sobre a foto** como
  o protótipo (`mancha?`/`rachadura?` sobrepostos) — isso exigiria o backend
  devolver coordenadas, que não existem hoje.

## O que já existe e pode ser reaproveitado (de `_frontend/`, ex-`app-poc/frontend`)

- Setup de projeto Next.js/TypeScript, lint, Dockerfile.
- Cliente HTTP / tratamento de erro de API (`lib/api.ts`).
- Lógica de autenticação real (`features/auth/auth-service.ts`, `AuthForm.tsx`)
  — restilizar, não reescrever a lógica.

## O que não deve ser reaproveitado

- `(dashboard)/engineer/**` e `features/inspections/engineer/**` — fluxo
  legado, não faz parte da jornada principal do MVP.
- `(dashboard)/client/**`, `DashboardShell.tsx`, `inspection-workflow.tsx`,
  `new-inspection-form.tsx` — layout de dashboard desktop com sidebar e
  lista, estrutura incompatível com o wizard do protótipo.
- `src/app/globals.css` inteiro — reescrever com os tokens da tabela acima.

## Skills instaladas relevantes pra esse trabalho

`frontend-design`, `vercel-react-best-practices`, `shadcn`,
`design-mobile-apps` (ver `npx skills list` na raiz do monorepo).

## TODO

- [x] Reescrever `globals.css` com os design tokens exatos do protótipo
      (tabela acima) — remover o tema de dashboard herdado
- [x] Remover rotas/componentes de engenheiro e de dashboard listados acima
- [x] Tela de login (`/login`) — visual novo, autenticação real existente
- [x] Tela de onboarding (`/onboarding`) — 3 slides com dots de progresso
- [x] Home (`/`) — estado sem imóvel ("como funciona" + CTA) e estado **com
      imóvel** (card de progresso com as 4 fases, botão de retomar de acordo
      com o status real da vistoria, atalho pro último relatório emitido e
      "+ Nova vistoria"), usando `GET /vistorias/minhas` de verdade — não
      mock. A vistoria "em andamento" é a mais recente com status diferente
      de `RELATORIO_DISPONIVEL`/`CONCLUIDA`; o card de relatório mostra a
      mais recente nesses dois status. **Bug achado e corrigido no celular
      real (2026-10-04)**: criar uma segunda vistoria via "+ Nova vistoria"
      fazia a anterior sumir da home inteira (não aparecia nem no card "em
      andamento" nem em "Relatórios emitidos") — ela continuava existindo
      no backend, só ficava inacessível pela UI. Corrigido com uma seção
      "Outras vistorias em andamento" listando toda vistoria não concluída
      além da mais recente. Confirmado funcionando de verdade no celular
      depois, com a conta demo gerenciando duas vistorias simultâneas
      ("Apto 704" semeada + "teste 728" criada manualmente).
- [x] Cadastro do imóvel em 2 etapas (`/imovel/novo`) — endereço + tipo de
      imóvel, ambientes manual (contadores + tags); cartão de upload de PDF
      visível mas desabilitado, com badge "Em construção". **Gap encontrado**:
      `CriarVistoriaRequestDto` do backend não tem campo pra "Identificação"
      (apelido do imóvel) nem "Entrega das chaves" (data) que aparecem no
      protótipo — só `endereco` + `tipoImovel` + `ambientes`. Esses dois
      campos ficaram de fora do formulário real por não terem onde serem
      persistidos; se forem importantes, é uma mudança de domínio em
      `backend-mvp.md`, não só de frontend.
- [x] Tela de plano da vistoria (`/imovel/[id]/plano`) — busca a vistoria
      real criada na etapa anterior
- [x] Permissão de câmera (sheet contextual antes da primeira captura,
      controlada por `sessionStorage` — ver `camera-permission.ts`)
- [x] Fluxo de captura guiada em chat (`/imovel/[id]/captura/[ambienteId]`):
      2 passos por ambiente (visão geral → detalhes), upload real via
      `POST /imagens` a cada passo; mensagens da IA são só orientação de
      enquadramento/o que fotografar — **sem** comentário de achado por
      foto (isso fica pra verificação guiada). Usa
      `<input capture="environment">` pra abrir a câmera nativa do celular
      (suficiente pro pitch; `getUserMedia`/câmera in-app fica pra depois,
      ver item de "câmera real" abaixo)
- [x] Lista de ambientes com progresso (`/imovel/[id]/ambientes`) — done
      calculado a partir de fotos `VISAO_GERAL` reais por ambiente.
      **Gap encontrado testando na VM, corrigido no backend**: o protótipo
      tem um botão "Gerar checklist com o que já tenho" pra submeter
      parcialmente, mas `VistoriaService.submeterVistoria` exigia visão
      geral de **todo** ambiente, sempre, rejeitando com
      `IncompleteInspectionException` caso contrário — o botão ia falhar
      sempre que houvesse ambiente pendente. Resolvido adicionando o
      parâmetro `permitirParcial` (`POST /submeter?permitirParcial=true`):
      quando `true`, pula a checagem de ambientes incompletos, mas ainda
      exige ao menos uma evidência enviada (não dá pra gerar checklist de
      vistoria 100% vazia). O checklist (`/checklist`) mostra esses
      ambientes como "Ainda não fotografado", não como "sem apontamento"
      (que implicaria que foram checados e aprovados). **Atualizado
      2026-10-04**: inicialmente isso era definitivo (sem volta depois do
      checklist parcial, porque `uploadImagem`/`submeterVistoria` só aceitam
      vistoria em `EM_RASCUNHO`/`FALHA_IA`, e a submissão parcial já deixa a
      vistoria em `AGUARDANDO_IA` → `RELATORIO_DISPONIVEL`). Pedido do
      usuário depois de testar no celular: permitir voltar e fotografar o
      que faltou. Resolvido com `POST /vistorias/{id}/reabrir`
      (`VistoriaService.reabrirParaNovasFotos`), que volta o status pra
      `EM_RASCUNHO` preservando as fotos já enviadas e limpa a análise e as
      manifestações antigas (uma reanálise completa gera novos índices de
      achado, que não correspondem mais aos antigos). O checklist mostra um
      aviso com botão "Fotografar ambientes pendentes" quando há ambiente
      sem foto; ele reabre a vistoria e volta pra tela de ambientes.
      Validado localmente (fluxo completo via script contra IA mockada:
      parcial → reabrir → fotografar o que faltava → reenviar → análise
      cobrindo tudo) — **ainda não testado no celular real**. **Atualizado
      2026-10-05**: junto da correção do status `REVISAO_PENDENTE` (ver
      `backend-mvp.md`), `reabrirParaNovasFotos` passou a aceitar também
      vistoria em `REVISAO_PENDENTE` como ponto de partida — esse é o caso
      mais comum agora, já que toda vistoria recém-analisada fica nesse
      status (antes só existia `RELATORIO_DISPONIVEL`/`FALHA_IA`).
- [x] Tela de "gerando checklist" (`/imovel/[id]/gerando`) — faz polling
      real em `GET /vistorias/{id}` até o status sair de `AGUARDANDO_IA`
      (não é mais um timer falso como no protótipo); trata `FALHA_IA` com
      botão de tentar de novo. **Atualizado 2026-10-05**: vai pro checklist
      em `REVISAO_PENDENTE` (status real pós-análise, desde a correção em
      `backend-mvp.md`) ou `RELATORIO_DISPONIVEL` (fallback de segurança).
      **Bug achado pelo usuário via DevTools/Network, corrigido no mesmo
      dia**: depois de uma submissão parcial que falhava (`FALHA_IA`),
      "Tentar novamente" chamava `submeterVistoria` sem `permitirParcial`
      (default `false`), caindo pra sempre em `IncompleteInspectionException`
      — visível como 5+ chamadas `422` repetidas no Network. Corrigido
      sempre reenviando com `permitirParcial=true` (inofensivo se a
      vistoria já estava completa; preserva a submissão parcial original
      caso contrário).
- [x] Checklist com badges de severidade (`/imovel/[id]/checklist`) — **usa
      `analiseIa` real da vistoria**, não mock (ver decisão revisada acima)
- [x] Verificação guiada em chat 2 (`/imovel/[id]/verificacao`) — **usa
      achados e o endpoint `PUT /revisao` reais**, não mock (ver decisão
      revisada acima); sem desenhar marcação sobre a foto (gap documentado,
      decisão do usuário: avaliar só depois do pitch). **Dois bugs reais
      achados e corrigidos em 2026-10-05**, testando com achados de IA de
      verdade: (1) `loadFinding()` substituía todo o array de mensagens a
      cada novo achado em vez de acrescentar — a tela "resetava" visualmente
      a cada "Concordo", parecendo sempre devolver a mesma informação
      quando o ambiente tinha vários apontamentos temáticamente parecidos;
      corrigido acumulando as mensagens, ficando de fato como um chat
      contínuo. (2) a foto ficava fixa no topo da tela (só a do achado
      atual), sem reaparecer a cada novo item do histórico, quebrando a
      metáfora de chat assim que (1) foi corrigido; corrigido movendo a
      foto (+ localização) pra dentro do fluxo de mensagens como um novo
      tipo `ChatMessage` ("photo"), reenviada a cada achado.
- [x] Relatório final (`/imovel/[id]/relatorio`) — resumo e apontamentos
      reais a partir de `analiseIa`; "Enviar à construtora" chama de
      verdade `POST /vistorias/{id}/relatorio` (`concluirRelatorio`), que
      muda o status pra `RELATORIO_DISPONIVEL` — deixou de ser um toast
      falso. **Atualizado 2026-10-05**: "Baixar PDF" agora baixa um PDF
      real gerado pelo servidor (`GET /vistorias/{id}/relatorio/pdf`,
      fetch autenticado + blob), com as fotos como referência — deixou de
      ser só "Imprimir" via `window.print()`. Ver `backend-mvp.md` pros
      detalhes da geração.
- [x] Lista de relatórios (`/relatorios`) — busca de verdade em
      `GET /vistorias/minhas` e filtra por `RELATORIO_DISPONIVEL`/`CONCLUIDA`;
      deixou de ser uma lista vazia fixa — e Perfil (`/perfil`)
- [x] Barra inferior de navegação (Início/Relatórios/Perfil)
- [ ] Configurar PWA: `manifest.json`, ícone, service worker (cache de
      assets estáticos, "Adicionar à tela inicial")
- [x] Captura de foto via câmera do navegador — `<input capture="environment">`
      implementado e **validado de verdade no celular do usuário** (abre a
      câmera nativa, também permite escolher da galeria). `getUserMedia`
      (câmera customizada dentro do app, sem sair pro app nativo da câmera)
      fica como melhoria futura opcional, não bloqueia o MVP.
- [ ] Fila local (IndexedDB) pra reenviar fotos tiradas sem sinal
- [x] Botão de gerar/baixar o relatório em PDF — feito em 2026-10-05, PDF
      gerado de verdade no servidor (ver `backend-mvp.md`), não mais
      "imprimir pelo navegador".
- [ ] Validar contraste, alvos de toque (mínimo 44px) e leitura em
      390/768/1440px (WCAG 2.2 AA) — seguindo o visual do `prototipo/`, não
      a direção "Lente Operacional"
- [x] Rodar localmente contra `_backend/` e validar o fluxo ponta a ponta —
      feito em 2026-10-04 contra a VM (`http://144.22.164.25`) com conta,
      vistoria e fotos reais do celular do usuário: cadastro → captura →
      checklist → verificação → relatório, incluindo a análise de IA real
      completando (depois de corrigir os bugs documentados em
      `backend-mvp.md`). **Atualizado 2026-10-05**: verificação guiada
      completa com achado real (foto de mofo/umidade tirada pelo usuário)
      testada no celular de verdade, respondendo "Concordo" — foi esse
      teste que achou os dois bugs do chat corrigidos acima. **Ainda não
      testado no celular**: contestar/dar contexto adicional (só
      "Concordo" foi exercitado) e uma vistoria com 3+ ambientes
      fotografados com fotos reais (só testado localmente com IA mockada
      via script).
- [ ] Mover este documento para `../../architecture/` depois de tudo
      validado
