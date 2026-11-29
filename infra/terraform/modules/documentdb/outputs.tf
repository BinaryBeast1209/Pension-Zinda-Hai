output "endpoint" {
  value = aws_docdb_cluster.this.endpoint
}

output "mongodb_url" {
  sensitive = true
  value     = "mongodb://pzh_admin:${random_password.master.result}@${aws_docdb_cluster.this.endpoint}:27017/?tls=true&replicaSet=rs0&readPreference=secondaryPreferred&retryWrites=false"
}
