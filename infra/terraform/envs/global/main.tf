# GLOBAL — Route53 zone, CloudFront, WAF (CLOUDFRONT scope), Shield, failover routing (diagrams 01, 05, 06).
# Two phases:
#   1. primary_alb_dns = null  -> only the hosted zone (primary/dr need its zone_id for ALB certificates)
#   2. after Helm creates the ALBs, set primary_alb_dns / dr_alb_dns and apply again -> CloudFront + WAF + failover
locals {
  tags = {
    Project            = "pension-zinda-hai"
    Environment        = "global"
    DataClassification = "restricted-pii"
    ManagedBy          = "terraform"
    Owner              = var.owner
  }
  zone_id = var.create_zone ? aws_route53_zone.this[0].zone_id : data.aws_route53_zone.existing[0].zone_id
}

resource "aws_route53_zone" "this" {
  count = var.create_zone ? 1 : 0
  name  = var.domain_name
}

data "aws_route53_zone" "existing" {
  count = var.create_zone ? 0 : 1
  name  = var.domain_name
}

module "edge" {
  count  = var.primary_alb_dns == null ? 0 : 1
  source = "../../modules/edge"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  name                   = "pzh"
  domain_name            = var.domain_name
  zone_id                = local.zone_id
  hostnames              = var.hostnames
  primary_origin_dns     = var.primary_alb_dns
  secondary_origin_dns   = var.dr_alb_dns
  rate_limit_per_5min    = var.rate_limit_per_5min
  enable_shield_advanced = var.enable_shield_advanced
}
