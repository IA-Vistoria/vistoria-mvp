output "compartment_id" {
  description = "OCID do compartment do projeto."
  value       = oci_identity_compartment.this.id
}

output "compartment_name" {
  description = "Nome do compartment do projeto."
  value       = oci_identity_compartment.this.name
}

output "devs_group_id" {
  description = "OCID do grupo de desenvolvedores."
  value       = oci_identity_group.devs.id
}

output "dynamic_group_id" {
  description = "OCID do dynamic group da VM (para conferência manual da policy)."
  value       = oci_identity_dynamic_group.vm.id
}

output "dynamic_group_name" {
  description = "Nome do dynamic group da VM."
  value       = oci_identity_dynamic_group.vm.name
}

output "devs_policy_id" {
  description = "OCID da policy do grupo de devs (contém a permissão generative-ai-family que o bloqueio automático de custo revoga — ver módulo budget-enforcer)."
  value       = oci_identity_policy.devs.id
}

output "vm_policy_id" {
  description = "OCID da policy do dynamic group da VM (contém a permissão generative-ai-family que o bloqueio automático de custo revoga — ver módulo budget-enforcer)."
  value       = oci_identity_policy.vm.id
}
