# Vistoria

![Demonstração do protótipo navegável](prototipo/screenshots/onboarding-captura-checklist.png)

**Vistoria** conduz o registro de um imóvel ambiente por ambiente e transforma
fotos em um **Relatório de vistoria por IA**. A IA produz uma conclusão
automatizada por ambiente, explica os motivos e mantém cada achado ligado à
evidência original. O usuário pode acrescentar contexto ou contestar a leitura,
mas sua manifestação não sobrescreve o resultado da IA.

🔗 **[Protótipo navegável](https://ia-vistoria.github.io/vistoria-mvp/prototipo/VistorIA-prototipo-navegavel.html)**

## Status atual do projeto

- ✅ Jornada principal implementada em `_frontend/`/`_backend/` (extraído de `app-poc/`): acesso, imóvel, captura guiada, análise assíncrona, revisão e relatório.
- ✅ Interface responsiva e relatório preparado para impressão ou PDF pelo navegador.
- ✅ Contrato de análise v2, decisão automatizada por ambiente e relatório rastreável validados localmente.
- ✅ Infraestrutura de nuvem provisionada e validada na Oracle (rede, VM, banco de dados, armazenamento de imagens, Generative AI).
- ⏳ Visual do frontend ainda segue o redesenho "Lente Operacional" herdado — precisa ser refeito seguindo `prototipo/` (decisão confirmada, ver `docs/spec/joao/frontend-mvp.md`).
- ⏳ `_backend/` e a infra ainda não estão conectados (app usa PostgreSQL/H2 local e o smoke real da OCI é opt-in; a aplicação ainda não foi implantada na VM — deploy via Ansible pendente).

## Estrutura do repositório

```
.
├── docs/        # Documentação de arquitetura, specs por pessoa e design
├── prototipo/   # Referência histórica do discovery + deck do MVP
├── app-poc/     # Referência histórica: VLM self-hospedado e specs antigas do time
├── _frontend/   # MVP executável: Next.js (precisa ser refeito seguindo prototipo/)
├── _backend/    # MVP executável: Java/Spring Boot, persistência e integração de IA
└── _infra/      # Terraform, Ansible e o ambiente real na OCI
```

`prototipo/` preserva o material de discovery — é a referência visual e de
fluxo que `_frontend/` deve seguir. `app-poc/` preserva o que não faz mais
parte do produto ativo (VLM self-hospedado, specs históricas do time). A fonte
atual do produto é `_frontend/` (Next.js) e `_backend/` (Java/Spring Boot). O
fluxo antigo de engenharia continua isolado apenas para compatibilidade; ele
não é o destino da jornada principal do MVP.

## 1. Descrição da solução

Vistorias de imóveis frequentemente ficam dispersas entre fotos e anotações.
O Vistoria cria um roteiro flexível a partir dos ambientes que realmente
existem no imóvel, usa um modelo multimodal para analisar cada evidência e
deriva resultados padronizados por ambiente e para o imóvel. A manifestação
do usuário é registrada separadamente. O documento é rastreável, mas não é
laudo técnico, diagnóstico estrutural, certificação profissional nem promessa
de validade jurídica automática.

## 2. Tecnologias, linguagens e frameworks utilizados

| Camada | Tecnologia | Onde |
| --- | --- | --- |
| Protótipo de produto | HTML, CSS, JavaScript | `prototipo/` |
| Backend do MVP | Java 21, Spring Boot, Spring Security, JPA, Flyway | `_backend/` |
| Frontend do MVP | Next.js, React, TypeScript | `_frontend/` |
| Análise visual | OCI Generative AI com Gemini via SDK oficial; mock somente em `test`/`demo` | `_backend/` |
| Persistência | PostgreSQL como alvo e H2 para desenvolvimento local | `_backend/` |
| Infraestrutura real | Terraform (`oracle/oci`), Ansible | `_infra/` |
| Nuvem | OCI: Object Storage, Autonomous Database, Generative AI | `_infra/` |

## 3. Arquitetura geral do sistema

### Infraestrutura provisionada na OCI

```mermaid
flowchart TD
    User["Usuário (navegador)"] --> VMBox

    subgraph VMBox["VM Ampere A1 (no ar) — deploy do app ainda pendente"]
        Nginx["Nginx"]
        Frontend["Frontend<br/>Next.js/React"]
        Backend["Backend<br/>Java/Spring Boot"]
        Nginx --> Frontend
        Nginx --> Backend
    end

    Backend --> ObjStorage["Object Storage"]
    Backend --> GenAI["Generative AI<br/>(multimodal)"]
    Backend --> ADB["Autonomous DB"]
```

### Rede e identidade (OCI)

```mermaid
flowchart TD
    A["Internet"] --> B["Internet Gateway"]
    B --> C["Tabela de rotas"]
    C --> D["Subnet pública"]
    D --> E["NSG — libera só 80, 443 e 22"]
    E --> F["VM"]
```

```mermaid
flowchart TD
    Dev["Dev (API key)"] --> GroupDevs["Grupo: vistoria-mvp-devs"]
    VM["VM (instance principal)"] --> DG["Dynamic group: vistoria-mvp-vm-dg"]
    GroupDevs --> Compartment["Compartment: vistoria-mvp-dev<br/>bucket, Autonomous DB, Generative AI"]
    DG --> Compartment
```

Detalhes: [`_infra/README.md`](_infra/README.md) · [`app-poc/docs/architecture.md`](app-poc/docs/architecture.md) (histórico, pré-extração).

## 4. APIs, modelos de IA e bases de dados utilizadas

| Camada | No MVP (`_backend/`) | Ambiente OCI (`_infra/`) |
| --- | --- | --- |
| Modelo de IA | **OCI Generative AI** com `google.gemini-2.5-flash` configurável | Mesmo serviço, com `config_file` no desenvolvimento e `instance_principal` no workload OCI |
| Banco de dados | PostgreSQL / H2 | **Oracle Autonomous Database** (Always Free, 26ai) |
| Armazenamento | Sistema de arquivos local | **OCI Object Storage** |

Detalhes da validação do modelo de IA e scripts de teste isolado:
[`docs/architecture/ambiente-dev.md`](docs/architecture/ambiente-dev.md).

## 5. Instruções para instalação ou execução

> As instruções abaixo executam o MVP local com análise simulada. O protótipo
> histórico continua disponível no
> [link navegável](https://ia-vistoria.github.io/vistoria-mvp/prototipo/VistorIA-prototipo-navegavel.html).

**Sem Docker — demonstração local sem chamada externa** (H2 e fixture mock v2):

```powershell
cd _backend
$env:JWT_SECRET = "defina-um-segredo-local-com-pelo-menos-32-bytes"
$env:SPRING_PROFILES_ACTIVE = "demo"
$env:APP_IA_PROVIDER = "mock"
.\mvnw.cmd spring-boot:run    # backend em :8080

cd _frontend
npm ci && npm run dev         # frontend em :3000
```

**Com Docker e OCI Generative AI** (`config_file` local):

```powershell
copy .env.example .env
docker compose -f docker-compose.yml -f docker-compose.oci-config.yml up --build -d
```

Preencha `OCI_COMPARTMENT_ID` e `OCI_CONFIG_DIR` no `.env`. O arquivo
`~/.oci/config` e a chave privada permanecem fora do repositório e são montados
somente para leitura. Na OCI, use `OCI_AUTH_MODE=instance_principal` e execute o
compose base sem o override de credenciais.

Jornada de teste: criar conta → definir os ambientes → enviar uma visão geral
por ambiente → submeter à IA → consultar o resultado e, se necessário,
registrar uma manifestação → imprimir ou compartilhar o relatório. O smoke
real da OCI é opt-in porque usa credenciais e pode consumir créditos:
[`app-poc/docs/oci-genai-smoke.md`](app-poc/docs/oci-genai-smoke.md) (histórico, pré-extração).

**Infraestrutura na OCI:**

```bash
cd _infra/terraform/environments/dev
cp terraform.tfvars.example terraform.tfvars
terraform init && terraform plan && terraform apply
```

Passo a passo completo: [`docs/architecture/ambiente-dev.md`](docs/architecture/ambiente-dev.md).

## 6. Integrantes da equipe e suas respectivas contribuições

| RM | Nome | Contribuição |
| --- | --- | --- |
| rm376917 | Cleivin de Moura Lauermann | Ambiente de IA da prova de conceito técnica e treinamento |
| rm371636 | Vinícius de Oliveira Gonçalves | Frontend e backend da prova de conceito técnica |
| rm376236 | João Batista Santana de Moraes | Infraestrutura, idealização e discovery do produto |

## 7. Limitações conhecidas e próximos passos

- `_infra/` e `_backend/` ainda não estão conectados — aplicação ainda não implantada na VM (Docker/Ansible pendente).
- O adaptador OCI está implementado; falta trocar a persistência de PostgreSQL/H2 para a Autonomous Database real.
- Modelo de IA sem fine-tuning ou dataset próprio de defeitos de vistoria.
- O visual de `_frontend/` ainda é o redesenho "Lente Operacional" herdado dos devs — precisa ser refeito seguindo `prototipo/` (ver `docs/spec/joao/frontend-mvp.md`).
- A área de engenharia é um fluxo legado e não integra a jornada principal do MVP.
- O relatório organiza evidências assistidas por IA e não substitui avaliação profissional quando ela for necessária.

**Próximos passos:** implantar o MVP na VM via Ansible, migrar a persistência
de PostgreSQL/H2 para a Autonomous Database, e validar o smoke real da
integração de IA no ambiente OCI provisionado.
