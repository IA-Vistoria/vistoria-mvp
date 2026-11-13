# Migração completa para fora da Oracle

## Objetivo

Manter o mesmo repositório e todas as jornadas do Vistoria, removendo sua
dependência operacional da Oracle: aplicação, banco e armazenamento de
arquivos passam a provedores adequados a portfólio; Gemini continua sendo a
IA real. O banco novo começa vazio.

## Arquitetura aprovada

```text
Cloudflare (DNS e domínio) -> Vercel (Next.js) -> Render (Spring Boot)
                                                   |-> Supabase Postgres
                                                   |-> Supabase Storage
                                                   |-> Gemini
```

## Critérios de aceite

- Login, cadastro, captura, análise Gemini, fotos, geração/download de PDF,
  perfil e recuperação de senha continuam disponíveis no novo ambiente.
- O banco PostgreSQL vazio recebe todas as migrations via Flyway.
- Fotos e PDFs persistem fora do filesystem efêmero da Render.
- Segredos só existem nos painéis dos provedores; nunca em Git ou frontend.
- O domínio permanece administrado pela Cloudflare e só troca de destino após
  smoke completo nos endereços provisórios.

## Limites aceitos

- Não recuperar dados, uploads ou banco da instalação Oracle.
- Planos gratuitos podem hibernar/pausar; isso não pode apagar dados já
  gravados no Supabase.
- A configuração real das contas, segredos e DNS exige sessões autenticadas do
  proprietário; não será inferida nem substituída por valores fictícios.
