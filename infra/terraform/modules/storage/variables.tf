variable "compartment_id" {
  description = "OCID do compartment onde o bucket será criado."
  type        = string
}

variable "bucket_name" {
  description = "Nome do bucket de fotos de vistoria."
  type        = string
  default     = "vistoria-fotos"
}

variable "tags" {
  description = "Freeform tags aplicadas aos recursos, para filtrar custo no Cost Analysis (ver docs/spec-protecao-custo.md)."
  type        = map(string)
  default     = {}
}
