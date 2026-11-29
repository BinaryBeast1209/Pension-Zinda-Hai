variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  type = list(string)
}

variable "allowed_security_group_ids" {
  type    = list(string)
  default = []
}

variable "kms_key_arn" {
  type = string
}

variable "engine_version" {
  type    = string
  default = "7.1"
}

variable "node_type" {
  type    = string
  default = "cache.r7g.large"
}

variable "cluster_mode" {
  description = "Redis Cluster (sharded). The app client must then use cluster mode (REDIS_CLUSTER=true)."
  type        = bool
  default     = true
}

variable "num_node_groups" {
  description = "Shards (diagram: Master 1, Master 2)"
  type        = number
  default     = 2
}

variable "replicas_per_node_group" {
  type    = number
  default = 1
}

variable "snapshot_retention_days" {
  type    = number
  default = 7
}

variable "tags" {
  type    = map(string)
  default = {}
}
