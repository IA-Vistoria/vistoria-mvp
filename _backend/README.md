# Backend — Vistoria (produto real)

Extraído de `app-poc/` (Java/Spring Boot, via `git mv`, ver
`../docs/spec/joao/extracao-monorepo.md`).

## O que já está pronto

- ✅ `OciGenAiIntegrationService` implementado de verdade, usando o SDK
  oficial da OCI (`com.oracle.bmc.generativeaiinference`), modelo
  `google.gemini-2.5-flash` (servido pelo catálogo da própria OCI).
- ✅ Jornada já pivotada pro formato do protótipo — engenharia virou fluxo
  legado, não orienta mais a jornada principal.
- ✅ Autenticação JWT, upload por ambiente, contrato de análise v2.

## O que ainda falta

Ver TODO em `../docs/spec/joao/backend-mvp.md`:

- `OciObjectStorageService` — ainda só existe `LocalStorageService`.
- Trocar PostgreSQL/H2 pelo driver Oracle (Autonomous Database real).
- Geração de relatório em PDF (hoje só "pronto pra impressão/PDF pelo
  navegador" — não é gerado no servidor).
- Decidir o destino do papel de engenheiro no domínio (`Vistoria.engenheiro`,
  `parecerEngenheiro`, `PerfilEnum`).

## Execução

```powershell
./mvnw spring-boot:run
```

Ou via Docker (junto com o frontend): `docker compose up` na raiz do repo —
ver `../docker-compose.yml` e `../.env.example`.

## Onde rodar

Local: `docker compose up` na raiz do repo. Produção: sobe na VM já
provisionada (`vistoria-mvp-vm`), ao lado de `_frontend/` e de um `nginx` —
ver `../docs/spec/joao/ansible.md`.
