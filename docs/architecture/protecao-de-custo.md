# Spec: proteção de custo no ambiente OCI do Vistoria

## Objetivo

Garantir que o ambiente compartilhado de dev/teste do **Vistoria** na OCI
nunca gere cobrança real no cartão cadastrado — só deve consumir o crédito
promocional da conta (Pay As You Go, ~R$ 1.571 / 365 dias, 0% usado na
última checagem). Isso cobre: tags de custo, orçamento com alerta, e uma
trava automática que bloqueia o serviço que realmente cobra (Generative AI)
se o gasto passar do esperado.

## Status (atualizado em 2026-10-04)

- ✅ **Passo 1 concluído**: `freeform_tags = { project = "vistoria-mvp" }`
  aplicada via Terraform em todos os recursos que suportam tag (compartment,
  VCN, subnet, NSG, route table, internet gateway, bucket, Autonomous
  Database, instância Compute, budget e alert rules). Aplicado com sucesso:
  `4 added, 9 changed, 0 destroyed`.
- ✅ **Passo 2 concluído**: módulo `_infra/terraform/modules/budget/` criado.
  Budget `vistoria-mvp-budget` (R$ 50/mês, `target_type = COMPARTMENT`,
  mirando `vistoria-mvp-dev`) + 3 `oci_budget_alert_rule` (50/80/100%,
  `type = ACTUAL`, e-mail `soujoaomoraes@gmail.com`) criados via
  `terraform apply`. OCID do budget: `ocid1.budget.oc1.sa-saopaulo-1.amaaaaaabj3qwmiahepmgcc5d3nvdpcge3cx5e5ziohaatltcpowckheokkq`.
  O budget manual antigo `Aviso-de-gasto` (R$ 1, escopo tenancy) foi
  confirmado e **apagado** via API (`BudgetClient.delete_budget`) para não
  duplicar/confundir.
- ✅ **Passo 3 concluído e testado de ponta a ponta**: arquitetura
  corrigida (revogação de IAM, não zero-quota — ver seção abaixo). Teste
  real executado em 2026-10-04:
  1. Chamada ao Generative AI via instance principal da VM: **sucesso**.
  2. `fn invoke` da `budget-enforcer-fn`: removeu `generative-ai-family`
     das duas policies (`vistoria-mvp-devs-policy`,
     `vistoria-mvp-vm-dg-policy`).
  3. Mesma chamada repetida: **`404 Authorization failed or requested
     resource not found`** — bloqueio confirmado real, não só teórico.
  4. `terraform apply`: restaurou as duas policies (drift detectado e
     corrigido automaticamente, sem edição manual).
  5. Mesma chamada repetida de novo: **sucesso** — acesso restaurado.

## Contexto que precisa ser revalidado ao retomar este trabalho

- **A Oracle reduziu o Always Free do shape Ampere A1** de 4 OCPU/24GB para
  **2 OCPU/12GB**, em 15/jun/2026, sem aviso público (fonte: InfoQ, jul/2026).
  A VM do projeto (`vistoria-mvp-vm`, 2 OCPU/12GB) já usa **100% do novo
  limite** — não há mais margem Always Free pra outra instância Ampere no
  mesmo tenant.
- Nenhuma Function, Application de Functions ou tópico de notificação
  existia na checagem mais recente (compartment `vistoria-mvp-dev`).

## O que já está provisionado (não mexer, só adicionar tags/observabilidade)

| Recurso | Identificador |
| --- | --- |
| Tenancy | `ocid1.tenancy.oc1..aaaaaaaaitguzxycgpkwkjp5a7q224hyrb723nsrqpbfz2vf55waivoxoxta` |
| Compartment do projeto | `vistoria-mvp-dev` — `ocid1.compartment.oc1..aaaaaaaaogefvhjugrkowz3p5bbtqjvypatdq4c7qtqebn2ef4bciyi44xuq` |
| Região | `sa-saopaulo-1` |
| VM | `vistoria-mvp-vm`, IP público `144.22.164.25`, acessível via `ssh -i ~/.ssh/id_ed25519 ubuntu@144.22.164.25` |
| Bucket | `vistoria-fotos` |
| Autonomous Database | Always Free, 26ai, wallet em `~/.oci/wallets/vistoria-mvp-db-wallet.zip` (local, nunca commitado) |
| Modelo Generative AI validado | `meta.llama-4-scout-17b-16e-instruct` — `ocid1.generativeaimodel.oc1.sa-saopaulo-1.amaaaaaask7dceya55tdu24pvp53kg6gecei4byyjyjfjas2xfek7toptemq` (confirmar se ainda é o vigente antes de reusar — a OCI aposenta modelos com frequência, ver `docs/architecture/ambiente-dev.md`) |
| E-mail para alertas de orçamento | `soujoaomoraes@gmail.com` |
| Valor do orçamento aprovado | **R$ 50** (não dólar, não R$ 100 — confirmado com o usuário) |

