#!/usr/bin/env python3
"""Publica o percentual de disco usado como métrica customizada na OCI.

Não existe métrica nativa de "% de disco usado" no plugin "Compute Instance
Monitoring" da OCI (só CPU, memória e I/O de disco em bytes/IOPS, não espaço
ocupado) — ver docs/architecture/monitoramento-recursos.md. Roda via cron na
própria VM, autenticado por instance principal (nenhum segredo novo). Requer
o pacote `oci` (SDK Python), já presente na VM; se não estiver, `pip3 install
--user oci`.

Descobre compartment e OCID da própria instância pelo serviço de metadados
(não precisa receber isso por argumento nem hardcodar).
"""
import json
import shutil
import sys
from datetime import datetime, timezone
from urllib.request import Request, urlopen

import oci

METADATA_URL = "http://169.254.169.254/opc/v2/instance/"
NAMESPACE = "custom_vistoria_vm"
METRIC_NAME = "DiskUsedPercent"
MOUNT_POINT = "/"


def instance_metadata():
    request = Request(METADATA_URL, headers={"Authorization": "Bearer Oracle"})
    with urlopen(request, timeout=5) as response:
        return json.load(response)


def disk_used_percent():
    total, used, _free = shutil.disk_usage(MOUNT_POINT)
    return round(used / total * 100, 2)


def main():
    metadata = instance_metadata()
    compartment_id = metadata["compartmentId"]
    instance_id = metadata["id"]
    display_name = metadata.get("displayName", "vistoria-mvp-vm")

    signer = oci.auth.signers.InstancePrincipalsSecurityTokenSigner()
    client = oci.monitoring.MonitoringClient(config={}, signer=signer)

    details = oci.monitoring.models.PostMetricDataDetails(
        metric_data=[
            oci.monitoring.models.MetricDataDetails(
                namespace=NAMESPACE,
                compartment_id=compartment_id,
                name=METRIC_NAME,
                dimensions={"resourceId": instance_id, "resourceDisplayName": display_name},
                datapoints=[
                    oci.monitoring.models.Datapoint(
                        timestamp=datetime.now(timezone.utc),
                        value=disk_used_percent(),
                    )
                ],
            )
        ]
    )

    response = client.post_metric_data(post_metric_data_details=details)
    if response.data.failed_metrics:
        print(f"Falha ao publicar métrica: {response.data.failed_metrics}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
