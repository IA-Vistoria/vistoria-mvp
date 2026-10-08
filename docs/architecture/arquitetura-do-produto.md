# Arquitetura — ambiente OCI do Vistoria

Esta pasta documenta **como o ambiente está hoje** (as-built) — diferente de
[`../spec/`](../spec/), que documenta **o que ainda falta construir**.

## Mapa de recursos

```mermaid
flowchart TB
    subgraph Tenant["Tenancy OCI"]
        subgraph Compartment["Compartment: vistoria-mvp-dev"]
            subgraph Net["Rede"]
                VCN["VCN<br/>vistoria-mvp-vcn"]
                Subnet["Subnet pública<br/>vistoria-mvp-public-subnet"]
                NSG["NSG<br/>vistoria-mvp-public-nsg<br/>libera 80/443/22"]
                IGW["Internet Gateway<br/>vistoria-mvp-igw"]
                RT["Route Table<br/>vistoria-mvp-public-rt"]
            end

            VM["Instância Compute<br/>vistoria-mvp-vm<br/>Ampere A1, 2 OCPU/12GB"]
            Bucket["Object Storage<br/>vistoria-fotos"]
            ADB["Autonomous Database<br/>vistoria-mvp-db<br/>Always Free, 26ai"]

            subgraph CustoProtecao["Proteção de custo"]
                Budget["Budget<br/>vistoria-mvp-budget<br/>R$ 50/mês"]
                Alerts["3x Alert Rule<br/>50% / 80% / 100%"]
                Events["Events Rule<br/>vistoria-mvp-budget-100pct-enforce"]
                FnApp["Application<br/>vistoria-mvp-budget-enforcer-app"]
                Fn["Function<br/>budget-enforcer-fn"]
            end
        end

        subgraph IAM["IAM (compartment raiz do tenant)"]
            GroupDevs["Grupo<br/>vistoria-mvp-devs"]
            PolicyDevs["Policy<br/>vistoria-mvp-devs-policy"]
            DGVm["Dynamic Group<br/>vistoria-mvp-vm-dg"]
            PolicyVm["Policy<br/>vistoria-mvp-vm-dg-policy"]
            DGFn["Dynamic Group<br/>vistoria-mvp-budget-fn-dg"]
            PolicyFn["Policy<br/>vistoria-mvp-budget-fn-policy<br/>manage policies in tenancy"]
        end

        StateBucket["Bucket<br/>vistoria-mvp-terraform-state<br/>(state remoto do Terraform)"]
    end

    Dev["Dev (pessoa)<br/>chave de API"] --> GroupDevs --> PolicyDevs
    VM --> DGVm --> PolicyVm
    Fn --> DGFn --> PolicyFn

    IGW --> RT --> Subnet --> NSG --> VM
    VM --> Bucket
    VM --> ADB
    VM -.Generative AI.-> GenAI["OCI Generative AI"]
    PolicyDevs -.concede acesso a.-> Bucket
    PolicyDevs -.concede acesso a.-> ADB
    PolicyDevs -.concede acesso a.-> GenAI
    PolicyVm -.concede acesso a.-> Bucket
    PolicyVm -.concede acesso a.-> ADB
    PolicyVm -.concede acesso a.-> GenAI

    Budget --> Alerts
    Alerts -->|100%| Events --> FnApp --> Fn
    Fn -->|remove generative-ai-family| PolicyDevs
    Fn -->|remove generative-ai-family| PolicyVm
    PolicyFn -.permite editar.-> PolicyDevs
    PolicyFn -.permite editar.-> PolicyVm
```

