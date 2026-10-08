# Tarefas de conformidade da aplicação

**Status:** Execução aprovada pelo usuário em 2026-10-08. Tarefas ainda dependem de seus gates.
**Design:** `design.md`. **Spec:** `spec.md`.

## Execution Protocol

Usar a skill `tlc-spec-driven`, fonte oficial indicada em `plugins.md`, e seu
fluxo Execute. Se não estiver disponível na próxima sessão, recuperar e ler
a fonte oficial antes de executar; não fingir ativação de plugin instalado.

O usuário aprovou execução completa, dependências de teste e commits locais,
e escolheu agentes por fase. Em 2026-10-08 também autorizou commit e push após validação; produção continua sujeita ao gate do SHA exato.
Por tarefa: critério → reprodução/teste → implementação mínima → gate →
adequação com evidência → status+commit local, quando autorizados. Nunca
apagar/desabilitar testes para obter verde. Verificador independente obrigatório
após o último commit de implementação; falhas geram correções pequenas.

As tarefas podem alterar o componente/endpoint indicado e seus testes/config
estritamente necessários. `Where` aponta o entregável principal; não omite
os testes co-localizados nem autoriza refatoração de arquivos vizinhos.

## Test Coverage Matrix

Gerada de `_backend/AGENTS.md`, `_frontend/AGENTS.md`, pom/package/vitest,
workflows e amostras completas: UsuarioRepositoryTest, LocalStorageServiceTest,
EvidenceFileValidatorTest, SecurityCorsTest, ConfigEndpointSecurityTest,
AuthControllerTest, api.test.ts, auth.test.ts, ProtectedArea.test.tsx e dos
campos relevantes em VistoriaControllerTest/relatório/adapter OCI.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| --- | --- | --- | --- | --- |
| Domínio e aplicação | unitário; integração para estado/commit | Critérios e bordas de negócio, resultado/estado em vez de só chamada mock | `_backend/src/test/java/**` | `./mvnw -Dtest=Classe test` em `_backend` |
| HTTP/security | integração | Cada rota: sucesso, inválido, ausente e acesso negado quando aplicável; app/banco/JWT reais na prova integrada | `_backend/src/test/java/**` | `./mvnw test` |
| Repository/schema Oracle | integração Oracle | Queries, CRUD, constraints, CLOB/identity/version e Flyway Oracle | `_backend/src/test/java/**/*IT.java` proposto | `./mvnw -Poracle-it verify` proposto em T27 |
| Storage/config/deploy | integração operacional | Bytes/mounts e env efetivos, idempotência, recreate, falha parcial | testes backend e `_infra/tests/` proposto | comandos concretos definidos em T3/T5; executar em temp/stack própria |
| Adapter externo | unitário/integrado com transporte controlado | Payload, criptografia e falhas reais do protocolo; sem chamadas pagas/reais | `_backend/src/test/java/**/integration/**` | `./mvnw -Dtest=Classe test` |
| Frontend | Vitest/Testing Library | Eventos/estado acessível, validação, URL relativa/absoluta, erros e expiração | `_frontend/src/**/*.test.*` | `npm test`, inclusive configuração `/api` |
| Browser | Playwright E2E | Jornadas e falhas sobre build real sem mockar API própria; traces | `_frontend/e2e/` proposto | `npm run test:e2e` proposto em T32 |
| CI/release | integração de pipeline | Falha bloqueia deploy do mesmo SHA; logs sem segredo; executor isolado | `.github/workflows/` e fixtures de teste propostas | lint/render/checks e evidência Actions quando publicação autorizada |
| Operação/documento/auditoria | revisão/checks | Evidência verificável; nenhuma afirmação não executada | docs e artefatos TLC | validators e revisão das fontes; não escrever testes de conteúdo documental |

## Gate Check Commands

Comandos presentes foram conferidos no repo. Comandos com perfil/script novo
são **propostas**, não funcionalidades já existentes.

| Gate Level | When to Use | Command |
| --- | --- | --- |
| diagnóstico | T1/T2: produzir baseline, inclusive falhas conhecidas | `java --version`; `./mvnw test`; `npm test`; `npm run lint`; `npx tsc --noEmit`; `docker info`; guardar exit codes sem transformar falha em aprovação |
| quick | Unitário/componente | `./mvnw -Dtest=Classe test` ou `npm test -- caminho`; classe/caminho concretos na tarefa antes de escrever código |
| full | Integração da tarefa | Suíte focada + `./mvnw test`; frontend `npm test` nas bases padrão e `/api`; acrescentar perfil Oracle/E2E quando criados e relevantes |
| build | Fechamento de fase e código/config sensíveis | `./mvnw verify`; frontend `npm run lint`, `npx tsc --noEmit`, `npm test`, `NEXT_PUBLIC_API_URL=/api npm test`, `npm run build`; Oracle/E2E após T27/T32; checks do pipeline |
| documental | Fechamento de contrato/auditoria sem implementação | `validate_spec.py`, `validate_tasks.py`, revisão das evidências; não usar scripts como prova de execução de testes do produto |

A baseline diagnóstica pode registrar RED; isso não aprova o produto. Nas
tarefas de correção, gate não verde interrompe a conclusão e demanda causa
identificada. Falhas fora da tarefa recebem registro e tarefa própria; não
se altera um teste legítimo para encobri-las.

Cada tarefa lista um mínimo de **cenários novos ou já existentes a comprovar**.
Não é meta artificial de métodos: casos parametrizados contam pelo resultado
real. Antes de executar, fixar os IDs dos cenários e a contagem esperada da
suíte alvo a partir da baseline. Nenhuma contagem pode cair sem causa e revisão.

## Execution Plan

Fases executadas em ordem. A trilha T37–T41 depende da decisão sobre
recuperação e da subespecificação aprovada. Se for adiada, sua exclusão é
registrada e o fechamento segue pelas fases obrigatórias, sem marcá-la pronta.
Bugs novos viram tarefas atômicas com novos IDs.

### Phase 1: Base e falhas confirmadas

```
T1 -> T2 -> T3 -> T4 -> T5 -> T6
```

### Phase 2: Autenticação

```
T7 -> T8 -> T9 -> T10 -> T11 -> T12
```

### Phase 3: Imóvel e fotos

```
T13 -> T14 -> T15 -> T16 -> T17 -> T18 -> T19 -> T45 -> T46
```

### Phase 4: Checklist e relatório

```
T20 -> T21 -> T22 -> T23 -> T24
```

### Phase 5: Oracle e integrações

```
T27 -> T28 -> T29 -> T30 -> T31
```

### Phase 6: Jornadas no navegador

```
T32 -> T33 -> T34 -> T35 -> T36
```

### Phase 7: Recuperação condicional

```
T37 -> T38 -> T39 -> T40 -> T41
```

### Phase 8: Revisão e release

```
T47 -> T48 -> T49 -> T50 -> T51 -> T52 -> T53 -> T54 -> T55 -> T42 -> T43 -> T56 -> T57 -> T58 -> T44 -> T59 -> T60 -> T61 -> T62 -> T63 -> T64 -> T65 -> T66 -> T67 -> T68 -> T69 -> T71 -> T70 -> T72 -> T73
```

## Task Breakdown

### Phase 1: Base e falhas confirmadas

#### T1: Restaurar o ambiente local de validação

**What:** Restaurar o ambiente local de validação. Um entregável, com testes necessários no mesmo commit.
**Where:** `docs/architecture/ambiente-dev.md`
**Depends on:** None
**Requirement:** QA-02
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Java 21 e Maven Wrapper respondem; Docker daemon disponível; Node/npm e versões registradas.
- [x] Provar pelo menos 3 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `diagnóstico` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** checks operacionais. Camada: operacional. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** diagnóstico

#### T2: Registrar baseline e matriz de cenários

**What:** Registrar baseline e matriz de cenários. Um entregável, com testes necessários no mesmo commit.
**Where:** `inventario.md`
**Depends on:** T1
**Requirement:** QA-01, QA-02
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Executar suítes atuais sem alterações; guardar comandos, SHA, contagem, falhas e impedimentos; enumerar cenários de todos os endpoints.
- [x] Provar pelo menos 20 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `diagnóstico` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** revisão de evidências. Camada: documental. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** diagnóstico

#### T3: Corrigir a configuração CORS do deploy

**What:** Corrigir a configuração CORS do deploy. Um entregável, com testes necessários no mesmo commit.
**Where:** `.github/workflows/deploy.yml`
**Depends on:** T2
**Requirement:** QA-03, QA-04
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Gerar env em diretório temporário; origem real aceita; origem externa rejeitada; redeploy idempotente; Ansible coerente; nenhuma configuração sensível sobrescrita.
- [x] Provar pelo menos 7 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração/configuração + HTTP. Camada: configuração. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T4: Corrigir resolução de URL com base relativa

