output "cloudfront_domain_name" {
  value = aws_cloudfront_distribution.this.domain_name
}

output "cloudfront_distribution_id" {
  value = aws_cloudfront_distribution.this.id
}

output "waf_web_acl_arn" {
  value = aws_wafv2_web_acl.this.arn
}

output "app_fqdns" {
  value = local.app_fqdns
}

output "origin_hostname" {
  value = local.origin
}

output "origin_verify_header" {
  description = "Value of X-Origin-Verify that CloudFront adds; enforce it at the ALB (ingress rule / regional WAF)"
  sensitive   = true
  value       = random_password.origin_verify.result
}
