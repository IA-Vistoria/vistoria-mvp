# Validação — migração completa sem Oracle

## Executado em 2026-11-12

- `env -u JWT_SECRET DOCKER_HOST=unix:///Users/Vini/.orbstack/run/docker.sock
  ./mvnw verify` em `_backend/`: passou. Inclui as 20 migrations em PostgreSQL
  vazio por Testcontainers.
- `env -u JWT_SECRET ./mvnw -Dtest=SupabaseStorageServiceTest test` em
  `_backend/`: passou (4 testes de gravação, leitura, exclusão e rejeição de
  caminho inválido).
- `npm run lint`, `npx next typegen`, `npx tsc --noEmit`, duas execuções de
  `npm test` com URLs de API absoluta e relativa, e `npm run build` em
  `_frontend/`: passaram.
- `ruby -e "require 'yaml'; YAML.load_file('render.yaml')"`: passou.
- `git diff --check`: passou.

## Limitação conhecida

O gate de infraestrutura Python não pôde iniciar porque o Python global não tem
`Jinja2` e `PyYAML`, dependências declaradas em `_infra/tests/requirements.txt`.
Não foi instalada dependência global nem criada credencial. Isso não afeta os
testes JavaScript/Java acima; a publicação externa (M04) continua pendente de
contas autenticadas e de smoke real.