**What:** Corrigir resolução de URL com base relativa. Um entregável, com testes necessários no mesmo commit.
**Where:** `_frontend/src/lib/api.ts`
**Depends on:** T3
**Requirement:** QA-03, QA-07
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Base /api e base absoluta preservam endpoint, Bearer, FormData e blob; caminhos já prefixados não lançam Invalid URL nem duplicam /api.
- [x] Provar pelo menos 4 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `quick` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário Vitest. Camada: frontend. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** quick

#### T5: Provar e corrigir durabilidade dos uploads

**What:** Provar e corrigir durabilidade dos uploads. Um entregável, com testes necessários no mesmo commit.
**Where:** `_infra/ansible/roles/app/templates/docker-compose.yml.j2`
**Depends on:** T4
**Requirement:** QA-03, QA-10
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Ler mounts efetivos sem segredos quando autorizado; stack descartável preserva bytes após recreate; corrigir template/override se comprovado; proteger fotos existentes antes de qualquer deploy.
- [x] Provar pelo menos 3 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração de containers/configuração. Camada: configuração. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T6: Criar checks de qualidade isolados

**What:** Criar checks de qualidade isolados. Um entregável, com testes necessários no mesmo commit.
**Where:** `.github/workflows/quality.yml`
**Depends on:** T5
**Requirement:** QA-02, QA-17, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Workflow de PR em executor isolado executa suites/build e publica resultados; uma falha intencional em fixture de pipeline produz check vermelho; não acessa wallet/secrets de produção.
- [x] Provar pelo menos 2 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração de pipeline. Camada: CI. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

### Phase 2: Autenticação

#### T7: Validar configuração pública

**What:** Validar configuração pública. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/config/ConfigController.java`
**Depends on:** T6
**Requirement:** QA-01, QA-03
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP01 retorna 200 sem JWT; demo e Google refletem flags; nenhum campo sensível; falha /config é tratada pela interface.
- [x] Provar pelo menos 4 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração HTTP e componente. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T8: Validar cadastro e unicidade

**What:** Validar cadastro e unicidade. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/web/AuthController.java`
**Depends on:** T7
**Requirement:** QA-01, QA-03, QA-05
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP02 persiste cliente correto, senha BCrypt e JWT utilizável; prova 201, 400, 422, 409, convite/CREA e corrida de email duplicado.
- [x] Provar pelo menos 8 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T9: Validar login com senha

**What:** Validar login com senha. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/web/AuthController.java`
**Depends on:** T8
**Requirement:** QA-01, QA-03, QA-05
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP03 devolve 200 e JWT válido; inválida/ausente/Google exclusivo são 401; DTO e JSON seguem contrato; UI não fabrica sessão.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T10: Validar login Google na aplicação

**What:** Validar login Google na aplicação. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/web/AuthController.java`
**Depends on:** T9
**Requirement:** QA-01, QA-03, QA-05
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP04 usa identidade externa controlada; nova conta persiste, criadoAgora verdadeiro, repetição usa mesmo ID, email não verificado/token inválido/config ausente negados; JWT acessa recurso próprio.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T11: Validar demo e flag de produção

**What:** Validar demo e flag de produção. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/web/AuthController.java`
**Depends on:** T10
**Requirement:** QA-01, QA-03, QA-05
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP05 ligado entrega conta cliente; desligado ou sem conta responde 401; botão reflete flag; seeder repetido não duplica dados; nenhuma senha no bundle.
- [x] Provar pelo menos 5 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP e componente. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T12: Validar filtros, JWT e contrato de erro

**What:** Validar filtros, JWT e contrato de erro. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/config/security/SecurityConfig.java`
**Depends on:** T11
**Requirement:** QA-03, QA-04, QA-06
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] 401 real sem JWT/inválido/expirado; 403 perfil/dono; handlers RFC 9457; preflight POST/PUT e headers; origem externa negada; ausência de segredo em erro/log; sessão expirada na UI.
- [x] Provar pelo menos 8 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP e Vitest. Camada: segurança. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

### Phase 3: Imóvel e fotos

#### T13: Validar criação da vistoria

**What:** Validar criação da vistoria. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T12
**Requirement:** QA-01, QA-03, QA-15
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP06 persiste dono, endereço, tipo e ambientes com 201; rejeita DTO/JSON inválidos; defaults confirmados por leitura posterior.
- [x] Provar pelo menos 5 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T14: Validar edição do roteiro

**What:** Validar edição do roteiro. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T13
**Requirement:** QA-01, QA-03, QA-12
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP07 reordena atomicamente; duplicados e ambiente com foto seguem contrato; estado e versão conflitantes não deixam grafo parcial; owner validado.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T15: Validar listagem do cliente

**What:** Validar listagem do cliente. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T14
**Requirement:** QA-01, QA-03, QA-06
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP08 pagina e filtra status com ordem determinística; zero dados de outro cliente; página vazia e parâmetros inválidos conforme contrato.
- [x] Provar pelo menos 5 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração HTTP/repository. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T16: Validar consulta da vistoria

**What:** Validar consulta da vistoria. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T15
**Requirement:** QA-01, QA-03, QA-06
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP09 retorna DTO correto após commit; 404 ausente, 403 alheia; engenheiro só acessa segundo regra; não expõe caminhos ou segredo.
- [x] Provar pelo menos 5 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T17: Validar upload ponta a ponta da API

**What:** Validar upload ponta a ponta da API. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T16
**Requirement:** QA-01, QA-03, QA-08, QA-09
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP11 multipart real persiste imagem/ambiente/categoria e bytes; JPEG/PNG/WebP, vazio, MIME falso, limite 7 MiB/+1, ambiente inválido, estado indevido, rollback e clique repetido classificados.
- [x] Provar pelo menos 10 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/storage/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T18: Validar recuperação autenticada da foto

**What:** Validar recuperação autenticada da foto. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T17
**Requirement:** QA-01, QA-03, QA-06, QA-08
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP16 verifica dono e relação IDs; prova os bytes gravados, MIME, length e cache; arquivo/ID ausente e path traversal tratados.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/storage. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T19: Validar consulta da análise por foto

**What:** Validar consulta da análise por foto. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T18
**Requirement:** QA-01, QA-03, QA-06, QA-11
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP17 reflete estado persistido pendente/processando/concluída/falha; achado associado à imagem; acesso cruzado e IDs inválidos negados.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

#### T45: Preservar o teto de paginação após validar parâmetros

**What:** Corrigir regressão encontrada na revisão de T15, preservando o teto do resolver anterior.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T19
**Requirement:** QA-01, QA-03, QA-06
**Tools:** TLC e ferramentas locais. Correção atômica autorizada no escopo da conformidade.
**Done when:**

- [x] EP08 preserva clamp do size em 2000, inclusive inteiro máximo; valores inválidos seguem 400 de T15 e a ordenação/isolamento permanecem.
- [x] Casos size=2000, 2001 e 2147483647 comprovam o tamanho efetivo do envelope, sem teste enfraquecido.
- [x] Gate `build` aprovado, adequação e evidência registradas antes do commit.

**Tests:** integração HTTP/JPA real, PaginacaoLimiteIntegrationTest + ListagemVistoriaIntegrationTest.
**Gate:** build

#### T46: Conferir referências das evidências da fase

**What:** Corrigir somente linhas e renderização de assertions nos registros da fase3.
**Where:** `execucao-fase3.md`
**Depends on:** T45
**Requirement:** QA-01, QA-02
**Tools:** TLC e conferência local das fontes.
**Done when:**

- [x] Referências file:line apontam às assertions reais, com operadores preservados no Markdown.
- [x] Produto e testes permanecem inalterados; evidências e status no mesmo commit documental.
- [x] Gate `documental` aprovado com conferência de fontes, validate_spec/tasks e diffcheck.

**Tests:** revisão documental, sem testes do produto novos ou modificados.
**Gate:** documental

### Phase 4: Checklist e relatório

#### T20: Validar submissão completa e parcial

**What:** Validar submissão completa e parcial. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T19
**Requirement:** QA-01, QA-03, QA-11
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP12 retorna 202; completa/parcial respeitam protocolo; ausência de evidência não vira sucesso; repetição/concorrência não duplica processamento; estado após commit comprovado.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/eventos. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T21: Validar manifestações de achados

**What:** Validar manifestações de achados. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T20
**Requirement:** QA-01, QA-03, QA-12
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP13 concordar/contestar/contexto persistem separado da IA; índice, imagem, tamanho de contexto, estado e dono validados; original continua igual.
- [x] Provar pelo menos 7 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T22: Validar formalização do relatório

