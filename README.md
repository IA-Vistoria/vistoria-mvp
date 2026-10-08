# Vistoria

![Demonstração do protótipo navegável](prototipo/screenshots/onboarding-captura-checklist.png)

**Vistoria** conduz o registro de um imóvel ambiente por ambiente e transforma
fotos em um **Relatório de vistoria por IA**. A IA produz uma conclusão
automatizada por ambiente, explica os motivos e mantém cada achado ligado à
evidência original. O usuário pode acrescentar contexto ou contestar a leitura,
mas sua manifestação não sobrescreve o resultado da IA.

🔗 **[Protótipo navegável](https://ia-vistoria.github.io/vistoria-mvp/prototipo/VistorIA-prototipo-navegavel.html)**

## Status atual do projeto

- ✅ Infraestrutura de nuvem provisionada e validada na Oracle (rede, VM, banco de dados, armazenamento de imagens, Generative AI).
- ✅ **App implantado e no ar**: https://vistoria-app.com — deploy mantido por GitHub Actions no runner da VM (ver `docs/architecture/deploy-na-vm.md`). Ansible permanece como alternativa provisionada.
- ✅ **Fluxo completo do frontend**, seguindo o visual e o fluxo do `prototipo/` (não mais o redesenho "Lente Operacional" herdado): login/cadastro reais, onboarding, cadastro do imóvel, plano, captura guiada, ambientes, checklist e verificação guiada (com achados reais da IA, não mock), relatório final.
- ✅ **Integração real com OCI Generative AI validada ponta a ponta** (2026-10-04) — não só "existe", uma vistoria de teste foi submetida de verdade contra a API real e voltou com análise completa. Achou e corrigiu, nesse processo, um bug crítico que fazia toda análise real falhar desde sempre (nunca tinha sido testado de ponta a ponta antes) — ver `docs/spec/joao/backend-mvp.md`.
- ✅ **Status de revisão corrigido** (2026-10-05): a vistoria agora fica em "aguardando revisão" assim que a IA termina, e só vira "relatório disponível" (emitido) depois que o cliente formaliza o relatório — antes os dois eram o mesmo status, fazendo a home mostrar relatórios como "emitidos" antes da hora.
- ✅ **Relatório em PDF gerado de verdade pelo servidor** (2026-10-05/06) — layout por ambiente com gravidade, descrição, recomendação e a foto de cada apontamento embutida, não mais só "imprimir pelo navegador". A foto do achado mostra um recorte quadrado sempre centralizado na área apontada pela IA, com a marcação ("área apontada") queimada direto nos pixels — não um overlay CSS, que se mostrou quebrado num teste real. Card em duas colunas (foto à esquerda, texto à direita) pra não ficar mais alto que uma página. Ver `docs/architecture/pdf-marcacao-visual.md`.
- ✅ **Análise de cada foto assim que é enviada**, não só no envio final da vistoria (2026-10-05/06) — aproveita o tempo que a pessoa gasta fotografando os outros ambientes; status visível por imagem (analisando/concluída/falhou) nas telas de ambientes e de geração do checklist. Ver `docs/architecture/analise-incremental-por-ambiente.md`.
- ✅ **Modo demo pro pitch** (2026-10-05) — conta `demo@vistoria.app` com o mesmo acesso (e a mesma experiência, incluindo onboarding) de um usuário novo, já com uma vistoria de exemplo; liga/desliga por deploy (`app_demo_mode`). Ver `docs/architecture/modo-demo.md`.
- ✅ Oracle Autonomous Database ativo em produção, conforme evidência de conexão/Flyway registrada em `.specs/features/conformidade-aplicacao/inventario.md`; H2 é usado localmente e Oracle Free nos testes de dialeto.
- ✅ Domínio HTTPS via Cloudflare. A suíte de conformidade foi integrada pela PR #11. A revisão seguinte corrigiu o formato dos certificados Google e incluiu WWW no CORS; essas correções têm regressões automatizadas, mas login Google real ainda precisa ser validado após o deploy. Recuperação de senha tem limites por email/IP e precisa de SMTP configurado em produção.

## Estrutura do repositório

```
.
├── docs/
│   ├── architecture/   # Documentação do que está implementado e validado no ambiente real
│   └── spec/<pessoa>/  # Specs em andamento/propostas — somem ou migram pra architecture/ quando prontas
├── prototipo/   # Referência histórica do discovery + deck do MVP
├── app-poc/     # Referência histórica: VLM self-hospedado e specs antigas do time
├── _frontend/   # MVP executável: Next.js e React, seguindo o fluxo do protótipo
├── _backend/    # MVP executável: Java/Spring Boot, persistência e integração de IA
└── _infra/      # Terraform, Ansible e o ambiente real na OCI
```

`prototipo/` preserva o material de discovery — é a referência visual e de
fluxo que `_frontend/` deve seguir. `app-poc/` preserva o que não faz mais
parte do produto ativo (VLM self-hospedado, specs históricas do time). A fonte
atual do produto é `_frontend/` (Next.js) e `_backend/` (Java/Spring Boot). O
legado de engenharia foi removido do produto ativo. A migration V14 arquiva
os dados históricos e adapta os estados antigos antes de retirar as colunas.
`.specs/` é a fonte de verdade do escopo e da validação atual.

**Documentação**: antes de mexer em qualquer parte do sistema, vale olhar
[`docs/architecture/`](docs/architecture/) — é onde fica o que já está
implementado e validado de verdade no ambiente real (infra, deploy, modo
demo, análise incremental por imagem, marcação visual no PDF, etc.), em vez
de supor pelo código. `docs/spec/<pessoa>/` guarda specs ainda em
andamento ou propostas; a convenção de quando uma migra pra outra está em
[`docs/architecture/arquitetura-da-documentacao.md`](docs/architecture/arquitetura-da-documentacao.md).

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
| Geração de relatório em PDF | openhtmltopdf (renderiza HTML/CSS para PDF) | `_backend/` |
| Persistência | Oracle Autonomous DB em produção; H2 local; Oracle Free para testes | `_backend/` |
| Infraestrutura real | Terraform (`oracle/oci`), Ansible | `_infra/` |
| Nuvem | OCI: Object Storage, Autonomous Database, Generative AI | `_infra/` |

## 3. Arquitetura geral do sistema

### Infraestrutura provisionada na OCI

```mermaid
flowchart TD
    User["Usuário (navegador)"] --> VMBox

    subgraph VMBox["VM Ampere A1 — app no ar em https://vistoria-app.com"]
        Nginx["Nginx"]
        Frontend["Frontend<br/>Next.js/React"]
        Backend["Backend<br/>Java/Spring Boot"]
        Nginx --> Frontend
        Nginx --> Backend
    end

    Backend --> LocalFiles["Volume persistente de fotos"]
    LocalFiles -. "migração futura" .-> ObjStorage["Object Storage provisionado"]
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
| Banco de dados | Oracle JDBC / H2 local | **Oracle Autonomous Database** (Always Free, 26ai) |
| Armazenamento | Sistema de arquivos local em volume persistente | Bucket OCI provisionado, adapter ainda pendente |

Detalhes da validação do modelo de IA e scripts de teste isolado:
[`docs/architecture/ambiente-dev.md`](docs/architecture/ambiente-dev.md).

## 5. Instruções para instalação ou execução

> As instruções abaixo executam o MVP local com análise simulada. O protótipo
> histórico continua disponível no
> [link navegável](https://ia-vistoria.github.io/vistoria-mvp/prototipo/VistorIA-prototipo-navegavel.html).

**Sem Docker — demonstração local sem chamada externa** (H2 e fixture mock v2):

```bash
cd _backend
export JWT_SECRET="defina-um-segredo-local-com-pelo-menos-32-bytes"
export SPRING_PROFILES_ACTIVE="demo"
export APP_IA_PROVIDER="mock"
./mvnw spring-boot:run        # backend em :8080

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
registrar uma manifestação → baixar o relatório em PDF. O smoke
real da OCI é opt-in porque usa credenciais e pode consumir créditos:
[`app-poc/docs/oci-genai-smoke.md`](app-poc/docs/oci-genai-smoke.md) (histórico, pré-extração).

**Infraestrutura na OCI:**

```bash
cd _infra/terraform/environments/dev
cp terraform.tfvars.example terraform.tfvars
terraform init && terraform plan && terraform apply
```

Passo a passo completo: [`docs/architecture/ambiente-dev.md`](docs/architecture/ambiente-dev.md).

**Deploy do app na VM (Ansible):**

```bash
cd _infra/ansible
ansible-playbook -i inventory/dev.ini playbooks/site.yml
```

Passo a passo, decisões tomadas e troubleshooting:
[`docs/architecture/deploy-na-vm.md`](docs/architecture/deploy-na-vm.md). App
no ar: **https://vistoria-app.com**.

## 6. Integrantes da equipe e suas respectivas contribuições

| RM | Nome | Contribuição |
| --- | --- | --- |
| rm376917 | Cleivin de Moura Lauermann | Ambiente de IA da prova de conceito técnica e treinamento |
| rm371636 | Vinícius de Oliveira Gonçalves | Frontend e backend da prova de conceito técnica |
| rm376236 | João Batista Santana de Moraes | Infraestrutura, idealização e discovery do produto |

## 7. Limitações conhecidas e próximos passos

- `OciObjectStorageService` ainda não existe. Fotos usam volume persistente local; o bucket provisionado não é prova de integração da aplicação. Backup/recuperação da VM continuam necessários.
- Login Google, wallet, inferência OCI e câmera em celular exigem smoke real separado. O CI usa dublês somente nas bordas externas. SMTP de produção precisa de configuração; login/cadastro ainda não possuem um limite geral de tentativas.
- "Gerar checklist com o que já tenho" (submissão parcial) não é mais definitivo: o checklist mostra "Fotografar ambientes pendentes", que reabre a vistoria (preserva as fotos já enviadas, descarta a análise/manifestações antigas) — validado localmente, ainda não num celular real.
- Modelo de IA sem fine-tuning ou dataset próprio de defeitos de vistoria.
- Perfil, lembretes e ajuda são informativos; o app formaliza o relatório localmente e não envia email à construtora.
- O relatório organiza evidências assistidas por IA e não substitui avaliação profissional quando ela for necessária.

**Próximos passos:** continuar testando no celular os caminhos ainda não
exercitados (contestar/dar contexto adicional na verificação guiada, uma
vistoria com 3+ ambientes fotografados com fotos reais) e, depois do
pitch, migrar as fotos pro Object Storage e desligar o modo demo quando a
operação estiver validada (`APP_DEMO_MODE=false`).