Terraform já aplicado via backend remoto (bucket `vistoria-mvp-terraform-state`,
S3-compatível) — ver `_infra/README.md`, seção "State do Terraform", para as
variáveis de ambiente necessárias (`AWS_ACCESS_KEY_ID`,
`AWS_SECRET_ACCESS_KEY`, `AWS_REQUEST_CHECKSUM_CALCULATION=when_required`,
`AWS_RESPONSE_CHECKSUM_VALIDATION=when_required`).

## Passo 1 — Tags de rastreamento de custo (Terraform) ✅ feito

Adicionar `freeform_tags = { project = "vistoria-mvp" }` (via uma variável
`tags` propagada por todos os módulos) aos recursos que suportam tag:
compartment, VCN, subnet, NSG, route table, internet gateway, bucket,
Autonomous Database, instância Compute. Permite filtrar o relatório nativo
**Cost Analysis** (Faturamento → Cost Management → Cost Analysis) por essa
tag, pra ver quanto cada serviço está custando dentro do projeto.

Não precisa de Defined Tag Namespace — freeform tag é suficiente e mais
simples pro tamanho deste projeto.

## Passo 2 — Budget com alerta (Terraform) ✅ feito

Novo módulo `_infra/terraform/modules/budget/`:

- `oci_budget_budget`: criado no **tenancy** (budgets só podem ser criados
  no compartment raiz), `target_type = "COMPARTMENT"`,
  `targets = [compartment_id do vistoria-mvp-dev]`, `amount = 50`,
  `reset_period = "MONTHLY"`.
- Três `oci_budget_alert_rule`: `threshold_type = "PERCENTAGE"`,
  `type = "ACTUAL"`, thresholds em `50`, `80`, `100`, `recipients =
  "soujoaomoraes@gmail.com"`.
- Substituir (ou instruir a apagar manualmente) o budget antigo
  `Aviso-de-gasto` (R$ 1, escopo tenancy) pra não conflitar/confundir.

Isso sozinho já cobre "me avisar antes de gastar" — é o que a OCI oferece
nativamente, sem automação extra.

## Passo 3 — Bloqueio automático ✅ feito e testado (arquitetura corrigida em relação ao plano original)

**O plano original (zero-quota via prebuilt Function) estava errado.**
Confirmado em 2026-10-04, direto na documentação oficial da OCI: a
"Zero Quota Policy Creator" só cria políticas de **Quota**, e Quotas só
governam **criação de novos recursos** — não chamadas de API pay-per-uso.
Pior: **Generative AI nem aparece na lista oficial de serviços com Quota**
("Available Quotas by Service"). Um `Zero generative-ai-family quotas`
não teria efeito nenhum sobre as chamadas de IA — daria falsa sensação de
proteção.

### Arquitetura corrigida: revogar a permissão IAM, não criar uma quota

IAM é checado a cada chamada de API, então revogar a permissão
`use generative-ai-family` bloqueia de verdade — inclusive chamadas em
andamento. Fluxo: **Budget alert (100%) → Events Rule (evento
`com.oraclecloud.budgets.createtriggeredalert`, filtrado por
`data.additionalDetails.alertRuleId`) → Function customizada (código
próprio, não prebuilt) → remove o statement `generative-ai-family` das
policies `vistoria-mvp-devs-policy` e `vistoria-mvp-vm-dg-policy`**.

Implementado como código (não mais passos manuais de console):

- `_infra/terraform/modules/budget-enforcer/` — Application de Functions,
  Dynamic Group (`ALL {resource.type = 'fnfunc', resource.compartment.id =
  '<compartment>'}`), Policy do dynamic group, e a Events Rule (criada só
  depois que a function existe, via `var.function_id`).
