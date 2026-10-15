# Guia de melhorias e ajustes — jornada ponta a ponta (15/10/2026)

> Origem: simulação completa de uso do aplicativo (cadastro → relatório em PDF) com
> navegador real, mais varredura de acessibilidade e a suíte E2E existente.
> Modo de trabalho: **auditoria**. Nenhum código de produto foi alterado; este guia
> é o único artefato novo (mais as imagens em `.specs/evidencias/ux-2026-10-15/`).
> Todas as propostas P1–P3 são **somente frontend (TSX/CSS/texto)**; as poucas que
> tocam o backend estão marcadas e ficam fora da primeira onda.

## 1. Veredito

O estado atual é **estável e funcional**: nenhuma quebra de fluxo, nenhum erro de
JavaScript, nenhuma requisição inesperada com erro na jornada principal. O que sobrou
é **fricção de experiência, sobretudo no celular** (o contexto real de uso é em campo,
com uma mão só): telas com rodapé fixo grande demais, conversa que "cai no meio",
ações demais ao mesmo tempo, termos diferentes para a mesma coisa e 5 ocorrências de
contraste/ARIA.

| Medida | Resultado |
|---|---|
| Suíte E2E existente (Playwright, desktop + mobile) | **225 passaram · 1 pulado · 12 falharam** — as 12 são de 3 specs que exigem stacks dedicadas (ver §3) |
| Jornada manual completa (viewport Pixel 5, 393×727) | Concluída: cadastro → onboarding → imóvel → plano → captura → checklist → verificação (10/10) → finalizar → relatório → PDF válido (107 KB, `%PDF-`) |
| Erros de console/página na jornada | 0 `pageerror`; único erro recorrente: **404 de favicon** (§P2-10) |
| Scroll horizontal em 16 rotas × 2 viewports | 0 ocorrências |
| axe-core (WCAG 2 A/AA + boas práticas), 16 rotas × 2 viewports | 5 ocorrências em 3 regras (`color-contrast`, `aria-prohibited-attr`, `scrollable-region-focusable`), todas `serious` (§P1-5) |
| Navegação só por teclado (captura, login, novo imóvel, home) | Ordem de foco lógica; sem armadilhas de foco |

## 2. Como foi testado (e como repetir)

- **Grafo**: o `graphify-out/` não vem no clone (fica fora do commit por decisão de
  `STATE.md`). Foi regenerado com `graphify update .` (AST local, sem API):
  **7332 nós · 20953 arestas · 354 comunidades**, coerente com os 7304 registrados.
  Os *god nodes* guiaram a ordem da auditoria: `CapturaScreen` (93 arestas, 1147
  linhas), depois `VerificacaoScreen` (655), `HomeScreen` (546) e `ChecklistScreen`.
  Quase todos os achados P1 estão nessas telas.
- **Stack sem Docker** (o container não tem daemon): backend = jar com `src/main` +
  `src/e2e/java` (mesmo que `Dockerfile.e2e`), perfil `demo,test,e2e`, H2 e IA
  **mock**; frontend = `next build` + `next start`, com `E2E_PROXY_API_TARGET` apontando
  para o backend no lugar do nginx. Chromium do container via diretório de browsers
  com symlinks (Playwright 1.55.1 espera a revisão 1193; havia a 1194).
- **Limites**: IA e provedores são mock (textos "(simulação)" vêm daí, não são bug);
  sem câmera física, leitor de tela real ou zoom 200%; Oracle não exercitado.

## 3. Suíte E2E existente — as 12 falhas

Todas por **configuração de stack**, confirmada no log (não são defeitos do produto):

| Spec (×2 projetos) | Causa observada |
|---|---|
| `auth-google` (3) | usa `E2E_GOOGLE_BASE_URL` padrão `127.0.0.1:8182` e `GOOGLE_CLIENT_ID` — `check-browser.sh` sobe essa stack à parte → `ECONNREFUSED :8182` |
| `relatorio-falha` (1) | exige stack com `APP_IA_MOCK_FAIL_ALL=true` em `:8181` → `ECONNREFUSED :8181` |
| `password-recovery` (2) | lê a caixa em `../e2e-mailbox` (do repo); minha stack gravou em outro diretório → mailbox lido vazio |

Recomendação: rodar `bash scripts/check-browser.sh` num ambiente com Docker para o
gate oficial; esta auditoria **não** substitui o gate canônico.
A recuperação de senha **não foi validada manualmente** (a caixa já estava cheia por
causa da suíte; provável limite de envios por IP) — ficou só a cobertura E2E.

