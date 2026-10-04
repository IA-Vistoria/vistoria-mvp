# Arquitetura — ambiente OCI do Vistoria

Esta pasta documenta **como o ambiente está hoje** (as-built) — diferente de
[`../spec/`](../spec/), que documenta **o que ainda falta construir**.

Os diagramas principais (infraestrutura, rede, identidade e proteção de
custo) estão no [`infra/README.md`](../../README.md), na raiz desta pasta de
infra — aqui vai o detalhamento de cada parte e um mapa completo de recursos.

## Mapa de recursos: o que existe e pra que serve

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
| Bucket (Object Storage) | `vistoria-fotos` | Guarda as fotos enviadas nas vistorias |
| Autonomous Database | `vistoria-mvp-db` | Banco de dados da aplicação (Always Free, 26ai) |
| Instância Compute | `vistoria-mvp-vm` | VM Ampere A1 (2 OCPU/12GB) onde a aplicação roda via Docker |
| Budget | `vistoria-mvp-budget` | Teto de R$ 50/mês de gasto, com o compartment do projeto como alvo |
| Alert Rules (3x) | 50% / 80% / 100% | Disparam e-mail pra `soujoaomoraes@gmail.com` em cada threshold |
| Application (Functions) | `vistoria-mvp-budget-enforcer-app` | Hospeda a function de bloqueio automático (shape ARM) |
| Function | `budget-enforcer-fn` | Remove o acesso a `generative-ai-family` quando o alerta de 100% dispara |
| Dynamic Group (IAM) | `vistoria-mvp-budget-fn-dg` | Identifica a function acima, pra ela poder se autenticar |
| Policy | `vistoria-mvp-budget-fn-policy` | Permite essa function gerenciar policies no tenant (trade-off: permissão ampla, ver `protecao-de-custo.md`) |
| Events Rule | `vistoria-mvp-budget-100pct-enforce` | Liga o alerta de 100% do budget à invocação da function |
| Bucket (state do Terraform) | `vistoria-mvp-terraform-state` | Guarda o `terraform.tfstate`, remoto, via API S3-compatível |

## Os diagramas (ver `infra/README.md`)

- **Arquitetura da aplicação** — o que roda dentro da VM (Nginx, frontend,
  backend) e como ela fala com Object Storage, Generative AI e Autonomous DB.
- **Arquitetura de rede** — do Internet Gateway até a VM.
- **Arquitetura de identidade e acesso** — como dev e VM chegam nos mesmos
  recursos por dois caminhos de autenticação diferentes.
- **Arquitetura de proteção de custo** — budget → alertas → function →
  revogação de IAM. É a parte mais nova e a única com lógica própria (não é
  só "recurso A aponta pra recurso B").

## Por que essa separação (architecture/ vs. spec/)

Padrão comum em repositórios de infraestrutura: documentação **as-built**
(o que existe, como está, por que foi feito assim) fica separada de
**specs/RFCs** (propostas de algo que ainda não existe). Os documentos desta
pasta já foram, em algum momento, specs (`spec-terraform.md`,
`spec-ambiente-dev.md`, `spec-protecao-custo.md`) — foram movidos pra cá
porque o que descrevem já está implementado e validado no ambiente real.

## Índice

| Arquivo | Conteúdo |
|---|---|
| [terraform.md](terraform.md) | Infra provisionada: IAM, rede, storage, banco, compute |
| [ambiente-dev.md](ambiente-dev.md) | Como cada dev conecta no ambiente compartilhado |
| [onboarding-backend-dev.md](onboarding-backend-dev.md) | Valores reais do ambiente + scripts de teste + achados de compatibilidade |
| [protecao-de-custo.md](protecao-de-custo.md) | Tags, budget de R$ 50, bloqueio automático (testado de ponta a ponta) |
| [deploy-budget-enforcer.md](deploy-budget-enforcer.md) | Como implantar/testar a function de bloqueio |
| [o-que-e-cobrado.md](o-que-e-cobrado.md) | O que é gratuito, o que é pago, e quanto custa cada recurso |
