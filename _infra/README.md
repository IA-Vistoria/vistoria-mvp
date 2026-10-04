# VistoApto — infraestrutura (`infra`)

Infraestrutura como código (Terraform + Ansible) do ambiente único de
desenvolvimento e teste do Vistoria na OCI, compartilhado por todo o time.
Esta pasta cobre só a infra — o código da aplicação vive em `../_backend/` e
`../_frontend/` deste mesmo monorepo (`../app-poc/` é a prova de conceito
técnica anterior, mantida só como referência).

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

Diagramas, mapa completo de recursos e detalhes de cada item:
[../docs/architecture/arquitetura-do-produto.md](../docs/architecture/arquitetura-do-produto.md).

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
```

A documentação (`docs/architecture/`, `docs/spec/`) vive na raiz do
monorepo, não aqui dentro — é compartilhada com o resto do time, não só
infra.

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
[../docs/architecture/ambiente-dev.md](../docs/architecture/ambiente-dev.md).

## Documentação

- **[../docs/architecture/arquitetura-do-produto.md](../docs/architecture/arquitetura-do-produto.md)** — como o ambiente está hoje:
  diagramas, mapa de recursos, e cada guia (Terraform, ambiente de dev,
  proteção de custo, o que é cobrado).
- **[../docs/spec/](../docs/spec/)** — o que ainda falta construir, por
  pessoa (Ansible e backend real estão em `joao/`).
