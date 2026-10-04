output "budget_id" {
  description = "OCID do budget do projeto (usado para configurar a Events Rule do Passo 3 da spec-protecao-custo.md)."
  value       = oci_budget_budget.this.id
}
