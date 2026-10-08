# Backend — Vistoria MVP

Java 21/Spring Boot, JWT, login Google, roteiro por ambiente, evidências,
análise incremental por imagem e relatório em PDF no servidor. A jornada é
cliente → captura → análise → verificação → relatório formalizado.

O papel de engenheiro, fila e parecer foram removidos. A migration V14 guarda
perfil/CREA/vínculo/parecer/status originais em tabelas históricas sem API e
converte os estados antigos antes de retirar as colunas ativas. Para recuperar
esse histórico, use backup e migration corretiva; não execute rollback manual
de schema sem avaliar a versão da aplicação.

Oracle Autonomous DB é o alvo de produção, H2 serve ao desenvolvimento e
Oracle Free/Testcontainers valida migrations e mappings. Fotos usam
`LocalStorageService` em volume persistente; o adapter Object Storage continua
pendente. Recuperação usa SMTP configurável, token hash/uso único e revogação
de JWT por `auth_version`; SMTP de produção precisa ser configurado.

Leia [`AGENTS.md`](AGENTS.md) antes de alterar o backend e consulte
[`../.specs/features/conformidade-aplicacao/`](../.specs/features/conformidade-aplicacao/)
para o escopo, cenários e evidências.

```bash
./mvnw test
./mvnw -Poracle-it verify     # Docker e Oracle Free isolado
./mvnw spring-boot:run       # JWT_SECRET e configuração local necessários
```

Deploy e smoke real: [`../docs/architecture/deploy-na-vm.md`](../docs/architecture/deploy-na-vm.md).
