# Application que hospeda a function. A function (imagem Docker) em si é
# implantada fora do Terraform via Fn CLI — ver
# infra/docs/deploy-budget-enforcer.md. O OCID das policies alvo vai como
# variável de ambiente da Application, não da function, para o Terraform
# conseguir gerenciar isso declarativamente sem precisar de "fn config".
resource "oci_functions_application" "this" {
  compartment_id = var.compartment_id
  display_name   = "${var.project_name}-budget-enforcer-app"
  subnet_ids     = [var.subnet_id]
  freeform_tags  = var.tags

  # ARM, não o padrão x86: o deploy é feito via Cloud Shell (OL8, host
  # arm64), que não faz cross-compile pra outra arquitetura.
  shape = "GENERIC_ARM"

  config = {
    GENAI_POLICY_IDS = join(",", var.genai_policy_ids)
  }
}

# Dynamic group: qualquer function dentro do compartment do projeto (inclui
# a function deste enforcer, identificada pelo tipo de recurso "fnfunc").
resource "oci_identity_dynamic_group" "fn" {
  compartment_id = var.tenancy_ocid
  name           = "${var.project_name}-budget-fn-dg"
  description    = "Functions do Vistoria que podem agir em nome do bloqueio automático de custo."
  matching_rule  = "ALL {resource.type = 'fnfunc', resource.compartment.id = '${var.compartment_id}'}"
}

# Permissão ampla e necessária: a function precisa editar policies que vivem
# no compartment raiz do tenant (ver módulo iam). Não há um jeito mais
# granular de restringir a policies específicas por OCID na linguagem de
# policy da OCI — documentar esse trade-off (ver infra/docs/spec-protecao-custo.md).
resource "oci_identity_policy" "fn" {
  compartment_id = var.tenancy_ocid
  name           = "${var.project_name}-budget-fn-policy"
  description    = "Permite à function de bloqueio automático de custo revogar o acesso a generative-ai-family quando o budget estoura."

  statements = [
    "Allow dynamic-group ${oci_identity_dynamic_group.fn.name} to manage policies in tenancy",
  ]
}

# Só é criada depois que a function foi implantada manualmente via Fn CLI e
# seu OCID foi preenchido em var.function_id (ver
# infra/docs/deploy-budget-enforcer.md, passo 2).
resource "oci_events_rule" "budget_100pct" {
  count = var.function_id != null ? 1 : 0

  compartment_id = var.tenancy_ocid
  display_name   = "${var.project_name}-budget-100pct-enforce"
  description    = "Dispara a function de bloqueio quando o alerta de 100% do budget do Vistoria é acionado."
  is_enabled     = true
  freeform_tags  = var.tags

  condition = jsonencode({
    eventType = ["com.oraclecloud.budgets.createtriggeredalert"]
    data = {
      additionalDetails = {
        alertRuleId = [var.alert_rule_100pct_id]
      }
    }
  })

  actions {
    action {
      action_type = "FAAS"
      is_enabled  = true
      function_id = var.function_id
      description = "Invoca a function que revoga generative-ai-family dos grupos do projeto."
    }
  }
}
