# Backend — Vistoria MVP

![Java](https://img.shields.io/badge/Java-21-orange?style=for-the-badge&logo=openjdk)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.2-brightgreen?style=for-the-badge&logo=springboot)
![Oracle](https://img.shields.io/badge/Oracle-Autonomous_DB-F80000?style=for-the-badge&logo=oracle&logoColor=white)
![Flyway](https://img.shields.io/badge/Flyway-10-CC0200?style=for-the-badge&logo=flyway&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![License](https://img.shields.io/badge/licen%C3%A7a-MIT-blue?style=for-the-badge)

## O que o projeto faz

API REST do Vistoria, o app que guia o comprador na vistoria do imóvel. O backend
guarda o roteiro de ambientes e as fotos, envia cada foto para análise por IA
assim que ela chega, entrega o catálogo da verificação guiada, registra a
resposta do cliente a cada apontamento e gera o relatório em PDF no servidor.

A jornada é: cliente → captura → análise → verificação → relatório formalizado.

## Funcionalidades

- ✅ Cadastro e login por e-mail e senha, com JWT
- ✅ Login com Google (validação do ID token no servidor)
- ✅ Recuperação de senha por e-mail: token com hash e uso único, revogação de sessões e limite por e-mail e IP
- ✅ Perfil: edição do nome, troca de senha e exclusão da conta
- ✅ Vistoria com endereço, tipo de imóvel, roteiro de 1 a 30 ambientes e data agendada opcional
- ✅ Envio de fotos por ambiente e por elemento; a orientação EXIF é respeitada na análise e no PDF
- ✅ Análise de cada foto assim que é enviada, com status por imagem e nova tentativa
- ✅ Elementos dispensados por ambiente (o que não existe no imóvel não vira pendência)
- ✅ Catálogo da verificação guiada (playbook por elemento e tipo de defeito), com cache por ETag
- ✅ Resposta do cliente por apontamento ou em lote: confirmar, contestar ou acrescentar contexto
- ✅ Complemento fotográfico: segunda foto vinculada a um ponto, comparada pela IA (desligado por padrão)
- ✅ Reabertura da vistoria para fotografar ambientes pendentes, preservando as fotos
- ✅ Formalização do relatório e PDF com resumo, fotos recortadas na área apontada e resposta do cliente
- ✅ Modo demo com conta e vistoria de exemplo, ligado por variável de ambiente

## Tecnologias

| Tecnologia | Versão | Descrição |
| --- | --- | --- |
| Java | 21 | Linguagem e runtime |
| Spring Boot | 3.2.3 | Web, Security, Data JPA, Validation e Mail |
| Flyway | 10.8.1 | Migrations com pastas por fornecedor (Oracle e H2) |
| Oracle JDBC (ojdbc11) | gerenciado pelo Spring Boot | Autonomous Database em produção, com wallet |
| H2 | gerenciado pelo Spring Boot | Banco local em modo Oracle |
| JJWT | 0.12.6 | Emissão e validação dos tokens JWT |
| Google API Client | 2.7.0 | Validação do ID token do login Google |
| OCI Java SDK | 3.92.1 | Cliente da OCI Generative AI |
| openhtmltopdf | 1.1.87 | Renderização do relatório HTML/CSS em PDF |
| metadata-extractor | 2.19.0 | Leitura do EXIF para orientar as fotos |
| Testcontainers | 1.21.4 | Oracle Free nos testes de dialeto |
| GreenMail | 2.1.3 | Servidor SMTP de teste para a recuperação de senha |

O cliente do Gemini (Google AI Studio) usa o `RestClient` do Spring, sem SDK
adicional.

## Arquitetura

O código é organizado por domínio (`usuario`, `vistoria`) e, dentro de cada um,
por camada. Os provedores de IA ficam em `integration/` e implementam o mesmo
contrato da camada de aplicação; o provedor ativo é escolhido por
`APP_IA_PROVIDER` com `@ConditionalOnProperty`.

```
src/main/java/br/com/vistoriapredial/
├── config/                 # /api/config, async, relógio e transações
│   ├── security/           # Filtro JWT, CORS, respostas 401/403 e IP do cliente
│   └── demo/               # Carga da conta e da vistoria de demonstração
├── shared/web/error/       # Handler global com Problem Details (RFC 9457)
├── storage/                # Armazenamento das fotos em volume local e leitura da orientação EXIF
├── usuario/
│   ├── web/                # Controllers de autenticação, recuperação de senha e perfil
│   ├── application/        # Cadastro, login, Google, recuperação e regras de conta
│   ├── domain/             # Usuario, perfil, provedor de login e token de recuperação
│   └── persistence/        # Repositórios Spring Data JPA
├── vistoria/
│   ├── web/                # Controllers e DTOs de vistoria, complemento, capacidades e playbook
│   ├── application/        # Casos de uso da vistoria
│   │   ├── analysis/       # Análise incremental por imagem e consolidação dos achados
│   │   ├── ia/             # Contratos neutros de análise e comparação com a IA
│   │   ├── playbook/       # Catálogo da verificação guiada (resources/playbook)
│   │   ├── review/         # Respostas do cliente aos apontamentos
│   │   ├── report/         # Geração do PDF e rastreabilidade
│   │   └── command/        # Comandos de entrada dos casos de uso
│   ├── domain/             # Vistoria, ambientes, imagens, elementos e tipos de defeito
│   └── persistence/        # Repositórios Spring Data JPA
└── integration/
    ├── gemini/             # Provider gemini (Google AI Studio) e prompt gemini-visual-v3
    ├── oci/genai/          # Provider oci (OCI Generative AI) e health check
    ├── google/             # Verificador do ID token do Google
    └── vlm/                # Provider vlm legado (opt-in)

src/main/resources/
├── db/migration/           # Migrations comuns aos dois bancos
├── db/migration-oracle/    # Migrations específicas do Oracle
├── db/migration-h2/        # Migrations específicas do H2
├── playbook/               # verificacao-v1.json
└── demo/                   # Imagem de exemplo do modo demo
```

## Como rodar

Porta padrão: `8080`. Não há Swagger; os endpoints estão listados abaixo.

**Sem Docker (H2 e IA simulada):**

```bash
export JWT_SECRET="defina-um-segredo-local-com-pelo-menos-32-bytes"
export SPRING_PROFILES_ACTIVE="demo"
export APP_IA_PROVIDER="mock"
./mvnw spring-boot:run
```

**Com Docker** (na raiz do repositório, com Nginx e frontend):

```bash
cp .env.example .env    # preencha JWT_SECRET e o provedor de IA
docker compose up --build -d
```

Provedores de IA (`APP_IA_PROVIDER`):

| Valor | Uso |
| --- | --- |
| `gemini` | Produção: Google AI Studio, `GEMINI_API_KEY` e `GEMINI_MODEL_ID` (padrão `gemini-3.8-flash`) |
| `oci` | Padrão do código: OCI Generative AI, `config_file` local ou `instance_principal` na VM |
| `mock` | Somente nos perfis `test` e `demo` |
| `vlm` | Legado e opt-in, com o serviço de inferência de `app-poc/inference/` |

O complemento fotográfico só fica disponível com
`APP_CAPTURA_COMPLEMENTO_ENABLED=true`. Todas as variáveis, com valores padrão,
estão em [`../.env.example`](../.env.example) e em
`src/main/resources/application.properties`.

## Endpoints

Todos ficam sob `/api`. Exceto autenticação, recuperação de senha, `/config` e
o catálogo, as rotas exigem `Authorization: Bearer <token>`. As rotas de vistoria
exigem o perfil de cliente e só acessam as vistorias do próprio usuário.

**Conta**

| Método | Endpoint | Descrição |
| --- | --- | --- |
| POST | `/api/auth/register` | Cria a conta e devolve o token (201) |
| POST | `/api/auth/login` | Login por e-mail e senha |
| POST | `/api/auth/google` | Login com o ID token do Google |
| POST | `/api/auth/demo-login` | Entra na conta de demonstração (só com o modo demo ligado) |
| POST | `/api/auth/password-recovery-requests` | Pede o e-mail de recuperação de senha |
| POST | `/api/auth/password-resets` | Define a nova senha com o token recebido |
| GET | `/api/usuarios/me` | Dados do perfil |
| PUT | `/api/usuarios/me` | Altera o nome |
| PUT | `/api/usuarios/me/senha` | Troca a senha |
| DELETE | `/api/usuarios/me` | Exclui a conta e as vistorias |

**Vistoria**

| Método | Endpoint | Descrição |
| --- | --- | --- |
| POST | `/api/vistorias` | Cria a vistoria com endereço, tipo e ambientes (201) |
| GET | `/api/vistorias/minhas` | Lista paginada, com filtros por status, ativas e grupo |
| GET | `/api/vistorias/{id}` | Detalhe com ambientes, imagens, análise e respostas |
| PUT | `/api/vistorias/{id}/roteiro` | Atualiza ou reordena os ambientes |
| PUT | `/api/vistorias/{id}/dados` | Altera endereço e data agendada |
| DELETE | `/api/vistorias/{id}` | Exclui a vistoria |
| POST | `/api/vistorias/{id}/imagens` | Envia uma foto (`multipart`: `file`, `ambienteId`, `categoria`, `elementoAlvo`) |
| GET | `/api/vistorias/{id}/imagens/{imagemId}/conteudo` | Bytes da foto |
| DELETE | `/api/vistorias/{id}/imagens/{imagemId}` | Remove a foto |
| POST | `/api/vistorias/{id}/imagens/{imagemId}/reanalise` | Analisa a foto de novo |
| GET | `/api/vistorias/{id}/imagens/{imagemId}/analise` | Análise de uma foto |
| GET | `/api/vistorias/{id}/ambientes/{ambienteId}/analises` | Análises de um ambiente |
| PUT | `/api/vistorias/{id}/ambientes/{ambienteId}/elementos-dispensados` | Marca elementos que não existem no ambiente |
| POST | `/api/vistorias/{id}/submeter` | Consolida a análise e gera o checklist (202; `permitirParcial` opcional) |
| PUT | `/api/vistorias/{id}/revisao` | Registra a resposta do cliente a um apontamento |
| PUT | `/api/vistorias/{id}/revisao/lote` | Registra várias respostas de uma vez |
| POST | `/api/vistorias/{id}/reabrir` | Reabre para fotografar ambientes pendentes |
| POST | `/api/vistorias/{id}/relatorio` | Formaliza o relatório |
| GET | `/api/vistorias/{id}/relatorio/pdf` | Baixa o PDF |
| GET | `/api/vistorias/{id}/capacidades` | Informa se o complemento fotográfico está ligado |

**Complemento fotográfico** (com `APP_CAPTURA_COMPLEMENTO_ENABLED=true`)

| Método | Endpoint | Descrição |
| --- | --- | --- |
| POST | `/api/vistorias/{id}/complementos` | Envia a segunda foto de um ponto (`multipart`) |
| GET | `/api/vistorias/{id}/complementos` | Lista os complementos |
| GET | `/api/vistorias/{id}/complementos/{complementoId}` | Detalhe e resultado da comparação |
| POST | `/api/vistorias/{id}/complementos/{complementoId}/reanalise` | Compara de novo |
| PUT | `/api/vistorias/{id}/complementos/{complementoId}/dispensa` | Dispensa o complemento |

**Apoio**

| Método | Endpoint | Descrição |
| --- | --- | --- |
| GET | `/api/config` | Configuração pública do frontend (login Google, modo demo, suporte) |
| GET | `/api/catalogo/verificacao` | Playbook da verificação guiada, com ETag |
| GET | `/api/health/ia` | Saúde da OCI Generative AI (só com `APP_IA_PROVIDER=oci`) |

### Exemplos

Cadastro:

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"nome": "Paula", "email": "paula@example.com", "senha": "senha-forte-123"}'
```

```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tipo": "Bearer",
  "usuarioId": 1,
  "nome": "Paula",
  "perfil": "CLIENTE",
  "criadoAgora": true
}
```

Criar uma vistoria:

```bash
curl -X POST http://localhost:8080/api/vistorias \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
        "endereco": "Rua das Acácias, 120, ap 42",
        "tipoImovel": "APARTAMENTO",
        "ambientes": [
          {"tipo": "SALA", "nome": "Sala"},
          {"tipo": "COZINHA", "nome": "Cozinha"}
        ],
        "dataVistoria": "2026-10-20T14:00:00-03:00"
      }'
