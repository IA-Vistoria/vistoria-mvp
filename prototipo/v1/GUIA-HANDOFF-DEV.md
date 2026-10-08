# Guia de handoff — protótipo v1 → frontend real

**Princípio: o protótipo v1 é a referência — não uma sugestão.** A partir
de agora, `prototipo/v1/` é a cara oficial do app. Qualquer diferença
entre uma tela do frontend real e a tela correspondente do v1 é um defeito
a corrigir, não uma decisão de gosto — a única exceção é a seção "Tokens
de cor" abaixo, que exige uma decisão explícita do time antes de começar
(não decidir sozinho, tela por tela). Isso vale tanto pra um dev humano
quanto pra uma IA executando este guia: o critério de "pronto" não é
"ficou parecido", é "bate", e só é possível confirmar isso medindo de
verdade (ver "Protocolo de verificação" abaixo), não só olhando.

Este guia existe pra transformar as 17 telas do protótipo navegável
(`Vistoria-prototipo-navegavel-v1.html`, pasta `telas/`) no frontend real
(`_frontend/`, Next.js), tela por tela, com um jeito de **confirmar de
forma verificável** que cada uma ficou correta antes de marcar como
pronta — não um "parece que bateu".

## Como abrir o protótipo

Abra `Vistoria-prototipo-navegavel-v1.html` direto no navegador (duplo
clique ou `file://`) — é um arquivo único, sem servidor, sem build. Ele
navega sozinho entre as telas (clique nos botões/CTAs do próprio
protótipo). Os PNGs em `telas/01-login.png` ... `17-relatorio.png` são a
referência visual estática de cada tela, caso seja mais rápido comparar
lado a lado sem navegar.

## Antes de começar: instalar as mesmas skills de IA usadas no projeto

