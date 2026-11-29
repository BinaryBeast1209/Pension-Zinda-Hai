# Global edge (diagrams 01, 05, 06): Route53 -> WAF -> Shield -> CloudFront -> regional ALB.
#   - WAF (CLOUDFRONT scope, us-east-1): AWS managed SQLi / XSS (common) / known-bad-inputs / IP reputation
#     + per-IP rate limiting
#   - Shield Advanced protection (optional; needs the subscription)
#   - CloudFront: HTTPS only, TLSv1.2_2021 minimum (TLS 1.3 negotiated when the client supports it), HTTP/2+3
#   - Route53 failover: origin.<domain> points to the Mumbai ALB (PRIMARY, health checked) and the
#     Hyderabad ALB (SECONDARY). If Mumbai fails its health check, traffic flips automatically.
locals {
  app_fqdns = [for h in var.hostnames : h == "" ? var.domain_name : "${h}.${var.domain_name}"]
  origin    = "origin.${var.domain_name}"
  managed_rule_groups = [
    { name = "AWSManagedRulesAmazonIpReputationList", priority = 10 },
    { name = "AWSManagedRulesCommonRuleSet", priority = 20 }, # XSS, LFI, bad bots …
    { name = "AWSManagedRulesSQLiRuleSet", priority = 30 },
    { name = "AWSManagedRulesKnownBadInputsRuleSet", priority = 40 },
  ]
}

