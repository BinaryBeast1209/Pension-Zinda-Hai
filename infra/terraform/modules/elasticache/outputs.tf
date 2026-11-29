locals {
  endpoint = var.cluster_mode ? aws_elasticache_replication_group.this.configuration_endpoint_address : aws_elasticache_replication_group.this.primary_endpoint_address
}

output "endpoint" {
  value = local.endpoint
}

output "cluster_mode" {
  value = var.cluster_mode
}

output "security_group_id" {
  value = aws_security_group.this.id
}

output "redis_url" {
  description = "rediss:// URL with AUTH token (TLS)"
  sensitive   = true
  value       = "rediss://:${random_password.auth.result}@${local.endpoint}:6379/0"
}