**What:** Validar formalização do relatório. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T21
**Requirement:** QA-01, QA-03, QA-13
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP14 transita REVISAO_PENDENTE para RELATORIO_DISPONIVEL; repetição é idempotente; outros estados retornam conflito sem alteração; data de conclusão conforme contrato.
- [x] Provar pelo menos 4 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T23: Validar reabertura para novas fotos

**What:** Validar reabertura para novas fotos. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T22
**Requirement:** QA-01, QA-03, QA-12
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP15 preserva bytes e registros de fotos; limpa análise/manifestações conforme contrato; retorna rascunho; estados não elegíveis e concorrência rejeitados.
- [x] Provar pelo menos 5 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência/storage. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T24: Validar download e conteúdo do PDF

**What:** Validar download e conteúdo do PDF. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/web/VistoriaController.java`
**Depends on:** T23
**Requirement:** QA-01, QA-03, QA-06, QA-13
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP10 retorna PDF parsável, Content-Disposition e MIME; texto, ambientes, achados, fotos e recorte/marcação verificados; fallback foto ausente e controle de acesso; inspecionar amostra renderizada.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário de renderização + integração HTTP. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

T25 e T26 (fila e parecer profissional) foram canceladas por AD-006 antes de
sua implementação. O usuário determinou remover a feature; T47 substitui
esse escopo por remoção e upgrade seguro. Não são testes omitidos para obter verde.

### Phase 5: Oracle e integrações

#### T27: Criar suíte de compatibilidade Oracle

**What:** Criar suíte de compatibilidade Oracle. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/pom.xml`
**Depends on:** T24
**Requirement:** QA-02, QA-14, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Adicionar módulo compatível e perfil oracle-it; schema vazio migra/valida e nova execução é idempotente; JPA CRUD/CLOB/identidade/uniqueness/FKs/version/query testados; nenhuma conexão de produção.
- [x] Provar pelo menos 8 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração Oracle Testcontainers. Camada: Oracle. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T28: Validar commit, rollback e processamento assíncrono

**What:** Validar commit, rollback e processamento assíncrono. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/analysis/ImagemAnaliseService.java`
**Depends on:** T27
**Requirement:** QA-03, QA-09, QA-11, QA-12
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Listener executa após commit real e não após rollback; transições/eventos persistem; concorrência não duplica; falha/retry/restart pendente são classificados e corrigidos quando reproduzidos.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração de aplicação/eventos/banco. Camada: integração. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T29: Validar adapter OCI e falhas externas

**What:** Validar adapter OCI e falhas externas. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/OciGenAiIntegrationService.java`
**Depends on:** T28
**Requirement:** QA-03, QA-11, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Com transporte controlado, payload real SDK e associação de imagens corretos; timeout/throttling/JSON/schema/erro permanente seguem estado/limites; zero inferência real.
- [x] Provar pelo menos 7 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração de adapter. Camada: adapter. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T30: Validar criptografia do adapter Google

**What:** Validar criptografia do adapter Google. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/integration/google/GoogleIdTokenVerifierAdapter.java`
**Depends on:** T29
**Requirement:** QA-03, QA-05, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Tokens/certificados locais provam assinatura, issuer, audience, expiração, email verificado e falta de config; transporte de teste controlado; sem conta/credencial Google real.
- [x] Provar pelo menos 7 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração de adapter. Camada: adapter. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T31: Validar health IA condicional

**What:** Validar health IA condicional. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/integration/oci/genai/config/OciGenAiHealthController.java`
**Depends on:** T30
**Requirement:** QA-01, QA-03, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] EP20 bean configurado devolve 200 e metadados permitidos; modo sem bean/sem auth tratado conforme contrato; não envia inferência nem expõe chave.
- [x] Provar pelo menos 4 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração HTTP/configuração. Camada: HTTP. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

### Phase 6: Jornadas no navegador

#### T32: Criar stack e harness E2E isolados

**What:** Criar stack e harness E2E isolados. Um entregável, com testes necessários no mesmo commit.
**Where:** `_frontend/playwright.config.ts`
**Depends on:** T31
**Requirement:** QA-10, QA-15, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Adicionar Playwright com versões fixadas; build produção /api; nginx/backend/banco/volumes descartáveis; fixtures por conta; zero interceptação das rotas do app; logs/traces e teardown limitado à stack de teste.
- [x] Provar pelo menos 3 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas em `execucao-fase6.md` antes do commit da implementação.

**Tests:** E2E harness + smoke stack. Camada: E2E infraestrutura. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T33: Validar jornada de acesso e sessão

**What:** Validar jornada de acesso e sessão. Um entregável, com testes necessários no mesmo commit.
**Where:** `_frontend/e2e/auth.spec.ts`
**Depends on:** T32
**Requirement:** QA-05, QA-15, QA-16
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Cadastro→onboarding→home; login existente; inválido; reload; expiração por JWT assinado em rota protegida; Google controlado sem chamar provedor real; duas contas isoladas; logout pela página de perfil.
- [x] Provar 10 cenários em 20 execuções (Chromium/mobile), todos aprovados.
- [x] Gate `full` concluído; adequação e evidência registradas em `execucao-fase6.md`.

**Tests:** E2E navegador + componentes afetados. Camada: E2E. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T34: Validar jornada de imóvel e captura

**What:** Validar jornada de imóvel e captura. Um entregável, com testes necessários no mesmo commit.
**Where:** `_frontend/e2e/captura.spec.ts`
**Depends on:** T33
**Requirement:** QA-07, QA-08, QA-15
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Criar imóvel/roteiro; 3 ambientes, imagem real de fixture, bytes recuperados, arquivo inválido, reload e viewport móvel; câmera física fica no UAT.
- [x] Provar as checagens no teste real `captura.spec.ts`; 2 cenários em 4 execuções (Chromium/mobile), todos aprovados.
- [x] Gate `full` concluído; adequação registrada em `execucao-fase6.md`.

**Tests:** E2E navegador + componentes afetados. Camada: E2E. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T35: Validar jornada de análise, revisão e relatório

**What:** Validar jornada de análise, revisão e relatório. Um entregável, com testes necessários no mesmo commit.
**Where:** `_frontend/e2e/relatorio.spec.ts`
**Depends on:** T34
**Requirement:** QA-11, QA-12, QA-13, QA-15
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Sucesso e falha IA controlados; completo/parcial; revisão concordar/contestar/contexto; reabrir preserva foto; formalizar muda estado; download PDF válido; sessão inválida não vira sucesso.
- [x] Provar 11 cenários em 22 execuções (Chromium/mobile), sem excluir testes válidos; comandos e evidência em `execucao-fase6.md`.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** E2E navegador + componentes afetados. Camada: E2E. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T36: Conferir todas as páginas e promessas do produto

**What:** Conferir todas as páginas e promessas do produto. Um entregável, com testes necessários no mesmo commit.
**Where:** `inventario.md`
**Depends on:** T35
**Requirement:** QA-01, QA-16
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Cada uma das 14 páginas e ações visíveis classificadas; perfil estático, recuperação e envio construtora explicitados; promessas falsas retiradas; erros/loading/vazio e controles de teclado examinados, com UAT física pendente.
- [x] Provar 14 checagens de rota em 28 execuções (Chromium/mobile); comandos e evidência em `execucao-fase6.md`.
- [x] Gate `build` e `full` concluídos; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** exploração dirigida + E2E de navegação. Camada: UI e documental. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

### Phase 7: Recuperação condicional

#### T37: Fechar contrato de recuperação de senha

**What:** Fechar contrato de recuperação de senha. Um entregável, com testes necessários no mesmo commit.
**Where:** `.specs/features/recuperacao-de-senha/spec.md`
**Depends on:** T36
**Requirement:** QA-21
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Inclusão confirmada; endpoints, provider/remetente, TTL, uso único, conta Google, limites, falha de entrega e JWT antigos definidos em `.specs/features/recuperacao-de-senha/spec.md` antes do código.
- [x] Provar pelo menos 1 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `documental` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** revisão documental e validador TLC. Camada: documental condicional. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** documental

#### T38: Implementar persistência do token de recuperação

