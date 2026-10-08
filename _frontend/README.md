# Frontend — Vistoria (produto real)

Extraído de `app-poc/frontend/` (via `git mv`, ver
`../docs/spec/joao/extracao-monorepo.md`). Next.js + TypeScript.

## Visual: segue o protótipo, não a "Lente Operacional"

O redesenho herdado dos devs seguiu a direção visual escura "Lente
Operacional" (ver `../docs/spec/vini/interface-lente-operacional/design.md`).
Essa direção **foi descartada** — decisão confirmada com o usuário: o visual
final segue o protótipo claro em `../prototipo/`. Ver
`../docs/spec/joao/frontend-mvp.md` para o que precisa mudar.

## Execução

```powershell
npm ci
npm run dev
```

A aplicação abre em `http://localhost:3000` e usa `http://localhost:8080/api`
por padrão. Para alterar a API, defina `NEXT_PUBLIC_API_URL` antes do build ou
da inicialização.

## Verificação

```powershell
npm test -- --run
npm run lint
npm run build
```

## Estrutura

```text
src/
├── app/                  # Rotas e layouts do App Router
├── components/           # Shell e componentes compartilhados
├── features/auth/        # Cadastro, login, sessão de cliente e recuperação de senha
├── features/vistoria/    # Imóvel, fotos, análise, revisão e relatório do cliente
└── lib/                  # Cliente HTTP e armazenamento da sessão
```

## Contrato do cliente

O cadastro envia somente nome, email e senha; o backend define o perfil de
cliente. A jornada atual cobre imóvel, roteiro, fotos, análise por IA,
revisão e formalização do relatório para download em PDF.

Relatórios formalizados usam `RELATORIO_DISPONIVEL`. A análise de cada imagem
mantém seu próprio status `CONCLUIDA`, independente do estado da vistoria.

## Onde rodar

Local: `docker compose up` na raiz do repo (`frontend` + `backend`, ver
`../docker-compose.yml`). Produção: sobe na VM já provisionada
(`vistoria-mvp-vm`), ao lado de `_backend/` e de um `nginx` — ver
`../docs/spec/joao/ansible.md`.
