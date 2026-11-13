# Plano de implementação — migração completa sem Oracle

**Objetivo:** publicar o Vistoria com Postgres e armazenamento durável, sem
VM, banco, wallet ou volume da Oracle.

**Spec:** `.specs/features/migracao-sem-oracle/spec.md`

## M01 — PostgreSQL

Arquivos: migrations Flyway, `application.properties`,
`PostgreSqlMigrationIntegrationTest`.

1. Reativar o teste Postgres e executá-lo contra `postgres:16-alpine`.
2. Criar variantes `migration-postgresql` para todas as versões que hoje
   dependem de sintaxe Oracle e mover a variante comum para cada dialeto quando
   houver conflito de versão.
3. Configurar `FLYWAY_LOCATIONS` explícito para Postgres; validar schema,
   constraints e versão V20 no container de teste.

## M02 — Supabase Storage

Arquivos: `pom.xml`, pacote `storage`, testes do pacote, propriedades.

1. Criar testes de contrato do adaptador S3 usando cliente HTTP/S3 simulado no
   limite externo; cobrir escrita, leitura, remoção idempotente e traversal.
2. Implementar `S3StorageService`, selecionado por `storage.provider=s3`, com
   endpoint, bucket e credenciais somente por ambiente.
3. Confirmar que LocalStorage continua a implementação padrão e que nenhum
   serviço de domínio muda sua assinatura.

## M03 — Render e Vercel

Arquivos: propriedades, Dockerfile se necessário, `render.yaml`, documentação
de deploy e testes de configuração.

1. Tornar a porta Spring compatível com `PORT`, mantendo 8080 localmente.
2. Criar blueprint da Render com Docker do backend, healthcheck e somente nomes
   de segredos; criar instrução de Root Directory e variável de build da Vercel.
3. Remover da nova rota de deploy qualquer wallet, mount local, OCI ou runner
   self-hosted. Manter o workflow legado intacto até a publicação estar verde.

## M04 — publicação externa

Bloqueada até M01–M03 passarem. Criar recursos nas contas do proprietário,
inserir segredos nos painéis, fazer deploy em URLs provisórias e rodar smoke
completo. Trocar Cloudflare somente após sucesso.