**What:** Implementar persistência do token de recuperação. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/application/PasswordRecoveryService.java`
**Depends on:** T37
**Requirement:** QA-21, QA-22, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Sub-spec aprovada; token só hash no banco; expiração via Clock; consumo único concorrente; schema novo em Oracle; migration aplicada não alterada.
- [x] Provar pelo menos 5 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração Oracle da nova migration. Camada: recuperação condicional. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T39: Implementar solicitação de recuperação

**What:** Implementar solicitação de recuperação. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/web/PasswordRecoveryController.java`
**Depends on:** T38
**Requirement:** QA-21, QA-22, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Endpoint de solicitação conforme sub-spec; adapter local restrito a teste e URL pública por configuração. Rate limit email/IP, SMTP indisponível e não enumeração cobertos.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/email/persistência. Camada: recuperação condicional. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T40: Implementar consumo de recuperação

**What:** Implementar consumo de recuperação. Um entregável, com testes necessários no mesmo commit.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/web/PasswordRecoveryController.java`
**Depends on:** T39
**Requirement:** QA-21, QA-22, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Endpoint de reset valida token/nova senha; expiração/reuso negados; BCrypt, revogação por `auth_version` e concorrência cobertos.
- [x] Provar pelo menos 6 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `full` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** unitário + integração HTTP/persistência. Camada: recuperação condicional. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** full

#### T41: Implementar jornada de recuperação na interface

**What:** Implementar jornada de recuperação na interface. Um entregável, com testes necessários no mesmo commit.
**Where:** `_frontend/src/features/auth/PasswordRecoveryScreen.tsx`
**Depends on:** T40
**Requirement:** QA-22, QA-15, QA-16
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Ação acessível e páginas de solicitação/reset implementadas; build compilado com rotas reais. E2E navegador/email local comprovado em browser3 e nos seis cenários de recuperação aprovados no browser4; execução global final ainda exige corrigir o conflito de revisão.
- [x] Provar pelo menos 5 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** Vitest + E2E navegador/email local. Camada: recuperação condicional. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

### Phase 8: Revisão e release

#### T47: Remover engenharia e preservar o histórico na migration

**What:** Retirar o legado profissional da API, domínio e interface, com upgrade seguro de dados.
**Where:** `_backend/src/main/resources/db/migration/V14__remove_engineer_legacy.sql`
**Depends on:** T41
**Requirement:** QA-23, QA-24, QA-25, QA-06
**Tools:** TLC, Maven/Flyway Oracle, Vitest e Playwright.
**Done when:**

- [x] Cadastro somente cliente, papéis/campos/estados/rotas de engenharia removidos; acesso por dono permanece; testes exclusivos da feature removida substituídos por prova de indisponibilidade e isolamento.
- [x] V14 arquiva dados e converte estados sem perder dono, fotos ou análise; upgrade H2/Oracle e idempotência comprovados.
- [x] Gate integrado backend/frontend/infra, Oracle e E2E aprovado; evidência e revisão de adequação registradas antes do commit.

**Tests:** contrato HTTP com JWT real, upgrade Flyway H2/Oracle, regressões Vitest de cadastro e sessão, E2E atual.
**Gate:** build

#### T48: Corrigir a dependência de instalação do navegador

**What:** Atualizar somente Playwright e lock para a versão corrigida 1.55.1, sem atualização ampla.
**Where:** `_frontend/package.json`
**Depends on:** T47
**Requirement:** QA-03, QA-18
**Tools:** npm audit, advisory oficial, Playwright, TLC.
**Done when:**

- [x] Trio Playwright alinhado em 1.55.1 exata; advisory de instalação removido e Chromium compatível instalado sem desabilitar TLS.
- [x] npm ci, lint, tipos, duas bases Vitest, build e 62 execuções E2E aprovados; alertas residuais classificados com alcance, responsável e plano.
- [x] Adequação e comandos registrados em `execucao-dependencias.md` antes do commit.

**Tests:** suíte frontend, instalação e smoke Chromium, E2E integrado.
**Gate:** build

#### T49: Limitar dimensões antes de decodificar imagens

**What:** Validar metadados de JPEG, PNG e WebP antes de aceitar upload ou decodificar no PDF.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/EvidenceFileValidator.java`
**Depends on:** T48
**Requirement:** QA-03, QA-08, QA-13, QA-26
**Tools:** Maven, metadados ImageIO/WebP, TLC; fixtures pequenas sem alocação excessiva.
**Done when:**

- [x] Upload rejeita mais de 25 milhões de pixels, eixo maior que 10.000 ou metadados inválidos; limite em bytes e tipos continuam ativos.
- [x] PDF antigo omite imagem acima do limite antes da decodificação, fecha o stream e permanece legível.
- [x] Testes de borda e HTTP/storage/PDF aprovados; fixtures positivas contêm imagens pequenas válidas; gate full e evidência em `execucao-imagens.md`.

**Tests:** unitário de metadados/validador/PDF e integração upload sem gravação inválida.
**Gate:** build

#### T50: Separar a resposta de recuperação da entrega SMTP

**What:** Consultar conta e entregar email em worker limitado, com SMTP fora da transação e defaults seguros.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/application/PasswordRecoveryDelivery.java`
**Depends on:** T49
**Requirement:** QA-03, QA-22, QA-27
**Tools:** Maven, SMTP local/mock, Awaitility e TLC.
**Done when:**

- [x] Resposta 202 independe da entrega e do tipo de conta; todas entram na mesma fila limitada; saturação é neutra e não executa SMTP no HTTP.
- [x] Envio fora da transação, falha invalida token e logs não expõem conta/token; STARTTLS obrigatório, autenticação, identidade e timeouts ligados ao JavaMailSender.
- [x] RED de SMTP bloqueado vira GREEN; TTL, uso único, limites, concorrência, revogação, Oracle e navegador continuam aprovados, com evidência em `execucao-recuperacao-assincrona.md`.

**Tests:** integração HTTP/banco/worker, configuração SMTP e jornada E2E com caixa local.
**Gate:** build

#### T51: Impedir associação automática entre conta local e Google

**What:** Bloquear o vínculo por email sem prova adicional da credencial local.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UsuarioService.java`
**Depends on:** T50
**Requirement:** QA-03, QA-05, QA-06, QA-28
**Tools:** Maven, porta Google controlada, Playwright e TLC.
**Done when:**

- [x] Google verificado com email LOCAL retorna409 ProblemDetail semJWT e preserva conta/senha/provider/dono, com orientação de senha/recuperação.
- [x] Novas/repetidas GOOGLE continuam200 e JWT utilizável; regressão reproduz pré-cadastro com senha e rejeita associação automática, sem testar Google real.
- [x] RED→GREEN, suíte auth/full/Oracle/E2E e adequação registrados em `execucao-conflito-google.md`; teste anterior vulnerável substituído explicitamente pelo contrato seguro.

**Tests:** unitário e integração HTTP/banco/JWT, E2E de erro Google controlado.
**Gate:** build

#### T52: Desativar também credenciais persistidas da conta demo

**What:** Fazer a flag demo governar login e JWT de uma base já usada.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/config/security/JwtAuthFilter.java`
**Depends on:** T51
**Requirement:** QA-03, QA-05, QA-29
**Tools:** Maven, JWT/banco reais, TLC.
**Done when:**

- [x] Flagfalse nega401 no login local/demo e no recurso protegido com JWT anterior demo, sem apagar usuário/vistoria/foto; cliente comum continua200.
- [x] Cadastro do endereço reservado nega409 semcriarconta/JWT; modo demo ligado conserva o fluxo público intencional.
- [x] RED→GREEN, integração em base persistida, suítes atuais e evidência em `execucao-demo-desativado.md`.

**Tests:** filtro/serviço e integração HTTP com banco persistido, flagtrue/false e JWT real.
**Gate:** build

#### T53: Garantir adapter de email em todos os perfis suportados

**What:** Substituir a condição de bean ausente no componente por condições explícitas e exclusivas de perfil/configuração.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/application/UnavailablePasswordMailSender.java`
**Depends on:** T52
**Requirement:** QA-03, QA-18, QA-22
**Tools:** Maven, Spring context e E2E Docker.
**Done when:**

- [x] Sem perfil test e SMTP false/default, aplicação inicia com adapter indisponível e solicitação responde503 para todas as contas.
- [x] Perfil test tem caixa local; SMTPtrue sem perfiltest seleciona somente senderSMTP; modo Google E2E semtest inicia sem enviar email.
- [x] RED de startup sem PasswordMailSender viraGREEN; aceite SMTP/perfis e suítebrowser aprovados em `execucao-perfis-email.md`.

**Tests:** contexto Spring real semtest, seleção dos três adapters e E2E Google.
**Gate:** build

#### T54: Usar conta persistida no JWT da integração de health

**What:** Corrigir fixture de JWT para respeitar identidade e revogação do filtro real.
**Where:** `_backend/src/test/java/br/com/vistoriapredial/integration/oci/genai/config/OciGenAiHealthHttpIT.java`
**Depends on:** T53
**Requirement:** QA-03, QA-18, QA-20
**Tools:** Maven/Failsafe e JWT/banco reais.
**Done when:**

