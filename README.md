# Vistoria

> 🥈 **2º lugar no TechForce Change da FIAP (2026).**
>
> [Acessar o VistorIA](https://vistoria-app.com) · [Executar em modo demo](#5-instruções-para-instalação-ou-execução)
>
> A primeira abertura pode demorar enquanto os serviços do Render saem do modo de espera.
> A demo local funciona sem contas externas.

![Início, captura guiada, verificação guiada e relatório do app](docs/screenshots/app-jornada.png)

<sub>Início, captura guiada, verificação guiada e relatório, com dados de demonstração.</sub>

**Vistoria** é um app web para o comprador vistoriar o imóvel na entrega das
chaves. Ele conduz o registro ambiente por ambiente numa conversa, analisa cada
foto com IA, ajuda a conferir cada apontamento no local e gera um **Relatório de
vistoria por IA** em PDF, com as fotos marcadas na área apontada.

A resposta do cliente fica registrada ao lado da leitura da IA e não a
sobrescreve. O relatório organiza evidências; não é laudo técnico, diagnóstico
estrutural nem certificação profissional.

- 🧭 **Protótipo de discovery (v0):** [versão navegável](https://ia-vistoria.github.io/vistoria-mvp/prototipo/v0/VistorIA-prototipo-navegavel.html)
- 🎨 **Referência visual e de fluxo do app (v1):** [`prototipo/v1/`](prototipo/v1/)

## O que o app faz hoje

| Etapa | O que acontece |
| --- | --- |
| Conta | Cadastro e login por e-mail ou Google, recuperação de senha por e-mail, edição do nome, troca de senha e exclusão da conta. |
| Imóvel | Endereço, tipo, ambientes e data da vistoria (opcional), com convite de calendário (`.ics`). |
| Captura guiada | Conversa por ambiente: o app pede a visão geral e os detalhes de cada elemento (paredes, piso e rodapé, janela, tomadas e interruptores etc.), mostra a cobertura do ambiente e permite dispensar o que não existe no imóvel. |
| Análise por IA | Cada foto é analisada assim que é enviada, com status por imagem, nova tentativa em caso de falha e área marcada na foto. |
| Checklist | Apontamentos agrupados por ambiente e classificados em **Atenção**, **Checar** e **Leve**. |
| Verificação guiada | Para cada apontamento, uma pergunta e um "como conferir" vindos de um playbook por elemento e tipo de defeito. O cliente confirma, contesta ou acrescenta contexto. Com o complemento fotográfico ligado, pode enviar uma segunda foto do mesmo ponto. |
| Relatório | Painel com o total de apontamentos, frase-resumo, barra por gravidade e blocos por ambiente. Depois da formalização, o servidor gera o PDF com as fotos recortadas na área apontada e a resposta do cliente. |
| Apoio | Lista de relatórios, central de ajuda em 4 passos, política de privacidade e modo demo para apresentações. |

## Versão publicada e código-fonte

Em novembro de 2026, o VistorIA migrou da Oracle Cloud para o Render e o Supabase.
O domínio continua sob gestão da Cloudflare.

| Componente | Hospedagem |
| --- | --- |
| Interface em Next.js e API em Spring Boot | Render |
| Banco PostgreSQL | Supabase |
| Fotos e relatórios em PDF | Supabase Storage |

A [branch da migração](https://github.com/IA-Vistoria/vistoria-mvp/tree/codex/captura-guiada-fluida)
contém a configuração do [Render](https://github.com/IA-Vistoria/vistoria-mvp/blob/0cf1e8429353c9435321f25534307baf466fdebc/render.yaml)
e as adaptações para o Supabase. A `main` mantém a versão da entrega acadêmica,
com alterações de interface e captura que podem diferir do site.
As instruções de execução e os diagramas da OCI abaixo documentam essa entrega.

## Entrega acadêmica

- ⏹️ **Infraestrutura original na OCI:** durante o projeto, o app rodou numa VM Ampere A1 com Nginx, frontend e backend em Docker; Oracle Autonomous Database; HTTPS via Cloudflare. O deploy era feito pelo GitHub Actions num runner instalado na própria VM, depois dos gates de qualidade na `main` ([`deploy-na-vm.md`](docs/architecture/deploy-na-vm.md)). A infraestrutura continua descrita em Terraform e pode ser recriada numa conta própria.
- ✅ **IA usada na entrega:** Gemini `gemini-3.8-flash` pelo Google AI Studio, com o prompt `gemini-visual-v4` (listas fechadas de elementos e defeitos, temperatura 0,1). A OCI Generative AI continua suportada e foi validada ponta a ponta contra a API real em 04/10/2026.
- ✅ **Interface:** visual "Painel do imóvel" (decisão AD-020, a partir de uma pesquisa com 37 apps) e revisão final de textos, gravidade, chat e PDF (AD-021), ambas em 15/10/2026.
- ✅ **Qualidade:** cada push na `main` passa por backend, lint, tipos, testes unitários, build, testes de infraestrutura, migrations em Oracle Free e jornada no navegador (desktop e celular). A última validação completa está em [`.specs/features/interface-premium-2026-10-15/validation.md`](.specs/features/interface-premium-2026-10-15/validation.md).
- 🚧 **Complemento fotográfico:** implementado e testado, mas desligado por padrão (`APP_CAPTURA_COMPLEMENTO_ENABLED=false`) até a homologação com a IA real.

## Estrutura do repositório

```
.
├── _backend/       # API Java 21/Spring Boot: contas, vistorias, IA, playbook e PDF
├── _frontend/      # App Next.js 16/React 19, pensado para o celular
├── _infra/         # Terraform e Ansible da OCI, com testes de infraestrutura
├── .specs/         # Fonte de verdade: specs, decisões (STATE.md), validações e evidências
├── .github/        # CI de qualidade, deploy na VM e leitura de logs
├── docs/
│   ├── architecture/   # O que está implementado e validado no ambiente real
│   ├── spec/<pessoa>/  # Specs propostas ou em andamento, uma pasta por pessoa
│   └── screenshots/    # Imagens deste README
├── prototipo/      # v0: discovery e deck do MVP; v1: referência visual do app
├── app-poc/        # Histórico: prova de conceito com VLM self-hospedado
├── scripts/        # Gates de qualidade, stack E2E e kit de medição da IA (golden)
├── nginx/          # Proxy reverso do Docker Compose
└── e2e-mailbox/    # Caixa de e-mail descartável dos testes de recuperação de senha
```

Antes de mexer em qualquer parte do sistema, vale ler
[`docs/architecture/`](docs/architecture/): ali fica o que já foi validado no
ambiente real (infra, deploy, modo demo, análise incremental, marcação visual no
PDF). A convenção entre `architecture/` e `spec/` está em
[`arquitetura-da-documentacao.md`](docs/architecture/arquitetura-da-documentacao.md).
Quem for alterar código deve ler também o [`AGENTS.md`](AGENTS.md) e o
[`.specs/STATE.md`](.specs/STATE.md).

## 1. Descrição da solução

Vistorias de imóveis costumam ficar espalhadas entre fotos soltas e anotações.
O Vistoria monta um roteiro a partir dos ambientes que realmente existem no
imóvel, guia a captura de cada elemento, usa um modelo multimodal para analisar
cada foto e organiza os apontamentos por ambiente e por gravidade.

Na verificação guiada, o cliente confere cada apontamento no local com uma
pergunta objetiva e registra a própria resposta. No fim, formaliza o relatório e
baixa o PDF, que mantém cada apontamento ligado à foto original.

```mermaid
flowchart LR
    A["Imóvel e<br/>ambientes"] --> B["Captura guiada<br/>(conversa)"]
    B --> C["Análise de cada foto<br/>pela IA"]
    C --> D["Checklist por<br/>gravidade"]
    D --> E["Verificação guiada<br/>(playbook)"]
    E --> F["Relatório formalizado<br/>e PDF"]
```

## 2. Tecnologias, linguagens e frameworks utilizados

| Camada | Tecnologia | Onde |
| --- | --- | --- |
| Frontend | Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, lucide-react | `_frontend/` |
| Backend | Java 21, Spring Boot 3.2 (Web, Security, Data JPA, Validation, Mail), Flyway 10, JJWT | `_backend/` |
| Análise visual | Gemini pelo Google AI Studio (entrega acadêmica) ou OCI Generative AI pelo SDK oficial; mock somente em `test` e `demo` | `_backend/` |
| Relatório em PDF | openhtmltopdf (HTML/CSS para PDF), com recorte e marcação da foto no servidor | `_backend/` |
| Persistência | Oracle Autonomous Database na entrega, H2 local e Oracle Free (Testcontainers) nos testes de dialeto | `_backend/` |
| Testes | JUnit 5, Spring Test, Testcontainers, GreenMail; Vitest, Testing Library, Playwright | `_backend/`, `_frontend/` |
| Infraestrutura | Terraform (`oracle/oci`), Ansible, Docker Compose, Nginx, GitHub Actions, Cloudflare | `_infra/`, `.github/` |
| Protótipo | HTML, CSS, JavaScript | `prototipo/` |

## 3. Arquitetura geral do sistema

### Infraestrutura original na OCI

```mermaid
flowchart TD
    User["Usuário (navegador)"] --> CF["Cloudflare (HTTPS)"]
    CF --> VMBox

    subgraph VMBox["VM Ampere A1"]
        Nginx["Nginx"]
        Frontend["Frontend<br/>Next.js/React"]
        Backend["Backend<br/>Java/Spring Boot"]
        Nginx --> Frontend
        Nginx --> Backend
    end

    Backend --> LocalFiles["Volume persistente de fotos"]
    LocalFiles -. "migração futura" .-> ObjStorage["Object Storage provisionado"]
    Backend --> IA["Gemini (Google AI Studio)<br/>ou OCI Generative AI"]
    Backend --> ADB["Autonomous Database"]
    GH["GitHub Actions"] -. "runner na VM" .-> VMBox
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

Detalhes: [`_infra/README.md`](_infra/README.md) · [`_backend/README.md`](_backend/README.md) · [`_frontend/README.md`](_frontend/README.md).

## 4. APIs, modelos de IA e bases de dados utilizadas

| Camada | Usado na entrega acadêmica | Alternativas suportadas |
| --- | --- | --- |
| Modelo de IA | Gemini `gemini-3.8-flash` pelo Google AI Studio (`APP_IA_PROVIDER=gemini`) | OCI Generative AI com `google.gemini-2.5-flash` (`APP_IA_PROVIDER=oci`, padrão do código); `mock` para teste e demo; `vlm` legado |
| Banco de dados | Oracle Autonomous Database (Always Free, 26ai) | H2 local; Oracle Free nos testes |
| Fotos | Volume persistente na VM | Bucket do Object Storage provisionado; adapter ainda pendente |
| E-mail | SMTP configurável para recuperação de senha | GreenMail nos testes; caixa em arquivo no E2E |

A API REST do backend está descrita em [`_backend/README.md`](_backend/README.md#endpoints).
Configuração do Gemini: [`gemini-ai-studio.md`](docs/architecture/gemini-ai-studio.md).
Validação da OCI Generative AI: [`ambiente-dev.md`](docs/architecture/ambiente-dev.md).

## 5. Instruções para instalação ou execução

Pré-requisitos: Java 21, Node.js 24 e Docker (para o Compose e os testes de
navegador).

**Sem Docker, com análise simulada** (H2 e modo demo, sem chamada externa):

```bash
# terminal 1 — backend em :8080
cd _backend
export JWT_SECRET="defina-um-segredo-local-com-pelo-menos-32-bytes"
export SPRING_PROFILES_ACTIVE="demo"
export APP_IA_PROVIDER="mock"
./mvnw spring-boot:run

# terminal 2 — frontend em :3000
cd _frontend
npm ci && npm run dev
```

**Com Docker e IA real:**

```bash
cp .env.example .env          # no Windows: copy .env.example .env
# Gemini: APP_IA_PROVIDER=gemini e GEMINI_API_KEY no .env
docker compose up --build -d

# OCI Generative AI com ~/.oci/config local: preencha OCI_COMPARTMENT_ID e OCI_CONFIG_DIR
docker compose -f docker-compose.yml -f docker-compose.oci-config.yml up --build -d
```

O `.env`, a chave do Gemini, o `~/.oci/config` e a chave privada da OCI ficam
fora do repositório. Na VM, a OCI usa `OCI_AUTH_MODE=instance_principal`.

Variáveis mais usadas:

| Variável | Para que serve |
| --- | --- |
| `JWT_SECRET` | Assinatura dos tokens; obrigatória, com pelo menos 32 bytes |
| `APP_IA_PROVIDER` | `gemini`, `oci`, `mock` ou `vlm` |
| `GEMINI_API_KEY`, `GEMINI_MODEL_ID` | Chave e modelo do Google AI Studio |
| `OCI_COMPARTMENT_ID`, `OCI_AUTH_MODE` | Compartment e autenticação da OCI Generative AI |
| `GOOGLE_CLIENT_ID` | Login com Google; vazio esconde o botão |
| `APP_DEMO_MODE` | Liga a conta de demonstração ([`modo-demo.md`](docs/architecture/modo-demo.md)) |
| `APP_CAPTURA_COMPLEMENTO_ENABLED` | Liga o complemento fotográfico (padrão `false`) |
| `PASSWORD_RECOVERY_SMTP_*` | SMTP da recuperação de senha |

A lista completa, com os valores padrão, está em [`.env.example`](.env.example).

**Testes e gates:**

```bash
bash scripts/check-quality.sh        # backend, lint, tipos, Vitest, build e testes de infra
bash scripts/check-browser.sh        # Playwright desktop e celular contra a stack Docker
cd _backend && ./mvnw -Poracle-it verify   # migrations e mapeamentos em Oracle Free
```

Jornada para testar à mão: criar conta → cadastrar o imóvel e os ambientes →
fotografar cada ambiente pela conversa → gerar o checklist → responder a
verificação guiada → formalizar o relatório → baixar o PDF.

**Infraestrutura na OCI:**

```bash
cd _infra/terraform/environments/dev
cp terraform.tfvars.example terraform.tfvars
terraform init && terraform plan && terraform apply
```

Passo a passo: [`ambiente-dev.md`](docs/architecture/ambiente-dev.md).

**Deploy:** durante o projeto, um push na `main` disparava o workflow de
qualidade e, se ele passasse, o workflow de deploy atualizava a VM pelo runner
instalado nela. Com a VM desligada, o deploy automático está desativado; para
subir de novo numa conta própria, recrie a infra pelo Terraform e registre um
runner na nova VM. O Ansible continua disponível como alternativa:

```bash
cd _infra/ansible
ansible-playbook -i inventory/dev.ini playbooks/site.yml
```

Passo a passo, decisões e troubleshooting: [`deploy-na-vm.md`](docs/architecture/deploy-na-vm.md).

## 6. Integrantes da equipe e suas respectivas contribuições

| RM | Nome | Contribuição |
| --- | --- | --- |
| rm376917 | Cleivin de Moura Lauermann | Ambiente de IA da prova de conceito técnica e treinamento |
| rm371636 | Vinícius de Oliveira Gonçalves | Frontend e backend da prova de conceito técnica |
| rm376236 | João Batista Santana de Moraes | Infraestrutura, idealização e discovery do produto |

## 7. Limitações conhecidas e próximos passos

- Na versão da `main`, as fotos ficam em disco. A integração com o Supabase Storage está na branch da migração.
- O prompt `gemini-visual-v4` foi validado com a IA simulada. Falta medir o acerto com o Gemini real usando o kit de [`scripts/golden/`](scripts/golden/README.md).
- O complemento fotográfico fica desativado por padrão na `main` até essa homologação.
- Login com Google, câmera do celular e SMTP de produção dependem de testes reais fora do CI, que usa dublês só nas bordas externas. Login e cadastro ainda não têm limite geral de tentativas.
- O modelo de IA não tem fine-tuning nem base própria de defeitos de vistoria.
- O app formaliza o relatório e oferece o PDF para download; não envia o relatório à construtora.

**Próximos passos sugeridos:**

1. Medir o acerto do prompt v3 com o Gemini real (kit golden) e, se aprovado, ligar o complemento fotográfico.
2. Checar brilho e nitidez da foto no celular antes do envio, com aviso imediato ("foto escura, acenda a luz").
3. Fila offline para fotografar com sinal fraco, com envio automático quando a conexão voltar.
4. Vistoria de retorno: refotografar os pontos pendentes depois do reparo e gerar um relatório de retorno.
5. Migrar as fotos para o Object Storage e desligar o modo demo quando a operação estiver validada.
