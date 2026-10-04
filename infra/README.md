# VistoApto — infraestrutura (`infra`)

Infraestrutura como código (Terraform + Ansible) do ambiente único de
desenvolvimento e teste do Vistoria na OCI, compartilhado por todo o time.
Esta pasta cobre só a infra — o código da aplicação vive em `../app/` deste
mesmo monorepo.

## Status atual

| Recurso | Status |
|---|---|
| Compartment, grupos, dynamic group, policies | ✅ criado |
| Rede (VCN, subnet, NSG, gateway) | ✅ criado |
| Bucket de fotos (Object Storage) | ✅ criado, testado |
| Autonomous Database | ✅ criado, testado (via wallet) |
| Generative AI | ✅ validado (modelo vigente: `meta.llama-4-scout-17b-16e-instruct`) |
| VM (Ampere A1 Always Free) | ✅ criada, SSH ok — Ansible (Docker/app) ainda não rodado |
| Tags de custo + budget R$ 50 + alertas (50/80/100%) | ✅ criado e aplicado |
| Bloqueio automático de custo (revoga Generative AI no gasto de 100%) | ✅ criado e **testado de ponta a ponta** |

Detalhes de cada item: [docs/architecture/](docs/architecture/).

## Arquitetura da aplicação (o que roda na VM)

```mermaid
flowchart TD
    User["Usuário (navegador)"] --> VMBox

    subgraph VMBox["VM Ampere A1 (Always Free)"]
        Nginx["Nginx<br/>proxy reverso e TLS"]
        Frontend["Frontend<br/>Vanilla HTML/CSS/JS"]
        Backend["Backend<br/>Java 21, Spring Boot"]
        Nginx --> Frontend
        Nginx --> Backend
    end

    Backend --> ObjStorage["Object Storage<br/>guarda as fotos"]
    Backend --> GenAI["Generative AI<br/>multimodal: detecta e escreve o laudo numa chamada só"]
    Backend --> ADB["Autonomous DB<br/>grava os dados"]
```

## Arquitetura de rede

```mermaid
flowchart TD
    A["Internet<br/>usuário e devs acessando de fora da OCI"] --> B["Internet Gateway<br/>vistoria-mvp-igw"]
    B --> C["Tabela de rotas<br/>vistoria-mvp-public-rt"]
    C --> D["Subnet pública<br/>vistoria-mvp-public-subnet"]
    D --> E["Network Security Group<br/>vistoria-mvp-public-nsg — libera só 80, 443 e 22"]
    E --> F["VM, dentro da subnet"]
```

Portas internas do frontend e do backend nunca são publicadas no host — só a
VM recebe 80/443/22 do NSG; frontend e backend só são alcançáveis pela rede
Docker interna, atrás do nginx.

## Arquitetura de identidade e acesso

```mermaid
flowchart TD
    Dev["Dev (pessoa)<br/>autenticado com chave de API"] --> GroupDevs["Grupo: vistoria-mvp-devs<br/>policy: vistoria-mvp-devs-policy"]
    VM["VM<br/>autenticada via instance principal"] --> DG["Dynamic group: vistoria-mvp-vm-dg<br/>policy: vistoria-mvp-vm-dg-policy"]

    GroupDevs --> Compartment["Compartment: vistoria-mvp-dev<br/>bucket, Autonomous DB, Generative AI"]
    DG --> Compartment
```

Dev e VM chegam nos mesmos recursos (bucket, Generative AI, Autonomous DB)
por dois caminhos de autenticação diferentes, mas com o mesmo escopo de
permissão — nenhum dos dois decide sozinho qual autenticação usar (ver
`OciAuthConfiguration` em `docs/spec/backend.md`).

## Arquitetura de proteção de custo

Garante que o ambiente nunca gere cobrança real além do crédito promocional
— ver [docs/architecture/protecao-de-custo.md](docs/architecture/protecao-de-custo.md)
pra detalhes e trade-offs, e
[docs/architecture/o-que-e-cobrado.md](docs/architecture/o-que-e-cobrado.md)
pra o que é gratuito vs. pago.