## 4. O que já funciona bem (manter)

- Conversa guiada na captura: instrução única por vez, consentimento antes da câmera
  ("Antes de abrir a câmera"), mensagens de erro de upload claras e com tom acolhedor
  (arquivo inválido, queda de rede, 500).
- Compressão da foto no aparelho (`photo-prep.ts`, 2048 px, remove GPS) → o limite de
  7 MB do servidor nunca é problema na prática.
- Home que retoma a vistoria ativa ("0/2 com foto · próximo: Sala").
- Verificação guiada: ao responder o último item o app volta ao checklist sozinho;
  visualizador de fotos com zoom; "Revisar antes de finalizar" avisa que o relatório
  não poderá ser alterado.
- Sessão inválida → `/login?motivo=sessao-expirada` com mensagem; login inválido com
  alerta; PDF por ambiente (10 págs.) com códigos A01…, fotos F01… e seção
  "O que pedir à construtora".
- Foco por teclado coerente; `lang="pt-BR"`; nenhum overflow horizontal.

## 5. Achados priorizados

Legenda de esforço: **S** ≤ 1 h · **M** ≤ 0,5 dia · **L** ≥ 1 dia.
"Teste" = asserções existentes que precisam acompanhar a mudança (contagem por `grep`
em `*.test.ts(x)` e `*.spec.ts`).

### P1 — alto impacto na experiência

**P1-1 · Relatório (mobile): rodapé fixo consome ~40% da tela e esconde a lista** — M
- Evidência: `08-relatorio-rodape-mobile.png`, `12-relatorio-desktop.png`. Medido: a
  área rolável tem **385 px de 727 px**. Quatro botões empilhados (Baixar PDF · Preparar
  envio · Voltar ao início · Mais opções); no desktop viram 4 barras de largura total.
- Causa: `RelatorioScreen.tsx` ~L255–345 (rodapé único com tudo fixo).
- Proposta: fixar só **Baixar PDF** + **Preparar envio** lado a lado (ou um botão
  primário + ícone de compartilhar); mover "Voltar ao início" para o topo (já há seta
  de voltar) e "Mais opções" para o fim do conteúdo/menu "⋮". Desktop: ações em linha
  dentro da coluna de 680 px.
- Teste: "Baixar PDF" 13 · "Voltar ao início" 3 · "Mais opções" 9 — manter os nomes
  acessíveis ao reorganizar.

**P1-2 · Relatório: apontamentos sem ambiente e sem código (o PDF tem)** — S
- Evidência: `08-relatorio-rodape-mobile.png`: 10 cartões quase idênticos
  ("parede · Parede principal do ambiente"), sem dizer **qual cômodo**. O checklist
  agrupa por ambiente; o PDF tem "A01 · Sala"; só a tela do relatório perdeu a
  informação.
- Causa: `RelatorioScreen.tsx:221–223` — `apontamento.ambienteNome` só é usado como
  *fallback* quando não há achado representante.
- Proposta: sempre exibir o ambiente (prefixo "Sala ·" ou agrupar por ambiente como
  no checklist) e usar um **título curto** ("Umidade ou infiltração") em vez da frase
  longa da IA como título; deixar a frase como descrição. Opcional: código `A01`
  igual ao do PDF, para o usuário cruzar tela e documento.

**P1-3 · Verificação (mobile): carga inicial "cai no meio", pílula cobre texto e 6 respostas ocupam ~30% da tela** — M
- Evidência: `06-verificacao-inicial.png` — a pergunta aparece **cortada sob o
  cabeçalho**, o balão "Novas mensagens ↓" fica por cima dos selos
  ("GRAVIDADE ALTA / VISTO EM…") **sem haver mensagem nova**, e as respostas rápidas
  (Está úmida · Só escurecida · Não é mancha · Contestar com motivo · Outra observação ·
  Não consigo avaliar agora) ocupam três fileiras.
- Causa: `use-auto-scroll.ts` fixa no fim ao montar (`pinnedRef = true`) e a pílula
  (`.chat-region__new`, `globals.css:416`) aparece sempre que o conteúdo cresce com o
  leitor "desfixado" — inclusive pelo crescimento do próprio item (imagem/descrição).
  `VerificacaoScreen.tsx:528`.
