output "application_id" {
  description = "OCID da Application de Functions (usado no \"fn deploy\" e no Fn CLI context, ver infra/docs/deploy-budget-enforcer.md)."
  value       = oci_functions_application.this.id
}

output "application_name" {
  description = "Nome da Application de Functions."
  value       = oci_functions_application.this.display_name
}

output "dynamic_group_id" {
  description = "OCID do dynamic group que agrupa as functions do enforcer."
  value       = oci_identity_dynamic_group.fn.id
}
