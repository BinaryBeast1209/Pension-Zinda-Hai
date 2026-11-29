output "bootstrap_brokers_tls" {
  description = "TLS bootstrap (port 9094) — KAFKA_BOOTSTRAP_SERVERS for the app (security.protocol=SSL)"
  value       = aws_msk_cluster.this.bootstrap_brokers_tls
}

output "bootstrap_brokers_sasl_iam" {
  description = "SASL_SSL + AWS_MSK_IAM bootstrap (port 9098)"
  value       = aws_msk_cluster.this.bootstrap_brokers_sasl_iam
}

output "cluster_arn" {
  value = aws_msk_cluster.this.arn
}
