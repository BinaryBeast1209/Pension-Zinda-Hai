output "cluster_name" {
  value = module.eks.cluster_name
}

output "cluster_endpoint" {
  value = module.eks.cluster_endpoint
}

output "app_irsa_role_arn" {
  description = "Helm: serviceAccount.annotations.eks.amazonaws.com/role-arn"
  value       = module.eks.app_irsa_role_arn
}

output "waf_regional_acl_arn" {
  description = "Helm: alb.ingress.kubernetes.io/wafv2-acl-arn"
  value       = module.waf_regional.web_acl_arn
}

output "irsa_role_arns" {
  description = "Annotate service accounts: app -> pzh-api, external-secrets, ebs-csi, cluster-autoscaler, alb-controller"
  value       = module.eks.irsa_role_arns
}

output "ecr_repository_urls" {
  value = module.ecr.repository_urls
}

output "ecr_registry" {
  value = module.ecr.registry_url
}

output "secret_names" {
  value = {
    app      = module.secrets.app_secret_name
    database = module.secrets.database_secret_name
    redis    = module.secrets.redis_secret_name
  }
}

output "media_bucket_name" {
  value = module.media.bucket_name
}

output "media_bucket_arn" {
  value = module.media.bucket_arn
}

output "rds_writer_arn" {
  description = "Feed to dr env var primary_db_arn"
  value       = module.rds.writer_arn
}

output "rds_writer_address" {
  value = module.rds.writer_address
}

output "rds_replica_addresses" {
  value = module.rds.replica_addresses
}

output "redis_endpoint" {
  value = module.redis.endpoint
}

output "alb_certificate_arn" {
  description = "Helm: alb.ingress.kubernetes.io/certificate-arn"
  value = try(aws_acm_certificate_validation.alb[0].certificate_arn, null)
}

output "kafka_bootstrap_brokers_tls" {
  description = "Helm/app: KAFKA_BOOTSTRAP_SERVERS (TLS, port 9094)"
  value       = try(module.msk[0].bootstrap_brokers_tls, null)
}

output "kafka_bootstrap_brokers_sasl_iam" {
  value = try(module.msk[0].bootstrap_brokers_sasl_iam, null)
}

output "backup_vault_arn" {
  value = module.backup.vault_arn
}

output "kms_key_arns" {
  value = module.kms.key_arns
}

output "vpc_id" {
  value = module.network.vpc_id
}
