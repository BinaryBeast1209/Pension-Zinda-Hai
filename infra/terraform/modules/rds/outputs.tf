locals {
  writer = local.replica_only ? aws_db_instance.cross_region[0] : aws_db_instance.primary[0]
}

output "writer_address" {
  description = "Primary endpoint (in DR mode: the cross-region replica, writable after promotion)"
  value       = local.writer.address
}

output "writer_arn" {
  value = local.writer.arn
}

output "writer_identifier" {
  value = local.writer.identifier
}

output "replica_addresses" {
  value = aws_db_instance.replica[*].address
}

output "security_group_id" {
  value = aws_security_group.this.id
}

output "connection" {
  description = "Connection details for Secrets Manager (null in DR mode: credentials come from the replicated primary secret)"
  sensitive   = true
  value = local.replica_only ? null : {
    username          = var.username
    password          = random_password.master[0].result
    host              = aws_db_instance.primary[0].address
    reader_host       = length(aws_db_instance.replica) > 0 ? aws_db_instance.replica[0].address : aws_db_instance.primary[0].address
    port              = "5432"
    dbname            = var.db_name
    DATABASE_URL      = "postgresql+psycopg://${var.username}:${urlencode(random_password.master[0].result)}@${aws_db_instance.primary[0].address}:5432/${var.db_name}?sslmode=require"
    DATABASE_READ_URL = length(aws_db_instance.replica) > 0 ? "postgresql+psycopg://${var.username}:${urlencode(random_password.master[0].result)}@${aws_db_instance.replica[0].address}:5432/${var.db_name}?sslmode=require" : ""
  }
}
