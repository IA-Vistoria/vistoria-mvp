terraform {
  required_version = ">= 1.8, < 2.0"

  required_providers {
    oci = {
      source  = "oracle/oci"
      version = "~> 9.0"
    }
  }

  # State remoto: Object Storage da OCI via API compatível com S3 (não há
  # backend nativo "oci" no Terraform). Credenciais (Customer Secret Key,
  # diferentes da API key usada no provider oci) vêm de AWS_ACCESS_KEY_ID /
  # AWS_SECRET_ACCESS_KEY no ambiente de quem roda apply, nunca no código.
  # Sem lock (DynamoDB não existe na OCI e o S3-compat da OCI não suporta
  # use_lockfile) — aceitável pro tamanho do time, mas evitar apply
  # simultâneo por duas pessoas.
  backend "s3" {
    bucket = "vistoria-mvp-terraform-state"
    key    = "dev/terraform.tfstate"
    region = "sa-saopaulo-1"

    endpoints = {
      s3 = "https://grlknq280kp9.compat.objectstorage.sa-saopaulo-1.oraclecloud.com"
    }

    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true
    use_path_style              = true
  }
}

# Credenciais do provider NÃO ficam no código: em ~/.oci/config local de quem
# roda o apply (ver docs/spec-ambiente-dev.md). Na VM, o backend usa instance
# principal, não o Terraform CLI.
provider "oci" {
  region              = var.region
  config_file_profile = var.oci_config_profile
}

module "iam" {
  source = "../../modules/iam"

  tenancy_ocid       = var.tenancy_ocid
  compartment_name   = var.compartment_name
  devs_group_name    = var.devs_group_name
  dynamic_group_name = var.dynamic_group_name
  bucket_name        = var.bucket_name
  tags               = var.tags
}

module "network" {
  source = "../../modules/network"

  compartment_id   = module.iam.compartment_id
  project_name     = var.project_name
  vcn_cidr         = var.vcn_cidr
  subnet_cidr      = var.subnet_cidr
  ssh_allowed_cidr = var.ssh_allowed_cidr
  tags             = var.tags
}

module "storage" {
  source = "../../modules/storage"

  compartment_id = module.iam.compartment_id
  bucket_name    = var.bucket_name
  tags           = var.tags
}

module "database" {
  source = "../../modules/database"

  compartment_id = module.iam.compartment_id
  db_name        = var.db_name
  display_name   = var.db_display_name
  admin_password = var.db_admin_password
  db_version     = var.db_version
  tags           = var.tags
}

module "compute" {
  source = "../../modules/compute"

  compartment_id         = module.iam.compartment_id
  subnet_id              = module.network.subnet_id
  nsg_ids                = [module.network.nsg_id]
  display_name           = var.instance_display_name
  instance_shape         = var.instance_shape
  instance_ocpus         = var.instance_ocpus
  instance_memory_in_gbs = var.instance_memory_in_gbs
  ssh_public_key         = var.ssh_public_key
  tags                   = var.tags
}

module "budget" {
  source = "../../modules/budget"

  tenancy_ocid     = var.tenancy_ocid
  compartment_id   = module.iam.compartment_id
  amount           = var.budget_amount
  alert_recipients = var.budget_alert_email
  tags             = var.tags
}

module "budget_enforcer" {
  source = "../../modules/budget-enforcer"

  tenancy_ocid         = var.tenancy_ocid
  compartment_id       = module.iam.compartment_id
  subnet_id            = module.network.subnet_id
  project_name         = var.project_name
  genai_policy_ids     = [module.iam.devs_policy_id, module.iam.vm_policy_id]
  alert_rule_100pct_id = module.budget.alert_rule_ids["100"]
  function_id          = var.budget_enforcer_function_id
  tags                 = var.tags
}

module "monitoring" {
  source = "../../modules/monitoring"

  compartment_id = module.iam.compartment_id
  project_name   = var.project_name
  alert_email    = var.budget_alert_email
  instance_id    = module.compute.instance_id
  tags           = var.tags
}
