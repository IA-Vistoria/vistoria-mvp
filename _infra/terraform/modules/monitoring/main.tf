# Tópico de notificação próprio deste alarme de recurso — não reaproveita o
# alerta de orçamento (oci_budget_alert_rule), que é um mecanismo separado
# (Budgets, não Monitoring) com seu próprio campo de destinatário e sem
# tópico ONS por trás. Um oci_monitoring_alarm só aceita ONS como destino.
resource "oci_ons_notification_topic" "resource_alerts" {
  compartment_id = var.compartment_id
  name           = "${var.project_name}-resource-alerts"
  description    = "Alertas de uso de recurso da VM (disco, e futuramente memória/CPU) — distinto do alerta de orçamento."
  freeform_tags  = var.tags
}

resource "oci_ons_subscription" "resource_alerts_email" {
  for_each = toset([for e in split(",", var.alert_email) : trimspace(e)])

  compartment_id = var.compartment_id
  topic_id       = oci_ons_notification_topic.resource_alerts.id
  protocol       = "EMAIL"
  endpoint       = each.value
  freeform_tags  = var.tags
}

# Métrica customizada (DiskUsedPercent) publicada por um cron na própria VM,
# via instance principal — não existe métrica nativa de "% de disco usado"
# no plugin "Compute Instance Monitoring" da OCI (só CPU, memória e I/O de
# disco em bytes/IOPS, não espaço ocupado). Ver
# docs/architecture/monitoramento-recursos.md para o script e a policy de
# IAM (módulo iam) que permite a VM publicar nesse namespace.
resource "oci_monitoring_alarm" "disk_usage" {
  compartment_id        = var.compartment_id
  display_name          = "${var.project_name}-disk-usage-alta"
  metric_compartment_id = var.compartment_id
  namespace             = var.metric_namespace
  query                 = "DiskUsedPercent[1m]{resourceId = \"${var.instance_id}\"}.mean() > ${var.disk_threshold_percent}"
  severity              = "WARNING"
  destinations          = [oci_ons_notification_topic.resource_alerts.id]
  is_enabled            = true
  pending_duration      = "PT5M"
  body                  = "Disco da VM ${var.project_name} acima de ${var.disk_threshold_percent}% por mais de 5 minutos. Ver docs/architecture/monitoramento-recursos.md para diagnóstico (geralmente cache de build do Docker acumulado)."
  freeform_tags         = var.tags
}
