output "app_secret_name" {
  value = try(aws_secretsmanager_secret.app[0].name, null)
}

output "database_secret_name" {
  value = try(aws_secretsmanager_secret.database[0].name, null)
}

output "redis_secret_name" {
  value = try(aws_secretsmanager_secret.redis[0].name, null)
}

output "secret_arns" {
  value = compact([
    try(aws_secretsmanager_secret.app[0].arn, ""),
    try(aws_secretsmanager_secret.database[0].arn, ""),
    try(aws_secretsmanager_secret.redis[0].arn, ""),
  ])
}