- Proposta: (a) ao entrar em um item, rolar para o **início do item** (pergunta
  visível), não para o fim; (b) só mostrar a pílula para mensagens realmente novas
  (não por reflow de imagem); (c) mostrar **3 respostas principais** e agrupar
  "Contestar / Outra observação / Não consigo avaliar" em "Outras opções"; (d) limitar
  a altura da imagem (ex.: 40% da área útil) no mobile.

**P1-4 · Captura: decisões demais depois de cada foto, textos repetidos e cartão cortado** — M/L
- Evidência: `03-captura-pos-foto.png`, `04-captura-foto-insuficiente.png`. Depois
  da 1ª foto o usuário vê *Detalhar · Continuar sem detalhe · Pular para os detalhes ·
  Tirar visão geral · Escolher da galeria · Mais ações* ao mesmo tempo, e o scroll cai
  com o cartão cortado sob o cabeçalho (a pergunta aparece antes do achado).
  Medido: a área da conversa tem **467 px de 727 px**.
- Três problemas distintos:
  1. **Rótulos que se confundem**: "Continuar sem detalhe" (dispensar a sugestão) ×
     "Pular para os detalhes" (encerrar as visões gerais). Proposta: "Agora não" e
     "Já fotografei o ambiente todo". Teste: "Pular para os detalhes" **17**,
     "Continuar sem detalhe" 2.
  2. **Convite repetido por foto**: `CapturaScreen.tsx:977–990` monta um cartão
     "Quer reforçar algum ponto…?" **por foto**; com o mesmo achado em duas fotos aparecem
     dois cartões idênticos. Proposta: deduplicar por (tipo, alvo) e manter só o do
     último achado pendente; cartões antigos viram linha compacta.
  3. **Mensagem duplicada em foto insuficiente**: `photo-reply.ts:51`
     (`insuficienteGeral`) + `roteiro-captura.ts:182` (`novaVisaoGeral`) emitem duas
     bolhas quase iguais em sequência, e ainda há "Substituir foto" **e** "Refazer visão
     geral" para a mesma ação. Proposta: uma bolha só e um único botão.
- Extra: numeração "**Foto 5 · Visão geral**" quando o contador diz "(4 de 4)" — o
  rótulo usa ordinal global e o contador usa a categoria. Usar um só critério.

**P1-5 · Acessibilidade — 5 ocorrências `serious` em 3 regras (axe, WCAG AA)** — S (CSS)
| Onde | Hoje | Proposta | Nova razão |
|---|---|---|---|
| Rótulos da *tab bar* (`.tab-bar__item`, `globals.css:972`, `--text-tertiary:#8B9894`) | 2,99:1 | usar `#5F6F6A` (ou `var(--muted)`) nos inativos | 5,29:1 |
| Texto do herói do relatório (`.report-hero p`, `globals.css:3078`, `--muted` sobre `#ECE9FB`) | 4,13:1 | `#566560` neste contexto | 5,14:1 |
| "Excluir conta" (`ProfileScreen.tsx:181`, `#dc2626` inline sobre `#F5F5F2`) | 4,42:1 | `#B91C1C` (e mover para classe/token) | 5,92:1 |
| Onboarding: `.onboarding__progress` com `aria-label` sem papel (`OnboardingScreen.tsx:50`) e `<section aria-live>` rolável sem foco (`:40`) | ARIA inválido | `role="img"` (ou `progressbar` com `aria-valuenow`) e `tabIndex={0}`/remover `overflow` | — |

Ainda em acessibilidade (não-axe): botões com o **mesmo nome** repetidos — "Mais ações"
×N por foto (`CapturaScreen.tsx:912`, o painel já se chama "Ações da foto N", o botão
não), "Fotografar o detalhe deste ponto" ×10 no checklist e "Baixar PDF" ×3 no relatório.
Incluir o contexto no `aria-label` (ex.: "Mais ações da foto 3"). Teste: "Mais ações" 9.

### P2 — médio

