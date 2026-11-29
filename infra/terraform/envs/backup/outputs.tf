output "archive_bucket_arn" {
  description = "primary var archive_bucket_arn"
  value       = module.archive.bucket_arn
}

output "archive_kms_key_arn" {
  description = "primary var archive_kms_key_arn"
  value       = module.kms.key_arns["s3"]
}

output "backup_vault_arn" {
  description = "primary var offshore_backup_vault_arn"
  value       = module.vault.vault_arn
}
