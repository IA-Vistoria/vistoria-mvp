# Spec: backend real do Vistoria (fecha as integrações OCI pendentes)

> Quando esta spec estiver finalizada (todos os itens marcados), ela deve
> virar um documento em `../../architecture/`, descrevendo como o backend
> real funciona — igual já aconteceu com `terraform.md`,
> `ambiente-dev.md` e `protecao-de-custo.md`.

## Objetivo

Fechar as lacunas que sobraram em `_backend/` (ex-`app-poc/`, depois do
merge da branch dos devs) pra ele usar de verdade os serviços OCI já
provisionados e testados em `../../architecture/` — e alinhar o domínio
com o fluxo de usuário único do protótipo, sem o papel de engenheiro.

**Pré-requisito concluído**: extração do monorepo feita — ver
[estrutura-do-monorepo.md](../../architecture/estrutura-do-monorepo.md). Este
trabalho é feito em `_backend/` (já contém o código extraído de `app-poc/`,
com `mvnw test` validado — 283 testes, 0 falhas).

## Stack: Java/Spring Boot (decisão confirmada com o time)

Mantém Java/Spring Boot em vez de reescrever em NestJS — o time já tem
código funcionando (auth, upload, integração OCI real) e o SDK Java da OCI
é mais maduro que o de Node. Skills instaladas pra esse trabalho:

```bash
npx skills add affaan-m/ecc@springboot-patterns
npx skills add affaan-m/ecc@jpa-patterns
npx skills add giuseppe-trisciuoglio/developer-kit@spring-boot-crud-patterns
```

Não existe skill específica pra Oracle/JDBC, Flyway ou Spring
Security/JWT no catálogo (pesquisado via `npx skills find`) — as três
acima cobrem arquitetura geral, JPA/Hibernate (relevante pra troca pra
Autonomous DB) e padrões de CRUD/REST.

**Nota**: skills de NestJS/Node também foram buscadas e instaladas como
referência, caso a decisão de stack mude no futuro — não existe skill
específica de NestJS no catálogo, as mais próximas são genéricas de
Node/TypeScript:

```bash
npx skills add wshobson/agents@nodejs-backend-patterns
npx skills add wshobson/agents@api-design-principles
npx skills add wshobson/agents@typescript-advanced-types
```

## O que já está pronto (de `_backend/`, ex-`app-poc/`)

- `OciGenAiIntegrationService` real, usando o SDK oficial da OCI
  (`com.oracle.bmc.generativeaiinference`), modelo configurável via
  `OCI_GENAI_MODEL_ID` (default `google.gemini-2.5-flash`).
- `OciAuthenticationProviderFactory` (alterna `config_file`/
  `instance_principal` automaticamente).
- Autenticação JWT, upload de evidência por ambiente, contrato de análise
  v2.

## O que falta

- [ ] Implementar `OciObjectStorageService` (hoje só existe
      `LocalStorageService`, salva em disco)
- [ ] Trocar o datasource de H2/PostgreSQL pelo driver Oracle
      (`ojdbc11`), apontando pra Autonomous Database real — ver
      `../../architecture/ambiente-dev.md` pros valores de conexão (wallet)
- [ ] Revisar as migrations (`V1` a `V10`) pra garantir sintaxe compatível
      com o dialeto Oracle (histórico: `AUTO_INCREMENT` não funciona lá,
      usar `GENERATED ALWAYS AS IDENTITY`)
- [ ] Decidir e documentar o destino do papel de engenheiro
      (`Vistoria.engenheiro`, `parecerEngenheiro`, `PerfilEnum`): remover
      de vez do domínio, ou manter só como campo legado sem novo código
      dependendo dele (conforme `../vini/interface-lente-operacional/spec.md`:
      "compatibilidade histórica não faz parte da jornada principal")
- [ ] Implementar geração de relatório em PDF no servidor (hoje o frontend
      só deixa "pronto pra impressão/PDF pelo navegador", não existe PDF
      gerado pelo backend)
- [ ] Rodar o smoke test real de Generative AI (ver
      `app-poc/docs/oci-genai-smoke.md` como referência) contra Object
      Storage e Autonomous DB depois da troca acima
- [ ] Validar o fluxo ponta a ponta local (`docker compose up` com
      `config_file`), depois contra a VM (`instance_principal`)
- [ ] Mover este documento para `../../architecture/` depois de tudo
      validado