- `_infra/functions/budget-enforcer/` — código da function (Python/Fn),
  implantado via Fn CLI (não dá pra fazer build+push de imagem Docker só
  com Terraform).

### Trade-off aceito: permissão IAM ampla

A Policy do dynamic group da function precisa ser
`Allow dynamic-group vistoria-mvp-budget-fn-dg to manage policies in
tenancy` — a linguagem de policy da OCI não permite restringir "manage
policies" a OCIDs específicos de outras policies, então essa function
consegue, tecnicamente, alterar qualquer policy do tenant. Avaliado e
aceito dado o tamanho do projeto; revisar se o tenant crescer.

### Como implantar e testar (passo a passo)

Pré-requisito: Fn CLI e Docker — mais simples via **Cloud Shell** (console
OCI, ícone no canto superior direito), que já vem com os dois e com
autenticação prontos, nada pra instalar.

**Etapa 1 — Terraform, fase 1 (Application + IAM):**

```bash
cd _infra/terraform/environments/dev
source .state-backend-creds
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
terraform apply
```

Cria a Application (`vistoria-mvp-budget-enforcer-app`), o Dynamic Group e a
Policy. Anote o output `budget_enforcer_application_id`.

**Etapa 2 — Deploy da function via Fn CLI:**

No Cloud Shell: **não crie um contexto novo** (`fn create context ...`) —
isso usa o provider `oracle` genérico, que exige um `~/.oci/config` próprio
e dá erro `Fn: user configuration is missing from file`. O Cloud Shell já
vem com um contexto pré-autenticado por região (provider `oracle-cs`),
visível em `fn list context`. Use esse:

```bash
git clone --depth 1 --branch infra https://github.com/IA-Vistoria/vistoria-mvp.git
cd vistoria-mvp/_infra/functions/budget-enforcer

fn list context                     # confirme o nome exato, ex: sa-saopaulo-1
fn use context sa-saopaulo-1
fn update context oracle.compartment-id <compartment_id>   # output "compartment_id" do terraform
fn update context registry gru.ocir.io/<namespace>/vistoria-mvp   # namespace = o mesmo do Object Storage

fn deploy --app vistoria-mvp-budget-enforcer-app
```

Duas pegadinhas reais encontradas:

- **Arquitetura**: o Cloud Shell builda em ARM (arm64) e não faz
  cross-compile. A Application precisa ter `shape = "GENERIC_ARM"` (já é o
  padrão no módulo `budget-enforcer`) — se a Application já existir com o
  shape padrão (x86), o Terraform recria ela (destroy + create, seguro se
  ainda não tiver function implantada).
- **Login no OCIR antes do push** (senão dá `403` no `docker push`):
  ```bash
  docker login gru.ocir.io -u '<namespace>/default/<seu-usuario-oci>'
  # senha = um Auth Token gerado em Console -> ícone de perfil -> My profile
  # -> Tokens de autenticação -> Generate token (não é a senha da conta)
  ```

Ao final, pegue o OCID da function:

```bash
fn inspect function vistoria-mvp-budget-enforcer-app budget-enforcer-fn | grep '"id"'
```

A variável de ambiente `GENAI_POLICY_IDS` **não precisa ser configurada
manualmente** — já vem da Application, que o Terraform gerencia (output
`genai_policy_ids`).

**Etapa 3 — Terraform, fase 2 (Events Rule):**

Preencha o OCID da function em `terraform.tfvars`:

```hcl
budget_enforcer_function_id = "ocid1.fnfunc.oc1...."
```

E rode `terraform apply` de novo (mesmas variáveis de ambiente da etapa 1).
Isso cria a Events Rule que invoca a function sempre que o alert rule de
100% dispara.

**Etapa 4 — Testar de verdade (não pular):**

```bash
fn invoke vistoria-mvp-budget-enforcer-app budget-enforcer-fn
```

Depois, rode o smoke test de Generative AI já existente — deve falhar com
`404`/`NotAuthorized` se a function funcionou:

```bash
OCI_COMPARTMENT_ID=<compartment_id> \
GENAI_MODEL_ID=<ocid-do-modelo-vigente> \
python _infra/scripts/smoke-tests/test_genai_chat.py
```

**Etapa 5 — Reverter o bloqueio:**

```bash
cd _infra/terraform/environments/dev
terraform apply
```

