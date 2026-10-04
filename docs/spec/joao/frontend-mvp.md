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
proposta depois pelo Vini em `../vini/interface-lente-operacional/`) **não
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
| `perm` | (modal/sheet, não rota) | Pedido de permissão de câmera, contextual, antes da primeira captura |
| `captura` | `/imovel/[id]/captura/[ambiente]` | Chat guiado: IA pede fotos em 2 passos (visão geral → detalhes/cantos), comenta achados |
| `ambientes` | `/imovel/[id]/ambientes` | Lista de ambientes com progresso (✓ feito / ○ pendente), barra de progresso geral |
| `gerando` | (estado de loading dentro de `/ambientes` ou tela cheia) | Tela escura com progresso de "montando checklist" (4 passos simulados) |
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
  **mockar por enquanto** — opções fixas/genéricas por tipo de achado
  (mancha, rachadura, etc.), sem exigir que o backend mude o contrato de
  análise v2 agora. Troca por dado real depois.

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
- [ ] Home (`/`) — estado sem imóvel pronto ("como funciona" + CTA); falta o
      estado com imóvel (progresso + atalhos), que depende do cadastro abaixo
      existir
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
- [ ] Permissão de câmera (modal contextual antes da primeira captura)
- [ ] Fluxo de captura guiada em chat (`/imovel/[id]/captura/[ambiente]`):
      2 passos por ambiente (visão geral → detalhes), mensagens da IA são só
      orientação de enquadramento/o que fotografar — **sem** comentário de
      achado por foto (isso fica pra verificação guiada)
- [ ] Lista de ambientes com progresso (`/imovel/[id]/ambientes`)
- [ ] Tela de "gerando checklist" (loading com passos simulados)
- [ ] Checklist com badges de severidade (`/imovel/[id]/checklist`)
- [ ] Verificação guiada em chat 2 (`/imovel/[id]/verificacao`) — mockada
      com opções fixas por tipo de achado, sem exigir mudança no contrato
      de análise agora
- [ ] Relatório final (`/imovel/[id]/relatorio`) — resumo, apontamentos,
      card de PDF, enviar à construtora
- [x] Lista de relatórios (`/relatorios`) — estado vazio por enquanto, sem
      API de relatório ainda — e Perfil (`/perfil`)
- [x] Barra inferior de navegação (Início/Relatórios/Perfil)
- [ ] Configurar PWA: `manifest.json`, ícone, service worker (cache de
      assets estáticos, "Adicionar à tela inicial")
- [ ] Captura de foto via câmera do navegador (`<input capture="environment">`
      e/ou `getUserMedia`, com alternativa de galeria)
- [ ] Fila local (IndexedDB) pra reenviar fotos tiradas sem sinal
- [ ] Botão de gerar/baixar o relatório em PDF (confirmar com
      [backend-mvp.md](backend-mvp.md) se o PDF é gerado no servidor ou
      só "imprimir pelo navegador" é suficiente pro MVP)
- [ ] Validar contraste, alvos de toque (mínimo 44px) e leitura em
      390/768/1440px (WCAG 2.2 AA) — seguindo o visual do `prototipo/`, não
      a direção "Lente Operacional"
- [ ] Rodar localmente contra `_backend/` e validar o fluxo ponta a ponta
- [ ] Mover este documento para `../../architecture/` depois de tudo
      validado
