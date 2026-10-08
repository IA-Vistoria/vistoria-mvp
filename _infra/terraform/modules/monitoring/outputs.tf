output "topic_id" {
  description = "OCID do tópico de notificação de recurso (disco/CPU/memória)."
  value       = oci_ons_notification_topic.resource_alerts.id
}

output "metric_namespace" {
  description = "Namespace que o script na VM deve usar ao publicar a métrica customizada."
  value       = var.metric_namespace
}

output "alarm_id" {
  description = "OCID do alarme de uso de disco."
  value       = oci_monitoring_alarm.disk_usage.id
}