O Terraform detecta que o statement `generative-ai-family` sumiu das
policies `devs` e `vm` (drift) e o recria, porque o código continua
declarando o statement completo — não precisa editar nada à mão.

### Status (2026-10-04)

- ✅ Fase 1 aplicada: Application (`vistoria-mvp-budget-enforcer-app`,
  shape `GENERIC_ARM` — Cloud Shell builda em arm64, não cross-compila),
  Dynamic Group e Policy criados no ambiente real (rodado manualmente pelo
  usuário — o apply foi bloqueado pelo classificador de segurança do
  Claude Code por envolver `manage policies in tenancy`, uma permissão
  ampla por natureza do mecanismo).
- ✅ Function implantada via Fn CLI no Cloud Shell
  (`budget-enforcer-fn`, OCID
  `ocid1.fnfunc.oc1.sa-saopaulo-1.amaaaaaabj3qwmiais653jrrt4qcgbfbxxfstnorbgemfpaqfuuapekeatfa`).
  Precisou de `docker login gru.ocir.io` com Auth Token antes do push
  funcionar (403 na primeira tentativa).
- ✅ Fase 2 aplicada: Events Rule (`vistoria-mvp-budget-100pct-enforce`)
  criada, conectando o alert rule de 100% à function.
- ✅ **Teste real executado e passou** (ver resultado completo na seção
  "Status" no topo deste documento) — chamada via instance principal da VM:
  funcionava → `fn invoke` revogou → chamada passou a falhar com `404
  Authorization failed` → `terraform apply` restaurou → chamada voltou a
  funcionar. **Passo 3 considerado pronto.**

## Passo 4 — Observabilidade (sem construir nada novo)

Não construir Grafana nem painel customizado — desproporcional pro tamanho
do projeto e a própria OCI já oferece:

- **Faturamento → Cost Management → Cost Analysis**: gasto por tag/serviço.
- **Governança → Limits, Quotas and Usage**: uso atual vs. limite de cada
  serviço (inclusive Always Free), já usado nesta conversa pra descobrir o
  `max-on-demand-chat-request-per-minute-count`.

## Pendências não relacionadas, encontradas durante este trabalho

- Branch `codex/especifica-interface-ia-first` apareceu no repositório
  `IA-Vistoria/vistoria-mvp` (possivelmente o time de app já começou a
  trabalhar) — ainda não revisada.
- Repositório antigo `IA-Vistoria/infra`: usuário pediu pra arquivar
  (Settings → Danger Zone → Archive), ação pendente de confirmação se foi
  feita.
- Ansible ainda não foi rodado contra a VM (`vistoria-mvp-vm`,
  `144.22.164.25`) — Docker/nginx/app ainda não instalados nela. A role
  `app` precisa ser ajustada: o repositório é o monorepo
  `IA-Vistoria/vistoria-mvp`, usando as pastas `_backend/` e `_frontend/` da
  raiz dele (produto real — `app-poc/` é só a prova de conceito técnica,
  não é implantada) — a variável `app_git_repo_url` e a lógica de clone em
  `_infra/ansible/roles/app/tasks/main.yml` ainda apontam pro modelo antigo
  (repo dedicado), precisam ser adaptadas pra monorepo (clonar o repo
  inteiro e usar `_backend/`/`_frontend/` como contexto, ou usar git
  sparse-checkout).

## Critério de pronto

- [x] `terraform apply` cria as tags, o budget de R$ 50 e os 3 alert rules
      sem erro, substituindo o budget manual de R$ 1.
- [ ] Um e-mail de teste chega em `soujoaomoraes@gmail.com` quando um
      threshold é cruzado (ainda não validado de ponta a ponta — as alert
      rules estão configuradas e `ACTIVE`, falta um gasto real cruzar 50%
      para confirmar o envio; pode ser testado também criando um alert rule
      temporário com threshold baixo).
- [x] A automação de bloqueio (revogação de IAM via function) foi testada
      de verdade contra uma chamada real ao Generative AI, em 2026-10-04 —
      resultado documentado na seção "Status" no topo deste documento.
- [x] Cost Analysis consegue filtrar pela tag `project=vistoria-mvp` (tag já
      aplicada nos recursos; falta só aparecer no primeiro ciclo de
      faturamento para confirmar visualmente no console).
