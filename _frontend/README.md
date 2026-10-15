# Frontend — Vistoria

App web do Vistoria em Next.js 16 (App Router), React 19 e TypeScript, pensado
primeiro para o celular. Conduz a jornada do cliente: conta, imóvel, captura
guiada por conversa, checklist, verificação guiada e relatório.

A referência visual e de fluxo é o protótipo em [`../prototipo/v1/`](../prototipo/v1/).
As decisões de interface mais recentes são a AD-020 ("Painel do imóvel") e a
AD-021 (revisão final), registradas em [`../.specs/STATE.md`](../.specs/STATE.md).

## Execução

```bash
npm ci
npm run dev
```

A aplicação abre em `http://localhost:3000` e usa `http://localhost:8080/api`
por padrão. Para outra API, defina `NEXT_PUBLIC_API_URL` antes do build ou da
inicialização. No Docker Compose da raiz, o Nginx serve o app e a API na mesma
origem (`/api`).

## Verificação

```bash
npm run lint
npx next typegen && npx tsc --noEmit
NEXT_PUBLIC_API_URL=http://localhost:8080/api npm test   # base absoluta
NEXT_PUBLIC_API_URL=/api npm test                        # base relativa (produção)
NEXT_PUBLIC_API_URL=/api npm run build
```

Os testes de navegador (Playwright, desktop e celular) rodam contra a stack
Docker completa pelo script da raiz:

```bash
bash ../scripts/check-browser.sh
```

## Estrutura

```text
src/
├── app/                # Rotas do App Router, layout, fontes locais e globals.css
├── components/
│   ├── brand/          # Marca do app
│   ├── nav/            # Barra de abas
│   └── ui/             # Estados assíncronos, campo de senha e outros comuns
├── features/
│   ├── auth/           # Cadastro, login (e-mail e Google), sessão e recuperação de senha
│   ├── onboarding/     # Apresentação inicial
│   ├── home/           # Início: resumo, filtros e cartões de vistoria
│   ├── vistoria/       # Imóvel, captura, análise, checklist, verificação e relatório
│   ├── reports/        # Lista de relatórios
│   ├── profile/        # Nome, senha, exclusão de conta
│   ├── help/           # Central de ajuda
│   └── legal/          # Política de privacidade
└── lib/                # Cliente HTTP e armazenamento da sessão
e2e/                    # Specs Playwright e fixtures
```

Rotas principais: `/login`, `/register`, `/onboarding`, `/`, `/imovel/novo`,
`/imovel/[id]/{plano,ambientes,captura/[ambienteId],gerando,checklist,verificacao,relatorio}`,
`/relatorios`, `/perfil`, `/ajuda`, `/privacidade`, `/recuperar-senha` e
`/reset-password`.

## Sistema visual

- **Tokens em `src/app/globals.css`:** a base v1 do protótipo e as camadas
  posteriores (premium, v3 e revisão final). O `globals.test.ts` confere o
  contraste mínimo de 4,5:1 (WCAG AA), alvos de toque e movimento reduzido.
- **Gravidade:** um só vocabulário em todo o app e no PDF: **Atenção**
  (crítica/alta), **Checar** (média) e **Leve** (baixa), com tokens
  `--atencao-*`, `--checar-*` e `--leve-*`.
- **Ambientes:** cada tipo de cômodo tem tom e ícone próprios (`--amb-*`,
  `ambiente-visual.ts`).
- **Fontes locais:** Inter na interface e Fraunces nos títulos, sem download
  externo no build. Origem e licenças em [`src/app/fonts/README.md`](src/app/fonts/README.md).
- **Textos da conversa:** centralizados em `features/vistoria/conversa-textos.ts`,
  com concordância e preposições ("nas paredes", "no piso e no rodapé") iguais
  às do backend.

## Contrato com o backend

O cadastro envia só nome, e-mail e senha; o backend define o perfil de cliente.
Uma vistoria fica em `REVISAO_PENDENTE` quando a IA termina e passa a
`RELATORIO_DISPONIVEL` quando o cliente formaliza o relatório. Cada imagem tem
o próprio status de análise, independente do estado da vistoria. O complemento
fotográfico só aparece quando `/api/vistorias/{id}/capacidades` informa que
está ligado.

## Antes de alterar

Leia o [`AGENTS.md`](AGENTS.md) desta pasta e o da raiz. Esta versão do Next.js
tem mudanças em relação às anteriores: consulte `node_modules/next/dist/docs/`
antes de usar uma API. Não introduza biblioteca de componentes sem uma decisão
registrada em `.specs/`.