# ---------------- TLS certificate (CloudFront requires us-east-1) ----------------
resource "aws_acm_certificate" "this" {
  provider                  = aws.us_east_1
  domain_name               = var.domain_name
  subject_alternative_names = ["*.${var.domain_name}"]
  validation_method         = "DNS"
  tags                      = var.tags

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "cert_validation" {
  for_each = {
    for dvo in aws_acm_certificate.this.domain_validation_options : dvo.resource_record_name => {
      type   = dvo.resource_record_type
      record = dvo.resource_record_value
    }...
  }

  zone_id         = var.zone_id
  name            = each.key
  type            = each.value[0].type
  records         = [each.value[0].record]
  ttl             = 60
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "this" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.this.arn
  validation_record_fqdns = [for r in aws_route53_record.cert_validation : r.fqdn]
}

# ---------------- WAF ----------------
resource "aws_wafv2_web_acl" "this" {
  provider    = aws.us_east_1
  name        = "${var.name}-edge"
  description = "Pension Zinda Hai edge protection"
  scope       = "CLOUDFRONT"
  tags        = var.tags

  default_action {
    allow {}
  }

  dynamic "rule" {
    for_each = local.managed_rule_groups
    content {
      name     = rule.value.name
      priority = rule.value.priority

      override_action {
        none {}
      }

      statement {
        managed_rule_group_statement {
          name        = rule.value.name
          vendor_name = "AWS"

          # Voice turns and enrollment samples are uploaded as request bodies larger than the
          # common rule set's 8 KB limit; count instead of block for that single rule.
          dynamic "rule_action_override" {
            for_each = rule.value.name == "AWSManagedRulesCommonRuleSet" ? ["SizeRestrictions_BODY"] : []
            content {
              name = rule_action_override.value
              action_to_use {
                count {}
              }
            }
          }
        }
      }

      visibility_config {
        cloudwatch_metrics_enabled = true
        metric_name                = rule.value.name
        sampled_requests_enabled   = true
      }
    }
  }

  rule {
    name     = "rate-limit-per-ip"
    priority = 100

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = var.rate_limit_per_5min
        aggregate_key_type = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "rate-limit-per-ip"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "${var.name}-edge"
    sampled_requests_enabled   = true
  }
}

# ---------------- Route53 failover for the origin ----------------
resource "aws_route53_health_check" "primary" {
  fqdn              = var.primary_origin_dns
  port              = 443
  type              = "HTTPS"
  resource_path     = var.health_check_path
  failure_threshold = 3
  request_interval  = 10
  measure_latency   = true
  tags              = merge(var.tags, { Name = "${var.name}-primary-origin" })
}

resource "aws_route53_health_check" "secondary" {
  count             = var.secondary_origin_dns == null ? 0 : 1
  fqdn              = var.secondary_origin_dns
  port              = 443
  type              = "HTTPS"
  resource_path     = var.health_check_path
  failure_threshold = 3
  request_interval  = 30
  tags              = merge(var.tags, { Name = "${var.name}-secondary-origin" })
}

resource "aws_route53_record" "origin_primary" {
  zone_id         = var.zone_id
  name            = local.origin
  type            = "CNAME"
  ttl             = 30
  records         = [var.primary_origin_dns]
  set_identifier  = "primary-ap-south-1"
  health_check_id = aws_route53_health_check.primary.id

  failover_routing_policy {
    type = "PRIMARY"
  }
}

resource "aws_route53_record" "origin_secondary" {
  count           = var.secondary_origin_dns == null ? 0 : 1
  zone_id         = var.zone_id
  name            = local.origin
  type            = "CNAME"
  ttl             = 30
  records         = [var.secondary_origin_dns]
  set_identifier  = "secondary-ap-south-2"
  health_check_id = aws_route53_health_check.secondary[0].id

  failover_routing_policy {
    type = "SECONDARY"
  }
}

# ---------------- CloudFront ----------------
data "aws_cloudfront_cache_policy" "disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_origin_request_policy" "all_viewer" {
  name = "Managed-AllViewer"
}

data "aws_cloudfront_response_headers_policy" "security" {
  name = "Managed-SecurityHeadersPolicy"
}

# Shared secret header so the ALB/WAF can reject requests that bypass CloudFront.
resource "random_password" "origin_verify" {
  length  = 48
  special = false
}

resource "aws_cloudfront_distribution" "this" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "${var.name} portals + API"
  aliases         = local.app_fqdns
  price_class     = var.price_class
  http_version    = "http2and3"
  web_acl_id      = aws_wafv2_web_acl.this.arn
  tags            = var.tags

  origin {
    origin_id   = "regional-alb"
    domain_name = local.origin

    custom_origin_config {
      http_port                = 80
      https_port               = 443
      origin_protocol_policy   = "https-only"
      origin_ssl_protocols     = ["TLSv1.2"]
      origin_read_timeout      = 60
      origin_keepalive_timeout = 5
    }

    custom_header {
      name  = "X-Origin-Verify"
      value = random_password.origin_verify.result
    }
  }

  # Dynamic: API, webhooks (Twilio/Exotel), websockets, SSR pages — never cached.
  default_cache_behavior {
    target_origin_id           = "regional-alb"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.disabled.id
    origin_request_policy_id   = data.aws_cloudfront_origin_request_policy.all_viewer.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security.id
  }

  # Immutable Next.js build assets — cached at the edge.
  ordered_cache_behavior {
    path_pattern               = "/_next/static/*"
    target_origin_id           = "regional-alb"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD", "OPTIONS"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.this.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

resource "aws_shield_protection" "cloudfront" {
  count        = var.enable_shield_advanced ? 1 : 0
  provider     = aws.us_east_1
  name         = "${var.name}-cloudfront"
  resource_arn = aws_cloudfront_distribution.this.arn
  tags         = var.tags
}

resource "aws_route53_record" "app_a" {
  for_each = toset(local.app_fqdns)

  zone_id = var.zone_id
  name    = each.value
  type    = "A"

  alias {
    name                   = aws_cloudfront_distribution.this.domain_name
    zone_id                = aws_cloudfront_distribution.this.hosted_zone_id
    evaluate_target_health = false
  }
}

resource "aws_route53_record" "app_aaaa" {
  for_each = toset(local.app_fqdns)

  zone_id = var.zone_id
  name    = each.value
  type    = "AAAA"

  alias {
    name                   = aws_cloudfront_distribution.this.domain_name
    zone_id                = aws_cloudfront_distribution.this.hosted_zone_id
    evaluate_target_health = false
  }
}
