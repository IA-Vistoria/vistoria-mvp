output "compartment_id" {
  description = "OCID do compartment do projeto."
  value       = module.iam.compartment_id
}

output "dynamic_group_id" {
  description = "OCID do dynamic group da VM (para conferência manual da policy)."
  value       = module.iam.dynamic_group_id
}

output "bucket_name" {
  description = "Nome do bucket de fotos de vistoria."
  value       = module.storage.bucket_name
}

output "autonomous_database_id" {
  description = "OCID da Autonomous Database."
  value       = module.database.autonomous_database_id
}

output "db_connection_strings" {
  description = "Connection strings da Autonomous Database (alimenta DB_URL do backend)."
  value       = module.database.connection_strings
  sensitive   = true
}

output "instance_public_ip" {
  description = "IP público da instância Compute (usado pelo inventário do Ansible)."
  value       = module.compute.public_ip
}

output "budget_id" {
  description = "OCID do budget do projeto (usado para configurar a Events Rule do Passo 3 da spec-protecao-custo.md)."
  value       = module.budget.budget_id
}

output "budget_enforcer_application_id" {
  description = "OCID da Application de Functions do bloqueio automático de custo (usado no \"fn deploy\", ver docs/deploy-budget-enforcer.md)."
  value       = module.budget_enforcer.application_id
}

output "budget_enforcer_application_name" {
  description = "Nome da Application de Functions do bloqueio automático de custo."
  value       = module.budget_enforcer.application_name
}

output "genai_policy_ids" {
  description = "OCIDs das policies devs/vm que concedem generative-ai-family (para conferência manual depois de um bloqueio)."
  value       = [module.iam.devs_policy_id, module.iam.vm_policy_id]
}
