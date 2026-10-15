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
  `OCI_GENAI_MODEL_ID` (default `google.gemini-2.5-flash`). **Validado de
  verdade ponta a ponta pela primeira vez em 2026-10-04**, testando contra
  a API real (não só os testes com client mockado) — achou e corrigiu um
  bug crítico que fazia **toda análise real falhar silenciosamente** desde
  sempre (nunca tinha sido exercitado de ponta a ponta antes, só testes
  unitários com fake). Causa raiz: `JsonSchemaResponseFormat` (saída
  estruturada via JSON Schema) não é aceito pela OCI pra esse modelo nessa
  região — rejeita com 400 `"Request contains an invalid argument"`, às
  vezes sem nenhum detalhe de campo. Confirmado isolando a variável:
  removendo só o `responseFormat`, a mesma chamada funciona. Resolvido
  descrevendo o JSON esperado no texto do prompt em vez de impor via
  schema estruturado, com parsing tolerante a bloco de código markdown
  (o Gemini envolve a resposta em ```` ```json ... ``` ```` mesmo quando
  instruído a não fazer isso). Ver commit e `OciGenAiIntegrationServiceTest`
  pros detalhes e os testes de regressão.
- **Segundo bug real, achado no mesmo dia testando com foto de verdade na
  VM** (não uma foto sintética): sem `maxTokens` definido, o modelo
  truncava a resposta no meio de uma string sempre que a foto gerava
  vários achados detalhados (uma cozinha em obra, por exemplo) — o JSON
  cortado não fechava as aspas e dava erro de parsing (`JsonEOFException`).
  Fotos sintéticas simples nunca geravam resposta longa o bastante pra
  expor isso. Corrigido fixando `maxTokens=8192` na chamada.
- `OciAuthenticationProviderFactory` (alterna `config_file`/
  `instance_principal` automaticamente) — autenticação confirmada
  funcionando nos dois modos (local via `config_file` contra a API real,
  e na VM via `instance_principal`).
- Autenticação JWT, upload de evidência por ambiente, contrato de análise
  v2.
- `POST /vistorias/{id}/reabrir` (`VistoriaService.reabrirParaNovasFotos`,
  **2026-10-04**) — permite voltar uma vistoria com `REVISAO_PENDENTE`,
  `RELATORIO_DISPONIVEL` ou `FALHA_IA` pra `EM_RASCUNHO`, preservando as
  fotos já enviadas e limpando análise/manifestações antigas. Existe
  porque, sem isso, depois de "Gerar checklist com o que já tenho"
  (submissão parcial) os ambientes pulados ficavam travados pra sempre —
  `uploadImagem`/`submeterVistoria` só aceitam `EM_RASCUNHO`/`FALHA_IA`.
  Validado localmente via script (IA mockada): parcial → reabrir →
  fotografar o que faltava → reenviar → análise cobrindo tudo. Testes
  novos em `VistoriaAnaliseTest`, `VistoriaServiceTest`,
  `VistoriaControllerTest`.
- Modo demo (`APP_DEMO_MODE`, `DemoDataSeeder`, `GET /api/config`,
  `POST /api/auth/demo-login`), **2026-10-05** — conta
  `demo@vistoria.app` com o mesmo acesso de um usuário novo
  (`ROLE_CLIENTE` comum), seedada idempotentemente no boot com uma
  vistoria de exemplo. Detalhes completos em `modo-demo.md`.

## Corrigido: status real de "revisão pendente" (2026-10-05)

`registrarAnalise()` (em `Vistoria.java`) colocava o status direto em
`RELATORIO_DISPONIVEL` assim que a IA terminava — o enum
`VistoriaStatus.REVISAO_PENDENTE` existia mas nunca era atribuído em
nenhum lugar do código (só era *lido* em guards de
`revisarAchado`/`concluirRelatorio`/`disponibilizarRelatorio`, que por
isso nunca disparavam de verdade). Na prática isso misturava "IA
terminou, aguardando o cliente revisar" com "relatório já enviado pra
construtora" no mesmíssimo status — achado testando a home "com imóvel"
(`frontend-mvp.md`): o card de progresso classificava a vistoria como
"relatório emitido" assim que a IA terminava, antes do cliente sequer
abrir o checklist.

