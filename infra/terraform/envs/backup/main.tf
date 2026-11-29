# BACKUP REGION — Singapore (ap-southeast-1). Diagram 06 "S3 Deep Archive (7-year retention)".
# Receives: S3 replication from Mumbai straight into DEEP_ARCHIVE, and AWS Backup copies.
# Only encrypted archives live here. Skip this env entirely if india_only = true in primary.
locals {
  name = "pzh-archive"
  tags = {
    Project            = "pension-zinda-hai"
    Environment        = "archive"
    Region             = var.region
    DataClassification = "restricted-pii"
    ManagedBy          = "terraform"
    Owner              = var.owner
  }
}

module "kms" {
  source = "../../modules/kms"
  name   = local.name
  keys   = ["s3", "backup"]
}

module "archive" {
  source                     = "../../modules/s3"
  bucket_name                = var.archive_bucket_name
  kms_key_arn                = module.kms.key_arns["s3"]
  transitions                = [] # objects arrive as DEEP_ARCHIVE via replication
  expiration_days            = 2555
  noncurrent_expiration_days = 2555
  object_lock_enabled        = true
  object_lock_mode           = var.object_lock_mode
  object_lock_days           = 2555
}

module "vault" {
  source                 = "../../modules/backup"
  name                   = local.name
  kms_key_arn            = module.kms.key_arns["backup"]
  create_plan            = false
  vault_lock             = true
  daily_retention_days   = 35
  monthly_retention_days = 2555
}
