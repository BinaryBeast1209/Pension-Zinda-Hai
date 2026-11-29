variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  description = "Isolated DB subnet IDs"
  type        = list(string)
}

variable "allowed_security_group_ids" {
  type    = list(string)
  default = []
}

variable "allowed_cidr_blocks" {
  type    = list(string)
  default = []
}

variable "kms_key_arn" {
  type = string
}

variable "engine_version" {
  type    = string
  default = "16.4"
}

variable "instance_class" {
  type    = string
  default = "db.r6g.xlarge"
}

variable "replica_instance_class" {
  type    = string
  default = null
}

variable "allocated_storage" {
  type    = number
  default = 200
}

variable "max_allocated_storage" {
  type    = number
  default = 2000
}

variable "max_connections" {
  description = "Kept modest: app pods connect through PgBouncer (deployed by the Helm chart)"
  type        = number
  default     = 1000
}

variable "db_name" {
  type    = string
  default = "pzh"
}

variable "username" {
  type    = string
  default = "pzh_admin"
}

variable "multi_az" {
  type    = bool
  default = true
}

variable "read_replica_count" {
  type    = number
  default = 3
}

variable "backup_retention_days" {
  type    = number
  default = 35
}

variable "deletion_protection" {
  type    = bool
  default = true
}

variable "replicate_source_db_arn" {
  description = "If set, create ONLY a cross-region read replica of this source (DR region mode)"
  type        = string
  default     = null
}

variable "tags" {
  type    = map(string)
  default = {}
}
