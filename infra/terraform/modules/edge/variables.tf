variable "name" {
  type = string
}

variable "domain_name" {
  description = "Apex domain, e.g. pzh.example.gov.in"
  type        = string
}

variable "zone_id" {
  type = string
}

variable "hostnames" {
  description = "Subdomains served through CloudFront. \"\" = apex (citizen portal)."
  type        = list(string)
  default     = ["", "gov", "bank", "api"]
}

variable "primary_origin_dns" {
  description = "DNS name of the Mumbai ALB (created by the AWS Load Balancer Controller from the Helm ingress)"
  type        = string
}

variable "secondary_origin_dns" {
  description = "DNS name of the Hyderabad DR ALB. null = no failover record."
  type        = string
  default     = null
}

variable "health_check_path" {
  type    = string
  default = "/healthz"
}

variable "rate_limit_per_5min" {
  description = "Requests per IP per 5 minutes before WAF blocks"
  type        = number
  default     = 2000
}

variable "price_class" {
  description = "PriceClass_200 includes India edge locations"
  type        = string
  default     = "PriceClass_200"
}

variable "enable_shield_advanced" {
  description = "Requires an active AWS Shield Advanced subscription"
  type        = bool
  default     = false
}

variable "tags" {
  type    = map(string)
  default = {}
}