```mermaid
flowchart TD
    Budget["Budget: vistoria-mvp-budget<br/>R$ 50/mês, compartment vistoria-mvp-dev"]
    Budget --> A50["Alert 50%"] --> Email["E-mail: soujoaomoraes@gmail.com"]
    Budget --> A80["Alert 80%"] --> Email
    Budget --> A100["Alert 100%"]
    A100 --> Email
    A100 --> Events["Events Rule<br/>vistoria-mvp-budget-100pct-enforce"]
    Events --> Fn["Function: budget-enforcer-fn<br/>(Application vistoria-mvp-budget-enforcer-app)"]
    Fn -->|remove generative-ai-family| PDevs["Policy: vistoria-mvp-devs-policy"]
    Fn -->|remove generative-ai-family| PVm["Policy: vistoria-mvp-vm-dg-policy"]
    PDevs -.bloqueia.-> GenAI["OCI Generative AI"]
    PVm -.bloqueia.-> GenAI
```

O bloqueio é revertido rodando `terraform apply` — as policies são
gerenciadas pelo Terraform, então o statement removido volta sozinho
(drift detectado e corrigido, sem edição manual). Testado de ponta a ponta
em 2026-10-04 (ver `docs/architecture/protecao-de-custo.md`).

## State do Terraform

O state remoto fica no bucket `vistoria-mvp-terraform-state` (Object
Storage), acessado via API compatível com S3 (a OCI não tem um backend
nativo `oci` no Terraform). Quem for rodar `terraform init`/`plan`/`apply`
precisa de uma **Customer Secret Key** (credencial S3-compatível, diferente
da API key usada pelo provider `oci`) e das variáveis de ambiente:

```bash
export AWS_ACCESS_KEY_ID=<access-key>
export AWS_SECRET_ACCESS_KEY=<secret-key>
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required   # SDK novo da AWS não é compatível com o S3 da OCI sem isso
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
```

Peça essa credencial ao administrador do projeto por um canal seguro. Não há
lock de state (a OCI não suporta `use_lockfile` nem DynamoDB) — evite rodar
`apply` de duas pessoas ao mesmo tempo.

## Estrutura do repositório

```
terraform/
  modules/{iam,network,storage,database,compute,budget,budget-enforcer}/
  environments/dev/
ansible/
  playbooks/site.yml
  roles/{docker,app}/
  inventory/
functions/
  budget-enforcer/        # código da function de bloqueio automático de custo
scripts/smoke-tests/      # testa Object Storage, Generative AI e Autonomous DB isoladamente
docs/
  architecture/            # como o ambiente ESTÁ hoje (as-built, com diagramas)
  spec/                    # o que ainda falta construir (Ansible, backend real)
```

## Como aplicar

```bash
cd terraform/environments/dev
cp terraform.tfvars.example terraform.tfvars   # preencher com valores reais, nunca commitar
terraform init
terraform plan
terraform apply
```

Depois, com a VM no ar:

```bash
cd ansible/inventory
./generate-dev-ini.sh          # pega o IP da VM do output do Terraform
cd ..
ansible-playbook -i inventory/dev.ini playbooks/site.yml
```

Pré-requisitos e passo a passo completo (chave de API, wallet do banco,
testes isolados de cada serviço): ver
[docs/architecture/ambiente-dev.md](docs/architecture/ambiente-dev.md) e
[docs/architecture/onboarding-backend-dev.md](docs/architecture/onboarding-backend-dev.md).

## Documentação

### `docs/architecture/` — como o ambiente está hoje

| Arquivo | Conteúdo |
|---|---|
| [terraform.md](docs/architecture/terraform.md) | Infra provisionada: IAM, rede, storage, banco, compute |
| [ambiente-dev.md](docs/architecture/ambiente-dev.md) | Como cada dev conecta no ambiente compartilhado |
| [onboarding-backend-dev.md](docs/architecture/onboarding-backend-dev.md) | Valores reais do ambiente + scripts de teste + achados de compatibilidade |
| [protecao-de-custo.md](docs/architecture/protecao-de-custo.md) | Tags, budget de R$ 50, bloqueio automático (testado) |
| [deploy-budget-enforcer.md](docs/architecture/deploy-budget-enforcer.md) | Como implantar/testar a function de bloqueio |
| [o-que-e-cobrado.md](docs/architecture/o-que-e-cobrado.md) | O que é gratuito, o que é pago, e quanto custa cada recurso |

### `docs/spec/` — o que ainda falta construir

| Arquivo | Conteúdo |
|---|---|
| [ansible.md](docs/spec/ansible.md) | Configuração da VM (Docker/app) — ainda não rodado |
| [backend.md](docs/spec/backend.md) | Backend/frontend real (repositório `app/`) — ainda não implementado |
