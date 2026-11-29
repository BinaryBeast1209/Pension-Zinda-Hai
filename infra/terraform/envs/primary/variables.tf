variable "environment" {
  type    = string
  default = "prod"
}

variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "region_short" {
  type    = string
  default = "aps1"
}

variable "dr_region" {
  type    = string
  default = "ap-south-2"
}

variable "owner" {
  type    = string
  default = "pension-directorate-platform-team"
}

variable "vpc_cidr" {
  type    = string
  default = "10.40.0.0/16" # db subnets 10.40.96.0/20, .112.0/20, .128.0/20 (Helm NetworkPolicy contract)
}

variable "kubernetes_version" {
  type    = string
  default = "1.31"
}

variable "eks_public_access_cidrs" {
  description = "Office/VPN CIDRs allowed to reach the EKS API. Empty = private only (use a bastion/VPN)."
  type        = list(string)
  default     = []
}

variable "node_group_on_demand" {
  type = object({
    instance_types = list(string)
    min_size       = number
    max_size       = number
    desired_size   = number
  })
  default = {
    instance_types = ["m6i.xlarge"]
    min_size       = 3
    max_size       = 30
    desired_size   = 3
  }
}

variable "node_group_spot" {
  description = "Burst capacity for the 8 AM call peak (diagram 09)"
  type = object({
    enabled        = bool
    instance_types = list(string)
    min_size       = number
    max_size       = number
    desired_size   = number
  })
  default = {
    enabled        = true
    instance_types = ["m6i.xlarge", "m6a.xlarge", "m5.xlarge", "m7i.xlarge"]
    min_size       = 0
    max_size       = 100
    desired_size   = 0
  }
}

variable "alb_controller_policy_path" {
  description = "Path to the official AWS Load Balancer Controller iam_policy.json (see README). null = skip."
  type        = string
  default     = null
}

variable "media_bucket_name" {
  description = "Globally unique, e.g. pzh-prod-media-aps1-<suffix>"
  type        = string
}

variable "media_object_lock" {
  description = "WORM (7-year governance retention) on the media bucket. Set at creation only."
  type        = bool
  default     = false
}

variable "db_instance_class" {
  type    = string
  default = "db.r6g.xlarge"
}

variable "read_replica_count" {
  description = "Diagram 04: 3 read replicas (scale 5 -> 10 per diagram 09 at national scale)"
  type        = number
  default     = 3
}

variable "redis_cluster_mode" {
  type    = bool
  default = true
}

variable "redis_shards" {
  type    = number
  default = 2
}

variable "india_only" {
  description = <<-EOT
    Data residency switch. false (diagram 06) = encrypted archives and backup copies also go to
    Singapore (ap-southeast-1). true = everything stays in Mumbai + Hyderabad.
    Pension and voice data is personal data under the DPDP Act 2023: cross-border transfer may need
    approval from the department — confirm before setting false in production.
  EOT
  type    = bool
  default = false
}

variable "dr_media_bucket_arn" {
  description = "From the dr env output (second apply). null = no DR replication yet."
  type        = string
  default     = null
}

variable "dr_media_kms_key_arn" {
  type    = string
  default = null
}

variable "archive_bucket_arn" {
  description = "From the backup env output (Singapore). Ignored when india_only = true."
  type        = string
  default     = null
}

variable "archive_kms_key_arn" {
  type    = string
  default = null
}

variable "dr_backup_vault_arn" {
  type    = string
  default = null
}

variable "offshore_backup_vault_arn" {
  type    = string
  default = null
}

variable "dr_secrets_kms_key_arn" {
  description = "KMS key in the DR region for secret replicas. null = AWS-managed key."
  type        = string
  default     = null
}

variable "backup_vault_lock" {
  type    = bool
  default = false
}

variable "enable_kafka" {
  type    = bool
  default = false
}

variable "enable_documentdb" {
  type    = bool
  default = false
}

variable "enable_opensearch" {
  type    = bool
  default = false
}

variable "domain_name" {
  type    = string
  default = "pzh.example.gov.in"
}

variable "origin_verify_header" {
  description = "From the global env output origin_verify_header. null = regional WAF doesn't enforce it yet."
  type        = string
  sensitive   = true
  default     = null
}

variable "zone_id" {
  description = "Route53 zone id from the global env (for the ALB certificate). null = skip."
  type        = string
  default     = null
}