| Recurso | Nome/identificador | Função |
|---|---|---|
| Compartment | `vistoria-mvp-dev` | Isola todos os recursos do projeto do resto do tenant OCI |
| Grupo (IAM) | `vistoria-mvp-devs` | Agrupa os desenvolvedores, autenticados por chave de API pessoal |
| Dynamic Group (IAM) | `vistoria-mvp-vm-dg` | Identifica a VM do projeto, autenticada via instance principal (sem chave) |
| Policy | `vistoria-mvp-devs-policy` | Dá aos devs acesso ao bucket, Generative AI e Autonomous DB |
| Policy | `vistoria-mvp-vm-dg-policy` | Dá à VM o mesmo acesso (bucket, Generative AI, Autonomous DB) |
| VCN | `vistoria-mvp-vcn` | Rede virtual dedicada ao projeto |
| Subnet pública | `vistoria-mvp-public-subnet` | Onde a VM recebe IP público |
| Network Security Group | `vistoria-mvp-public-nsg` | Libera só 80, 443 e 22 (SSH restrito ao IP do time) |
| Internet Gateway | `vistoria-mvp-igw` | Permite tráfego entre a VCN e a internet |
| Route Table | `vistoria-mvp-public-rt` | Roteia o tráfego de saída da subnet pelo Internet Gateway |
| Bucket (Object Storage) | `vistoria-fotos` | Provisionado para migração futura; as fotos do MVP ficam em volume local persistente |
| Autonomous Database | `vistoria-mvp-db` | Banco de dados da aplicação (Always Free, 26ai) |
| Instância Compute | `vistoria-mvp-vm` | VM Ampere A1 (2 OCPU/12GB) onde a aplicação roda via Docker |
| Budget | `vistoria-mvp-budget` | Teto de R$ 50/mês de gasto, com o compartment do projeto como alvo |
| Alert Rules (3x) | 50% / 80% / 100% | Disparam e-mail pra `soujoaomoraes@gmail.com` em cada threshold |
| Application (Functions) | `vistoria-mvp-budget-enforcer-app` | Hospeda a function de bloqueio automático (shape ARM) |
| Function | `budget-enforcer-fn` | Remove o acesso a `generative-ai-family` quando o alerta de 100% dispara |
| Dynamic Group (IAM) | `vistoria-mvp-budget-fn-dg` | Identifica a function acima, pra ela poder se autenticar |
| Policy | `vistoria-mvp-budget-fn-policy` | Permite essa function gerenciar policies no tenant (trade-off: permissão ampla, ver [protecao-de-custo.md](protecao-de-custo.md)) |
| Events Rule | `vistoria-mvp-budget-100pct-enforce` | Liga o alerta de 100% do budget à invocação da function |
| Bucket (state do Terraform) | `vistoria-mvp-terraform-state` | Guarda o `terraform.tfstate`, remoto, via API S3-compatível |

## Arquitetura da aplicação (o que roda na VM)

```mermaid
flowchart TD
    User["Usuário (navegador)"] --> VMBox

    subgraph VMBox["VM Ampere A1 (Always Free)"]
        Nginx["Nginx<br/>proxy reverso HTTP de origem"]
        Edge["Cloudflare<br/>HTTPS de borda, conforme deploy"]
        Edge --> Nginx
        Frontend["Frontend<br/>Next.js / React"]
        Backend["Backend<br/>Java 21, Spring Boot"]
        Nginx --> Frontend
        Nginx --> Backend
    end

    Backend --> Fotos["Volume local persistente<br/>guarda as fotos"]
    Fotos -. "migração futura" .-> ObjStorage["Object Storage provisionado"]
    Backend --> GenAI["Generative AI<br/>multimodal: detecta e escreve o laudo numa chamada só"]
    Backend --> ADB["Autonomous DB<br/>grava os dados"]
```

O nginx versionado escuta na porta80; publicar443 no Compose não instala
certificado. HTTPS público é fornecido pela borda Cloudflare conforme o
ambiente, e o transporte até a origem precisa ser verificado no smoke real.
O adapter Object Storage ainda não está implementado. A evidência de cada
release está em `.specs/`; o diagrama não substitui os gates ou o estado real.

## Arquitetura de proteção de custo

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
gerenciadas pelo Terraform, então o statement removido volta sozinho (drift
detectado e corrigido, sem edição manual). Testado de ponta a ponta em
2026-10-04 (ver [protecao-de-custo.md](protecao-de-custo.md)).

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
`OciAuthConfiguration` em `../spec/joao/backend-mvp.md`).

## Por que essa separação (architecture/ vs. spec/)

Padrão comum em repositórios de infraestrutura: documentação **as-built**
(o que existe, como está, por que foi feito assim) fica separada de
**specs/RFCs** (propostas de algo que ainda não existe). Os documentos desta
pasta já foram, em algum momento, specs — foram movidos pra cá porque o que
descrevem já está implementado e validado no ambiente real.

## Índice

| Arquivo | Conteúdo |
|---|---|
| [terraform.md](terraform.md) | Infra provisionada: IAM, rede, storage, banco, compute |
| [ambiente-dev.md](ambiente-dev.md) | Como cada dev conecta no ambiente compartilhado (passo a passo + valores reais + smoke tests) |
| [protecao-de-custo.md](protecao-de-custo.md) | Tags, budget de R$ 50, bloqueio automático — como funciona, deploy e teste real |
| [o-que-e-cobrado.md](o-que-e-cobrado.md) | O que é gratuito, o que é pago, e quanto custa cada recurso |
