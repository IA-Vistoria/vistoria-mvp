output "budget_id" {
  description = "OCID do budget do projeto (usado para configurar a Events Rule do Passo 3 da spec-protecao-custo.md)."
  value       = oci_budget_budget.this.id
}

output "alert_rule_ids" {
  description = "OCID de cada alert rule, indexado pelo threshold (ex: \"100\"). Usado pelo módulo budget-enforcer para filtrar a Events Rule só no alerta de 100%."
  value       = { for k, v in oci_budget_alert_rule.thresholds : k => v.id }
}
