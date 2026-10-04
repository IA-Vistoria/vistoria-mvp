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
├── features/auth/        # Cadastro, login, sessão e proteção de perfis
├── features/inspections/ # Fluxos de cliente e engenharia (engenharia é legado, ver frontend-mvp.md)
└── lib/                  # Cliente HTTP e armazenamento da sessão
```

## O que falta pro MVP real

Ver TODO em `../docs/spec/joao/frontend-mvp.md` — remoção do papel de
engenheiro, fluxo guiado uma etapa por vez, PWA (manifest/service worker),
captura de foto via câmera, fila offline (IndexedDB), botão de PDF.

## Onde rodar

Local: `docker compose up` na raiz do repo (`frontend` + `backend`, ver
`../docker-compose.yml`). Produção: sobe na VM já provisionada
(`vistoria-mvp-vm`), ao lado de `_backend/` e de um `nginx` — ver
`../docs/spec/joao/ansible.md`.