Esse protótipo (e a conversão de telas do v0 pro frontend real, lá no
início do projeto) foi feito com a ajuda de skills instaladas via
[skills.sh](https://skills.sh) — funciona tipo um `npm`, mas pra "skills"
de agente de IA (Claude Code, Cursor, GitHub Copilot, Gemini). O que foi
instalado está travado em `skills-lock.json` (raiz do repo, committado de
propósito — é um lockfile, não segredo nem path de máquina).

**Primeiro passo, antes de abrir qualquer tela**: rodar, na raiz do repo,

```bash
npx skills experimental_install
```

Isso restaura as mesmas skills já usadas no projeto (lista completa em
`skills-lock.json`), inclusive a mais relevante pra esse trabalho:
**`design-mobile-apps`** (fonte: `designed-by-ai/skills`) — feita
justamente pra pegar uma tela de design/protótipo e converter pra código
(HTML, React Native, SwiftUI). Se o colega estiver usando Claude Code, ao
trabalhar numa tela ele pode invocar essa skill diretamente (`/design-mobile-apps`
ou pedindo pro agente "use a skill design-mobile-apps") em vez de pedir pra
IA adivinhar a conversão do zero. `frontend-design` (do catálogo oficial
`anthropics/skills`) também ajuda na hora de efetivamente escrever o
componente, com orientação de design visual.

Se a IA do colega não for Claude Code (não lê `.agents/skills/`
diretamente), o `skills.sh` também funciona com Cursor, GitHub Copilot e
Gemini — o comando de instalação é o mesmo, só muda como cada ferramenta
carrega o conteúdo depois.

## Protocolo de verificação (como a IA confirma que bateu — não "parece igual")

Este projeto já tem um precedente provado disso funcionando:
`_backend/design-qa.md` (de uma rodada de QA visual anterior, escopo
diferente) mostra o formato que funcionou — gates de teste/lint/build,
medição real no navegador em 3 larguras (não só desktop), achados
registrados por severidade (P1/P2/P3) com a correção e a evidência de cada
um, e um "resultado final" que só fecha quando não sobra P0/P1/P2 aberto.
Use o mesmo formato aqui, não invente um novo.

Pra cada tela (repetir o ciclo completo):

1. **Abra a referência**: a tela correspondente dentro do protótipo
   navegável (`Vistoria-prototipo-navegavel-v1.html`, clicável de
   verdade) e o PNG em `telas/` como fallback estático.
2. **Suba o frontend real** (skill `run` se disponível, ou `npm run dev`
   em `_frontend/` manualmente) e navegue até a tela equivalente (ver
   mapeamento abaixo).
3. **Implemente** as diferenças de copy, layout, estado (vazio, erro,
   carregando) e interação no arquivo `.tsx` indicado. Se tiver a skill
   `impeccable` instalada (`npx skills add pbakaus/impeccable` — não
   estava em `skills-lock.json`, então precisa instalar à parte; ela lê
   `PRODUCT.md`/`DESIGN.md` na raiz do repo, que **ainda não existem**
   neste projeto — registrar isso como pendência se for notado de novo,
   não tentar adivinhar o conteúdo desses dois arquivos sozinho), rode as
   checagens dela antes de seguir pro próximo passo.
4. **Meça, não estime** — abra a tela implementada no navegador (ou via
   ferramenta de screenshot/browser disponível) nas 3 larguras já usadas
   no QA anterior deste projeto: **390px, 768px e 1440px**. Pra cada uma,
   confirme:
   - Sem overflow horizontal (`scrollWidth` igual a `clientWidth`).
   - Sem colisão/sobreposição de elementos.
   - Cores computadas batendo com o token esperado (não "parece a cor
     certa" — inspecionar o valor computado, como `design-qa.md` fez:
     `rgb(255, 254, 250)`, não "branco").
5. **Rode os testes já existentes** do componente, se houver
   (`ComponentName.test.tsx` ao lado do arquivo — vários já existem:
   `AuthForm.test.tsx`, `CapturaScreen.test.tsx`, `globals.test.ts`).
6. **Registre o resultado** em `_frontend/design-qa-v1.md` (criar na
   primeira tela, ir acrescentando): uma linha por achado real encontrado
   (severidade P1/P2/P3, o que estava diferente do v1, a correção, a
   evidência — print ou valor medido), igual ao formato de
   `_backend/design-qa.md`. Uma tela só conta como pronta quando não
   sobra achado P1/P2 em aberto nela.
7. **Verificação independente antes de marcar como pronta**: quem (ou
   qual sessão/agente de IA) confirma que bateu não deve ser a mesma
   execução que implementou — reabrir numa sessão nova, comparar de novo
   contra o v1 do zero, sem reaproveitar a conclusão de quem implementou.

## Mapeamento tela → arquivo

Mapeamento feito por nome/título de cada tela (não é garantido 100% —
primeira coisa a fazer ao pegar uma tela é confirmar se é mesmo esse
arquivo antes de editar).

| # | Tela do protótipo | Arquivo no frontend | Observação |
|---|---|---|---|
| 01 | `login.png` | `_frontend/src/features/auth/AuthForm.tsx` | já tem `GoogleSignInButton.tsx` integrado |
| 02-04 | `onboarding-1/2/3.png` | `_frontend/src/features/onboarding/OnboardingScreen.tsx` | 3 passos do protótipo podem já ser os mesmos 3 passos do componente — conferir |
| 05-06 | `inicio-vazio.png` / `inicio.png` | `_frontend/src/features/home/HomeScreen.tsx` | dois estados (sem/com vistoria) do mesmo componente |
| 07 | `nova-vistoria.png` | `_frontend/src/features/vistoria/ImovelNovoScreen.tsx` | confirmado: título real "Qual imóvel você vai receber?" / "Como são os ambientes?" bate com o fluxo de 2 passos |
| 08 | `revisar-ambientes.png` | `_frontend/src/features/vistoria/PlanoScreen.tsx` | título real "Plano da vistoria" |
| 09 | `vistoria-fotografar.png` | `_frontend/src/features/vistoria/AmbientesScreen.tsx` | lista de ambientes com progresso de fotos por ambiente |
| 10 | `captura.png` | `_frontend/src/features/vistoria/CapturaScreen.tsx` | |
| 11-12 | `camera-alerta.png` / `camera-ok.png` | `_frontend/src/features/vistoria/CapturaScreen.tsx` | estados da mesma tela de câmera (alerta de enquadramento vs ok) |
| 13 | `vistoria-analisar.png` | `_frontend/src/features/vistoria/GerandoScreen.tsx` | já tem lógica de progresso real por ambiente (ver `docs/architecture/analise-incremental-por-ambiente.md`) |
| 14-15 | `vistoria-verificar.png` / `verificacao-guiada.png` | `_frontend/src/features/vistoria/VerificacaoScreen.tsx` | já usa `areaMarcada`/`boundingBox` da IA — conferir se o protótipo mostra algo que o componente ainda não cobre |
| 16 | `vistoria-conferida.png` | `_frontend/src/features/vistoria/ChecklistScreen.tsx` | título real "Checklist da vistoria" |
| 17 | `relatorio.png` | `_frontend/src/features/vistoria/RelatorioScreen.tsx` | tela web — o PDF em si é gerado no backend (`RelatorioPdfService`), não confundir os dois |

Telas que existem no frontend mas **não** aparecem no protótipo v1
(`ProfileScreen.tsx`, `ReportsScreen.tsx`) — fora do escopo deste guia,
não mexer nelas por causa disso.

## Tokens de cor — já tem conflito, resolver antes de implementar

O protótipo define suas próprias variáveis CSS (linha 12 do HTML,
`:root{...}`). O frontend real já tem as dele em
`_frontend/src/app/globals.css`. **Uma já bate exatamente, as outras
não** — antes de sair copiando cor do protótipo pra um componente nos
dois, o time precisa decidir se atualiza `globals.css` pra bater com o v1
ou se mantém o que já existe:

| Protótipo (`v1`) | Valor | Frontend (`globals.css`) | Valor | Bate? |
|---|---|---|---|---|
| `--teal` | `#0F766E` | `--primary` | `#0f766e` | ✅ igual |
| `--ink` | `#14211F` | `--ink` | `#121316` | ❌ diferente |
| `--bg` | `#F5F5F2` | `--canvas` | `#f6f7f9` | ❌ diferente |
| `--line` | `#E8E8E3` | `--border` | `#e8eaf0` | ❌ diferente |
| `--muted` | `#64746F` | `--text-secondary` | `#5a6072` | ❌ diferente |
| `--coral`/`--coralt` | `#FBE0DA`/`#B04332` | `--danger-bg`/`--danger-text` | `#fee4e2`/`#b42318` | ❌ diferente (paleta) |
| `--sand`/`--sandt` | `#FBEBD3`/`#9A5B1E` | `--warning-bg`/`--warning-text` | `#fef3c7`/`#b45309` | ❌ diferente (paleta) |
| `--menta`/`--menta2` | `#DDF5EE`/`#C3EEE1` | `--success-bg`/`--success-text` | `#d1fadf`/`#027a48` | ❌ diferente (paleta) |
| `--lav`/`--lav2`/`--lavt`/`--lavm` | roxo/lavanda | *(não existe)* | — | token novo, usado no protótipo pra realce de IA (`rosto-ia-lente`) |

Recomendação: não decidir isso arquivo por arquivo enquanto implementa
cada tela — bater o martelo uma vez (atualizar `globals.css` inteiro pra
bater com o v1, ou não) antes de começar a implementar as 17 telas, senão
cada dev resolve diferente e o app fica inconsistente.

## Fora do escopo deste guia

- O PDF do relatório (`RelatorioScreen.tsx` é só a tela web; o PDF em si
  já tem seu próprio histórico de decisões em
  `docs/architecture/pdf-marcacao-visual.md`, não repetir aqui).
- Qualquer tela do app que não apareça nas 17 do protótipo v1.
