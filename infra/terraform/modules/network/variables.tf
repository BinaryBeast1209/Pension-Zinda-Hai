variable "name" {
  type = string
}

variable "cidr" {
  description = "VPC CIDR (/16 recommended)"
  type        = string
}

variable "az_count" {
  type    = number
  default = 3
}

variable "cluster_name" {
  description = "EKS cluster name, used for subnet discovery tags"
  type        = string
}

variable "single_nat_gateway" {
  description = "One NAT for all AZs (cheaper; use for the DR warm standby)"
  type        = bool
  default     = false
}

variable "interface_endpoints" {
  type    = list(string)
  default = ["ecr.api", "ecr.dkr", "secretsmanager", "sts", "logs", "kms"]
}

variable "enable_flow_logs" {
  type    = bool
  default = true
}

variable "flow_log_retention_days" {
  type    = number
  default = 365
}

variable "tags" {
  type    = map(string)
  default = {}
}
