output "zone_id" {
  description = "primary/dr var zone_id"
  value       = local.zone_id
}

output "name_servers" {
  description = "Delegate the domain to these"
  value       = try(aws_route53_zone.this[0].name_servers, null)
}

output "cloudfront_domain_name" {
  value = try(module.edge[0].cloudfront_domain_name, null)
}

output "cloudfront_waf_acl_arn" {
  value = try(module.edge[0].waf_web_acl_arn, null)
}

output "app_fqdns" {
  value = try(module.edge[0].app_fqdns, null)
}

output "origin_verify_header" {
  description = "primary/dr var origin_verify_header (regional WAF then rejects traffic that bypasses CloudFront)"
  sensitive   = true
  value       = try(module.edge[0].origin_verify_header, null)
}
