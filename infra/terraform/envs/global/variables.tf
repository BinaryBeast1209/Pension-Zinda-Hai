variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "owner" {
  type    = string
  default = "pension-directorate-platform-team"
}

variable "domain_name" {
  type    = string
  default = "pzh.example.gov.in"
}

variable "create_zone" {
  description = "false = use an existing public hosted zone with this name"
  type        = bool
  default     = true
}

variable "hostnames" {
  description = "\"\" = citizen portal at the apex; gov / bank / api subdomains"
  type        = list(string)
  default     = ["", "gov", "bank", "api"]
}

variable "primary_alb_dns" {
  description = "Mumbai ALB DNS name (kubectl get ingress -n pzh). null = phase 1 (zone only)."
  type        = string
  default     = null
}

variable "dr_alb_dns" {
  description = "Hyderabad ALB DNS name. null = no failover target yet."
  type        = string
  default     = null
}

variable "rate_limit_per_5min" {
  type    = number
  default = 2000
}

variable "enable_shield_advanced" {
  type    = bool
  default = false
}
