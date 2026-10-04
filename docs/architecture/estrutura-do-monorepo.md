# Estrutura do monorepo: extração de `app-poc/` para `_frontend/` e `_backend/`

## Objetivo

`app-poc/` (depois do merge da branch dos devs) já tinha a maior parte do
código real: frontend em Next.js, backend em Java/Spring Boot com integração
real ao OCI Generative AI. Mas o produto final não deve morar dentro de uma
pasta chamada "poc" — o código ativo foi extraído para `_frontend/` e
`_backend/` na raiz do monorepo, e `app-poc/` passou a ser só o que não faz
mais parte do produto ativo (referência histórica).

Pré-requisito que já foi cumprido para o trabalho de
[frontend-mvp.md](../spec/joao/frontend-mvp.md) e
[backend-mvp.md](../spec/joao/backend-mvp.md).

## O que saiu e o que ficou

**Foi para `_frontend/`** (via `git mv`, preservando histórico):
- `app-poc/frontend/*` (todo o conteúdo)

**Foi para `_backend/`** (via `git mv`, preservando histórico):
- `app-poc/src/`, `app-poc/pom.xml`, `app-poc/mvnw`, `app-poc/mvnw.cmd`,
  `app-poc/.mvn/`
- `app-poc/Dockerfile`, `app-poc/.dockerignore`, `app-poc/AGENTS.md`,
  `app-poc/design-qa.md`

**Foi para a raiz do monorepo** (compõe `_frontend/` e `_backend/` como
pastas irmãs, não cabia dentro de nenhuma das duas):
- `app-poc/docker-compose.yml`, `app-poc/docker-compose.oci-config.yml`,
  `app-poc/.env.example`

**Ficou em `app-poc/`** (referência histórica, não é mais implantado):
- `app-poc/inference/` (VLM self-hospedado — substituído pelo OCI
  Generative AI, não faz mais sentido manter rodando)
- `app-poc/docs/` (`architecture.md`, `oci-genai-smoke.md`)
- `app-poc/.specs/` (specs históricas do time, já com conteúdo próprio)

## Ajustes de caminho feitos na extração

- `docker-compose.yml` e `docker-compose.oci-config.yml` foram pra raiz do
  repo (não para dentro de `_backend/`) porque agora orquestram `./_frontend`
  e `./_backend` como pastas irmãs — antes, frontend e backend ficavam dentro
  do mesmo diretório (`app-poc/`), então o compose podia morar junto do
  backend. `.env.example` foi junto.
- O serviço `inference` (VLM self-hospedado) saiu do `docker-compose.yml`
  ativo — não é mais implantado (ver `app-poc/inference/` acima).
- `_frontend/CLAUDE.md` importava um `AGENTS.md` compartilhado
  (`@../AGENTS.md`) que, antes da extração, resolvia pro `AGENTS.md`
  de 360 linhas na raiz de `app-poc/` (contrato de engenharia do backend).
  Depois da extração, `_frontend/` e `_backend/` são pastas irmãs na raiz —
  não existe mais um `AGENTS.md` compartilhado nessa profundidade, e o
  `AGENTS.md` do backend é mesmo específico de Java/Spring Boot. O import
  quebrado foi removido.
- O template de deploy do Ansible
  (`_infra/ansible/roles/app/templates/docker-compose.yml.j2`) foi atualizado
  pra apontar os build contexts pra `src/_frontend` e `src/_backend` (antes:
  `src/frontend` e `src`).
- `.gitignore` do backend tinha regras de `.env`/`.env.example` e de
  `inference/` que não fazem mais sentido lá: `.env` passou a ser ignorado no
  `.gitignore` da raiz (par do `docker-compose.yml` raiz), e as regras de
  `inference/` foram pra um `.gitignore` novo em `app-poc/`.

## Validação local feita

- Backend: `./mvnw test` — 283 testes, 0 falhas (1 erro é o teste de
  Testcontainers que exige Docker; ambiente de validação não tinha Docker
  disponível).
- Frontend: `npm run lint` (limpo), `npm test -- --run` — 130 testes, 0
  falhas, `npm run build` (sucesso).
- **Não validado**: `docker compose up` de ponta a ponta (sem Docker
  disponível no ambiente onde essa extração foi feita) — falta confirmar numa
  máquina com Docker ou na própria VM antes do deploy real via Ansible.