```

Resposta (resumida):

```json
{
  "id": 7,
  "version": 0,
  "status": "EM_RASCUNHO",
  "endereco": "Rua das Acácias, 120, ap 42",
  "tipoImovel": "APARTAMENTO",
  "ambientes": [
    {"id": 21, "tipo": "SALA", "nome": "Sala", "ordem": 0, "elementosSugeridos": ["PAREDES", "TETO_FORRO", "PISO_RODAPE", "..."], "elementosDispensados": []}
  ],
  "dataVistoria": "2026-10-20T17:00:00Z"
}
```

Enviar uma foto e responder a um apontamento:

```bash
curl -X POST http://localhost:8080/api/vistorias/7/imagens \
  -H "Authorization: Bearer $TOKEN" \
  -F "ambienteId=21" -F "elementoAlvo=PAREDES" -F "file=@sala.jpg"

curl -X PUT http://localhost:8080/api/vistorias/7/revisao \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"imagemId": 31, "indiceAchado": 0, "decisao": "CONTESTO", "contexto": "A mancha é de tinta, não de umidade."}'
```

Os status da vistoria seguem `EM_RASCUNHO → AGUARDANDO_IA → REVISAO_PENDENTE →
RELATORIO_DISPONIVEL`, com `FALHA_IA` quando a análise não termina. Erros
seguem o formato Problem Details (`application/problem+json`).

## Testes

```bash
env -u JWT_SECRET ./mvnw test        # unitários e integração (H2, GreenMail, IA simulada)
./mvnw -Poracle-it verify            # migrations e mapeamentos em Oracle Free (Docker)
bash ../scripts/check-quality.sh     # gate completo do monorepo
```

Os testes nunca chamam a OCI ou o Gemini reais: os provedores usam dublês e
fixtures determinísticas. O CI roda o mesmo gate em cada pull request e em cada
push na `main`.

## Deploy

O workflow de deploy roda num runner do GitHub Actions instalado na VM de
produção, depois que o workflow de qualidade passa na `main`. Passo a passo e
troubleshooting: [`../docs/architecture/deploy-na-vm.md`](../docs/architecture/deploy-na-vm.md).

## Desafios enfrentados

- **Integração real com a IA testada de verdade:** a primeira vistoria enviada à OCI Generative AI real, em 04/10/2026, revelou que toda análise real falhava desde o início. O erro não aparecia nos testes com dublê; desde então, o teste contra a API real é um passo separado e opt-in, fora do CI.
- **Análise enquanto o cliente fotografa:** cada foto dispara um evento (`ImagemEnviadaEvent`) processado de forma assíncrona. A análise acontece enquanto a pessoa fotografa os outros ambientes, e o envio final aproveita o que já foi analisado.
- **Marcação da área no PDF:** um overlay CSS sobre a foto se mostrou quebrado no openhtmltopdf. A solução foi recortar a foto num quadrado centralizado na área apontada e desenhar a marcação direto nos pixels antes de montar o PDF.
- **Dois bancos com o mesmo schema:** produção usa Oracle e o desenvolvimento usa H2. O SQL específico fica em `db/migration-oracle` e `db/migration-h2`, e o Oracle Free com Testcontainers valida as migrations no dialeto real. Migration aplicada nunca é reescrita; correção vira uma versão nova.
- **Remover um papel do sistema sem perder dados:** o fluxo de engenheiro saiu do produto. A migration V14 arquiva perfil, vínculos e pareceres em tabelas históricas e converte os estados antigos antes de retirar as colunas.
- **Prompt com vocabulário fechado:** o prompt `gemini-visual-v3` lista os códigos de `ElementoInspecao` e `TipoDefeito` gerados dos próprios enums. Assim a IA devolve códigos que o playbook reconhece, sem depender de inferência por palavras.
- **Texto em português correto nos dois lados:** cada elemento carrega a forma com preposição ("nas paredes", "no piso e no rodapé"), e o frontend usa a mesma tabela. Testes nos dois lados impedem frases com "em" solto antes do elemento.

## Antes de alterar

Leia o [`AGENTS.md`](AGENTS.md) desta pasta e o da raiz. O escopo e as decisões
vigentes ficam em [`../.specs/`](../.specs/).

Sobre o histórico do schema: para recuperar dados arquivados pela V14, use
backup e uma migration corretiva. Não faça rollback manual de schema sem avaliar
a versão da aplicação.