- [x] Healthconfigurado recebe200 comJWT assinado para cliente realmente persistido e401 anônimo; payload permanece somente metadados e sem chamadaexterna.
- [x] RED15IT/1falha200vs401 documentado; gateOracle completo aprovado sem diminuir/assertionsenfraquecidas em `execucao-integracao-final.md`.
- [x] Encerramento e skips descritos com evidência; não tratar aviso Surefire como sucesso de encerramento limpo.

**Tests:** integração HTTP/banco/security e perfilOracle completo.
**Gate:** build

#### T55: Revogar links antigos depois de recuperar a senha

**What:** Fixar a versão de autenticação da emissão do token e rejeitar links anteriores depois do primeiro reset bem-sucedido.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/usuario/domain/PasswordResetToken.java`
**Depends on:** T54
**Requirement:** QA-03, QA-22, QA-30
**Tools:** TLC; revisão de segurança; testes locais e Oracle isolado.
**Done when:**

- [x] Dois links da mesma conta não permitem recuperar acesso depois de um reset; JWT/senha anteriores negados; outro cliente e novo link após reset funcionam.
- [x] V15 preserva registros/contas e invalida tokens antigos sem versão de emissão; upgrade e idempotência comprovados em H2/Oracle, sem alterar migration aplicada.
- [x] RED→GREEN, teste focado, Oracle e gate `build` aprovados, com contagem real e referências de assertions.

**Tests:** integração HTTP/JPA/JWT e migration real H2/Oracle; nenhuma entrega externa real.
**Gate:** build

#### T42: Revisar segurança e consolidar achados

**What:** Revisar segurança e consolidar achados. Um entregável, com testes necessários no mesmo commit.
**Where:** `seguranca.md`
**Depends on:** T55
**Requirement:** QA-03, QA-06, QA-18
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Codex Security valida JWT, owner, uploads, recuperação se incluída e deploy; achados com reprodução/severidade e sem especulação; correções necessárias viram tarefas individuais antes de release.
- [x] Provar pelo menos 4 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** auditoria read-only + reprodução isolada. Camada: auditoria. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

#### T43: Consolidar barreira de release e runbook real

**What:** Consolidar barreira de release e runbook real. Um entregável, com testes necessários no mesmo commit.
**Where:** `.github/workflows/deploy.yml`
**Depends on:** T42
**Requirement:** QA-17, QA-20
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Deploy depende dos gates do SHA exato; readiness e SHA implantado observáveis; runbook Google/wallet/OCI/celular com condições de autorização; resultados reais pendentes explicitamente; docs atuais coerentes.
- [x] Provar pelo menos 4 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** integração de pipeline + revisão operacional. Camada: CI e release. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

#### T56: Reter diagnóstico do conflito intermitente da revisão

**What:** Registrar a falha observada e as tentativas de reprodução, preservar logs da stack antes do cleanup e não declarar correção sem causa comprovada.
**Where:** `scripts/check-browser.sh`
**Depends on:** T43
**Requirement:** QA-03, QA-12, QA-15, QA-20
**Tools:** TLC; trace e HTTP/JPA reais; stack instrumentada isolada.
**Done when:**

- [x] REDbrowser4 e 170 casos repetidos registrados; causa permanece inconclusiva, sem atribuir versão UI não enviada no DTO nem trocar assertions/retries/timeouts para verde.
- [x] Harness coleta logs somente da stack descartável antes do cleanup em falha, preserva exit original e bloqueia suites seguintes; teste operacional aprovado.
- [x] Novo E2E completo aprovado; ocorrência anterior permanece observação de acompanhamento pelo mantenedor, sem alegação de bug corrigido ou projeto sem falhas.

**Tests:** quatro contratos de harness; integração revisão existente e E2E compilado sem mocks da API própria.
**Gate:** build

#### T57: Preservar o timestamp da formalização após persistir

**What:** Normalizar a data de conclusão para a precisão persistida antes de devolver a primeira resposta, preservando idempotência.
**Where:** `_backend/src/main/java/br/com/vistoriapredial/vistoria/application/VistoriaService.java`
**Depends on:** T56
**Requirement:** QA-03, QA-13, QA-17
**Tools:** TLC; Clock controlado, HTTP/JPA reais e CI.
**Done when:**

- [x] CIRED624/1falha de igualdade com timestamp9dígitos vs6; novo teste usa Clocknano e reproduz a mesma divergência local.
- [x] Primeira resposta, data salva e repetição são idênticas, versão incrementa só na primeira formalização; nenhuma assertion de documento/data/concorrência é enfraquecida.
- [x] Teste focado, gatebackend/build, Oracle e navegador locais aprovados; CI do HEAD corrigido permanece obrigatório antes do merge, registrado separadamente em execucao-precisao-relatorio.md.

**Tests:** integração real Clock/HTTP/JPA, mais formalização e concorrência existentes.
**Gate:** build

#### T58: Executar a fixture de uploads com a identidade correta

**What:** Corrigir leitura e limpeza da fixture Linux sem relaxar permissões dos uploads de produção.
**Where:** `_infra/tests/test_upload_durability.py` (relatório e rastreabilidade associados à fixture).
**Depends on:** T57
**Requirement:** QA-03, QA-10, QA-17, QA-18
**Tools:** TLC; Python unittest; Docker com usuário de runtime e diretório temporário descartável.
**Done when:**

- [x] CIRED identifica PermissionError de leitura/limpeza pelo runner UID diferente do runtime; os mesmos bytes e preservação após recreate continuam sendo exigidos.
- [x] Inspeção dos uploads usa usuário10001; cleanup recupera ownership apenas da TemporaryDirectory própria, após desligar sua stack; permissões de produção não mudam.
- [x] Quatro testes de durabilidade e gate completo infra33 aprovados, sem remoção/skip de assertions; CI do novo HEAD obrigatório antes do merge.

**Tests:** integração Docker de durabilidade/primeira montagem/conflito e cleanup isolado.
**Gate:** full — `python3 -m unittest discover -s _infra/tests -p 'test_*.py'`.

#### T44: Executar verificador independente

**What:** Executar verificador independente. Um entregável, com testes necessários no mesmo commit.
**Where:** `validation.md`
**Depends on:** T58
**Requirement:** QA-01, QA-03, QA-19, QA-20
**Tools:** TLC; Context7 quando API incerta; ferramentas locais. Superpowers debugging/TDD se correção; GitHub para evidência de CI; Codex Security em T42.
**Done when:**

- [x] Após último commit de implementação, agente novo verifica ACs com arquivo:linha e roda mutações CORS/owner/persistência/estado em scratch; árvore real preservada; verdict PASS ou gaps; validate_state aprovado só no PASS.
- [x] Provar pelo menos 4 cenários/checagens deste contrato; registrar contagem real, comandos e evidência, sem excluir testes válidos.
- [x] Gate `build` concluído; adequação e evidência por critério registradas antes do commit da implementação.

**Tests:** verificação independente + discrimination sensor. Camada: verificação. Reaproveitar cobertura existente; acrescentar o que falta na mesma tarefa.
**Gate:** build

#### T59: Distinguir alertas da aplicação e do Next no navegador

**What:** Selecionar a mensagem de erro do produto nos cenários negativos, preservando visibilidade e acrescentando igualdade de texto no login.
**Where:** `_frontend/e2e`.
**Depends on:** T44
**Requirement:** QA-03, QA-05, QA-13, QA-15, QA-17
**Tools:** TLC; debugging sistemático; logs/DOM/trace CI; Playwright sobre build real.
**Done when:**

- [x] CI4RED52aprovados/1falha/1flaky identifica strictmode com alerta de credencial e __next-route-announcer__; erro da API permanece visível.
- [x] Cenários de login e formalização encontram somente .form-alert[role=alert]; login exige exatamente Credenciais inválidas; nenhum caso/assertion de visibilidade/remanência da URL/estado é removido, sem aumentar retries.
- [x] Focadosdesktop/mobile e E2Ecompleto62 aprovados sem flaky; frontendlint/test/build/tipos aprovados; novo CI obrigatório antes do merge.

**Tests:** negativos HTTP/UI existentes de login e formalização; jornada completa Chromiumdesktop/mobile.
**Gate:** build — frontendlint/test/build/tipos e `bash scripts/check-browser.sh`.

#### T60: Revalidar independentemente após a correção dos seletores

**What:** Renovar validation.md após último commitT59, preservando critérios, sensores e limites reais.
**Where:** `validation.md`.
**Depends on:** T59
**Requirement:** QA-01, QA-03, QA-19, QA-20
**Tools:** TLC; agente fresh; scratch próprio.
**Done when:**

- [x] Agente fresh rederiva30QA com arquivo:linha apósT59, roda gate próprio e5mutações compiláveis auth/CORS/owner/estado/persistência, sem modificar principal.
- [x] PASSlocal documentado, validate_state aprovado; CI do últimoHEAD e deploy/UAT separados.

**Tests:** gate integrado próprio e sensor isolado.
**Gate:** build.

#### T61: Ler logs sem depender do ambiente temporário do deploy

**What:** Corrigir o diagnóstico manual após erro real de interpolação do override; a leitura seleciona a composição base e preserva os logs dos dois serviços e o limite solicitado.
**Where:** `.github/workflows/` e integração em `_infra/tests/`.
**Depends on:** T60
**Requirement:** QA-03, QA-20
**Tools:** TLC; TDD; Compose real com fixture local isolada.
**Done when:**

- [x] RED reproduz composição inválida sem DEPLOY_SHA, com override equivalente ao da VM; GREEN lê backend e nginx e preserva tail=1.
- [x] Infra completa35 aprovada; comando é apenas leitura, sem recriar serviços, alterar labels existentes ou mudar o gate de deploy.
- [x] Execução real do workflow lê logs após publicação; Google real mantém aceite humano separado.

**Tests:** integração de configuração/containers, saída dos dois logs e limite de linhas.
**Gate:** build — `python3 -m unittest discover -s _infra/tests -v`; código backend/frontend byte idêntico ao commit9e27aed aprovado e implantado.

#### T62: Revalidar independentemente o diagnóstico de logs

**What:** Conferir o diff de infraestrutura após T61 e registrar sensor isolado proporcional ao leitor de logs.
**Where:** `execucao-debug-logs.md`.
**Depends on:** T61
**Requirement:** QA-01, QA-03, QA-19, QA-20
**Tools:** TLC; agente fresh; scratch próprio.
**Done when:**

- [x] Verificador novo executa35infra e mata duas mutações: voltar ao override automático e remover leitura nginx; principal preservado.
- [x] Evidência separa release9e27aed já implantada, correção diagnóstica e aceite Google/SMTP/OCI não presumido.

**Tests:** integração Docker própria e sensor isolado de infraestrutura.
**Gate:** build — `python3 -m unittest discover -s _infra/tests -v`.

#### T63: Usar o formato de certificados aceito pelo verifier Google

**What:** Corrigir URLdefaultJWKS incompatível comGooglePublicKeysManager2.7.0; validar token assinado usando o endpointdefault e respostas com formatos reais, sem sobrescrever a URL no cenário de aceite.
**Where:** `_backend/src/` e `execucao-google-certificados.md`.
**Depends on:** T62
**Requirement:** QA-03, QA-05, QA-30
**Tools:** TLC; debugging sistemático; TDD; fonte oficial Google e metadata pública; transporte local controlado.
**Done when:**

- [x] REDtokenválido falha porX509/JWKS; reprodução isolada demonstra segundo retorno nulo comcachevazio, sem atribuir causa da tentativa real semevidência.
- [x] URLdefault usa endpointPEM da própria biblioteca; regressão exige identidadeexata em duas verificações; audience/issuer/tempo/assinatura mantêm rejeições.
- [x] Googlefocado19 e backendcompleto aprovados; nenhum token/email/claimnãoverificada adicionado aos logs; API/status/persistência inalterados.

**Tests:** GoogleIdTokenVerifierAdapterTest, GoogleLoginIntegrationTest, GoogleUnconfiguredIntegrationTest; certificadodefault e cache com chaveslocais, semGoogleOAuthreal.
**Gate:** build — focadoGoogle e `./mvnw test`.

#### T64: Permitir o hostname WWW servido em produção

**What:** Incluir as duas origensHTTPS explícitas no default de deploy/Ansible; preservar integralmente allowlist explícita do operador e bloquear terceiros.
**Where:** `_infra/` e contratoHTTP em `_backend/src/test/`.
**Depends on:** T63
**Requirement:** QA-03, QA-04, QA-12, QA-17, QA-20
**Tools:** TLC; TDD; Compose/Jinja/MockMvc; smokeOPTIONS autorizado semcredenciais.
**Done when:**

- [x] WWWreal403/backendreferrerWWW e controlesapex200/externo403 registrados; REDlocal3casosWWW falham antes de alterar default.
- [x] Defaulthelper/Ansible têm exatamenteapex+WWW, semwildcard; varpreenchida é preservada exatamente; backendretorna preflight200, credencialinválida401JSON e recursoanônimo401nasduasorigens.
- [x] Infra35 e CORS7/backendintegrado aprovados: gate completo629backend/628PASS+1skip,63front por base,lint/types/build e35infra.
- [x] Publicação: mainCI37822265058 verde, deploy37824042457/readiness1042b7f e smokeHTTPSapex/WWW200/422/401 aprovados viaDNS público; GoogleOAuthreal continua aguardando tentativa humana.

**Tests:** DeployEnvTest e DeployCorsIntegrationTest; origemexterna403 mantida.
**Gate:** build — CORSfocado, infra35 e `bash scripts/check-quality.sh`; Oracle/browser noCI.

#### T65: Verificar independentemente as correções do login

**What:** Revalidar diff após última implementação, rastrear outcomesGoogle/CORS e sensoresauth, preservando evidências históricas da release e limitações reais.
**Where:** `execucao-google-certificados.md`.
**Depends on:** T64
**Requirement:** QA-01, QA-03, QA-05, QA-19, QA-20, QA-30
**Tools:** TLC; verificador fresh; scratch próprio.
**Done when:**

- [x] Gate próprio completo passa após último commit;5mutações de regressãoGoogleendpoint/audience/issuer/expiração/CORSWWW são detectadas sem alterar principal.
- [x] Diff inclui somente fixes e evidências autorizadas; infra/protótipo da main preservados, branchClaude não integrada;UATGoogle/SMTP/OCI separados de mocks/CI.

**Tests:** outcomesprecisos e sensorisolado auth/CORS, sem serviços externos reais.
**Gate:** build — `bash scripts/check-quality.sh`.

#### T66: Observar o estado persistido no teste concorrente de análise

**What:** Desativar somente no H2 deste teste a reutilização de resultados que devolveu estado anterior após commit; exigir estado esperado também no timeout, preservando JSON exato, oito cenários e prazos.
**Where:** `_backend/src/test/java/br/com/vistoriapredial/vistoria/application/analysis/ImagemAnalysisAfterCommitIT.java`.
**Depends on:** T65
**Requirement:** QA-09, QA-17, QA-18, QA-20
**Tools:** TLC; diagnóstico isolado; TDD; H2 local e Oracle Free Testcontainers.
**Done when:**

- [x] Falha main37807072605 e deploy37808272839 bloqueado registrados; comparação isolada mantém o mesmo retry e comprova estado/JSON no banco frente à leitura antiga.
- [x] Retry persiste FALHOU/JSONnulo e depois CONCLUIDA/JSONexato; URL H2 específica corrige observação sem mudar produção, desativar casos ou aumentar prazo.
- [x] Oito cenários focados e gate backend/Oracle passam; revisão liga assertions aos outcomes, preserva alterações alheias e registra limitações.

**Tests:** oito cenários existentes AFTER_COMMIT, caracterização concorrente isolada de30 retries e suíte backend/perfil Oracle completo.
**Gate:** full — `./mvnw -Dtest=ImagemAnalysisAfterCommitIT test`, `./mvnw test`, `./mvnw -Poracle-it verify` em `_backend`.

#### T67: Verificar independentemente a observação do teste de análise

**What:** Revalidar a correção mínima após o último commit e confirmar que os testes continuam detectando perda de estado ou resultado persistido.
**Where:** `execucao-google-certificados.md`.
**Depends on:** T66
**Requirement:** QA-09, QA-19, QA-20
**Tools:** TLC; verificador fresh; scratch próprio sem stash.
**Done when:**

- [x] Gate próprio backend/Oracle passa e assertions exigem FALHOU/JSONnulo e CONCLUIDA/JSONexato, sem alteração de prazo nem configuração produtiva.
- [x] Duas mutações comportamentais de estado/JSON são detectadas por assertions, controles passam e principal permanece preservado; publicação continua condicionada ao CI/main/deploy SHA exato.

**Tests:** oito casos AFTER_COMMIT e dois sensores de persistência em cópia isolada.
**Gate:** build — `bash scripts/check-quality.sh` e `./mvnw -Poracle-it verify` em scratch.

#### T68: Observar commits também na stack H2 de navegador

**What:** Desativar reutilização de resultados somente no banco descartável E2E, mantendo o comportamento exigido de falha de IA visível e versão atual, sem mudar Oracle/produção ou assertions/prazos.
**Where:** `docker-compose.e2e.yml`.
**Depends on:** T67
**Requirement:** QA-11, QA-14, QA-18, QA-20
**Tools:** TLC; debugging sistemático; trace real e stack isolada.
**Done when:**

- [x] Trace CI37813207968 registra API FALHA_IA/version2 seguida de três leituras do navegador AGUARDANDO_IA/version1, com no-store; falha mobile é preservada e bloqueia merge.
- [x] A configuração E2E observa estado persistido atual; mesmo teste/heading/botão, prazos e cenários permanecem; reprodução e comparação antes/depois ficam registradas.
- [x] Gates completos local/browser aprovados semflaky; nenhuma alteração de configuração produtiva ou frontend.

**Tests:** relatorio-falha.spec.ts existente, comparação isolada sem retries e E2E completo; infra existente.
**Gate:** build — `bash scripts/check-quality.sh` e `bash scripts/check-browser.sh`.

#### T69: Bloquear release quando navegador só passa após repetição

**What:** Fazer o gate retornar falha para resultado flaky, preservando retries para diagnóstico e todos os casos/artefatos.
**Where:** `scripts/check-browser.sh`.
**Depends on:** T68
**Requirement:** QA-17, QA-19
**Tools:** TLC; TDD; CLI Playwright real em fixture descartável.
**Done when:**

- [x] Teste de consumidor real reproduz aprovação indevida de flaky; gate corrigido retorna falha, salva logs/cleanup e impede suítes seguintes.
- [x] Controle estável passa nas três configurações, sem remover retries/casos nem aumentar prazos; suíte infra completa aprovada.

**Tests:** BrowserPipelineTest com CLI real: falha inicial/sucesso no retry deve bloquear; controle semfalha deve passar.
**Gate:** full — teste focado de pipeline, infra completa e check-quality/check-browser integrados.

#### T71: Retomar consulta após reenviar análise com falha

**What:** Reiniciar a consulta após reenviar uma vistoria que estava em FALHA_IA; exibir novamente a falha ou avançar ao checklist conforme o novo resultado.
**Where:** `_frontend/src/features/vistoria/GerandoScreen.tsx`.
**Depends on:** T69
**Requirement:** QA-11, QA-15, QA-16
**Tools:** TLC; TDD; TestingLibrary e E2E HTTP real.
**Done when:**

- [x] RED no componente mostra retry202 sem nova consulta; botão não mantém usuário numa tela de espera sem consulta.
- [x] Depois de retry aceito, nova falha exibe erro/botão e novo resultado REVISAO_PENDENTE navega ao checklist; fluxo mantém as fotos e decisão de submissão parcial.
- [x] Vitest nas duas bases, lint/types/build e browser real com retry aprovado; nenhum prazo/assertion antigo enfraquecido.

**Tests:** GerandoScreen.test.tsx com dois outcomes de retry e extensão da jornada relatorio-falha.spec.ts clicando retry e exigindo nova falha visível após202.
**Gate:** build — check-quality e check-browser.

#### T70: Verificar o gate e a fixture de navegador

**What:** Revalidar após última implementação: estado atual na UI e pipeline bloqueando falhas intermitentes, com limites reais separados.
**Where:** `execucao-google-certificados.md`.
**Depends on:** T71
**Requirement:** QA-11, QA-17, QA-19, QA-20
**Tools:** TLC; verificador independente quando disponível; scratch isolado.
**Done when:**

- [x] Gates próprios completo/Oracle/browser aprovados, semflaky; estado/versão/erro exigidos correspondem à spec; diff fixture/gate limitado e principal preservado.
- [x] Sensores de perda de estado e gate que aceita flaky detectados por assertions, controles passam; publicação exige novo CI do HEAD/main e deploy exato.

**Tests:** outcomes E2E, consumidor CLI real e sensores isolados proporcionais à configuração de teste.
**Gate:** build — check-quality, oracle-it e check-browser em scratch.

#### T72: Entregar Inter local e compilar sem rede

**What:** Remover o caminho de fontes Google da compilação preservando Inter e o desenho vigente.
**Where:** `_frontend/src/app/layout.tsx`; fonte/licença/proveniência, CSS e compilação associados ao mesmo contrato.
**Depends on:** T70
**Requirement:** QA-03, QA-15, QA-17, QA-31
**Tools:** TLC; TDD; Next guias locais; Docker e Playwright reais.
**Done when:**

- [x] RED do aplicativo compilado sem rede falha por download de fonte; GREEN compila frio com Inter local sem rede, sem alegar reprodução da query intermitente do CI.
- [x] E2E desktop/móvel comprova fonte Inter efetivamente usada, pesos400–800, swap, pt-BR, eixoóptico14 e asset local WOFF2 válido; métricas/renderização revisadas sem redesenho.
- [x] Lint/types/build, Vitest65 por base, infra53 e browser64/0flaky aprovados; fonte original/licença/proveniência versionadas, nenhum backend/workflow/SMTP alterado.

**Tests:** `e2e/fontes.spec.ts` sobre fonte real do navegador e compilação Docker fria com rede negada apenas em RUN build; regressão das jornadas existentes.
**Gate:** build — frontend lint/types/Vitest nas duas bases/build, infra completo e check-browser em stack própria; backend inalterado.

#### T73: Verificar Inter local e compilação sem rede

**What:** Revalidar QA-31 em scratch próprio e matar sensores de fonte incorreta/ausente, pesos/óptico e dependência de rede.
**Where:** `execucao-fontes.md`, status/traceabilidade da conformidade.
**Depends on:** T72
**Requirement:** QA-19, QA-20, QA-31
**Tools:** TLC; verificador diferente do autor; scratch isolado.
**Done when:**

- [ ] Fonte/compilação e jornadas passam em gate próprio semflaky; assertions correspondem a QA-31 e licença/proveniência conferidas.
- [ ] Sensores comportamentais mortos por assertions/compilação, controles restaurados passam e checkout original permanece intacto.

**Tests:** E2E/compilação fria e sensores reais em scratch, sem mock em produção ou relaxamento de assertions.
**Gate:** build — frontend/infra/browser próprios e compilação fria sem rede.

## Diagram-Definition Cross-Check

A cadeia representa ordem de execução por fase. Dependências entre fases
são anteriores; a condicional T41 é removida somente por decisão explícita de
adiar recuperação, mantendo QA-21/QA-22 como adiados.

| Task | Depends On | Diagram Shows | Status |
| --- | --- | --- | --- |
| T1 | None | Entrada inicial | Match |
| T2 | T1 | T1 -> T2 | Match |
| T3 | T2 | T2 -> T3 | Match |
| T4 | T3 | T3 -> T4 | Match |
| T5 | T4 | T4 -> T5 | Match |
| T6 | T5 | T5 -> T6 | Match |
| T7 | T6 | Entrada da fase, depende da anterior | Match |
| T8 | T7 | T7 -> T8 | Match |
| T9 | T8 | T8 -> T9 | Match |
| T10 | T9 | T9 -> T10 | Match |
| T11 | T10 | T10 -> T11 | Match |
| T12 | T11 | T11 -> T12 | Match |
| T13 | T12 | Entrada da fase, depende da anterior | Match |
| T14 | T13 | T13 -> T14 | Match |
| T15 | T14 | T14 -> T15 | Match |
| T16 | T15 | T15 -> T16 | Match |
| T17 | T16 | T16 -> T17 | Match |
| T18 | T17 | T17 -> T18 | Match |
| T19 | T18 | T18 -> T19 | Match |
| T20 | T19 | Entrada da fase, depende da anterior | Match |
| T21 | T20 | T20 -> T21 | Match |
| T22 | T21 | T21 -> T22 | Match |
| T23 | T22 | T22 -> T23 | Match |
| T24 | T23 | T23 -> T24 | Match |
| T27 | T24 | Entrada da fase, depende da anterior | Match |
| T28 | T27 | T27 -> T28 | Match |
| T29 | T28 | T28 -> T29 | Match |
| T30 | T29 | T29 -> T30 | Match |
| T31 | T30 | T30 -> T31 | Match |
| T32 | T31 | Entrada da fase, depende da anterior | Match |
| T33 | T32 | T32 -> T33 | Match |
| T34 | T33 | T33 -> T34 | Match |
| T35 | T34 | T34 -> T35 | Match |
| T36 | T35 | T35 -> T36 | Match |
| T37 | T36 | Entrada da fase, depende da anterior | Match |
| T38 | T37 | T37 -> T38 | Match |
| T39 | T38 | T38 -> T39 | Match |
| T40 | T39 | T39 -> T40 | Match |
| T41 | T40 | T40 -> T41 | Match |
| T47 | T41 | Entrada após recuperação | Match |
| T48 | T47 | T47 -> T48 | Match |
| T49 | T48 | T48 -> T49 | Match |
| T50 | T49 | T49 -> T50 | Match |
| T42 | T50 | T50 -> T51 -> T52 -> T53 -> T54 -> T55 -> T42 | Match |
| T43 | T42 | T42 -> T43 | Match |
| T56 | T43 | T43 -> T56 | Match |
| T57 | T56 | T56 -> T57 | Match |
| T58 | T57 | T57 -> T58 | Match |
| T44 | T58 | T58 -> T44 | Match |
| T59 | T44 | T44 -> T59 | Match |
| T60 | T59 | T59 -> T60 | Match |
| T61 | T60 | T60 -> T61 | Match |
| T62 | T61 | T61 -> T62 | Match |
| T63 | T62 | T62 -> T63 | Match |
| T64 | T63 | T63 -> T64 | Match |
| T65 | T64 | T64 -> T65 | Match |

| T72 | T70 | T70 -> T72 | Match |
| T73 | T72 | T72 -> T73 | Match |

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| --- | --- | --- | --- | --- |
| T1 | operacional | checks operacionais | checks operacionais, no entregável | OK |
| T2 | documental | revisão de evidências | revisão de evidências, no entregável | OK |
| T3 | configuração | integração/configuração + HTTP | integração/configuração + HTTP, no entregável | OK |
| T4 | frontend | unitário Vitest | unitário Vitest, no entregável | OK |
| T5 | configuração | integração de containers/configuração | integração de containers/configuração, no entregável | OK |
| T6 | CI | integração de pipeline | integração de pipeline, no entregável | OK |
| T7 | HTTP | integração HTTP e componente | integração HTTP e componente, no entregável | OK |
| T8 | HTTP | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T9 | HTTP | unitário + integração HTTP | unitário + integração HTTP, no entregável | OK |
| T10 | HTTP | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T11 | HTTP | unitário + integração HTTP e componente | unitário + integração HTTP e componente, no entregável | OK |
| T12 | segurança | unitário + integração HTTP e Vitest | unitário + integração HTTP e Vitest, no entregável | OK |
| T13 | HTTP | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T14 | HTTP | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T15 | HTTP | integração HTTP/repository | integração HTTP/repository, no entregável | OK |
| T16 | HTTP | integração HTTP/persistência | integração HTTP/persistência, no entregável | OK |
| T17 | HTTP | unitário + integração HTTP/storage/persistência | unitário + integração HTTP/storage/persistência, no entregável | OK |
| T18 | HTTP | unitário + integração HTTP/storage | unitário + integração HTTP/storage, no entregável | OK |
| T19 | HTTP | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T20 | HTTP | unitário + integração HTTP/eventos | unitário + integração HTTP/eventos, no entregável | OK |
| T21 | HTTP | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T22 | HTTP | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T23 | HTTP | unitário + integração HTTP/persistência/storage | unitário + integração HTTP/persistência/storage, no entregável | OK |
| T24 | HTTP | unitário de renderização + integração HTTP | unitário de renderização + integração HTTP, no entregável | OK |
| T27 | Oracle | integração Oracle Testcontainers | integração Oracle Testcontainers, no entregável | OK |
| T28 | integração | integração de aplicação/eventos/banco | integração de aplicação/eventos/banco, no entregável | OK |
| T29 | adapter | unitário + integração de adapter | unitário + integração de adapter, no entregável | OK |
| T30 | adapter | unitário + integração de adapter | unitário + integração de adapter, no entregável | OK |
| T31 | HTTP | integração HTTP/configuração | integração HTTP/configuração, no entregável | OK |
| T32 | E2E infraestrutura | E2E harness + smoke stack | E2E harness + smoke stack, no entregável | OK |
| T33 | E2E | E2E navegador + componentes afetados | E2E navegador + componentes afetados, no entregável | OK |
| T34 | E2E | E2E navegador + componentes afetados | E2E navegador + componentes afetados, no entregável | OK |
| T35 | E2E | E2E navegador + componentes afetados | E2E navegador + componentes afetados, no entregável | OK |
| T36 | UI e documental | exploração dirigida + E2E de navegação | exploração dirigida + E2E de navegação, no entregável | OK |
| T37 | documental condicional | revisão documental e validador TLC | revisão documental e validador TLC, no entregável | OK |
| T38 | recuperação condicional | unitário + integração Oracle da nova migration | unitário + integração Oracle da nova migration, no entregável | OK |
| T39 | recuperação condicional | unitário + integração HTTP/email/persistência | unitário + integração HTTP/email/persistência, no entregável | OK |
| T40 | recuperação condicional | unitário + integração HTTP/persistência | unitário + integração HTTP/persistência, no entregável | OK |
| T41 | recuperação condicional | Vitest + E2E navegador/email local | Vitest + E2E navegador/email local, no entregável | OK |
| T47 | contrato/schema | HTTP, upgrade H2/Oracle e frontend | HTTP, upgrade H2/Oracle e frontend | OK |
| T48 | dependências frontend | build, Vitest e E2E | build, Vitest e E2E | OK |
| T49 | upload/PDF | unitário e HTTP/storage | unitário e HTTP/storage | OK |
| T50 | recuperação/SMTP | integração HTTP/worker/config e E2E | integração HTTP/worker/config e E2E | OK |
| T51 | autenticação | unitário, HTTP/JWT e E2E | unitário, HTTP/JWT e E2E | OK |
| T52 | demo/filtro | unitário e HTTP/JWT persistido | unitário e HTTP/JWT persistido | OK |
| T53 | perfil/configuração | contexto e E2E | contexto e E2E | OK |
| T54 | healthfixture | integração HTTP/JWT/Failsafe | integração HTTP/JWT/Failsafe | OK |
| T42 | auditoria | auditoria read-only + reprodução isolada | auditoria read-only + reprodução isolada, no entregável | OK |
| T43 | CI e release | integração de pipeline + revisão operacional | integração de pipeline + revisão operacional, no entregável | OK |
| T56 | aplicação/HTTP/browser | integração real + E2E | integração real + E2E | Match |
| T58 | fixture Docker | integração runtime/durabilidade/cleanup | integração runtime/durabilidade/cleanup | OK |
| T44 | verificação | verificação independente + discrimination sensor | verificação independente + discrimination sensor, no entregável | OK |

| T59 | seletores E2E | negativos e jornada real | negativos e jornada real | OK |
| T60 | verificação | gate próprio e sensor | gate próprio e sensor | OK |
| T61 | diagnóstico Compose | integração real de configuração/logs | integração real de configuração/logs | OK |
| T62 | verificação infra | gate próprio e sensor | gate próprio e sensor | OK |
| T63 | adapterGoogle | assinatura/configdefault e integraçãoHTTP | assinatura/configdefault e integraçãoHTTP | OK |
| T64 | configuraçãoCORS | .env/Ansible e HTTPMockMvc | .env/Ansible e HTTPMockMvc | OK |
| T65 | verificaçãoauth | gate próprio e5sensores | gate próprio e5sensores | OK |
| T66 | fixtureconcorrente | estado/JSON e backend/Oracle | estado/JSON e backend/Oracle | OK |
| T67 | verificaçãopersistência | gate próprio e2sensores | gate próprio e2sensores | OK |

| T72 | fontes/build | compilação semrede e fonte real desktop/móvel | compilação semrede e fonte real desktop/móvel | OK |
| T73 | verificaçãofontes | gate próprio e sensores | gate próprio e sensores | Pendente |

## Ferramentas e execução por agentes

Ferramentas propostas por tarefa estão definidas acima e sujeitas à revisão
junto com o plano. TLC governa a execução; Superpowers complementa uma
correção; Context7 confere APIs; Codex Security revisa segurança; GitHub
guarda resultados. Playwright e Testcontainers são ferramentas do projeto.

Este plano excede oito tarefas. O usuário escolheu agentes por fase e depois
autorizou chats em paralelo e coordenação. Os lotes usam ownership separado
e gates integrados antes de concluir; AD-002/003/004 registram a logística. O verificador final é um agente novo,
automático conforme a skill, diferente de quem escreveu o código.

Escopo, recuperação, dependências de teste, commits e push foram aprovados.
Provider de produção e smoke externo conservam condições explícitas; a
publicação da branch não equivale a prova de Google/OCI/câmera real.