| # | Achado | Onde / evidência | Proposta | Esf. |
|---|---|---|---|---|
| P2-1 | **Contagem de etapas inconsistente**: o plano diz "passo 2 de 2" e a tela seguinte reinicia em "Etapa 1 de 4" | `PlanoScreen.tsx:156` × `AmbientesScreen.tsx:206`; `01-plano-passo-2-de-2.png` | Padronizar "Etapa N de 4" (Imóvel/Plano = pré-etapa, sem número) | S |
| P2-2 | **Vocabulário** para o mesmo conceito: "pontos para conferir", "pontos a esclarecer", "ATENÇÕES", "etapa de conferência", "Verificação guiada" | `ChecklistScreen.tsx:248,274,418`; `photo-reply.ts:69–70`; `conversa-textos.ts:17` | Glossário único (§6). "10 ATENÇÕES" também persiste com 10/10 respondidas — trocar por "10 pontos" / "Tudo respondido" | S |
| P2-3 | **Dois botões primários equivalentes** no checklist: "Continuar verificação" (herói) e "Continuar verificação guiada" (rodapé) | `ChecklistScreen.tsx:262,457`; `05-checklist-ctas.png` | Manter um (o do rodapé fixo) e tirar o do herói, ou usar o mesmo rótulo. Teste: 1 | S |
| P2-4 | **Contadores repetidos**: "0/5" aparece 4× em Ambientes; chip "1/5" no topo da captura sem rótulo (parece "ambiente 1 de 5") | `02-ambientes-contadores.png`, `03-captura-pos-foto.png` | Um contador por tela, com rótulo ("1 de 5 ambientes") | S |
| P2-5 | **Sem favicon, ícone de app nem manifest** — 404 em toda página (`/favicon.ico`, `/icon.svg`, `/manifest.webmanifest`); app de campo sem "Adicionar à tela inicial" | `src/app/layout.tsx` só tem `title/description`; logos já existem em `public/v1/` | `src/app/icon.svg` (a partir de `vistoria-icone.svg`), `src/app/manifest.ts` (nome, `display: standalone`, cores), `viewport.themeColor` | S |
| P2-6 | **Ajuda defasada e numeração dupla** ("1" + "1. Fotografe…"); fala em "Revise e gere o relatório" enquanto o app tem 4 etapas e "Finalizar vistoria" | `AjudaScreen.tsx`; `11-ajuda.png` | Reescrever "Como funciona" nas 4 etapas reais, com o glossário; remover o numeral duplicado | S |
| P2-7 | **Perfil**: linhas com estilos diferentes (Trocar senha/Excluir conta sem cartão; Ajuda/Privacidade com cartão); "Editar nome" com baixa affordance | `10-perfil.png` | Uma lista agrupada (cartão com divisores); "Editar nome" como ícone de lápis ao lado do nome | S |
| P2-8 | **Cadastro**: validação nativa do navegador ("Please lengthen this text…" em navegador em inglês), fora do padrão do app; "**Email** já cadastrado" (o rótulo é "E-mail") sem atalho para entrar/recuperar; senha `12345678` aceita | `AuthForm.tsx:202` (`minLength={8}` + `required`, sem mensagem própria); mensagem vem do backend | `noValidate` + erro inline próprio com `aria-describedby`; dica "mínimo 8 caracteres" visível; link "Entrar" no erro de duplicado. Política de senha e texto "Email" = **backend** (fora da onda 1) | M |
| P2-9 | **Erro genérico sem saída**: 500 → "Não foi possível concluir a solicitação." | `lib/api.ts:156,168` | Mensagem com ação ("Tente de novo em instantes") e botão "Tentar novamente" no próprio aviso da captura (hoje o usuário precisa reselecionar a foto) | M |
| P2-10 | **Revisão final**: lista sem marcadores e com recuo estranho; "10 confirmados · 0 contestados · 0 com contexto" é seco | `RevisaoFinalDialog.tsx`; `07-revisao-final.png` | Ícones ✓ por linha; frase: "10 respostas confirmadas por você" | S |

### P3 — estética e acabamento (seguros para o backend)

- **E1 · Peso tipográfico dos títulos**: "Nova vistoria", "Ambientes", "Detalhe do ponto",
  "Revisar antes de finalizar", "Relatório pronto" estão em peso leve; "Oi, Marina",
  "Crie sua conta", "Antes de abrir a câmera" em negrito. Confirmar com `prototipo/v1/`
  qual é o desejado e uniformizar (token `--h-weight`).
- **E2 · Estado vazio da Home**: o "olho" verde genérico poderia ser um ícone
  contextual (casa/câmera) usando o mesmo traço dos ícones da tab bar.
- **E3 · Herói do relatório**: ocultar "Data da vistoria não informada" quando não há
  data (hoje aparece num relatório "pronto").
