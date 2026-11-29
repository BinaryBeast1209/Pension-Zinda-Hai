output "repository_urls" {
  description = "name => URL, e.g. pzh-api => <acct>.dkr.ecr.ap-south-1.amazonaws.com/pzh-api"
  value       = { for k, v in aws_ecr_repository.this : k => v.repository_url }
}

output "registry_url" {
  value = split("/", values(aws_ecr_repository.this)[0].repository_url)[0]
}
