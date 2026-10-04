variable "tenancy_ocid" {
  description = "OCID do tenant raiz da OCI. Budgets só podem ser criados no compartment raiz do tenant."
  type        = string
}

variable "compartment_id" {
  description = "OCID do compartment do projeto, alvo (target) do budget."
  type        = string
}

variable "display_name" {
  description = "Nome de exibição do budget no console."
  type        = string
  default     = "vistoria-mvp-budget"
}

variable "amount" {
  description = "Valor mensal do budget, na moeda do rate card da conta (BRL, R$)."
  type        = number
  default     = 50
}

variable "alert_recipients" {
  description = "E-mail(s) que recebem os alertas de orçamento, separados por vírgula."
  type        = string
}

variable "alert_thresholds" {
  description = "Percentuais do budget em que um alerta é disparado (ACTUAL spend)."
  type        = list(number)
  default     = [50, 80, 100]
}

variable "tags" {
  description = "Freeform tags aplicadas ao budget, para consistência com o restante do projeto (ver docs/spec-protecao-custo.md)."
  type        = map(string)
  default     = {}
}
