# Migração de portfólio: Render e Supabase

## Objetivo

Substituir a infraestrutura Oracle sem alterar os fluxos do produto: autenticação,
vistorias, fotos, análise Gemini, revisão e relatórios. O ambiente novo começa com
o banco vazio. A configuração antiga de Oracle permanece no repositório somente
como contingência até o smoke do ambiente novo ser aceito.

```text
Cloudflare DNS -> Render (Next.js) -> Render (Spring Boot + Gemini)
                                      |-> Supabase Postgres
                                      |-> Supabase Storage privado
```

## Preparar o Supabase

1. Crie um projeto Supabase e um bucket privado chamado `vistoria-files`.
2. Em **Connect**, copie a URI PostgreSQL direta, com SSL obrigatório. Configure
   no Render como `DB_URL` no formato JDBC, por exemplo:
   `jdbc:postgresql://db.<project-ref>.supabase.co:5432/postgres?sslmode=require`.
3. Configure `DB_USERNAME`, `DB_PASSWORD`, `STORAGE_ENDPOINT`
   (`https://<project-ref>.supabase.co`) e `STORAGE_SERVICE_KEY` no Render.
   A service key só fica no backend; nunca no frontend nem no Git.

O backend executa as migrations PostgreSQL automaticamente. Como o ambiente é
novo e vazio, não há exportação nem conversão de dados Oracle.

## Publicar a API no Render

1. No Render, crie um **Blueprint** a partir deste repositório e confirme o
   arquivo `render.yaml`.
2. Preencha as variáveis marcadas como secret/manual: banco Supabase, endpoint e
   service key do Storage, `GEMINI_API_KEY`, `CORS_ALLOWED_ORIGINS` e
   `PASSWORD_RECOVERY_PUBLIC_URL`.
3. Depois que o deploy terminar, abra `https://<api-render>/api/config`.
   A resposta HTTP 200 confirma que a API iniciou; não exponha as variáveis na
   tela de logs ou em commits.

`JWT_SECRET` é gerada pelo Render. A troca desse valor invalida sessões ativas,
o que é aceitável para este portfólio.

## Publicar o frontend no Render

1. No Render, crie o serviço Docker `vistoria-frontend` a partir do mesmo
   repositório e escolha `_frontend` como **Root Directory**.
2. Cadastre `NEXT_PUBLIC_API_URL=https://<api-render>/api` e faça o deploy.
   Como o Next.js incorpora variáveis `NEXT_PUBLIC_` durante o build, salve a
   variável com a opção de reconstruir e publicar.
3. Copie a URL final do Render e acrescente-a em `CORS_ALLOWED_ORIGINS` no
   Render. Refaça o deploy da API se necessário.
4. Faça o smoke: cadastro, login, criação de vistoria, upload de foto, análise
   Gemini, revisão, relatório e download de PDF.

## Apontar o domínio somente após o smoke

No Cloudflare, mantenha os nameservers atuais. No Render, adicione
`vistoria-app.com` e `www.vistoria-app.com` ao frontend; depois aplique os
registros DNS que o Render informar. Atualize `CORS_ALLOWED_ORIGINS` para incluir
as duas URLs HTTPS do domínio. Só então desative a infraestrutura Oracle.

## Limitações do plano gratuito

O Render gratuito pode adormecer quando não há acesso e o Supabase gratuito pode
pausar projetos inativos. Para uma demonstração de portfólio isso reduz custo;
o primeiro acesso depois de inatividade pode levar alguns segundos. Os arquivos
ficam no Supabase Storage, nunca no disco efêmero do Render.