- **E4 · Caixa de texto de "Preparar envio"**: borda dupla (anel de foco + borda
  interna) — escolher só o anel.
- **E5 · `/login` com sessão ativa** exibe o formulário; redirecionar para `/`.
- **E6 · Desktop**: "Verificação concluída" ocupa a largura toda com conteúdo pequeno
  e centralizado, enquanto Home/Checklist usam coluna de 680 px — alinhar à coluna.
- **E7 · Branco na abertura** (`/` não autenticado → `/login`): a 1ª captura saiu
  totalmente em branco durante o redirecionamento. *Baixa confiança* (instante único);
  conferir com um esqueleto/tela de abertura se confirmado em aparelho real.
- **E8 · Textos de mock** ("(simulação)") aparecem nas telas porque a IA é mock;
  garantir que nunca vazem para o provedor real (já há política de provider).

## 6. Glossário proposto (um termo por conceito)

| Conceito | Usar | Evitar |
|---|---|---|
| Item que a IA marcou para o usuário confirmar | **ponto** ("3 pontos para verificar") | atenção, apontamento*, item a esclarecer |
| Etapa de responder esses pontos | **Verificação** | conferência, conferir |
| Foto de perto de um ponto | **detalhe** | esclarecimento por foto, reforço |
| Resultado final | **relatório** | checklist (reservar para a lista por ambiente) |

\* "Apontamento" pode permanecer **no relatório/PDF**, onde é termo formal (A01…).

## 7. Plano de implementação sugerido

Quando decidirem implementar, seguir o fluxo `.specs/` do `AGENTS.md`
(spec → design → tasks → RED/GREEN → `validation.md`) e `pipeline-revisao-frontend`.

| Onda | Itens | Por quê nessa ordem |
|---|---|---|
| 1 — contraste e a11y (CSS puro, quase sem teste) | P1-5, P2-5 (favicon/manifest), P2-1, E3, E4 | Ganho imediato, risco ~zero, sem tocar lógica |
| 2 — relatório | P1-1, P1-2 | Tela final e mais compartilhada; sem lógica de IA |
| 3 — copy/glossário | P2-2, P2-3, P2-4, P2-6, P2-10 | Mudança de texto única e coerente; atualizar asserções juntas |
| 4 — conversa (captura/verificação) | P1-3, P1-4, P2-8, P2-9 | Mexe no hotspot do grafo (`CapturaScreen`); exige TDD e E2E mobile |
| Backlog | P2-7, E1, E2, E5–E8; política de senha e "Email" (backend) | Decisão de design/produto |

**Critérios de aceite sugeridos** (observáveis): (1) axe = 0 violações em 16 rotas × 2
viewports; (2) no relatório mobile a área rolável ≥ 55% da altura; (3) nenhum botão
repetido com o mesmo nome acessível numa mesma tela; (4) um único termo por conceito
(busca por texto no `src/`); (5) após a 1ª foto, a pergunta e o achado cabem juntos na
área da conversa em 393×727; (6) 0 respostas 404 no carregamento de qualquer página.

**Riscos e cuidados**: as asserções contadas acima quebram se os rótulos mudarem —
atualizar teste e texto **no mesmo commit**, sem relaxar o seletor. Não alterar contratos
da API nem textos que vêm do backend nesta onda. Rodar o gate canônico
(`bash scripts/check-quality.sh`) e `scripts/check-browser.sh` antes de declarar pronto.

## 8. Evidências (`.specs/evidencias/ux-2026-10-15/`)

`01-plano-passo-2-de-2` · `02-ambientes-contadores` · `03-captura-pos-foto` ·
`04-captura-foto-insuficiente` · `05-checklist-ctas` · `06-verificacao-inicial` ·
`07-revisao-final` · `08-relatorio-rodape-mobile` · `09-preparar-envio` · `10-perfil` ·
`11-ajuda` · `12-relatorio-desktop` (imagens reduzidas; capturas originais e scripts de
percurso ficaram no scratchpad da sessão, fora do repositório).

## 9. Não verificado nesta auditoria

Leitor de tela real; zoom 200%; câmera física e permissões do sistema; HEIC em aparelho;
rede 3G/4G real; Oracle; IA real (precisão); recuperação de senha de ponta a ponta;
fluxo do complemento fotográfico além de abrir o convite (coberto por
`complemento-fotografico.spec.ts`, que passou); stack com `FAIL_ALL` (§3).
