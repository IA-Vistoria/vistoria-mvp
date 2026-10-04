# Spec: extração de `app-poc/` para `_frontend/` e `_backend/`

> Quando esta spec estiver finalizada (todos os itens marcados), ela deve
> virar um documento em `../../architecture/`, descrevendo a estrutura
> final do monorepo — igual já aconteceu com `terraform.md`,
> `ambiente-dev.md` e `protecao-de-custo.md`.

## Objetivo

`app-poc/` (depois do merge da branch dos devs) já tem a maior parte do
código real: frontend em Next.js, backend em Java/Spring Boot com
integração real ao OCI Generative AI. Mas o produto final não deve morar
dentro de uma pasta chamada "poc" — o código ativo precisa ser extraído
para `_frontend/` e `_backend/` na raiz do monorepo (já criadas, só com
README por enquanto), e `app-poc/` passa a ser só o que não faz mais parte
do produto ativo (referência histórica).

Pré-requisito pra qualquer trabalho de [frontend-mvp.md](frontend-mvp.md)
ou [backend-mvp.md](backend-mvp.md) — fazer essas specs em cima de
`app-poc/` geraria retrabalho na hora de mover depois.

## O que sai e o que fica

**Vai para `_frontend/`** (via `git mv`, preservando histórico):
- `app-poc/frontend/*` (todo o conteúdo)

**Vai para `_backend/`** (via `git mv`, preservando histórico):
- `app-poc/src/`, `app-poc/pom.xml`, `app-poc/mvnw`, `app-poc/mvnw.cmd`
- `app-poc/Dockerfile`, `app-poc/docker-compose.yml`,
  `app-poc/docker-compose.oci-config.yml`, `app-poc/.env.example`
- `app-poc/.dockerignore`, `app-poc/.gitignore`, `app-poc/AGENTS.md`,
  `app-poc/design-qa.md`

**Fica em `app-poc/`** (referência histórica, não é mais implantado):
- `app-poc/inference/` (VLM self-hospedado — substituído pelo OCI
  Generative AI, não faz mais sentido manter rodando)
- `app-poc/docs/` (`architecture.md`, `oci-genai-smoke.md`)
- `app-poc/.specs/` (specs históricas do time, já com conteúdo próprio)

## TODO

- [ ] Mover `app-poc/frontend/` → `_frontend/` com `git mv`
- [ ] Mover as partes de backend listadas acima → `_backend/` com `git mv`
- [ ] Atualizar `_backend/README.md` e `_frontend/README.md` (removem a
      seção "ainda vazio", viram README normal do projeto)
- [ ] Corrigir caminhos internos quebrados pela mudança de profundidade
      (ex: `docker-compose.yml` montando `../.oci/config` etc.)
- [ ] Atualizar `README.md` da raiz: estrutura do repositório, tabela de
      tecnologias, instruções de instalação (seção 5), todas apontando pra
      `_frontend/`/`_backend/` em vez de `app-poc/`
- [ ] Atualizar `_infra/docs/spec/joao/ansible.md` (ou a spec de Ansible
      vigente) pra clonar/usar `_frontend/`/`_backend/`
- [ ] Rodar `_backend/` e `_frontend/` localmente depois da extração e
      confirmar que nada quebrou (build, testes, `docker compose up`)
- [ ] Mover este documento para `../../architecture/` depois de tudo
      validado
