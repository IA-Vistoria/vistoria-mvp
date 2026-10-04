# Deploy e teste do bloqueio automático de custo (budget-enforcer)

Complementa `spec-protecao-custo.md` (Passo 3). Pré-requisito: o budget de
R$ 50 e os 3 alert rules (Passo 1 e 2) já aplicados — ver seção "Status"
daquele documento.

## Por que isso existe

A ideia original (zero-quota via prebuilt function) **não funciona para
Generative AI** — confirmado na documentação oficial da OCI: Quotas só
governam criação de novos recursos, e Generative AI nem aparece na lista de
serviços com Quota. A alternativa real: uma function customizada que
**revoga a permissão IAM `generative-ai-family`** dos grupos do projeto
quando o alerta de 100% do budget dispara. IAM é checado a cada chamada,
então o efeito é imediato — inclusive em chamadas que começariam logo em
seguida.

## Pré-requisito: Fn CLI e Docker

Mais simples via **Cloud Shell** (console OCI, ícone no canto superior
direito) — já vem com Docker, Fn CLI e autenticação prontos, nada pra
instalar.

## Passo 1 — Terraform, fase 1 (Application + IAM)

```bash
cd infra/terraform/environments/dev
source .state-backend-creds
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
terraform apply
```

Cria: a Application de Functions (`vistoria-mvp-budget-enforcer-app`), o
Dynamic Group (`vistoria-mvp-budget-fn-dg`) e a Policy que permite esse
dynamic group gerenciar policies no tenancy. **Essa policy é ampla por
natureza** (a linguagem de policy da OCI não permite restringir "manage
policies" a OCIDs específicos) — é o trade-off documentado em
`spec-protecao-custo.md`.

Anote o output `budget_enforcer_application_id` (ou rode
`terraform output budget_enforcer_application_id` depois).

## Passo 2 — Deploy da function via Fn CLI

No Cloud Shell: **não crie um contexto novo** (`fn create context ...`) —
isso usa o provider `oracle` genérico, que exige um `~/.oci/config` próprio
e dá erro `Fn: user configuration is missing from file`. O Cloud Shell já
vem com um contexto pré-autenticado por região (provider `oracle-cs`),
visível em `fn list context`. Use esse:

```bash
git clone --depth 1 --branch infra https://github.com/IA-Vistoria/vistoria-mvp.git
cd vistoria-mvp/infra/functions/budget-enforcer

fn list context                     # confirme o nome exato, ex: sa-saopaulo-1
fn use context sa-saopaulo-1
fn update context oracle.compartment-id <compartment_id>   # output "compartment_id" do terraform
fn update context registry gru.ocir.io/<namespace>/vistoria-mvp   # namespace = o mesmo do Object Storage

fn deploy --app vistoria-mvp-budget-enforcer-app
```

Duas pegadinhas reais encontradas:

- **Arquitetura**: o Cloud Shell builda em ARM (arm64) e não faz
  cross-compile. A Application precisa ter `shape = "GENERIC_ARM"`
  (já é o padrão no módulo `budget-enforcer`) — se a Application já existir
  com o shape padrão (x86), o Terraform recria ela (destroy + create,
  seguro se ainda não tiver function implantada).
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

## Passo 3 — Terraform, fase 2 (Events Rule)

Preencha o OCID da function em `terraform.tfvars`:

```hcl
budget_enforcer_function_id = "ocid1.fnfunc.oc1...."
```

E rode `terraform apply` de novo (mesmas variáveis de ambiente do Passo 1).
Isso cria a Events Rule que invoca a function sempre que o alert rule de
100% dispara (`com.oraclecloud.budgets.createtriggeredalert`, filtrado pelo
`alertRuleId`).

## Passo 4 — Testar de verdade (não pular)

A spec exige validação real antes de confiar nisso. Dois jeitos, do mais
simples ao mais fiel:

### 4a. Invocar a function direto (mais simples)

```bash
fn invoke vistoria-mvp-budget-enforcer-app budget-enforcer-fn
```

Depois, rode o smoke test de Generative AI já existente:

```bash
OCI_COMPARTMENT_ID=<compartment_id> \
GENAI_MODEL_ID=<ocid-do-modelo-vigente> \
python infra/scripts/smoke-tests/test_genai_chat.py
```

Se a function funcionou, essa chamada deve falhar com `404`/`NotAuthorized`
(a permissão foi removida). **Essa é a confirmação real de que o bloqueio
funciona** — sem ela, não dá pra confiar no mecanismo.

### 4b. Disparo de ponta a ponta (mais fiel, mais trabalhoso)

Criar temporariamente um alert rule de threshold bem baixo (ex: 1%,
`type = ACTUAL`) apontando pro mesmo budget, esperar o próximo ciclo de
faturamento registrar algum gasto, confirmar que a Events Rule disparou
(Governança → Logging → procurar pela invocação da function, ou
`fn logs`) e só então apagar esse alert rule de teste.

## Passo 5 — Reverter o bloqueio

Depois de confirmado (ou se o bloqueio disparar de verdade e o problema já
foi resolvido), as policies voltam ao normal com:

```bash
cd infra/terraform/environments/dev
terraform apply
```

O Terraform detecta que o statement `generative-ai-family` sumiu das
policies `devs` e `vm` (drift) e o recria, porque o código continua
declarando o statement completo — não precisa editar nada à mão.

## Critério de pronto (complementa o de spec-protecao-custo.md)

- `fn invoke` seguido de `test_genai_chat.py` confirma o bloqueio real
  (passo 4a), com o resultado documentado em `spec-protecao-custo.md`.
- `terraform apply` depois do bloqueio restaura o acesso sem edição manual.
- A Events Rule aparece `ACTIVE` no console e só reage ao alert rule de
  100% (não aos de 50%/80%).
