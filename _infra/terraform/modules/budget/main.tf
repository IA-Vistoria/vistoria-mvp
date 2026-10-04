# Budgets só podem ser criados no compartment raiz do tenant (mesmo quando o
# alvo monitorado é um compartment específico) — ver docs/spec-protecao-custo.md.
resource "oci_budget_budget" "this" {
  compartment_id = var.tenancy_ocid
  display_name   = var.display_name
  description    = "Orçamento mensal do ambiente de dev/teste do Vistoria. Alerta por e-mail em 50/80/100% do gasto real."
  amount         = var.amount
  reset_period   = "MONTHLY"
  target_type    = "COMPARTMENT"
  targets        = [var.compartment_id]
  freeform_tags  = var.tags
}

resource "oci_budget_alert_rule" "thresholds" {
  for_each = toset([for t in var.alert_thresholds : tostring(t)])

  budget_id      = oci_budget_budget.this.id
  display_name   = "vistoria-mvp-alert-${each.value}pct"
  description    = "Alerta quando o gasto real atingir ${each.value}% do budget."
  threshold      = tonumber(each.value)
  threshold_type = "PERCENTAGE"
  type           = "ACTUAL"
  recipients     = var.alert_recipients
  message        = "Vistoria MVP: o gasto real atingiu ${each.value}% do orçamento mensal de R$ ${var.amount}."
  freeform_tags  = var.tags
}
