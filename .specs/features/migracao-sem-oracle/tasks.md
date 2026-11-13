# Plano de execução — migração completa sem Oracle

## Ordem

`M01 PostgreSQL -> M02 Storage S3 -> M03 manifests/deploy -> M04 publicação`

### M01 — PostgreSQL compatível

- [x] RED: reativar a integração PostgreSQL e registrar as falhas das
  migrations Oracle-específicas.
- [x] GREEN: separar migrations por dialeto, selecionar Postgres por
  configuração e validar as 20 versões em um Postgres vazio.

### M02 — arquivos duráveis

- [x] RED: testes de contrato para gravar, carregar, excluir e rejeitar
  caminhos inválidos no adaptador Supabase Storage.
- [x] GREEN: `SupabaseStorageService` e configuração condicional, mantendo local
  como padrão para desenvolvimento/testes.

### M03 — implantação desacoplada da Oracle

- [x] RED: testes de configuração para porta fornecida pela plataforma e
  manifesto sem wallet, OCI, disco local ou segredo versionado.
- [x] GREEN: Blueprint Render, configuração de Vercel, CORS e variáveis de
  ambiente documentadas.

### M04 — publicação e DNS

- [ ] Criar Supabase, bucket privado e credenciais S3; configurar Render e
  Vercel com segredos em sessões autenticadas.
- [ ] Rodar smoke: cadastro, login, upload, análise Gemini, PDF e download.
- [ ] Só então trocar registros Cloudflare e reexecutar smoke no domínio.

## Evidência obrigatória

Cada M01–M03 executa testes direcionados e o gate canônico aplicável. M04
registra URLs, data, SHA e resultados, sem segredos.
