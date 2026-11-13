# Desenho — migração completa sem Oracle

## Banco

As migrations que divergem por dialeto deixam de ficar na pasta comum. H2,
Oracle e PostgreSQL recebem cada uma a sua variante com a mesma versão
Flyway; a aplicação hospedada seleciona `migration` + `migration-postgresql`.
O teste Testcontainers PostgreSQL deixa de estar desabilitado e se torna o
contrato para uma base vazia.

## Arquivos

`StorageService` permanece a porta de domínio. `LocalStorageService` segue
como padrão de desenvolvimento; `S3StorageService`, selecionado por
`storage.provider=s3`, usa o endpoint S3 compatível do Supabase para gravar,
ler e apagar fotos e PDFs. Caminhos continuam opacos e validação contra
traversal permanece no backend.

## Hospedagem

Vercel compila `_frontend` com URL pública da API. Render constrói `_backend`,
recebe a porta atribuída, conecta no Postgres e chama Gemini. A antiga pipeline
self-hosted da Oracle não é reutilizada. Cloudflare permanece como DNS e só
aponta o domínio depois de ambos os serviços passarem nos smokes.

## Riscos

Supabase Free pode pausar após inatividade e Render Free pode hibernar. As
provas de publicação registram essa limitação e garantem que dados vivem em
Postgres/Storage, nunca no disco da API.
