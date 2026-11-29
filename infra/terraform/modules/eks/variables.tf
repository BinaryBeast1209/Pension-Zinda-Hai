variable "cluster_name" {
  type = string
}

variable "kubernetes_version" {
  type    = string
  default = "1.31"
}

variable "subnet_ids" {
  description = "Private subnet IDs for the control plane ENIs and nodes"
  type        = list(string)
}

variable "public_access_cidrs" {
  description = "CIDRs allowed to reach the public API endpoint. Empty = private endpoint only."
  type        = list(string)
  default     = []
}

variable "kms_key_arn" {
  description = "KMS key for Kubernetes secrets envelope encryption"
  type        = string
}

variable "on_demand" {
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

variable "spot" {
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

variable "app_namespace" {
  type    = string
  default = "pzh"
}

variable "app_service_account" {
  type    = string
  default = "pzh-api"
}

variable "secret_name_prefixes" {
  description = "Secrets Manager name prefixes External Secrets may read, e.g. [\"pzh/prod/\"]"
  type        = list(string)
}

variable "secrets_kms_key_arns" {
  type = list(string)
}

variable "media_bucket_arns" {
  type = list(string)
}

variable "media_kms_key_arns" {
  type = list(string)
}

variable "alb_controller_policy_json" {
  description = "Official AWS Load Balancer Controller IAM policy JSON. null = skip the role."
  type        = string
  default     = null
}

variable "log_retention_days" {
  type    = number
  default = 90
}

variable "tags" {
  type    = map(string)
  default = {}
}
