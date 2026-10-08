variable "compartment_id" {
  description = "OCID do compartment do projeto."
  type        = string
}

variable "project_name" {
  description = "Prefixo usado no nome dos recursos (tópico, alarme)."
  type        = string
}

variable "alert_email" {
  description = "E-mail(s), separados por vírgula, que recebem o alarme de disco. Reaproveita a mesma variável do orçamento (var.budget_alert_email) por padrão."
  type        = string
}

variable "instance_id" {
  description = "OCID da instância Compute monitorada (VM de produção). Usado como filtro de dimensão na métrica customizada."
  type        = string
}

variable "metric_namespace" {
  description = "Namespace da métrica customizada publicada pelo cron da VM (ver docs/architecture/monitoramento-recursos.md)."
  type        = string
  default     = "custom_vistoria_vm"
}

variable "disk_threshold_percent" {
  description = "Percentual de disco usado que dispara o alarme."
  type        = number
  default     = 85
}

variable "tags" {
  description = "Freeform tags, para consistência com o restante do projeto."
  type        = map(string)
  default     = {}
}
