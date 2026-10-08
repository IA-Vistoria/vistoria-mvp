# Monitoramento de recursos da VM (CPU, memória, disco)

Separado de custo (Cost Analysis/Budget da OCI, já coberto em
`protecao-de-custo.md`) — isso aqui é sobre saber se a VM está ficando sem
recurso, não sobre quanto está sendo gasto.

## O que já existe, de graça, sem nenhum código

O Terraform liga o plugin "Compute Instance Monitoring" na VM
(`modules/compute/main.tf`), que alimenta CPU, memória, rede e **I/O de
disco** (bytes lidos/escritos, IOPS) no namespace nativo `oci_computeagent`.
Pra ver: **Console OCI → Observability & Management → Monitoring → Metrics
Explorer** → compartment do projeto → namespace `oci_computeagent` →
métrica (`CpuUtilization`, `MemoryUtilization`) → filtrar pela instância
`vistoria-mvp-vm`.

**Como ler**: o percentual é relativo à capacidade alocada pra essa VM
(OCPUs/memória do Terraform), não do datacenter inteiro. Regra prática:
CPU sustentada acima de ~70-80% por minutos seguidos é motivo de atenção
(picos curtos de segundos são normais — deploy, build, alguém logado via
SSH); memória sustentada acima de ~80-85% é mais grave, porque a VM não
tem swap configurado — ao bater 100%, o Linux mata processo (OOM killer)
em vez de só ficar lenta.

## O que não existe nativamente: "% de disco usado"

A OCI não expõe espaço de disco ocupado no plugin padrão — só I/O
(throughput), não capacidade. Pra ver isso no Metrics Explorer (e ter um
alarme de verdade), é preciso publicar como métrica customizada.

### Achado real em 2026-10-08

O disco da VM foi de 50% a 57% de uso em poucos dias, quase tudo (19.8GB)
era **cache de build do Docker** — `docker image prune` (já rodava no
deploy) nunca limpa isso, só `docker builder prune`. Corrigido em dois
níveis:
1. Limpeza imediata (`docker builder prune -f`, liberou de 57% pra 16%).
2. `docker builder prune -f --filter until=24h` adicionado ao
   `.github/workflows/deploy.yml`, roda a cada deploy — não deve voltar a
   acumular sem aviso.

A métrica customizada abaixo existe pra pegar qualquer acúmulo futuro
(desse tipo ou de outro) antes de virar um disco cheio de verdade — os 45GB
totais da VM não são elásticos (Ampere A1 Always Free).

### Arquitetura da métrica customizada de disco

- **Script**: `_infra/scripts/post-disk-metric.py` — mede `shutil.disk_usage("/")`
  e publica no namespace `custom_vistoria_vm`, métrica `DiskUsedPercent`,
  autenticado via **instance principal** (sem segredo novo). Descobre
  compartment e OCID da própria instância pelo serviço de metadados da OCI
  — não recebe isso por argumento. Depende do pacote `oci` (SDK Python),
  já presente na VM (`pip3 show oci` → 2.187.1 em 2026-10-08).
- **IAM** (`modules/iam/main.tf`, policy do dynamic group da VM): precisa
  de `Allow dynamic-group <dg> to use metrics in compartment <compartment>
  where target.metrics.namespace = 'custom_vistoria_vm'` — restrito a esse
  namespace específico, não a métricas em geral. **Essa linha ainda não
  foi aplicada** (bloqueada pelo classificador de permissão do Claude Code
  por ser uma concessão de IAM — precisa ser adicionada/aprovada
  manualmente, ver seção "Pendente" abaixo).
- **Alarme** (`modules/monitoring/`, módulo novo): tópico ONS
  (`<project>-resource-alerts`) com assinatura por e-mail (reaproveita
  `var.budget_alert_email`, mesmo e-mail do alerta de orçamento — tópico
  separado, porque `oci_monitoring_alarm` só aceita ONS como destino, e o
  alerta de orçamento usa o mecanismo próprio do Budgets) + alarme
  (`oci_monitoring_alarm.disk_usage`) que dispara quando `DiskUsedPercent`
  fica acima de 85% por mais de 5 minutos.
- **Cron na VM**: ainda não instalado (ver "Pendente" abaixo) — vai rodar
  `post-disk-metric.py` a cada poucos minutos como o usuário `ubuntu`.

### Pendente — ações que exigem confirmação humana

Duas coisas que o Claude Code não aplicou sozinho de propósito (concessão
de permissão e infraestrutura real não são autoexecutadas):

1. **Aplicar a policy de IAM** — adicionar a linha em
   `modules/iam/main.tf` (statements do `oci_identity_policy.vm`):
   ```
   "Allow dynamic-group ${oci_identity_dynamic_group.vm.name} to use metrics in compartment ${oci_identity_compartment.this.name} where target.metrics.namespace = 'custom_vistoria_vm'"
   ```
2. **Rodar `terraform apply`** no ambiente `dev` (cria o tópico ONS, a
   assinatura de e-mail — confirmar a inscrição que chega por e-mail — e o
   alarme). Validado com `terraform validate` (sintaxe ok), não aplicado.
3. **Confirmar a inscrição por e-mail** do tópico ONS assim que o
   `terraform apply` rodar (a OCI manda um e-mail de confirmação, igual
   assinatura de newsletter — sem confirmar, o alarme nunca chega).
4. **Instalar o cron na VM**, depois que a policy (1) já estiver aplicada:
   ```bash
   (crontab -l -u ubuntu 2>/dev/null; echo "*/5 * * * * /usr/bin/python3 /opt/vistoria-app/src/_infra/scripts/post-disk-metric.py >> /var/log/vistoria-disk-metric.log 2>&1") | crontab -u ubuntu -
   ```
   (Rodar depois que o script chegar na VM via deploy normal do `main` —
   não copiar à mão pra dentro de `/opt/vistoria-app/src/`, esse diretório
   é gerenciado pelo `git reset --hard` do workflow de deploy.)

## Sobre Object Storage (mencionado, ainda não implementado)

`OciObjectStorageService` não existe neste projeto — as fotos de vistoria
ficam em disco local (`LocalStorageService`, volume Docker), não em Object
Storage (ver `deploy-na-vm.md`). Não há bucket de fotos em uso hoje pra
medir; o bucket que existe (`var.bucket_name`, módulo `storage`) é usado
só pelo deploy/outros fins administrativos, não por fotos de usuário. Se
e quando o Object Storage de fotos for implementado, o padrão de métrica
nativa da OCI é diferente do de Compute: Object Storage já expõe métricas
próprias (`oci_objectstorage`, ex. `StoredBytes`) sem precisar de script
customizado — vale revisitar esta seção nesse momento, não antes.