**Corrigido a pedido do usuário**: `registrarAnalise()` agora põe o status
em `REVISAO_PENDENTE`; só `concluirRelatorio()` (endpoint "Enviar à
construtora", via `disponibilizarRelatorio()`) avança pra
`RELATORIO_DISPONIVEL`, que agora sim significa "enviado", não só "a IA
terminou". `reabrirParaNovasFotos()` passou a aceitar também
`REVISAO_PENDENTE` como estado de origem (o caso mais comum agora, já que
é o que toda vistoria recém-analisada tem). Validado localmente via script
(IA mockada): status vira `REVISAO_PENDENTE` ao terminar a análise,
`RELATORIO_DISPONIVEL` só depois de `POST /relatorio`, chamada repetida é
idempotente. Testes atualizados em `VistoriaAnaliseTest` (+3 novos, 1
renomeado), `VistoriaAnalysisProcessorTest` (3 asserts atualizados),
`VistoriaServiceTest` (+1 novo). Suite completa roda limpa (300 testes, só
o teste que depende de Docker — `PostgreSqlMigrationIntegrationTest` —
falha neste ambiente local, por falta de Docker, não por regressão).

## Implementado: geração de relatório em PDF no servidor (2026-10-05)

Pedido do usuário ("o PDF faz parte do core da solução"). Novo
`GET /vistorias/{id}/relatorio/pdf` (`RelatorioPdfService`), que renderiza
um template HTML/CSS via **openhtmltopdf** (`io.github.openhtmltopdf:openhtmltopdf-pdfbox:1.1.87`)
a partir dos mesmos dados já expostos em `GET /vistorias/{id}` (reaproveita
`VistoriaResponseMapper`, não duplica parsing): endereço, status, resumo,
achados agrupados por ambiente com gravidade/descrição/localização/
recomendação, manifestação do cliente quando houver, e a foto de cada
achado embutida em base64 (lida de verdade do `StorageService`, não um
link). Rodapé com o mesmo aviso legal do README.

Validado de verdade — não só o status HTTP: gerei PDFs reais localmente e
na VM e **li o conteúdo renderizado** (não só confirmei "200 OK"), o que
achou um bug visual (a foto saía do tamanho da página inteira porque
`object-fit`/`max-height` não são suportados pelo motor HTML/CSS do
openhtmltopdf — corrigido com altura fixa em CSS). Testes novos:
`RelatorioPdfServiceTest` (PDF válido com achado+foto embutida, PDF mesmo
sem foto disponível no storage, PDF pra vistoria sem análise ainda),
`VistoriaControllerTest.shouldDownloadPdfReport`.

## Implementado: análise incremental por imagem (2026-10-05/06)

Pedido do usuário depois de notar a tela "Montando checklist" demorando
visivelmente até com poucas fotos: cada imagem agora é analisada assim
que é enviada (durante a captura), não só no envio final — aproveitando o
tempo que a pessoa gasta fotografando os outros ambientes. Status por
imagem (`PENDENTE`/`PROCESSANDO`/`CONCLUIDA`/`FALHOU`), visibilidade real
nas telas de ambientes e de geração do checklist. Vários bugs reais
achados e corrigidos testando contra o Gemini de verdade (tempo de espera
curto demais, enum com acento quebrando a desserialização, bug de
`merge()` vs `persist()` no JPA, pool de threads insuficiente). Detalhes
completos, validados de ponta a ponta na VM:
[analise-incremental-por-ambiente.md](../../architecture/analise-incremental-por-ambiente.md).
Mergeado em `main` em 2026-10-05.

## Implementado: foto do achado no PDF sem recortar e com marcação visual (2026-10-05/06)

O relatório em PDF recortava a foto de cada achado numa caixa larga fixa,
cortando o próprio defeito apontado quando ele ficava perto de uma borda
(achado real do usuário, com uma foto de verdade). Corrigido em duas
partes: a foto passou a ser mostrada inteira (redimensionada em Java,
nunca recorta), e depois a marcação "área apontada" passou a ser
**queimada direto nos pixels da foto** (como o mercado de software de
vistoria/inspeção resolve o mesmo problema), depois que a primeira
tentativa via overlay CSS se mostrou quebrada num relatório real do
usuário (aparecia como uma linha fina, não um retângulo). Detalhes
completos, incluindo a pesquisa de mercado e os testes de regressão:
[pdf-marcacao-visual.md](../../architecture/pdf-marcacao-visual.md).
Validado com imagens sintéticas e inspeção visual manual; falta validar
com uma vistoria real de ponta a ponta na VM.

## O que falta

- [ ] Validar a marcação visual do PDF com uma vistoria real na VM (feito
      até aqui só com imagens sintéticas) — ver
      [pdf-marcacao-visual.md](../../architecture/pdf-marcacao-visual.md)
- [ ] Implementar `OciObjectStorageService` (hoje só existe
      `LocalStorageService`, salva em disco)
- [ ] Trocar o datasource de H2/PostgreSQL pelo driver Oracle
      (`ojdbc11`), apontando pra Autonomous Database real — ver
      `../../architecture/ambiente-dev.md` pros valores de conexão (wallet)
- [ ] Revisar as migrations (`V1` a `V11`) pra garantir sintaxe compatível
      com o dialeto Oracle (histórico: `AUTO_INCREMENT` não funciona lá,
      usar `GENERATED ALWAYS AS IDENTITY`)
- [ ] Decidir e documentar o destino do papel de engenheiro
      (`Vistoria.engenheiro`, `parecerEngenheiro`, `PerfilEnum`): remover
      de vez do domínio, ou manter só como campo legado sem novo código
      dependendo dele (conforme a antiga `../vini/interface-lente-operacional/spec.md`, removida em 15/10/2026 e disponível no histórico do git:
      "compatibilidade histórica não faz parte da jornada principal")
- [x] Implementar geração de relatório em PDF no servidor — feito em
      2026-10-05, ver seção acima.
- [x] Rodar o smoke test real de Generative AI (ver
      `app-poc/docs/oci-genai-smoke.md` como referência) — feito em
      2026-10-04, achou e corrigiu dois bugs críticos (`JsonSchemaResponseFormat`
      e `maxTokens` truncando resposta longa, ambos acima). **Pendente
      repetir** contra Object Storage e Autonomous DB de verdade depois
      da troca desses dois itens (hoje ainda é `LocalStorageService` + H2).
- [x] Validar o fluxo ponta a ponta local (`spring-boot:run` direto, sem
      Docker, com `config_file` contra a API real) e depois contra a VM
      (`instance_principal`) — feito em 2026-10-04. Confirmado com fotos
      sintéticas (local, pra iterar rápido sem redeploy a cada tentativa)
      e com uma foto real tirada pelo usuário na VM, que foi o que expôs
      o bug do `maxTokens` (resposta mais longa que qualquer foto sintética
      de teste tinha gerado até então).
- [ ] Mover este documento para `../../architecture/` depois de tudo
      validado
