output "cluster_name" {
  value = module.eks.cluster_name
}

output "app_irsa_role_arn" {
  value = module.eks.app_irsa_role_arn
}

output "irsa_role_arns" {
  value = module.eks.irsa_role_arns
}

output "waf_regional_acl_arn" {
  value = module.waf_regional.web_acl_arn
}

output "alb_certificate_arn" {
  value = try(aws_acm_certificate_validation.alb[0].certificate_arn, null)
}

output "media_bucket_arn" {
  description = "primary var dr_media_bucket_arn"
  value       = module.media.bucket_arn
}

output "media_kms_key_arn" {
  description = "primary var dr_media_kms_key_arn"
  value       = module.kms.key_arns["s3"]
}

output "backup_vault_arn" {
  description = "primary var dr_backup_vault_arn"
  value       = module.backup.vault_arn
}

output "secrets_kms_key_arn" {
  description = "Optionally feed back to primary var dr_secrets_kms_key_arn"
  value       = module.kms.key_arns["secrets"]
}

output "db_replica_identifier" {
  description = "Promote this during failover: aws rds promote-read-replica --region ap-south-2 --db-instance-identifier <this>"
  value       = module.rds.writer_identifier
}

output "secret_names" {
  value = {
    app   = "${var.primary_secret_prefix}app"
    db    = module.secrets.database_secret_name
    redis = module.secrets.redis_secret_name
  }
}

output "kafka_bootstrap_brokers_tls" {
  value = try(module.msk[0].bootstrap_brokers_tls, null)
}
