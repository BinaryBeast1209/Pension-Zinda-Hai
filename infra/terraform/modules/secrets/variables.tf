variable "prefix" {
  description = "Secret name prefix, e.g. pzh/prod/"
  type        = string
}

variable "kms_key_arn" {
  type = string
}

variable "create_app_secret" {
  description = "false in the DR region: the app secret is a replica of the primary's"
  type        = bool
  default     = true
}

variable "generate_certificate_key" {
  type    = bool
  default = true
}

# Separate flags: sensitive values cannot drive `count`.
variable "create_database_secret" {
  type    = bool
  default = true
}

variable "create_redis_secret" {
  type    = bool
  default = true
}

variable "database" {
  description = "Map of DB connection values (rds module 'connection' output). null = no DB secret."
  type        = map(string)
  sensitive   = true
  default     = null
}

variable "redis_url" {
  type      = string
  sensitive = true
  default   = null
}

variable "kafka_bootstrap_servers" {
  type    = string
  default = null
}

variable "redis_cluster" {
  type    = bool
  default = true
}

variable "replica_regions" {
  description = "Replicate app/database secrets to these regions (DR). kms_key_arn may be null (AWS-managed key)."
  type = list(object({
    region      = string
    kms_key_arn = string
  }))
  default = []
}

variable "tags" {
  type    = map(string)
  default = {}
}
