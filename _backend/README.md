# Backend — Vistoria (produto real)

Ainda vazio. Vai receber a parte Java/Spring Boot de `app/`, extraída daqui
depois que `app/` for renomeado pra `app-poc/` (passo seguinte, ainda não
feito).

## Estado herdado de `app/` (depois do merge da branch dos devs)

Diferente do que parecia antes do merge, `app/` já tem bastante coisa real,
não é só um esqueleto:

- ✅ `OciGenAiIntegrationService` implementado de verdade, usando o SDK
  oficial da OCI (`com.oracle.bmc.generativeaiinference`), modelo
  `google.gemini-2.5-flash` (servido pelo catálogo da própria OCI).
- ✅ Jornada já pivotada pro formato do protótipo — engenharia virou fluxo
  legado, não orienta mais a jornada principal (ver
  `../docs/spec/vini/interface-lente-operacional/spec.md`).
- ✅ Autenticação JWT, upload por ambiente, contrato de análise v2.

## O que ainda falta (antes ou depois da extração pra cá, tanto faz a ordem)

- `OciObjectStorageService` — ainda só existe `LocalStorageService`.
- Trocar PostgreSQL/H2 pelo driver Oracle (Autonomous Database real).
- Geração de relatório em PDF (hoje só "pronto pra impressão/PDF pelo
  navegador" — não é gerado no servidor).

## Onde rodar

Vai subir na VM já provisionada (`vistoria-mvp-vm`), via Docker, ao lado de
`_frontend/` e de um `nginx` — ver `../docs/spec/joao/ansible.md`.
