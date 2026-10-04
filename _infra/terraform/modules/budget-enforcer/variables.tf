variable "tenancy_ocid" {
  description = "OCID do tenant raiz. Dynamic group e a policy do enforcer só podem existir no compartment raiz; as policies alvo (generative-ai-family) também vivem lá (ver módulo iam)."
  type        = string
}

variable "compartment_id" {
  description = "OCID do compartment do projeto, onde a Application e a Function vivem."
  type        = string
}

variable "subnet_id" {
  description = "OCID da subnet onde a Application de Functions é criada (reusa a subnet pública já existente — a função só precisa de egress para chamar APIs da OCI)."
  type        = string
}

variable "project_name" {
  description = "Prefixo usado no nome dos recursos deste módulo."
  type        = string
  default     = "vistoria-mvp"
}

variable "genai_policy_ids" {
  description = "OCIDs das policies que concedem generative-ai-family (devs e vm, ver módulo iam) — é delas que a função remove a permissão quando o budget estoura."
  type        = list(string)
}

variable "alert_rule_100pct_id" {
  description = "OCID do alert rule de 100% do budget (ver módulo budget, output alert_rule_ids[\"100\"]) — só esse threshold dispara o bloqueio automático."
  type        = string
}

# A Function em si (imagem Docker) não é criada pelo Terraform — não há um
# jeito confiável de build+push de imagem para o OCIR a partir daqui. Ela é
# implantada via Fn CLI (ver infra/docs/deploy-budget-enforcer.md). Esta
# variável fica null no primeiro apply (cria só Application + IAM) e é
# preenchida com o OCID real depois do "fn deploy", para um segundo apply
# criar a Events Rule.
variable "function_id" {
  description = "OCID da function já implantada via Fn CLI. Deixe null até rodar o deploy manual pela primeira vez."
  type        = string
  default     = null
}

variable "tags" {
  description = "Freeform tags aplicadas aos recursos deste módulo."
  type        = map(string)
  default     = {}
}
